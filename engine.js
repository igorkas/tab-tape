import {worker, clock} from './shared.js';

import {destination,newTake} from './start.js';
// Progress messages should never wake a sleeping service worker.
const updates = new BroadcastChannel('tab-tape-updates');
const streams = [];
const gains = {};
let state, settings, recorder, folder, file, context, timer, started, countdown;
let elapsed = 0, queued = 0, writes = Promise.resolve(), failure, reason;
const now = () => elapsed + (started == null ? 0 : performance.now() - started);

function publish() {
  state.ms = now();
  updates.postMessage(state);
}

function phase(name, message) {
  state.phase = name;
  state.message = message;
  worker('badge',{phase:name}).catch(console.error);
  publish();
}

function release() {
  clearInterval(timer);
  streams.forEach(stream => stream.getTracks().forEach(track => track.stop()));
  if (context && context.state !== 'closed') context.close().catch(console.error);
}

async function done(name, message) {
  release();
  phase(name,message);
  // Retain only the last summary alongside the user's folder preference.
  try { localStorage.last = JSON.stringify({phase:name,message,ms:state.ms,bytes:state.bytes,marks:state.marks}); }
  finally { await worker('release'); }
}

function stop(message = '', error = '') {
  if (error) failure ||= error;
  if (!['live','paused','waiting'].includes(state.phase)) return;
  elapsed = now();
  started = null;
  clearInterval(timer);
  reason = message;
  const cancel = state.phase === 'waiting';
  phase('saving',cancel ? 'Canceling…' : 'Finishing the file…');
  if (cancel) {
    done(failure ? 'error' : 'done',failure || 'Countdown canceled. No recording saved.');
  } else if (recorder.state !== 'inactive') recorder.stop();
}

function write({data}) {
  if (!data.size || state.diskError) return;
  if (queued + data.size > 64 * 1024 * 1024) {
    state.diskError = 'Disk could not keep up. Recording stopped before this chunk.';
    stop('',state.diskError);
    return;
  }
  queued += data.size;
  state.bytes += data.size;
  writes = writes.then(async () => {
    try {
      if (!state.writeFailed) await file.write(data);
    } catch (error) {
      state.writeFailed = true;
      state.diskError = 'Write failed: ' + error.message;
      stop('',state.diskError);
    } finally { queued -= data.size; }
  });
  if (settings.limit && state.bytes >= settings.limit * 1e6) stop('File limit reached.');
}

async function finish() {
  if (state.phase !== 'saving') stop('Capture ended.');
  release();
  await writes;
  try {
    if (state.writeFailed || !state.bytes) {
      await file?.abort();
      failure ||= 'No media received.';
    } else await file.close();
  } catch (error) { failure = 'Could not finalize the file: ' + error.message; }
  await done(failure ? 'error' : 'done', failure ? failure + ' The file may be incomplete.'
    : [reason, 'Saved ' + state.name + '.'].filter(Boolean).join(' '));
}

// Start encoding first. Queue file creation ahead of the first chunk so disk
// latency and duplicate-name checks never delay the start of a take.
async function openFile() {
  try {
    const handle = await newTake(folder.handle,settings);
    state.name = handle.name;
    file = await handle.createWritable();
    state.info += ' · ' + handle.name;
    if (state.phase === 'live') phase('live',state.info);
  } catch (error) {
    state.writeFailed = true;
    state.diskError = 'Could not open the recording file: ' + error.message;
    stop('',state.diskError);
  }
}

function update() {
  if (state.phase === 'waiting') {
    const seconds = Math.ceil((countdown - performance.now())/1000);
    if (seconds > 0) {
      state.message = 'Recording starts in ' + seconds + ' seconds.';
      publish();
      return;
    }
    try {
      recorder.start(1000);
      started = performance.now();
      phase('live',state.info);
      writes = openFile();
    } catch (error) { stop('',error.message); }
  } else if (settings.minutes && now() >= settings.minutes * 60000) stop('Time limit reached.');
  else publish();
}

function pause() {
  if (state.phase === 'live' && recorder.state === 'recording') {
    recorder.pause();
    elapsed = now();
    started = null;
    clearInterval(timer);
    phase('paused','Paused. Resume or save the recording.');
  } else if (state.phase === 'paused' && recorder.state === 'paused') {
    recorder.resume();
    started = performance.now();
    timer = setInterval(update,1000);
    phase('live',state.info);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.to !== 'engine') return;
  if (msg.command === 'start') {
    if (state) { reply({error:'A recording is already in progress.'}); return; }
    start(msg.config,reply);
    return true;
  }
  if (state) {
    if (msg.command === 'stop') stop();
    if (msg.command === 'pause') pause();
    if (msg.command === 'marker' && ['live','paused'].includes(state.phase)) {
      state.marks.push(clock(now()));
      publish();
    }
    if (msg.command === 'gain' && Object.hasOwn(gains,msg.id)) {
      gains[msg.id].gain.setTargetAtTime(msg.value/100,context.currentTime,0.015);
      settings[msg.id] = msg.value;
    }
  }
  reply(state || {});
});

async function withTimeout(promise) {
  let timeout;
  try {
    return await Promise.race([promise,new Promise((_,reject) => {
      timeout = setTimeout(() => reject(new Error('Source timed out.')),8000);
    })]);
  } finally { clearTimeout(timeout); }
}

async function capture(constraints) {
  const request = navigator.mediaDevices.getUserMedia(constraints);
  const stream = await withTimeout(request);
  streams.push(stream);
  return stream;
}

function level(id,source,destination) {
  const gain = gains[id] = context.createGain();
  gain.gain.value = settings[id]/100;
  source.connect(gain).connect(destination);
}

async function start(config,reply) {
  settings = config;
  state = {settings,bytes:0,marks:[]};
  phase('connecting','Connecting to the tab…');
  try {
    folder = await destination();
    if (!folder || config.folderId !== folder.id ||
        await folder.handle.queryPermission({mode:'readwrite'}) !== 'granted')
      throw new Error('Check your recording folder and allow write access.');
    if (config.mic && (await navigator.permissions.query({name:'microphone'})).state !== 'granted')
      throw new Error('Enable microphone access before recording.');
    const {mode,height,fps,rate,sound,mic,mime,delay} = config;
    const tabAudio = mode !== 'video', video = mode !== 'audio';
    const id = await worker('capture',{tab:config.tab});
    const source = {chromeMediaSource:'tab',chromeMediaSourceId:id};
    const tab = await capture({
      audio:tabAudio && {mandatory:source},
      video:video && {mandatory:{...source,maxWidth:Math.round(height*16/9),maxHeight:height,maxFrameRate:fps}}
    });
    const output = new MediaStream(tab.getVideoTracks());
    if (mic || tabAudio) {
      context = new AudioContext();
      await withTimeout(context.resume());
      const mix = context.createMediaStreamDestination();
      if (tabAudio) {
        const input = context.createMediaStreamSource(tab);
        level('monitor',input,context.destination);
        level('tabGain',input,mix);
      }
      if (mic) level('micGain',context.createMediaStreamSource(await capture({audio:true})),mix);
      output.addTrack(mix.stream.getAudioTracks()[0]);
    }
    recorder = new MediaRecorder(output,{
      mimeType:mime,...(video && {videoBitsPerSecond:rate*1e6}),
      ...((mic || tabAudio) && {audioBitsPerSecond:sound*1000})
    });
    recorder.ondataavailable = write;
    recorder.onerror = event => stop('',event.error?.message || 'Encoder error.');
    recorder.onstop = finish;
    for (const track of streams.flatMap(stream => stream.getTracks())) {
      if (track.readyState === 'ended') throw new Error('Source disconnected.');
      track.onended = () => stop('Source disconnected.',state.phase === 'waiting' ? 'Source disconnected before recording.' : '');
    }
    const info = tab.getVideoTracks()[0]?.getSettings();
    state.info = info ? info.width + '×' + info.height : 'Audio only';
    countdown = performance.now() + delay*1000;
    phase('waiting','Getting ready…');
    timer = setInterval(update,1000);
    update();
    reply({error:failure});
  } catch (error) {
    await file?.abort().catch(console.error);
    const message = error.message + ' Reopen Tab Tape on the source tab and try again.';

    reply({error:message});
    await done('error',message);
  }
};

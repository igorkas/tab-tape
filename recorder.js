import {destination,setup} from './start.js';
import {command,clock,formats,worker} from './shared.js';

const $ = id => document.getElementById(id);
const popup = !location.search;
const params = new URLSearchParams(location.search);
document.body.classList.toggle('popup',popup);
const current = popup ? (await chrome.tabs.query({active:true,currentWindow:true}))[0] :
  {id:Number(params.get('tab')),title:params.get('title')};
const source = {tab:current.id,title:current.title || 'Recording'};
const presets = {eco:[720,15,2],balanced:[1080,30,5],high:[1440,30,10],ultra:[2160,30,20]};
const levels = ['monitor','tabGain','micGain'];
const keys = ['mode','profile','mic','format','codec','height','fps','rate','sound','delay','minutes','limit','pattern',...levels];
const numeric = ['height','fps','rate','sound','delay','minutes','limit',...levels];
const defaults = {mode:'both',profile:'balanced',mic:false,format:'webm',codec:'auto',height:1080,
  fps:30,rate:5,sound:128,delay:0,minutes:'',limit:'',pattern:'{title} {date} {time}',monitor:100,tabGain:100,micGain:100};
let active, previous, marks = [];

let folder, writable = false, micPermission, busy = false;
const setupEvents = new BroadcastChannel('tab-tape-setup');

function readiness() {
  const micNeeded = $('mic').checked && micPermission?.state !== 'granted';
  const folderNeeded = folder && !writable;
  $('destination').hidden = !!active;
  $('folderName').textContent = folder ? 'Save to  /  ' + folder.handle.name : 'Choose save folder';
  $('folder').title = folder ? 'Change recording folder' : 'Choose recording folder';
  $('forget').hidden = !folder;
  $('access').hidden = !folderNeeded && !micNeeded;
  $('access').textContent = folderNeeded ? 'Allow access' : 'Enable mic';
  $('start').disabled = busy || !writable || micNeeded;
  if (!active) {
    $('state').textContent = busy ? 'Starting' : !writable || micNeeded ? 'Setup' : 'Ready';
    $('start').textContent = Number($('delay').value) ? 'Record in ' + $('delay').value + ' s' : 'Record';
  }
}

async function checkAccess() {
  try {
    folder = await destination();
    writable = !!folder && await folder.handle.queryPermission({mode:'readwrite'}) === 'granted';
    micPermission ??= await navigator.permissions.query({name:'microphone'});
    micPermission.onchange = readiness;
  } catch (error) {
    writable = false;
    message(error.message,true);
  }
  readiness();
}

async function configure(kind) {
  try {
    if (popup) {
      await openController('choose.html',440,260,'?kind='+kind);
      return;
    }
    await setup(kind,folder?.handle);
    setupEvents.postMessage('changed');
    await checkAccess();
    message('');
  } catch (error) {
    if (error.name !== 'AbortError') message(error.message,true);
  }
}
$('folder').onclick = () => configure('folder');
$('access').onclick = () => configure(folder && !writable ? 'renew' : 'mic');
$('forget').onclick = async () => {
  await destination(null);
  setupEvents.postMessage('changed');
  await checkAccess();
};
setupEvents.onmessage = checkAccess;
window.addEventListener('focus',checkAccess);

function showLevel(id) {
  const input = $(id);
  input.style.setProperty('--level', (input.value / (input.max || 100) * 100) + '%');
  input.nextElementSibling.value = input.value + '%';
}

function options(id, values, suffix) {
  for (const value of values) $(id).add(new Option(value + suffix,value));
}
options('height',[360,480,720,1080,1440,2160],'p');
options('fps',[5,10,15,24,25,30,50,60],' fps');
for (const id of ['sound','audioRate']) options(id,[48,64,96,128,160,192,256,320],' kbps');
options('delay',[0,3,5,10,15,30,60],' s');

function read() {
  return Object.fromEntries(keys.map(id => [id,id === 'mic' ? $(id).checked :
    numeric.includes(id) ? Number($(id).value) : $(id).value]));
}

function apply(config) {
  for (const id of keys) {
    if (id === 'mic') $(id).checked = config.mic;
    else $(id).value = ['minutes','limit'].includes(id) && !config[id] ? '' : config[id];
  }
  refresh(config.format);
}

function refresh(format = $('format').value) {
  const config = read();
  const audio = config.mode !== 'video', video = config.mode !== 'audio';
  const available = formats(config);
  $('format').replaceChildren(...Object.keys(available).map(ext => new Option(ext.toUpperCase(),ext)));
  if (available[format]) $('format').value = format;
  $('codecLabel').hidden = !video || $('format').value !== 'webm';
  $('profileLabel').hidden = !video;
  $('audioOnly').hidden = video;
  $('audioRate').value = config.sound;
  $('soundLabel').hidden = !video || (!audio && !config.mic);
  document.querySelectorAll('.video').forEach(el => el.hidden = !video);
  $('monitorLabel').hidden = $('tabLabel').hidden = !audio;
  $('mode').options[1].textContent = config.mic ? 'Video + mic only' : 'Video only';
  $('micLabel').hidden = !config.mic;
  $('audio').hidden = !audio && !config.mic;
  const mb = ((video ? config.rate : 0) + (audio || config.mic ? config.sound/1000 : 0))*7.5;
  $('estimate').textContent = [(video && config.fps+' fps'),(video && config.rate+' Mbps'),
    '≈ ' + Number(mb.toFixed(1)) + ' MB/min'].filter(Boolean).join('  ·  ');
  $('formatTag').textContent = $('format').value.toUpperCase();
  $('timerTag').textContent = [config.delay && config.delay+'s',config.minutes && config.minutes+'m',
    config.limit && config.limit+' MB'].filter(Boolean).join(' / ') || 'Off';
  readiness();
  for (const id of levels) showLevel(id);
}

apply({...defaults,...JSON.parse(localStorage.preferences || '{}')});
$('rate').required = true;
$('settings').onchange = event => {
  const id = event.target.id;
  if (id === 'profile' && presets[$(id).value]) {
    [$('height').value,$('fps').value,$('rate').value] = presets[$(id).value];
  }
  if (['height','fps','rate'].includes(id)) $('profile').value = 'custom';
  if (id === 'audioRate') $('sound').value = $('audioRate').value;
  refresh();
  if (!$('settings').querySelector(':invalid')) localStorage.preferences = JSON.stringify(read());
};
$('reset').onclick = () => { apply(defaults); localStorage.removeItem('preferences'); };
for (const id of levels) $(id).oninput = () => {
  const value = Number($(id).value);
  showLevel(id);
  if (active) command('gain',{id,value}).catch(() => {});
  localStorage.preferences = JSON.stringify({...JSON.parse(localStorage.preferences || '{}'),[id]:value});
};

function message(text,error=false) {
  $('status').textContent = text;
  $('status').classList.toggle('error',error);
}

function render(state = {}) {
  const {phase = 'ready',settings} = state;
  active = ['connecting','waiting','live','paused','saving'].includes(phase);
  const recording = ['live','paused'].includes(phase);
  if (active && previous !== settings.session) {
    apply(settings);
    previous = settings.session;
  }
  if (!active && previous) {
    previous = null;
    apply({...defaults,...JSON.parse(localStorage.preferences || '{}')});
  }
  document.body.dataset.phase = phase;
  $('state').textContent = {ready:'Ready',connecting:'Connecting',waiting:'Countdown',live:'Recording',
    paused:'Paused',saving:'Saving',done:'Ready',error:'Check file'}[phase];
  $('source').textContent = $('source').title = active ? settings.title : source.title;
  if (active && popup) $('detach').onclick = () => openController('recorder.html',470,685,'?'+new URLSearchParams({tab:settings.tab,title:settings.title}));
  else if (popup) $('detach').onclick = () => openController('recorder.html',470,685,'?'+new URLSearchParams(source));
  readiness();
  $('clock').textContent = clock(state.ms || 0);
  $('size').textContent = ((state.bytes || 0)/1e6).toFixed(1) + ' MB';
  if (state.settings && active) {
    for (const id of levels) {
      if (document.activeElement !== $(id)) {
        $(id).value = settings[id];
        showLevel(id);
      }
    }
  }
  $('settings').hidden = $('start').hidden = active;
  $('pause').hidden = $('marker').hidden = !recording;
  $('pause').textContent = phase === 'paused' ? 'Resume' : 'Pause';
  $('stop').hidden = !recording && phase !== 'waiting';
  $('stop').textContent = phase === 'waiting' ? 'Cancel countdown' : 'Stop & save';
  if (active && settings.mic && state.phase === 'paused') {
    message('Paused. The microphone stays connected until you stop.');
  } else if (state.message) message(state.message,phase === 'error');
  if (marks.length !== state.marks?.length || marks.at(-1) !== state.marks?.at(-1)) {
    marks = state.marks || [];
    $('marks').hidden = !marks.length;
    $('count').textContent = marks.length + (marks.length === 1 ? ' marker' : ' markers');
    $('list').replaceChildren(...marks.map((time,i) => {
      const li = document.createElement('li');
      li.textContent = time + '   Marker ' + (i+1);
      return li;
    }));
    $('list').scrollTop = $('list').scrollHeight;
  }
}

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(marks.map((time,i) => time + ' Marker ' + (i+1)).join('\n'));
    $('copy').textContent = 'Copied';
    setTimeout(() => { $('copy').textContent = 'Copy timestamps'; },1500);
  } catch { message('Select the timestamps and copy them manually.',true); }
};

async function openController(page, width, height, query = '') {
  const url = chrome.runtime.getURL(page);
  const existing = (await chrome.runtime.getContexts({contextTypes:['TAB']}))
    .find(ctx => ctx.documentUrl?.startsWith(url) && (page !== 'recorder.html' || ctx.documentUrl.includes('?')));
  if (existing) {
    if (page === 'choose.html' || !active) {
      // Navigate through a new query so Chrome reloads the controller for a new source.
      await chrome.tabs.update(existing.tabId,{url:url+query});
    }
    await chrome.windows.update(existing.windowId,{focused:true});
  }
  else await chrome.windows.create({url:url+query,width,height,type:'popup'});
  if (popup) window.close();
}

if (!popup) {
  $('detach').textContent = 'Close window';
  $('detach').title = 'Continue from the toolbar icon. Recording stays active.';
  $('detach').onclick = () => window.close();
}

$('start').onclick = async () => {
  for (const el of document.querySelectorAll('#settings input')) {
    if (!el.closest('[hidden]') && !el.checkValidity()) {
      el.closest('details').open = true;
      el.reportValidity();
      return;
    }
  }
  const config = read();
  const mime = formats(config)[config.format];
  if (!mime) return message('This format is unavailable. Choose another codec.',true);
  const session = crypto.randomUUID();
  const request = {...source,...config,ext:config.format,mime,session};
  localStorage.preferences = JSON.stringify(config);
  busy = true;
  readiness();
  try {
    await worker('start',{config:{...request,folderId:folder.id}});
  } catch (error) {
    message(error.message,true);
    await checkAccess();
  } finally {
    busy = false;
    readiness();
  }
};
for (const id of ['pause','stop','marker']) $(id).onclick = () => command(id).catch(() => sync());
document.onkeydown = event => {
  if (!active || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
    event.target.matches('input,select,textarea') || (event.code === 'Space' && event.target.matches('button'))) return;
  const button = $(({Space:'pause',KeyM:'marker',KeyS:'stop'})[event.code]);
  if (button && !button.hidden) {event.preventDefault(); button.click();}
};
const updates = new BroadcastChannel('tab-tape-updates');
updates.onmessage = ({data}) => render(data);
async function sync() {
  const live = await command('ping').catch(() => null);
  render(live?.phase ? live : JSON.parse(localStorage.last || '{}'));
}
await Promise.all([sync(),checkAccess()]);

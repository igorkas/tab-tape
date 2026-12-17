// Run with node --test on Node 22+. No browser, devices or files required.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clock,filename,formats} from '../shared.js';

test('elapsed time and local file names', () => {
  assert.equal(clock(360005000),'100:00:05');
  assert.equal(filename({title:'A/B: Demo',pattern:'{title} {date} {time}',ext:'webm'},
    new Date(2026,0,2,3,4,5)), 'A B Demo 2026-01-02 03.04.05.webm');
});

test('audio only and silent video omit unused codecs', () => {
  globalThis.MediaRecorder = {isTypeSupported:()=>true};
  assert.equal(formats({mode:'audio',codec:'auto'}).webm,'audio/webm;codecs=opus');
  assert.equal(formats({mode:'video',codec:'VP9'}).webm,'video/webm;codecs=vp9');
});

async function scenario(name, fail=false) {
  let listener, instance, last, ended;
  const events = [];
  const closed = new Promise(resolve => { ended = resolve; });

  globalThis.BroadcastChannel = class {

    postMessage(data) { if (data.phase) last = structuredClone(data); }
  };
  globalThis.chrome = {runtime:{
    onMessage:{addListener(fn){listener = fn;}},
    async sendMessage({action}) {
      if (action === 'release') ended();
      return {value:'test'};
    }
  }};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{}});
  const track = {getSettings:()=>({width:1280,height:720}),stop(){}};
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
    getUserMedia: async()=>({getVideoTracks:()=>[track],getTracks:()=>[track]})
  }});
  globalThis.MediaStream = class {};
  globalThis.MediaRecorder = class {
    constructor(){instance = this;}
    start(){this.state='recording';}
    pause(){this.state='paused';}
    resume(){this.state='recording';}
    stop(){this.state='inactive';queueMicrotask(()=>this.onstop());}
  };
  const handle = {name:'test.webm',createWritable:async()=>({
    async write(chunk) {
      if (fail) throw new Error('disk full');
      await new Promise(resolve=>setTimeout(resolve,2));
      events.push(chunk.id);
    },
    async close(){events.push('close');},
    async abort(){events.push('abort');}
  })};
  const folder = {id:'folder',handle:{
    queryPermission: async()=>name==='expired' ? 'prompt' : 'granted',
    async getFileHandle(file, options) {
      if (!options?.create) throw new DOMException('Missing','NotFoundError');
      return handle;
    }
  }};
  globalThis.indexedDB = {open() {
    const request = {result:{
      close(){},
      transaction(){
        const tx = {objectStore:()=>({get:()=>({result:folder})})};
        queueMicrotask(()=>tx.oncomplete());
        return tx;
      }
    }};
    queueMicrotask(()=>request.onsuccess());
    return request;
  }};
  await import('../engine.js?'+name);
  const config = {folderId:'folder',title:'test',pattern:'test',ext:'webm',mode:'video',delay:name==='cancel'?10:0};
  await new Promise(resolve=>listener({to:'engine',command:'start',config},{},resolve));
  if (name==='expired') { await closed; return {last,events}; }
  const send = command => listener({to:'engine',command},{},()=>{});
  if(name!=='cancel'){
    send('pause');
    assert.equal(last.phase,'paused');
    send('marker');
    send('pause');
    assert.equal(last.phase,'live');
    for (const id of [1,2]) instance.ondataavailable({data:{size:20,id}});
  }
  send('stop');
  await closed;
  return {last,events};
}

test('finalization drains writes in order and keeps markers',async()=>{
  const {last,events} = await scenario('ordered');
  assert.deepEqual(events,[1,2,'close']);
  assert.equal(last.phase,'done');
  assert.equal(last.marks.length,1);
});

test('late write failure cannot report a successful save',async()=>{
  const {last,events} = await scenario('disk',true);
  assert.deepEqual(events,['abort']);
  assert.equal(last.phase,'error');
  assert.match(last.message,/disk full/);
});

test('canceling the countdown creates no file',async()=>{
  const {last,events} = await scenario('cancel');
  assert.deepEqual(events,[]);
  assert.equal(last.bytes,0);
});

test('expired permission blocks capture without prompting',async()=>{
  const {last,events} = await scenario('expired');
  assert.equal(last.phase,'error');
  assert.match(last.message,/folder/);
  assert.deepEqual(events,[]);
});

test('repeated names preserve earlier takes', async()=>{
  const {newTake} = await import('../start.js');
  const folder = {async getFileHandle(name,options) {
    if (options?.create) {
      assert.equal(name,'Demo (2).webm');
      return {name};
    }
    if (name==='Demo (2).webm') throw new DOMException('Missing','NotFoundError');
    return {name};
  }};
  assert.equal((await newTake(folder,{title:'Demo',pattern:'{title}',ext:'webm'})).name,'Demo (2).webm');
});

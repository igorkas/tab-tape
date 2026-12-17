import {filename} from './shared.js';

// IndexedDB can retain a directory handle without retaining a permission grant.
export async function destination(value) {
  const db = await new Promise((resolve,reject) => {
    const open = indexedDB.open('tab-tape',1);
    open.onupgradeneeded = () => open.result.createObjectStore('settings');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction('settings',value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('settings');
      const request = value === undefined ? store.get('folder') :
        value === null ? store.delete('folder') : store.put(value,'folder');
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export async function setup(kind, folder) {
  if (kind === 'mic') {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    stream.getTracks().forEach(track => track.stop());
  } else if (kind === 'renew') {
    if (await folder.requestPermission({mode:'readwrite'}) !== 'granted')
      throw new Error('Allow folder access or choose another folder.');
  } else {
    const handle = await showDirectoryPicker({mode:'readwrite',id:'recordings'});
    await destination({handle,id:crypto.randomUUID()});
  }
}

export async function newTake(folder,config) {
  const name = filename(config);
  const base = name.slice(0,-config.ext.length-1);
  for (let i=0; i<10000; i++) {
    const candidate = i ? base + ' (' + i + ').' + config.ext : name;
    try {
      await folder.getFileHandle(candidate);
    } catch (error) {
      if (error.name === 'TypeMismatchError') continue; // A directory has this name.
      if (error.name !== 'NotFoundError') throw error;
      return folder.getFileHandle(candidate,{create:true});
    }
  }
  throw new Error('Choose a different file name pattern.');
}

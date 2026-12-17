export const worker = async (action, extra = {}) => {
  const response = await chrome.runtime.sendMessage({to:'worker',action,...extra});
  if (response.error) throw new Error(response.error);
  return response.value;
};

export const command = (command, extra = {}) =>
  chrome.runtime.sendMessage({to:'engine', command, ...extra});

export const pad = n => String(n).padStart(2,'0');
export function clock(ms) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(pad).join(':');
}

export function filename({title, pattern, ext}, now = new Date()) {
  const date = [now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join('-');
  const time = [now.getHours(),now.getMinutes(),now.getSeconds()].map(pad).join('.');
  const values = {title:[...title].slice(0,55).join(''), date, time};
  const name = pattern.replace(/\{(title|date|time)\}/g, (_,key) => values[key])
    .replace(/[^\p{L}\p{N} ._-]+/gu,' ').replace(/\s+/g,' ').trim().replace(/^\.+|[. ]+$/g,'');
  return (name || 'Recording ' + date + ' ' + time) + '.' + ext;
}

export function formats({mode, mic, codec}) {
  const audio = mode !== 'video' || mic;
  const video = mode !== 'audio';
  const kind = video ? 'video' : 'audio';
  const candidates = {};
  for (const [ext, v, a] of [['webm',codec === 'auto' ? 'vp8' : codec.toLowerCase(),'opus'],
    [video ? 'mp4' : 'm4a','avc1.42001E','mp4a.40.2']]) {
    const container = kind + '/' + (ext === 'webm' ? 'webm' : 'mp4');
    const mime = container + ';codecs=' + [video && v,audio && a].filter(Boolean).join(',');
    if (MediaRecorder.isTypeSupported(mime)) candidates[ext] = mime;
    else if (ext === 'webm' && codec === 'auto' && MediaRecorder.isTypeSupported(container))
      candidates[ext] = container;
  }
  return candidates;
}

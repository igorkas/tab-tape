const offscreenUrl = chrome.runtime.getURL('engine.html');
let creating;
async function ensureEngine() {
  if (creating) return creating;
  if ((await chrome.runtime.getContexts({documentUrls:[offscreenUrl]})).length) return;
  creating ??= chrome.offscreen.createDocument({
    url:'engine.html', reasons:['USER_MEDIA'],
    justification:'Keep the selected tab recording to disk when the toolbar popup closes.'
  }).finally(() => { creating = null; });
  return creating;
}

const badges = { live:'REC', paused:'Ⅱ', waiting:'…', saving:'…', error:'!' };
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.to !== 'worker') return;
  (async () => {
    // Finish dispatch even if the user dismisses the popup immediately.
    if (msg.action === 'start') {
      await ensureEngine();
      const result = await chrome.runtime.sendMessage({to:'engine',command:'start',config:msg.config});
      if (result.error) throw new Error(result.error);
    }
    if (msg.action === 'capture' && sender.url === offscreenUrl)
      return chrome.tabCapture.getMediaStreamId({targetTabId:msg.tab});
    if (msg.action === 'badge' && sender.url === offscreenUrl) {
      await chrome.action.setBadgeBackgroundColor({color:msg.phase === 'paused' ? '#965900' : '#bc2631'});
      await chrome.action.setBadgeText({text:badges[msg.phase] || ''});
    }
    if (msg.action === 'release' && sender.url === offscreenUrl)
      await chrome.offscreen.closeDocument();
  })().then(value => reply({value}), error => reply({error:error.message}));
  return true;
});

chrome.commands.onCommand.addListener(command => {
  chrome.runtime.sendMessage({to:'engine',command}).catch(() => {});
});

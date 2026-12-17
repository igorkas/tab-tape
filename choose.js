import {setup,destination} from './start.js';

const kind = new URLSearchParams(location.search).get('kind');
const button = document.querySelector('button');
const status = document.querySelector('#status');
const folder = kind === 'renew' ? (await destination())?.handle : null;
document.querySelector('#explain').textContent = kind === 'mic'
  ? 'Allow microphone access before recording. Setup stops the microphone immediately after checking it.'
  : 'Choose a dedicated folder for your recordings. Tab Tape needs write access to save a new file for each take.';
button.textContent = {folder:'Choose folder',renew:'Allow folder access',mic:'Enable microphone'}[kind];
button.disabled = false;
button.onclick = async () => {
  button.disabled = true;
  try {
    await setup(kind,folder);
    new BroadcastChannel('tab-tape-setup').postMessage('changed');
    button.textContent = 'Done';
    status.textContent = 'Open Tab Tape on the source tab when you’re ready to record.';
    button.onclick = () => window.close();
  } catch (error) {
    status.textContent = error.name === 'AbortError' ? 'Canceled. Try again or close this window.' : error.message;
  } finally { button.disabled = false; }
};

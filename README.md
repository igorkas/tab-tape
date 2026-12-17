# Tab Tape

Record a Chrome tab directly to a local folder with optional microphone narration, separate audio controls and a VHS-style counter. Recording continues when you close the popup.

## Install

1. Download and extract the [latest source ZIP](https://github.com/igorkas/tab-tape/archive/refs/heads/main.zip) or clone this repository.
2. In Chrome 116 or newer, open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Pin Tab Tape and open it on the tab you want to record.

## Record

- Select **Choose save folder** and grant write access to a dedicated recording folder. The toolbar opens a temporary setup window for permission prompts. **Pop out** handles setup directly. If you enable **Mic**, authorize it before starting.
- When the display says **Ready**, **Record** starts capture without a file prompt. A configured countdown is shown on the key. Each take uses your file name pattern and adds a number if the name is already in use.
- Click the folder name to change it. **File name & preferences → Forget folder** removes the saved folder reference without touching any recordings. Chrome may ask you to restore access during setup.
- Close either control surface freely. Click the toolbar icon from any tab to return to the one active recording. The badge shows recording, pause or an error. Stop and wait for the save confirmation before quitting Chrome, updating or reloading the extension.
- Use **Eco** for low-motion demos or **Audio only** for sound. **Monitor** changes local playback. **Tab audio** and **Mic audio** change the recording. A zero level silences that input. Pausing keeps the sources connected.
- **Mark** adds a timestamp. Copy timestamps before starting another take. They are separate from the media file.
- **Space**, **M** and **S** control pause, markers and saving inside the recorder when focus is outside editable controls. Assign browser shortcuts at `chrome://extensions/shortcuts`.
- Video dimensions and bitrates are targets or caps. Size and time limits are approximate. Keep the source window visible for reliable video. Protected content and Chrome internal pages may be unavailable.

Recordings go directly to the selected local folder, finalized on stop. Tab Tape keeps the folder reference, preferences and the most recent result (including filename on success and any markers) in local extension storage. It has no network service, content scripts, runtime dependencies or background polling when idle.

Run `node --test` with Node 22.13+ to check the recorder lifecycle and format helpers.

## License

[MIT](LICENSE)

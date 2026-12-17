# Tab Tape

**A lightweight, VHS-inspired recorder for Chrome tabs.** Capture a walkthrough with your own narration, save a live session, or grab just the audio. Pick a folder once, then press **Record** when the moment arrives. Tab Tape writes straight to disk and keeps recording even after you close the controls.

[**Download Tab Tape v1.0.0 for Chrome**](https://github.com/igorkas/tab-tape/releases/download/v1.0.0/tab-tape-v1.0.0.zip) · [Installation](#install) · [Release notes](https://github.com/igorkas/tab-tape/releases/tag/v1.0.0)

<p align="center">
  <img src="docs/tab-tape.png" width="440" alt="Tab Tape’s pop-out recorder with a mint time counter, save folder, red Record key, quality presets and audio mixer">
</p>

## Features

- **Capture one tab.** Record video with tab sound, silent video, or audio only. Add your microphone to narrate a demo.
- **Mix as you go.** Adjust tab and microphone levels in the recording. Turn down the monitor to listen quietly without changing the saved audio.
- **Choose your quality.** Start with Eco at 720p or go up to 4K. Fine-tune frame rate, codec and bitrate, and see an estimated file size per minute. WebM is the default. MP4 and M4A appear where supported.
- **Keep the controls handy.** Use the toolbar popup or pop it out into a separate window. A badge shows recording and pause status while the controls are closed.
- **Mark the good parts.** Pause, resume and drop timestamp markers as you record. Copy the timestamps into your edit notes before the next take.
- **Set a countdown or a stopping point.** Start after a delay or stop automatically at a duration or approximate file size.
- **Organize repeat takes.** Build filenames from the tab title, date and time. If a name already exists, Tab Tape adds a number.

## Install

1. [Download the extension ZIP](https://github.com/igorkas/tab-tape/releases/download/v1.0.0/tab-tape-v1.0.0.zip) and extract it to a folder you plan to keep.
2. In Chrome 116 or newer, open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Pin Tab Tape from Chrome’s Extensions menu.

## Your first recording

1. Open the tab you want to capture and click the Tab Tape icon.
2. Select **Choose save folder** and grant write access to a dedicated folder. If you want narration, turn on **Mic** and allow microphone access.
3. When the counter says **Ready**, press **Record**. Unless you set a countdown, recording starts without another file prompt.
4. Click **Stop & save** and wait for confirmation before quitting Chrome or reloading the extension.

You can reopen the controls from any tab. To change destinations, click the folder name. **File name & preferences → Forget folder** clears the saved reference and leaves your recordings in place.

### Shortcuts

| Key | Action |
| --- | --- |
| `Alt + Shift + R` | Open Tab Tape (Option + Shift + R on Mac) |
| `Space` | Pause or resume |
| `M` | Add a timestamp |
| `S` | Stop and save |

The single-key shortcuts work inside the recorder when focus is outside form controls. Assign browser-wide shortcuts at `chrome://extensions/shortcuts`.

## Privacy and performance

Recordings stay on your computer. Tab Tape uses Chrome’s built-in recording APIs, writes media in chunks and does no background polling while idle. It has no analytics, network service or runtime dependencies. Preferences, the folder reference and the latest recording summary with markers are stored locally.

Use **Eco** for low-motion demos or **Audio only** when you don’t need video. Keep the source window visible for reliable video. Actual resolution and frame rate depend on the source and device. Protected content and Chrome internal pages may be unavailable.

## Development

Load the repository root as an unpacked extension. No build step is required. Run `node --test` with Node 22.13+ to check recording, file naming and permission handling.

## License

[MIT](LICENSE)

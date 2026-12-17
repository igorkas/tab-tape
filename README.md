# Tab Tape

Tab Tape records a single Chrome tab and saves it to a folder on your computer. You pick the folder ahead of time, so when you hit **Record**, you won’t have a Save dialog in the way.

[Download Tab Tape v1.0.0](https://github.com/igorkas/tab-tape/releases/download/v1.0.0/tab-tape-v1.0.0.zip) · [Release notes](https://github.com/igorkas/tab-tape/releases/tag/v1.0.0)

<p align="center">
  <img src="docs/tab-tape.png" width="440" alt="Tab Tape’s pop-out recorder with the save folder, recording settings and audio mixer">
</p>

## Install

You’ll need Chrome 116 or newer.

1. Unzip the [download](https://github.com/igorkas/tab-tape/releases/download/v1.0.0/tab-tape-v1.0.0.zip) somewhere you’ll keep it. Chrome runs the extension from that folder.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Pin Tab Tape from Chrome’s Extensions menu.

## Recording a tab

Open the tab you want to record, click the Tab Tape icon, then click **Choose save folder**. Give Tab Tape write access to a folder for your recordings. If you want to talk over the recording, turn on **Mic** and allow microphone access.

Once the display says **Ready**, press **Record**. You can close the popup or switch tabs. Tab Tape keeps recording the original tab. Click the icon again to get the controls back, or use **Pop out** to keep them in a separate window.

Click **Stop & save** when you’re done. Wait for the save confirmation before quitting Chrome or reloading the extension.

## Features

- Record video with or without sound, or save just the audio.
- Adjust the tab and microphone levels separately. **Monitor** controls what you hear. You can turn it all the way down and still record the tab at full volume.
- Pick a preset from 720p to 4K, or set the frame rate, bitrate and codec yourself. The recorder estimates how much disk space a minute will take.
- Save as WebM by default, or choose MP4 or M4A if your browser supports it.
- Set a countdown or stop automatically after a given time or file size. Both stop limits are approximate.
- Pause and resume during a take. Press **Mark** to note a timestamp, then copy the list before starting another recording.
- Customize filenames with `{title}`, `{date}` and `{time}`. If `Demo.webm` already exists, the next take becomes `Demo (1).webm`.

For slides or a code walkthrough, **Eco** caps video at 720p and 15 fps. Keep the source window visible for reliable video. Chrome restricts capture on some internal pages and protected content.

## Shortcuts

Open Tab Tape with `Alt + Shift + R` (`Option + Shift + R` on Mac).

| In the recorder | Action |
| --- | --- |
| `Space` | Pause or resume |
| `M` | Add a timestamp |
| `S` | Stop and save |

These keys work when the recorder has focus and you’re outside the form controls. To use shortcuts while you’re on the tab you’re recording, assign them at `chrome://extensions/shortcuts`.

## What stays on disk

Tab Tape writes the recording to disk in chunks as it runs. It doesn’t upload anything or collect analytics.

Chrome stores your settings, a reference to the save folder and a summary of the last take, including its filename and markers. Click the folder name to change where recordings go. **Forget folder** under **File name & preferences** clears the reference and leaves the files alone.

## Development

Load the repository root as an unpacked extension. There’s no build step. Run `node --test` with Node 22.13 or newer.

## License

[MIT](LICENSE)

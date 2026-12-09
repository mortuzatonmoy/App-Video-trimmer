# Easy Cut

A private, visual timeline video cutter for **mortuzatonmoy**. Split clips, select unwanted parts and ripple delete them, then export one MP4. The interaction is inspired by desktop timeline editors, with a focused single-video workflow.

**[Open Easy Cut](https://mortuzatonmoy.github.io/easy-video-cutter/)**

## ব্যবহার

1. **Choose a video** দিয়ে ভিডিও নিন, অথবা টেনে এনে ছাড়ুন।
2. Timeline-এর ruler-এ ক্লিক বা drag করে playhead বসান। **Split** চাপুন। বাদ দেওয়ার অংশের দুই পাশে এভাবে split করুন।
3. সরাসরি অপ্রয়োজনীয় clip-এ ক্লিক করুন, তারপর **Delete** চাপুন। খালি জায়গা নিজে থেকে বন্ধ হয়ে বাকি clip জোড়া লাগবে।
4. Play দিয়ে edited sequence দেখুন, তারপর **Save video** চাপুন।

**More options** খুলে **Razor** tool বেছে timeline-এর clip-এ সরাসরি ক্লিক করেও split করতে পারবেন। শুরুর বা শেষের অংশ সরাতে একবার split করে অপ্রয়োজনীয় পাশটি delete করুন। ভুল হলে **Undo / Redo** আছে। Zoom বাড়িয়ে ছোট অংশ কাটতে পারবেন।

Mobile layout uses a single video track, large touch controls and a seek slider. Tap a clip to select it; use Split, Delete and Undo without a keyboard. More options holds zoom, Razor, exact time and clip details. Closing it returns to selection mode. Audio stays linked even though its separate track is hidden.

### Shortcuts

| Key | Action |
| --- | --- |
| `V` | Select tool |
| `C` | Razor tool — click a clip to split |
| `Ctrl/Cmd + K` or `Ctrl/Cmd + B` | Split at playhead |
| `Delete` / `Backspace` | Delete selected clip and close the gap |
| `Space` | Play / pause the edited sequence |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` | Redo |
| Left / right arrow | Move playhead 0.1 seconds (Shift: 1 second) |

Shortcuts do not intercept typing in input fields. The Playhead field accepts seconds in the **edited sequence**. The inspector shows timestamps in the **original source**. Audio remains linked to video; the A1 strip represents source audio if present, not a waveform. Only one source video is edited at a time.

## Run locally

Requires Node.js 20.19+ or 22.12+ and pnpm (or npm).

```sh
pnpm install
pnpm dev
```

Open the localhost URL printed in the terminal. For a production build:

```sh
pnpm test
pnpm test:export
pnpm build
pnpm preview
```

With npm, use `npm install`, `npm run dev`, `npm test`, and `npm run build`.

## Deploy

Upload the entire `dist` directory after building to a static web host. Relative asset paths support a subdirectory such as `/easy-video-cutter/`. Serve through HTTP(S); opening `index.html` directly as a file will not work. No backend, API key or database is required.

The FFmpeg core is copied from the pinned npm package at build time and served with the app. There is no third-party CDN dependency at runtime. `dist` and the generated `public/ffmpeg` files are intentionally ignored by Git.

## Privacy and practical limits

- Video processing happens locally in your browser using [FFmpeg.wasm](https://ffmpegwasm.netlify.app/docs/getting-started/usage/). Videos are never uploaded. No analytics or external fonts.
- Input limit: 500 MB. Large files, long clips, high resolution and phones may exhaust browser memory. Short desktop clips work best. Edits are not persisted after closing or reloading.
- Input preview requires a codec supported by your browser. H.264 MP4 is the safest choice. A file extension alone does not guarantee support.
- Output is H.264 video and AAC audio in MP4, re-encoded at CRF 20. This is not lossless. The first audio track is retained; silent videos are supported. Subtitles and extra tracks are not included.
- Preview skips removed ranges using the browser player; export boundaries are handled by FFmpeg. Frame/audio packet rounding can introduce small timing differences.
- During export, keep the tab open. Cancel stops the worker and preserves the current cuts.

## Stack

Vanilla JavaScript, Vite, and the single-thread FFmpeg.wasm core. Range tests use Node's built-in test runner.

FFmpeg and its included codecs retain their upstream licenses; see [FFmpeg.wasm licensing](https://github.com/ffmpegwasm/ffmpeg.wasm#license).

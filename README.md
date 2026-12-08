# Easy Cut

A small, private video cutter for **mortuzatonmoy**. Remove unwanted footage at the beginning, middle or end, and download the remaining parts as one MP4.

## ব্যবহার

1. **Choose a video** দিয়ে ভিডিও নিন, অথবা টেনে এনে ছাড়ুন।
2. **FROM / TO**-তে বাদ দেওয়ার অংশের সময় দিন (সেকেন্ডে)। স্লাইডার বা **Set start/end here**-ও ব্যবহার করতে পারেন।
3. **Remove selected part** চাপুন। প্রয়োজন হলে আরও অংশ বাদ দিন।
4. **Preview your cut** দিয়ে দেখুন, তারপর **Save video** চাপুন।

শুরুর বা শেষের অংশ সরাতে ভিডিওর নির্দিষ্ট জায়গায় গিয়ে **Trim before/after playhead** ব্যবহার করুন। ভুল হলে **Undo**, অথবা removed part-এর পাশে **×** চাপুন।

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


import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const source = fileURLToPath(new URL('../node_modules/@ffmpeg/core/dist/esm/', import.meta.url));
const target = fileURLToPath(new URL('../public/ffmpeg/', import.meta.url));
await mkdir(target, { recursive: true });
for (const name of ['ffmpeg-core.js', 'ffmpeg-core.wasm']) await copyFile(source + name, target + name);

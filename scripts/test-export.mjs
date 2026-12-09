// Integration test: run the same pinned WASM core and export arguments as the UI.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import createCore from '../node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js';
import { encodeSegmentArgs,joinArgs } from '../src/export-args.js';
import { splitAt,rippleDelete,exportSegments } from '../src/timeline.js';
// The browser core expects a worker location even when its bytes are provided.
globalThis.self={location:{href:import.meta.url}};
const core=await createCore({wasmBinary:await fs.readFile(new URL('../node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm',import.meta.url))});
let logs=[];
core.setLogger(({message})=>logs.push(message));
function run(args){logs=[];core.exec(...args);const result=core.ret;core.reset();assert.equal(result,0,logs.join('\n'));return logs.join('\n');}
run(['-f','lavfi','-i','testsrc=size=160x90:rate=30:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-c:a','aac','-y','input.mp4']);
let clips=[{id:'original',start:0,end:10}];
for(const time of [1,3,5,8])clips=splitAt(clips,time,'split-'+time);
for(const start of [0,3,8])clips=rippleDelete(clips,clips.find(c=>c.start===start).id).clips;
const kept=exportSegments(clips);
for(let i=0;i<kept.length;i++)run(encodeSegmentArgs('input.mp4',`part-${i}.mp4`,...kept[i]));
core.FS.writeFile('parts.txt',new TextEncoder().encode(kept.map((_,i)=>`file 'part-${i}.mp4'`).join('\n')));
run(joinArgs);
logs=[];core.ffprobe('-v','error','-show_format','-show_streams','-of','json','-o','probe.json','output.mp4');core.reset();
const probe=JSON.parse(new TextDecoder().decode(core.FS.readFile('probe.json')));
assert.ok(Math.abs(Number(probe.format.duration)-5)<.15,'Expected five seconds of remaining footage');
assert.ok(probe.streams.some(s=>s.codec_name==='h264'));
assert.ok(probe.streams.some(s=>s.codec_name==='aac'));
run(['-i','output.mp4','-f','null','-']);
console.log(`PASS: start + middle + end cuts; ${probe.format.duration}s; H.264 + AAC; full decode.`);
run(['-i','input.mp4','-an','-c:v','copy','-y','silent.mp4']);
run(encodeSegmentArgs('silent.mp4','silent-cut.mp4',1,2));
run(['-i','silent-cut.mp4','-f','null','-']);
console.log('PASS: silent input exports and decodes without an audio stream.');

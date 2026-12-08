import './style.css';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { normalizeCuts,keepSegments,totalDuration,formatTime } from './cuts.js';
import { encodeSegmentArgs, joinArgs } from './export-args.js';
const $ = id => document.getElementById(id);
const video = $('video');
let file, sourceURL, outputURL, duration=0, cuts=[], history=[], previewing=false, busy=false, engine, cancelled=false;
let loadVersion=0;
function message(text,error=false){ $('status').textContent=text; $('status').classList.toggle('error',error); }
function invalidateOutput(){ if(outputURL) URL.revokeObjectURL(outputURL); outputURL=null; $('download').hidden=true; $('download').removeAttribute('href'); }
function updateSelection(source){
  if(!duration) return;
  if(source?.endsWith('-range')) $(source.replace('-range','')).value=$(source).value;
  let start=Math.max(0,Math.min(duration,Number($('start').value)||0));
  let end=Math.max(0,Math.min(duration,Number($('end').value)||0));
  $('start-range').value=start; $('end-range').value=end;
  const band=$('selection-band');
  band.style.display=end>start?'block':'none'; band.style.left=`${start/duration*100}%`;band.style.width=`${Math.max(0,end-start)/duration*100}%`;
  $('remove').disabled=busy||end-start<0.05;
}
function render(){
  const kept=keepSegments(cuts,duration), remaining=totalDuration(kept);
  $('cut-count').textContent=cuts.length; $('final-duration').textContent=duration?formatTime(remaining):'—';
  $('cuts').replaceChildren(); $('track-parts').replaceChildren();
  if(!cuts.length){ const p=document.createElement('p');p.className='empty-cuts';p.textContent='Nothing removed yet. Your best bits are waiting.';$('cuts').append(p); }
  cuts.forEach(([s,e],i)=>{
    const row=document.createElement('div'); row.className='cut-row';
    const text=document.createElement('span');text.textContent=`${formatTime(s)} — ${formatTime(e)}`;
    const restore=document.createElement('button');restore.textContent='×';restore.setAttribute('aria-label',`Restore removed part ${i+1}`);restore.disabled=busy;restore.onclick=()=>{remember();cuts.splice(i,1);changed();};
    row.append(text,restore);$('cuts').append(row);
    const block=document.createElement('div');block.className='cut-region';block.style.left=`${s/duration*100}%`;block.style.width=`${(e-s)/duration*100}%`;$('track-parts').append(block);
  });
  $('editing').disabled=!duration||busy; $('change').disabled=busy||!file; $('seek').disabled=!duration||busy;
  $('undo').disabled=!history.length||busy; $('export').disabled=!duration||remaining<0.1||busy;
  $('preview').disabled=!duration||remaining<0.1||busy;
  $('cancel').hidden=!busy; $('progress').hidden=!busy;
  updateSelection();
}
function remember(){history.push(cuts.map(x=>[...x]));if(history.length>100)history.shift();}
function changed(){ previewing=false;video.pause();$('preview').textContent='▶  Preview your cut';invalidateOutput();render();message('Cut updated. Preview it or save your video.'); }
function addCut(s,e){
  s=Math.max(0,Math.min(duration,s));e=Math.max(0,Math.min(duration,e));
  if(!Number.isFinite(s)||!Number.isFinite(e)||e-s<0.05){message('Choose an end time after the start time.',true);return;}
  const next=normalizeCuts([...cuts,[s,e]],duration);
  if(totalDuration(keepSegments(next,duration))<0.1){message('Keep at least 0.1 seconds of your video.',true);return;}
  remember();cuts=next;changed();
}
async function openFile(selected){
  if(!selected||busy)return;
  if(selected.size>500*1024*1024){message('Please choose a video smaller than 500 MB.',true);return;}
  if(!selected.type.startsWith('video/')&&!/\.(mp4|mov|mkv|webm|m4v|avi)$/i.test(selected.name)){message('Please choose a video file.',true);return;}
  const version=++loadVersion; previewing=false;video.pause();duration=0;cuts=[];history=[];
  if(sourceURL)URL.revokeObjectURL(sourceURL);invalidateOutput();
  file=selected;sourceURL=URL.createObjectURL(file);video.src=sourceURL;render();
  $('dropzone').hidden=true;$('player-wrap').hidden=false;$('filename').textContent=file.name;message('Opening your video…');
  video.onloadedmetadata=()=>{
    if(version!==loadVersion)return;
    if(!Number.isFinite(video.duration)||video.duration<=0){failVideo();return;}
    duration=video.duration;
    $('filemeta').textContent=`${(file.size/1024/1024).toFixed(1)} MB · ${video.videoWidth} × ${video.videoHeight}`;
    for(const id of ['start','end','start-range','end-range','seek'])$(id).max=String(duration);
    $('start').value='0';$('end').value=String(Math.min(5,duration/2).toFixed(2));$('seek').value='0';
    $('playhead').style.display='block';$('timeline-title').textContent='Select it. Cut it. Keep the rest.';
    render();message('Select the unwanted part, then choose Remove.');
  };
  video.onerror=failVideo;
}
function failVideo(){duration=0;file=null;video.removeAttribute('src');video.load();$('dropzone').hidden=false;$('player-wrap').hidden=true;render();message('This video cannot be previewed in your browser. Try an MP4 with H.264 video.',true);}
$('dropzone').onclick=()=>$('file').click();
$('dropzone').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click();}};
$('change').onclick=()=>$('file').click();
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value='';};
for(const name of ['dragenter','dragover'])$('dropzone').addEventListener(name,e=>{e.preventDefault();$('dropzone').classList.add('dragging');});
for(const name of ['dragleave','drop'])$('dropzone').addEventListener(name,e=>{e.preventDefault();$('dropzone').classList.remove('dragging');});
$('dropzone').addEventListener('drop',e=>openFile(e.dataTransfer.files[0]));
for(const id of ['start','end','start-range','end-range'])$(id).oninput=()=>updateSelection(id);
$('mark-start').onclick=()=>{$('start').value=video.currentTime.toFixed(2);updateSelection();};
$('mark-end').onclick=()=>{$('end').value=video.currentTime.toFixed(2);updateSelection();};
$('remove').onclick=()=>addCut(Number($('start').value),Number($('end').value));
$('trim-start').onclick=()=>addCut(0,video.currentTime);
$('trim-end').onclick=()=>addCut(video.currentTime,duration);
$('undo').onclick=()=>{if(history.length){cuts=history.pop();changed();}};
$('seek').oninput=()=>{previewing=false;$('preview').textContent='▶  Preview your cut';video.currentTime=Number($('seek').value);};
video.addEventListener('timeupdate',()=>{
  $('seek').value=String(video.currentTime);$('clock').textContent=`${formatTime(video.currentTime)} / ${formatTime(duration)}`;
  $('playhead').style.left=`${duration?video.currentTime/duration*100:0}%`;
  if(previewing){
    const removed=cuts.find(([s,e])=>video.currentTime>=s&&video.currentTime<e);
    if(removed){if(removed[1]>=duration-.01){video.pause();previewing=false;$('preview').textContent='▶  Preview your cut';}else video.currentTime=removed[1];}
  }
});
video.addEventListener('ended',()=>{previewing=false;$('preview').textContent='▶  Preview your cut';});
$('preview').onclick=async()=>{
  if(previewing){video.pause();previewing=false;$('preview').textContent='▶  Preview your cut';return;}
  const kept=keepSegments(cuts,duration);if(!kept.length)return;
  previewing=true;video.currentTime=kept[0][0];$('preview').textContent='Ⅱ  Stop preview';
  try{await video.play();message('Preview skips the removed parts. Saved cuts are more precise.');}catch{previewing=false;$('preview').textContent='▶  Preview your cut';message('Press Play on the video to continue.',true);}
};
async function ensureEngine(){
  if(engine)return engine;
  const next=new FFmpeg();engine=next;
  const base=new URL(import.meta.env.BASE_URL,location.href);
  await next.load({coreURL:new URL('ffmpeg/ffmpeg-core.js',base).href,wasmURL:new URL('ffmpeg/ffmpeg-core.wasm',base).href});
  return next;
}
$('cancel').onclick=()=>{cancelled=true;engine?.terminate();engine=null;message('Cancelling export…');};
$('export').onclick=async()=>{
  if(busy||!file)return;
  busy=true;cancelled=false;previewing=false;video.pause();$('preview').textContent='▶  Preview your cut';invalidateOutput();render();$('progress').value=0;
  const generated=[]; let ff;
  try{
    message('Loading the video engine… First export may take a moment.');
    ff=await ensureEngine();if(cancelled)throw new Error('cancelled');
    const kept=keepSegments(cuts,duration);
    const ext=file.name.match(/\.[a-z0-9]+$/i)?.[0]||'.mp4';const input='input'+ext;
    generated.push(input);message('Reading your video…');await ff.writeFile(input,new Uint8Array(await file.arrayBuffer()));
    for(let i=0;i<kept.length;i++){
      if(cancelled)throw new Error('cancelled');
      const [s,e]=kept[i], name=`part-${i}.mp4`;generated.push(name);
      message(`Saving part ${i+1} of ${kept.length}… Keep this tab open.`);
      const onProgress=({progress})=>{$('progress').value=Math.min(94,((i+Math.max(0,Math.min(1,progress)))/kept.length)*94);};
      ff.on('progress',onProgress);
      let code;
      try{code=await ff.exec(encodeSegmentArgs(input,name,s,e));}
      finally{ff.off('progress',onProgress);}
      if(code!==0)throw new Error('Video encoding failed');
      $('progress').value=(i+1)/kept.length*94;
    }
    message('Joining the good parts…');generated.push('parts.txt','output.mp4');
    await ff.writeFile('parts.txt',new TextEncoder().encode(kept.map((_,i)=>`file 'part-${i}.mp4'`).join('\n')));
    if(await ff.exec(joinArgs)!==0)throw new Error('Joining failed');
    const bytes=await ff.readFile('output.mp4');if(cancelled)throw new Error('cancelled');
    outputURL=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
    const link=$('download');link.href=outputURL;link.download=file.name.replace(/\.[^.]+$/,'')+'-cut.mp4';link.hidden=false;link.click();
    $('progress').value=100;message('Your video is ready. Enjoy the good parts.');
  }catch(error){
    if(cancelled)message('Export cancelled. Your cuts are still here.');
    else{console.error(error);message('Export failed. Try a smaller MP4, or reload and try again.',true);engine?.terminate();engine=null;}
  }finally{
    if(ff&&engine===ff)for(const name of generated){try{await ff.deleteFile(name);}catch{/* Worker may already have been terminated. */}}
    busy=false;render();
  }
};
window.addEventListener('beforeunload',event=>{if(busy){event.preventDefault();event.returnValue='';}});
render();

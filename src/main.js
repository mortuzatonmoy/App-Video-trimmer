import './style.css';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { formatTime } from './cuts.js';
import { locateTime,splitAt,rippleDelete,sequenceDuration,exportSegments } from './timeline.js';
import { encodeSegmentArgs,joinArgs } from './export-args.js';

const $=id=>document.getElementById(id), video=$('video');
let file,sourceURL,outputURL,engine,sourceDuration=0,clips=[],selectedId=null;
let position=0,activeIndex=0,playing=false,transitioning=false,tool='select',busy=false,cancelled=false;
let history=[],future=[],nextId=0,loadVersion=0,thumbController,thumbs=[];
const total=()=>sequenceDuration(clips);
function message(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error);}
function invalidateOutput(){if(outputURL)URL.revokeObjectURL(outputURL);outputURL=null;$('download').hidden=true;$('download').removeAttribute('href');}
function snapshot(){return {clips:clips.map(c=>({...c})),selectedId,position};}
function remember(){history.push(snapshot());if(history.length>100)history.shift();future=[];}
function pause(){playing=false;video.pause();updateControls();}
function seekSequence(time,stop=true){
  if(!clips.length)return;
  if(stop)pause();
  position=Math.max(0,Math.min(total(),Number(time)||0));
  const hit=locateTime(clips,position);activeIndex=hit.index;
  const target=Math.min(hit.sourceTime,Math.max(0,sourceDuration-.001));
  transitioning=Math.abs(video.currentTime-target)>.001;
  if(transitioning)video.currentTime=target;
  updateClock();
}
function updateClock(){
  $('clock').replaceChildren(document.createTextNode(formatTime(position)+' '));
  const end=document.createElement('span');end.textContent='/ '+formatTime(total());$('clock').append(end);
  $('seek').value=String(position);
  if(document.activeElement!==$('position'))$('position').value=position.toFixed(2);
  $('playhead').style.left=`${total()?position/total()*100:0}%`;
  updateControls();
}
function updateControls(){
  const ready=clips.length>0&&!busy;
  for(const id of ['play','back','forward','mute','seek','position','zoom','fit'])$(id).disabled=!ready;
  $('change').disabled=busy||!file;$('export').disabled=!ready;
  const hit=locateTime(clips,position);
  $('split').disabled=!ready||!hit||hit.sourceTime-hit.clip.start<.05||hit.clip.end-hit.sourceTime<.05;
  for(const id of ['delete','delete-inspector'])$(id).disabled=!ready||clips.length<2||!selectedId;
  $('undo').disabled=busy||!history.length;$('redo').disabled=busy||!future.length;
  $('select-tool').disabled=busy;$('razor-tool').disabled=busy;
  $('play').textContent=playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',playing?'Pause sequence':'Play sequence');
  $('cancel').hidden=!busy;$('progress').hidden=!busy;
}
function updateSelection(){
  for(const button of $('clips').querySelectorAll('.clip')){
    const selected=button.dataset.clipId===selectedId;
    button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));
  }
  const index=clips.findIndex(c=>c.id===selectedId),clip=clips[index];
  $('selected-name').textContent=clip?`Clip ${index+1}`:'No clip selected';
  $('source-in').textContent=clip?formatTime(clip.start):'—';$('source-out').textContent=clip?formatTime(clip.end):'—';
  $('clip-duration').textContent=clip?formatTime(clip.end-clip.start):'—';updateControls();
}
function fillFilmstrip(strip,clip){
  strip.replaceChildren();if(!thumbs.length)return;
  const count=Math.max(1,Math.min(16,Math.ceil((clip.end-clip.start)/Math.max(total(),.001)*$('timeline-content').clientWidth/100)));
  for(let i=0;i<count;i++){
    const time=clip.start+(clip.end-clip.start)*(i+.5)/count;
    const nearest=thumbs.reduce((a,b)=>Math.abs(a.time-time)<Math.abs(b.time-time)?a:b);
    const img=document.createElement('img');img.src=nearest.url;img.alt='';img.draggable=false;strip.append(img);
  }
}
function renderTimeline(){
  const duration=total();$('clips').replaceChildren();
  $('timeline-content').style.width=`${Math.max(1,$('timeline-scroll').clientWidth)*Number($('zoom').value)}px`;
  if(!clips.length){const p=document.createElement('p');p.className='empty-timeline';p.textContent='Your clips will appear here. Split, select, then delete.';$('clips').append(p);}
  let offset=0;
  clips.forEach((clip,index)=>{
    const button=document.createElement('button');button.type='button';button.className='clip';button.dataset.clipId=clip.id;
    button.dataset.sourceStart=String(clip.start);button.dataset.sourceEnd=String(clip.end);
    button.style.left=`${offset/duration*100}%`;button.style.width=`${(clip.end-clip.start)/duration*100}%`;button.disabled=busy;
    button.setAttribute('aria-label',`Clip ${index+1}, source ${formatTime(clip.start)} to ${formatTime(clip.end)}`);
    button.title=`Clip ${index+1} · ${formatTime(clip.start)} – ${formatTime(clip.end)} · ${formatTime(clip.end-clip.start)}`;
    const visual=document.createElement('span');visual.className='clip-video';
    const title=document.createElement('span');title.className='clip-title';title.textContent=`Clip ${index+1} · ${file?.name||'Video'}`;
    const strip=document.createElement('span');strip.className='filmstrip';fillFilmstrip(strip,clip);visual.append(title,strip);
    const audio=document.createElement('span');audio.className='clip-audio';audio.textContent='♬  Source audio · linked';audio.title='The original audio, if present, is edited with the video.';
    button.append(visual,audio);const clipOffset=offset;
    button.onclick=event=>{
      if(busy)return;
      const t=event.detail?pointerTime(event):clipOffset;
      selectedId=clip.id;seekSequence(t);updateSelection();
      if(tool==='razor'&&event.detail)split(t);
      else message('Clip selected. Tap Delete to remove it.');
    };
    $('clips').append(button);offset+=clip.end-clip.start;
  });
  $('ruler').replaceChildren();
  const width=$('timeline-content').clientWidth,secondsPerTick=duration*80/Math.max(width,1);
  const step=[.1,.25,.5,1,2,5,10,15,30,60,120,300,600,1800,3600].find(n=>n>=secondsPerTick)||7200;
  if(duration)for(let t=0;t<duration;t+=step){const tick=document.createElement('span');tick.className='tick';tick.style.left=`${t/duration*100}%`;tick.textContent=formatTime(t);$('ruler').append(tick);}
  $('playhead').hidden=!clips.length;$('clip-count').textContent=clips.length?`${clips.length} clip${clips.length===1?'':'s'}`:'No video';
  $('final-duration').textContent=formatTime(duration);$('seek').max=String(duration||1);$('position').max=String(duration);
  updateSelection();updateClock();
}
function finishEdit(text){invalidateOutput();renderTimeline();seekSequence(position);message(text);}
function split(time=position){
  if(busy||!clips.length)return;
  const id=`clip-${++nextId}`,next=splitAt(clips,time,id);
  if(!next){message('Move the playhead inside a clip to split it.',true);return;}
  pause();remember();clips=next;selectedId=id;position=time;
  finishEdit('Clip split. Split at the other end, select the unwanted clip, then Delete.');
}
function deleteSelected(){
  if(busy)return;const result=rippleDelete(clips,selectedId);
  if(!result){message('Split the video first. Keep at least one clip.',true);return;}
  pause();remember();clips=result.clips;selectedId=result.selectedId;position=result.position;
  finishEdit('Clip deleted. The gap is closed and the remaining clips are joined.');
}
function restore(which){
  if(busy)return;const from=which==='undo'?history:future,to=which==='undo'?future:history;
  if(!from.length)return;pause();to.push(snapshot());const state=from.pop();clips=state.clips;selectedId=state.selectedId;position=state.position;
  finishEdit(which==='undo'?'Edit undone.':'Edit restored.');
}
function setTool(value){if(busy)return;tool=value;$('timeline-content').classList.toggle('razor-mode',tool==='razor');
  for(const name of ['select','razor']){const b=$(name+'-tool');b.classList.toggle('active',tool===name);b.setAttribute('aria-pressed',String(tool===name));}
  $('tool-hint').textContent=tool==='razor'?'Click a clip exactly where you want to cut':'Click a clip to select it';
}
function pointerTime(event){const rect=$('timeline-content').getBoundingClientRect();return Math.max(0,Math.min(total(),(event.clientX-rect.left)/rect.width*total()));}
let scrubbing=false;
$('ruler').onpointerdown=event=>{if(busy||!clips.length)return;event.preventDefault();scrubbing=true;$('ruler').setPointerCapture(event.pointerId);seekSequence(pointerTime(event));};
$('ruler').onpointermove=event=>{if(scrubbing)seekSequence(pointerTime(event));};
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('ruler').addEventListener(event,()=>{scrubbing=false;});
$('seek').oninput=()=>seekSequence(Number($('seek').value));
$('position').onchange=()=>{seekSequence(Number($('position').value));$('position').value=position.toFixed(2);};
$('more-options').ontoggle=()=>{if(!$('more-options').open)setTool('select');};
$('zoom').oninput=renderTimeline;$('fit').onclick=()=>{$('zoom').value='1';$('timeline-scroll').scrollLeft=0;renderTimeline();};
new ResizeObserver(()=>renderTimeline()).observe($('timeline-scroll'));
$('select-tool').onclick=()=>setTool('select');$('razor-tool').onclick=()=>setTool('razor');
$('split').onclick=()=>split();$('delete').onclick=deleteSelected;$('delete-inspector').onclick=deleteSelected;
$('undo').onclick=()=>restore('undo');$('redo').onclick=()=>restore('redo');
$('back').onclick=()=>seekSequence(position-.1);$('forward').onclick=()=>seekSequence(position+.1);
$('mute').onclick=()=>{video.muted=!video.muted;$('mute').textContent=video.muted?'×♪':'♪';$('mute').setAttribute('aria-label',video.muted?'Unmute audio':'Mute audio');};
async function togglePlayback(){
  if(busy||!clips.length)return;if(playing){pause();return;}
  if(position>=total()-.005)seekSequence(0);
  playing=true;updateControls();
  try{await video.play();}catch{playing=false;updateControls();message('Could not play this video. Try another browser-supported MP4.',true);}
}
$('play').onclick=togglePlayback;video.onclick=togglePlayback;
video.addEventListener('seeked',()=>{transitioning=false;});
function nextClip(){
  if(activeIndex+1>=clips.length){position=total();pause();updateClock();return;}
  const nextOffset=sequenceDuration(clips.slice(0,activeIndex+1));seekSequence(nextOffset,false);
  if(video.paused&&playing)video.play().catch(()=>pause());
}
function syncPlayback(){
  if(!playing||transitioning||video.seeking||!clips[activeIndex])return;
  const clip=clips[activeIndex];
  if(video.currentTime>=clip.end-.006){nextClip();return;}
  position=sequenceDuration(clips.slice(0,activeIndex))+Math.max(0,video.currentTime-clip.start);updateClock();
  const x=position/total()*$('timeline-content').clientWidth,scroller=$('timeline-scroll');
  if(x>scroller.scrollLeft+scroller.clientWidth-20)scroller.scrollLeft=x-scroller.clientWidth/2;
}
video.addEventListener('timeupdate',syncPlayback);
video.addEventListener('ended',()=>{if(playing)nextClip();});
if(video.requestVideoFrameCallback){const frame=()=>{syncPlayback();video.requestVideoFrameCallback(frame);};video.requestVideoFrameCallback(frame);}
document.addEventListener('keydown',event=>{
  if(busy||!clips.length||event.altKey||event.target.closest('input,textarea,select,[contenteditable=true]'))return;
  const key=event.key.toLowerCase(),mod=event.ctrlKey||event.metaKey;
  if(mod&&key==='z'){event.preventDefault();restore(event.shiftKey?'redo':'undo');}
  else if(mod&&key==='y'){event.preventDefault();restore('redo');}
  else if(mod&&(key==='k'||key==='b')){event.preventDefault();split();}
  else if(!mod&&(key==='delete'||key==='backspace')){event.preventDefault();deleteSelected();}
  else if(!mod&&key===' '){event.preventDefault();togglePlayback();}
  else if(!mod&&key==='c'){event.preventDefault();setTool('razor');}
  else if(!mod&&key==='v'){event.preventDefault();setTool('select');}
  else if(!mod&&(key==='arrowleft'||key==='arrowright')){event.preventDefault();seekSequence(position+(key==='arrowleft'?-1:1)*(event.shiftKey?1:.1));}
});
function waitForMedia(target,name,signal){return new Promise((resolve,reject)=>{
  const cleanup=()=>{clearTimeout(timer);target.removeEventListener(name,done);target.removeEventListener('error',fail);signal.removeEventListener('abort',fail);};
  const done=()=>{cleanup();resolve();},fail=()=>{cleanup();reject(new Error('Thumbnail unavailable'));};
  const timer=setTimeout(fail,8000);target.addEventListener(name,done,{once:true});target.addEventListener('error',fail,{once:true});signal.addEventListener('abort',fail,{once:true});if(signal.aborted)fail();
});}
async function makeThumbnails(url,version){
  thumbController?.abort();const controller=new AbortController();thumbController=controller;
  const decoder=document.createElement('video');decoder.muted=true;decoder.preload='auto';decoder.playsInline=true;
  try{
    const ready=waitForMedia(decoder,'loadeddata',controller.signal);decoder.src=url;await ready;
    const canvas=document.createElement('canvas');canvas.width=144;canvas.height=81;const context=canvas.getContext('2d');const frames=[];
    for(let i=0;i<10;i++){
      if(controller.signal.aborted||version!==loadVersion)return;
      const time=sourceDuration*(i+.5)/10,seeked=waitForMedia(decoder,'seeked',controller.signal);decoder.currentTime=time;await seeked;
      context.drawImage(decoder,0,0,144,81);frames.push({time,url:canvas.toDataURL('image/jpeg',.65)});
    }
    if(version===loadVersion&&!controller.signal.aborted){thumbs=frames;for(const button of $('clips').querySelectorAll('.clip')){const clip=clips.find(c=>c.id===button.dataset.clipId);if(clip)fillFilmstrip(button.querySelector('.filmstrip'),clip);}}
  }catch{/* Thumbnails are optional; editing and export remain available. */}
  finally{decoder.removeAttribute('src');decoder.load();}
}
function openFile(selected){
  if(!selected||busy)return;
  if(selected.size>500*1024*1024){message('Please choose a video smaller than 500 MB.',true);return;}
  if(!selected.type.startsWith('video/')&&!/\.(mp4|mov|mkv|webm|m4v|avi)$/i.test(selected.name)){message('Please choose a video file.',true);return;}
  pause();thumbController?.abort();const version=++loadVersion;
  if(sourceURL)URL.revokeObjectURL(sourceURL);invalidateOutput();
  clips=[];history=[];future=[];thumbs=[];position=0;sourceDuration=0;selectedId=null;transitioning=false;file=selected;
  sourceURL=URL.createObjectURL(file);$('zoom').value='1';$('timeline-scroll').scrollLeft=0;setTool('select');
  video.onloadedmetadata=()=>{
    if(version!==loadVersion)return;
    if(!Number.isFinite(video.duration)||video.duration<.05){failVideo();return;}
    sourceDuration=video.duration;selectedId=`clip-${++nextId}`;clips=[{id:selectedId,start:0,end:sourceDuration}];
    renderTimeline();seekSequence(0);message('Split at both ends of the unwanted part. Tap that clip, then Delete.');makeThumbnails(sourceURL,version);
  };
  video.onerror=failVideo;video.src=sourceURL;$('filename').textContent=file.name;$('dropzone').hidden=true;$('player-wrap').hidden=false;
  renderTimeline();message('Opening your video…');
}
function failVideo(){
  pause();thumbController?.abort();clips=[];history=[];future=[];file=null;sourceDuration=0;position=0;selectedId=null;
  video.onerror=null;video.removeAttribute('src');video.load();$('dropzone').hidden=false;$('player-wrap').hidden=true;renderTimeline();
  message('This video cannot be previewed in your browser. Try an MP4 with H.264 video.',true);
}
$('dropzone').onclick=()=>$('file').click();$('dropzone').onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();$('file').click();}};
$('change').onclick=()=>$('file').click();$('file').onchange=event=>{openFile(event.target.files[0]);event.target.value='';};
for(const name of ['dragenter','dragover'])$('dropzone').addEventListener(name,event=>{event.preventDefault();$('dropzone').classList.add('dragging');});
for(const name of ['dragleave','drop'])$('dropzone').addEventListener(name,event=>{event.preventDefault();$('dropzone').classList.remove('dragging');});
$('dropzone').addEventListener('drop',event=>openFile(event.dataTransfer.files[0]));
async function ensureEngine(){
  if(engine)return engine;const next=new FFmpeg();engine=next;const base=new URL(import.meta.env.BASE_URL,location.href);
  await next.load({coreURL:new URL('ffmpeg/ffmpeg-core.js',base).href,wasmURL:new URL('ffmpeg/ffmpeg-core.wasm',base).href});return next;
}
$('cancel').onclick=()=>{cancelled=true;engine?.terminate();engine=null;message('Cancelling export…');};
$('export').onclick=async()=>{
  if(busy||!file||!clips.length)return;
  pause();busy=true;cancelled=false;invalidateOutput();renderTimeline();$('progress').value=0;
  const generated=[];let ff;
  try{
    message('Loading the video engine… First export may take a moment.');ff=await ensureEngine();if(cancelled)throw new Error('cancelled');
    const kept=exportSegments(clips),ext=file.name.match(/\.[a-z0-9]+$/i)?.[0]||'.mp4',input='input'+ext;
    generated.push(input);message('Reading your video…');await ff.writeFile(input,new Uint8Array(await file.arrayBuffer()));
    for(let i=0;i<kept.length;i++){
      if(cancelled)throw new Error('cancelled');const [s,e]=kept[i],name=`part-${i}.mp4`;generated.push(name);
      message(`Exporting part ${i+1} of ${kept.length}… Keep this tab open.`);
      const onProgress=({progress})=>{$('progress').value=Math.min(94,((i+Math.max(0,Math.min(1,progress)))/kept.length)*94);};
      ff.on('progress',onProgress);let code;try{code=await ff.exec(encodeSegmentArgs(input,name,s,e));}finally{ff.off('progress',onProgress);}
      if(code!==0)throw new Error('Video encoding failed');$('progress').value=(i+1)/kept.length*94;
    }
    message('Joining your sequence…');generated.push('parts.txt','output.mp4');
    await ff.writeFile('parts.txt',new TextEncoder().encode(kept.map((_,i)=>`file 'part-${i}.mp4'`).join('\n')));
    if(await ff.exec(joinArgs)!==0)throw new Error('Joining failed');const bytes=await ff.readFile('output.mp4');if(cancelled)throw new Error('cancelled');
    outputURL=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));const link=$('download');link.href=outputURL;link.download=file.name.replace(/\.[^.]+$/,'')+'-cut.mp4';link.hidden=false;link.click();
    $('progress').value=100;message('Your edited video is ready.');
  }catch(error){if(cancelled)message('Export cancelled. Your timeline is still here.');else{console.error(error);message('Export failed. Try a smaller MP4, or reload and try again.',true);engine?.terminate();engine=null;}}
  finally{if(ff&&engine===ff)for(const name of generated){try{await ff.deleteFile(name);}catch{/* Worker may be terminated. */}}busy=false;renderTimeline();}
};
window.addEventListener('beforeunload',event=>{if(busy){event.preventDefault();event.returnValue='';}});
renderTimeline();

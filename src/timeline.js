// Sequence time excludes deleted footage; clip bounds refer to the source file.
export const MIN_CLIP = 0.05;
export const sequenceDuration = clips => clips.reduce((sum,c)=>sum+c.end-c.start,0);
export function locateTime(clips,time){
  if(!clips.length)return null;
  const t=Math.max(0,Math.min(sequenceDuration(clips),Number(time)||0));let offset=0;
  for(let index=0;index<clips.length;index++){
    const clip=clips[index],length=clip.end-clip.start;
    if(t<offset+length-1e-7||index===clips.length-1)return {index,clip,offset,sourceTime:clip.start+Math.min(length,Math.max(0,t-offset))};
    offset+=length;
  }
}
export function splitAt(clips,time,newId){
  const hit=locateTime(clips,time);
  if(!hit||hit.sourceTime-hit.clip.start<MIN_CLIP||hit.clip.end-hit.sourceTime<MIN_CLIP)return null;
  return [...clips.slice(0,hit.index),{...hit.clip,end:hit.sourceTime},{id:newId,start:hit.sourceTime,end:hit.clip.end},...clips.slice(hit.index+1)];
}
export function rippleDelete(clips,id){
  const index=clips.findIndex(c=>c.id===id);if(index<0||clips.length<2)return null;
  const position=sequenceDuration(clips.slice(0,index)),next=clips.filter(c=>c.id!==id);
  return {clips:next,position:Math.min(position,sequenceDuration(next)),selectedId:next[Math.min(index,next.length-1)].id};
}
export function exportSegments(clips){
  const result=[];
  for(const {start,end} of clips){const last=result.at(-1);if(last&&Math.abs(last[1]-start)<1e-7)last[1]=end;else result.push([start,end]);}
  return result;
}

export function encodeSegmentArgs(input, output, start, end) {
  return ['-ss',String(start),'-i',input,'-t',String(end-start),'-map','0:v:0','-map','0:a:0?',
    '-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1','-c:v','libx264','-preset','ultrafast',
    '-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-avoid_negative_ts','make_zero','-y',output];
}
export const joinArgs = ['-f','concat','-safe','0','-i','parts.txt','-c','copy','-movflags','+faststart','-y','output.mp4'];

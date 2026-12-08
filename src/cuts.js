export function normalizeCuts(cuts, duration) {
  const sorted = cuts.map(([s,e]) => [Math.max(0,s),Math.min(duration,e)])
    .filter(([s,e]) => Number.isFinite(s) && Number.isFinite(e) && e > s)
    .sort((a,b) => a[0]-b[0]);
  const result = [];
  for (const cut of sorted) {
    const last = result.at(-1);
    if (last && cut[0] <= last[1]) last[1] = Math.max(last[1],cut[1]);
    else result.push([...cut]);
  }
  return result;
}
export function keepSegments(cuts,duration) {
  let start = 0;
  const keep = [];
  for (const [s,e] of normalizeCuts(cuts,duration)) {
    if (s > start) keep.push([start,s]);
    start = e;
  }
  if (start < duration) keep.push([start,duration]);
  return keep;
}
export const totalDuration = segments => segments.reduce((n,[s,e])=>n+e-s,0);
export function formatTime(value) {
  const n = Math.max(0,Math.round((Number(value)||0)*10));
  return `${String(Math.floor(n/600)).padStart(2,'0')}:${String(Math.floor(n/10)%60).padStart(2,'0')}.${n%10}`;
}

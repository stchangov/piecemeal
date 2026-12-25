const sp=(s:any)=>{const v=s.men.map((m:any)=>m.x*s.direction);return[Math.min(...v),Math.max(...v)]}
/** gap between two squads (negative = overlapping) */
export const spanInfo=(a:any,b:any)=>{const [r,f]=sp(a),[r2,f2]=sp(b);return Math.max(r-f2,r2-f)}

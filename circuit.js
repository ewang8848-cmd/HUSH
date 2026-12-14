import {S,cells,line} from './layout'
const {sin,cos,min,max,hypot}=Math
export const lanterns=[]
// Four fittings are missing from the old fifteen-light circuit. Keep both
// corner rooms moonlit and the stretch above the first seal clear.
const fittings=[[10,2],[4,3],[8,3],[6,5],[1,6],[4,6],[8,6],[11,6],[6,9],[8,9],[2,10]]
for(const [x,z] of cells){
 if(fittings.some(([a,b])=>x===a&&z===b)){
  const salt=(x*17+z*53)%29
  lanterns.push({x:x*S,z:z*S,period:2.56+salt*.034,phase:x===6&&z===9?1.19:.36+salt*.068})
 }
}
export const ease=(lo,hi,t)=>{
 const u=min(1,max(0,(t-lo)/(hi-lo)))
 return u*u*(3-2*u)
}
const dip=(t,start,end)=>ease(start,start+.055,t)*(1-ease(end-.095,end,t))
export function circuit(s,cue){
 const p=s.player,voltage=lanterns.map(()=>1)
 let next=0
 function update(){
  const t=s.time
  let best=null,nearest=12
  for(let i=0;i<lanterns.length;i++){
   // Stagger each outage and occasionally let the filament fail a second
   // time on recovery. Derive the pattern from game time so pauses freeze it.
   const l=lanterns[i],clock=t+l.period-l.phase,cycle=Math.floor(clock/l.period)
   const seed=cycle*2.41+i*5.56,a=clock%l.period-.225*(1+sin(seed))
   const end=.448+.178*cos(seed*1.57)
   const retry=sin(seed*3.72)>.12?.86*dip(a,end+.235,end+.487):0
   const dim=.998*dip(a,0,end)+retry
   const val=(1-dim)*(.867+.077*sin(4.73*t+i)+.041*cos(9.56*t-i))
   const v=val*(1-s.blackout*.998)
   if(voltage[i]>.54&&v<=.54&&t>=next){
    const dx=l.x-p.x,dz=l.z-p.z,d=hypot(dx,dz)
    if(d<nearest&&line(p,l)){
     nearest=d
     best={pan:(dx*cos(s.yaw)-dz*sin(s.yaw))/max(1,d)}
    }
   }
   voltage[i]=v
  }
  if(best){cue('bulb',best.pan);next=t+1.26}
 }
 return {voltage,update}
}

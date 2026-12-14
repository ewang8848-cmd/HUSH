import {S,relics,distance} from './layout'
export const sites=[
 [6,7.54,'主廊'],[1.66,1.65,'西北藏书室'],[10.32,10.36,'东南琴房'],
 [2.91,10.86,'起居室东侧'],[1,4.5,'西侧长廊'],[8,8.44,'琴房外廊'],
 [1.2,10.95,'起居室窗边'],[9.19,2.74,'会客厅门口'],[10.89,1.22,'会客厅窗边'],
 [6,1.25,'北廊尽头'],[9.21,10.84,'琴房西侧'],[1,3,'藏书室门口'],[1,8.12,'起居室外廊']
].map(([x,z,place],id)=>({x:x*S,z:z*S,place,id}))
// A balanced set of admissible triangles. Each vertex belongs to exactly 12.
// Sampling all legal triangles uniformly would bias the most isolated rooms.
export const layouts='016 017 018 046 047 048 049 067 069 06b 07b 08b 123 126 12c 13a 158 15c 167 17c 1ac 234 238 239 23b 249 26b 27c 28b 29c 349 34a 37a 38a 38b 39a 456 458 459 49a 569 56b 57b 57c 58b 58c 59c 6ab 7ab 7ac 8ac 9ac'.split(' ').map(t=>Array.from(t,x=>parseInt(x,16)))
// Extract permutations from the bipartite graph of disjoint layouts.
// Randomly choosing one preserves a uniform distribution across replays.
function rotations(){
 const adj=layouts.map(a=>layouts.map((b,i)=>a.some(k=>b.includes(k))?-1:i).filter(i=>i>=0))
 const out=[]
 while(true){
  const src=layouts.map(()=>-1)
  function pair(i,seen){
   for(const dest of adj[i]){
    if(seen[dest])continue
    seen[dest]=1
    if(src[dest]===-1||pair(src[dest],seen)){src[dest]=i;return true}
   }
   return false
  }
  if(!layouts.every((_,i)=>pair(i,[])))break
  const order=[]
  src.forEach((from,to)=>{order[from]=to;adj[from].splice(adj[from].indexOf(to),1)})
  out.push(order)
 }
 return out
}
export const rotationsList=rotations()
let last=-1
const key='hush:manor-seals-v1'
try{last=parseInt(localStorage.getItem(key),10)}catch{}
export function newSeals(){
 const pick=a=>a[Math.floor(Math.random()*a.length)]
 const n=layouts[last]?pick(rotationsList)[last]:Math.floor(Math.random()*layouts.length)
 last=n
 try{localStorage.setItem(key,String(n))}catch{}
 const order=layouts[n].slice()
 for(let i=2;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]
 }
 return relics.map((r,i)=>({...r,...sites[order[i]]}))
}

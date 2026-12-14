// A return to the ceiling follows one continuous path: approach the wall,
// round the floor corner, climb vertically, then round the ceiling corner.
import {S,H,cells,walk,distance,obstacles,line} from './layout'
import {lanterns,ease} from './circuit'
const {cos,sin,PI,hypot,atan2,min,max}=Math
const bend=1.33, offset=.135, arc=bend*PI/2, straight=H-2*bend, length=arc*2+straight
export const SIZE=1.4, PACE=1.15, RECOVER=5
const surfaces=[]
for(const [x,z] of cells)for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
 if(walk(x+nx,z+nz))continue
 const a=S*.5-offset, X=x*S+a*nx,Z=z*S+a*nz
 for(const shift of [0,-.47,.47]){
  const wall={x:X+nz*shift,z:Z-nx*shift}
  const start={x:wall.x-nx*bend,z:wall.z-nz*bend}
  const obstruction=lanterns.some(l=>distance(start,l)<1.44)?1.82:0
  surfaces.push({start,wall,nx,nz,yaw:atan2(nx,nz),cost:obstruction+Math.abs(shift)*.39})
 }
}
export function chooseWall(c){
 let best=null,cost=Infinity
 for(const k of surfaces){
  let score=distance(c,k.start)+k.cost
  if(score>=cost||!line(c,k.start)||!line(k.start,k.wall))continue
  // Prefer a clear patch of plaster to a bookcase or a grandfather clock.
  if(!line(k.start,k.wall,.085,obstacles))score+=3.8
  if(!line(c,k.start,.23,obstacles))score+=2.2
  for(const dir of [-.86,.86]){
   if(!line(k.start,{x:k.wall.x+k.nz*dir,z:k.wall.z-k.nx*dir},.06,obstacles))score+=.52
  }
  if(score<cost){cost=score;best=k}
 }
 return best
}
export const climbSeconds=length/(2.34*PACE)
export function onWall(c,k){
 // Local +Z follows the tangent. Local +Y always points into the room.
 const t=min(1,c.age/climbSeconds)
 const a=length*(.78*t+.22*ease(0,1,t))
 let gap,pitch,y
 if(a<arc){
  pitch=a/bend
  gap=bend*(1-sin(pitch))
  y=bend*(1-cos(pitch))
 }else if(a<arc+straight){
  pitch=PI/2
  gap=0
  y=bend+a-arc
 }else{
  pitch=PI-(length-a)/bend
  gap=bend*(1-sin(pitch))
  y=H-bend*(1+cos(pitch))
 }
 c.x=k.wall.x-k.nx*gap
 c.z=k.wall.z-k.nz*gap
 c.y=y
 c.toWall=offset+gap
 c.pitch=-pitch
 c.yaw=k.yaw
 c.roll=0
 c.speed=length/climbSeconds*(.78+1.32*t*(1-t))
 if(t>=1){
  // Same transform as pitch = -pi, expressed in the usual ceiling frame.
  c.mode='patrol';c.age=0;c.roll=PI;c.pitch=0;c.yaw+=PI;c.y=H;c.alert=0
 }
}
// Project a point on the crawling rig into world coordinates, even on a wall.
// This matches the Y-X-Z rotation order used by the renderer.
export function crawlerPoint(c,lateral,height,along){
 const x=SIZE*(lateral*cos(c.roll)-height*sin(c.roll))
 const up=SIZE*(lateral*sin(c.roll)+height*cos(c.roll))
 const y=up*cos(c.pitch)-SIZE*along*sin(c.pitch)
 const z=up*sin(c.pitch)+SIZE*along*cos(c.pitch)
 return {x:c.x+x*cos(c.yaw)+z*sin(c.yaw),y:c.y+y,z:c.z-x*sin(c.yaw)+z*cos(c.yaw)}
}

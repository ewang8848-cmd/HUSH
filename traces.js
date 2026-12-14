import * as T from 'three'
import {makeRemains} from './remains'
import {S} from './layout'
const {sin,cos,PI}=Math
function brushes(seed){
 const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function spot(c,x,y,w,h,a=0,opacity=1){
  c.globalAlpha=opacity;c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fill()
 }
 function clot(c,x,y,rx,ry,density=1){
  const phase=r()*5
  c.globalAlpha=density;c.beginPath()
  for(let i=0;i<128;i++){
   let a=i*PI/64,l=1+.17*sin(a*4+phase)+.091*sin(a*9)+.076*cos(a*11+phase)+r()*.109
   c.lineTo(x+rx*l*cos(a),y+ry*l*sin(a))
  }
  c.closePath();c.fill()
  for(let i=0;i<120;i++){
   let a=r()*PI*2,l=.94+r()*.63,t=rx*(r()**4*.076+.006)
   spot(c,x+rx*l*cos(a),y+ry*l*sin(a),t,t*1.2,a,(.33+r()*.67)*density)
  }
 }
 function splat(c,x,y,w,h,n){
  for(let i=0;i<n;i++){
   let a=2*PI*r(),d=r()**1.34,b=w*(.003+r()**6*.045)*(.53+.69*(1-d))
   spot(c,x+w*d*cos(a),y+h*d*sin(a),b*(1+2*d),b,a,.5+r()*.5)
  }
 }
 function swipe(c,x,y,len,w,angle){
  c.save();c.translate(x,y);c.rotate(angle)
  for(let i=0;i<120;i++){
   const l=len*(.18+r()*.82),bx=(r()-.5)*w
   c.globalAlpha=.06+r()*.42;c.lineWidth=w*(.002+r()*.018)
   c.beginPath();c.moveTo(bx,r()*.055*len)
   c.quadraticCurveTo(bx+.074*len,l*.34,bx+.041*len,l);c.stroke()
  }
  c.restore()
 }
 return {r,clot,spot,swipe,splat}
}
function surface(size){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size
 const c=canvas.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,size,size);c.fillStyle=c.strokeStyle='#fff'
 return c
}
function map(c){
 const tex=new T.CanvasTexture(c.canvas)
 tex.flipY=false;tex.anisotropy=2
 return tex
}
function spatters(){
 const {r,clot,spot,swipe,splat}=brushes(1332)
 const c=surface(1024)
 for(let i=0;i<4;i++){
  c.save();c.translate((i%2)*512,(i>>1)*512)
  c.beginPath();c.rect(6,6,500,500);c.clip()
  if(i===0||i===3){
   for(let j=0;j<6;j++){
    const x=r()*178+137,y=r()*91+174
    splat(c,x,y,r()*155+40,r()*82+51,290)
    clot(c,x,y,8+r()*29,8+r()*33,.74)
    for(let k=0;k<13;k++){
     const l=r()**3*187+7,rx=x+(r()-.5)*102,ry=y+r()*42-21,w=1+r()*2
     c.globalAlpha=.48+r()*.52
     c.fillRect(rx,ry,w,l);spot(c,rx+w/2,ry+l,w*.76,w*1.77,0,c.globalAlpha)
    }
   }
   if(i===3)swipe(c,307,175,339,91,.78)
  }else{
   let x=201,y=232
   c.translate(x,y);c.rotate(i===1?-.26:.32)
   splat(c,0,0,145,113,152);swipe(c,0,3,203,53,.03)
   clot(c,0,0,17,21,.9)
   for(let k=0;k<5;k++){
    let u=[-25,-15,-4,10,23][k],v=[-13,-40,-53,-49,-37][k]
    const a=Math.atan2(-u,-v)
    spot(c,u,v,4.9,8.9,a,.96)
    spot(c,u*.78,v*.65,3.85,9.4,a,.86)
    swipe(c,u,v,52+r()*76,6,0)
   }
  }
  c.restore()
 }
 return map(c)
}
const sites=[
 ['arm',21.48,34.57,2.15],['leg',20.43,32.15,-.78],['arm',20.7,25.4,-2.81],
 ['leg',18.78,21.36,1.3],['arm',14.2,17.47,.61],['leg',3.85,14.6,-1.93],
 ['arm',6.72,7.1,.72],['leg',6.06,6.79,-2.67],['arm',20.65,8.56,.37],
 ['leg',27.64,14.03,-2.14],['arm',31.95,21.1,-1.09],['leg',38.86,25.15,2.72],
 ['arm',34.03,33.86,.49],['leg',36.04,35.01,-1.08],['arm',26.74,31.46,1.58],
 ['leg',10,31.74,.4],['arm',5.63,34.98,-1.97],['arm',34.6,6.61,.6]
]
export function prepareTraces(rooms,occlude){
 const {r,spot,swipe,clot,splat}=brushes(4853234)
 const c=surface(2048),scale=c.canvas.width/(S*13);c.scale(scale,scale)
 for(const [kind,x,z,yaw] of sites){
  const length=kind==='arm'?.36:.45,u=x-sin(yaw)*length,v=z-cos(yaw)*length
  const object=makeRemains(kind,Math.floor(9999*r()))
  object.position.set(x,.006,z);object.rotation.y=yaw
  const bay=rooms.find(room=>room.X===Math.round(x/S)&&room.Z===Math.round(z/S))
  bay.parts.add(object)
  occlude(x,z,.57,.5)
  for(let k=-2;k<=2;k++)occlude(x+k*length*.41*sin(yaw),z+k*length*.41*cos(yaw),.24,.24)
  swipe(c,u,v,1.6+r()*2.5,.26+r()*.25,-yaw+.7)
  clot(c,u,v,.35+r()*.38,.34+r()*.23)
  splat(c,u,v,1.7,1.21,280)
  for(let k=0;k<8;k++){
   const a=r()*PI*2,d=r(),size=.14*r()+.016
   spot(c,u+d*sin(a),v+d*cos(a),size*.67,size,a,.73+r()*.27)
  }
 }
 for(const [x,z,angle,length]of [[21.14,38.2,3.07,6.6],[21.14,31.7,3.24,7.4],[21.1,21,1.58,15],[3.15,18,3.14,11],[7.6,10.5,-1.52,18],[28.2,14,.01,16.7],[28,31.6,-1.6,10],[38.5,25,3.15,15.4],[13.9,23,0,8.4]]){
  c.save();c.translate(x,z);c.rotate(angle)
  for(let k=0;k<length*26;k++){
   let d=r()*length,w=.028+r()**4*.088
   const u=.27*sin(d*2)+(r()-.5)*(.22+r()*.85)
   spot(c,u,d,w*.73,w*1.53,-.26,.21+r()*.79)
  }
  swipe(c,-.17,0,length*.71,.21,.022)
  c.restore()
 }
 return {spills:{value:map(c)},smears:{value:spatters()}}
}

// The screen catches the initial spray. The larger droplets run down as the
// viewpoint is pulled back for a second bite.
export function makeImpact(){
 const layer=document.getElementById('impact'),c=layer.getContext('2d')
 const {r,spot,clot,splat}=brushes(51432)
 const art=document.createElement('canvas');art.width=1536;art.height=960
 const b=art.getContext('2d')
 for(let [x,y,w,h] of [[115,102,467,368],[200,838,402,246],[1462,702,491,406],[1328,155,332,296],[862,939,315,164]]){
  b.fillStyle='#480004';splat(b,x,y,w*1.42,h*1.62,730)
  b.fillStyle='#7c0506';clot(b,x,y,w*.59,h*.56,.81)
  b.fillStyle='#240002';clot(b,x,y,w*.54,h*.48,.92)
  b.fillStyle='#790404';splat(b,x,y,w,h,115)
  b.fillStyle='#510204';splat(b,x,y,w*.56,h*.78,710)
 }
 // Scatter fine particles and refracted edges through the thicker patches.
 const mask=b.getImageData(0,0,1536,960),pixels=mask.data
 const ink=new Uint8ClampedArray(pixels)
 for(let y=2;y<958;y++)for(let x=2;x<1534;x++){
  let k=(x+y*1536)*4
  let u=Math.round(x+sin(y*.081+x*.033)*3+sin(x*.39+y*.33)*1.6+r())
  let v=Math.round(y+cos(x*.07+y*.061)*4+sin(x*.12-y*.51)*1.7+r()*1.5)
  let k2=4*(u+v*1536),rim=Math.max(0,(ink[k2+3]-ink[k2-6141])*.132)
  let pigment=.79+r()*.18+.09*cos(x*.08+y*.037)+.07*sin(y*.18)
  pixels[k]=ink[k2]*pigment+rim
  pixels[k+1]=ink[k2+1]+rim*.6
  pixels[k+2]=ink[k2+2]+rim*.59
  pixels[k+3]=ink[k2+3]*(.69+.31*r())
 }
 b.putImageData(mask,0,0)
 const drops=Array.from({length:56},()=>[r()*1536,r()*942,r()**3*8+1,73+258*r(),r()*.43])
 layer.width=1536;layer.height=960
 function render(u){
  if(u<.807){if(!layer.hidden)layer.hidden=true;return}
  layer.hidden=false
  const t=u-.807
  c.clearRect(0,0,1536,960)
  c.fillStyle='#760000';c.globalAlpha=Math.max(0,.85-t*3.6);c.fillRect(0,0,1536,960)
  c.globalAlpha=.89;c.drawImage(art,0,(Math.min(t,1)-1)*12)
  c.fillStyle='#690000'
  for(let [x,y,size,speed,delay] of drops){
   const h=speed*Math.max(t-delay,0)**1.49
   c.globalAlpha=.65;c.fillRect(x-size*.48,y,size*.94,h)
   spot(c,x,y+h,size,size*1.55,.02,.94)
  }
  c.globalAlpha=Math.min(1,Math.max(0,(u-1.99)/.58))
  c.fillStyle='#090000';c.fillRect(0,0,1536,960)
 }
 return render
}

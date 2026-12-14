import * as T from 'three'
import {createCreature} from './creature'
import {createSidearm} from './sidearm'
import {createSupplies} from './supply'
import {SIZE,crawlerPoint} from './return-path'
import {createClimber} from './climber'
import {createTorch} from './torch'
import {hallway} from './stairview'
import {createHouse} from './house'
import {distance,obstacles} from './layout'
import {lanterns,ease} from './circuit'
import {makeImpact} from './traces'
const {sin,cos,min,max}=Math
const V=T.Vector3
function spray(scene){
 const g=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshStandardMaterial({color:0x910103,roughness:.19,emissive:0x340001}),96)
 g.frustumCulled=false;g.visible=false;scene.add(g)
 const m=new T.Object3D(),origin=new V()
 let phase=-1
 const drops=Array.from({length:g.count},(_,i)=>({a:i*2.3999,s:.29+Math.random()*1.9,l:.31+Math.random()*.64,r:.001+Math.random()**2*.009}))
 return (u,point,yaw)=>{
  const start=u>2.05?2.05:u>1.475?1.475:u>.818?.818:-1
  if(start<0){g.visible=false;phase=-1;return}
  if(start!==phase){phase=start;origin.copy(point)}
  const dt=u-start
  g.visible=dt<.54
  if(!g.visible)return
  for(let i=0;i<drops.length;i++){
   let {a,s,l,r}=drops[i],across=cos(a)*s*(dt+.028),depth=dt*l
   m.position.set(origin.x+cos(yaw)*across+sin(yaw)*depth,origin.y+sin(a)*s*(dt+.016)-dt*dt*4.21,origin.z-sin(yaw)*across+cos(yaw)*depth)
   m.rotation.set(0,yaw,a,'YXZ');m.scale.set(2.4*r,r,r)
   m.updateMatrix();g.setMatrixAt(i,m.matrix)
  }
  g.instanceMatrix.needsUpdate=true
 }
}
export async function createView(parent){
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false})
 const context=renderer.getContext(),ext=context.getExtension('WEBGL_debug_renderer_info')
 const software=ext&&/SwiftShader|llvmpipe|Software Renderer/i.test(context.getParameter(ext.UNMASKED_RENDERER_WEBGL))
 renderer.autoClear=false;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
 parent.appendChild(renderer.domElement)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(67,1,.026,55)
 scene.background=new T.Color(0x091418);scene.fog=new T.FogExp2(0x091418,.055)
 const impact=makeImpact(),splatter=spray(scene)
 let house,enemy,crawler,supplies,stairs
 const hitSpray=spray(scene),strike=new V()
 async function prepare(chapter){
  if(chapter===2){stairs??=await hallway();return}
  if(!house){
   house=await createHouse(scene)
   enemy=createCreature();crawler=createClimber();supplies=createSupplies(scene)
   crawler.root.scale.setScalar(SIZE)
   scene.add(enemy.root,crawler.root)
  }
 }
 const edge=new T.PointLight(0xffb590,0,3.2*SIZE,1.65)
 scene.add(edge)
 const ambient=new T.HemisphereLight(0x90c9e3,0x83504b,.32)
 const spot=new T.SpotLight(0xf4f2ee,43,22,.51,.71,1.68)
 const rim=new T.DirectionalLight(0x78b7c8,.73)
 rim.position.set(-3,6,-3)
 scene.add(ambient,spot,spot.target,rim)
 const viewmodel=new T.Scene(),cam2=new T.PerspectiveCamera(60,1,.008,3),torch=createTorch(),gun=createSidearm()
 cam2.add(torch.root);viewmodel.add(cam2)
 const forward=new V(),right=new V(),mouth=new V(),face=new V(),aim=new V()
 let scale=1,runFov=0
 function resize(size=scale){
  scale=size
  const w=innerWidth,h=innerHeight
  for(const cam of [camera,cam2]){cam.aspect=w/h;cam.updateProjectionMatrix()}
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2200000/(w*h)))*scale)
  renderer.setSize(w,h,false)
 }
 resize()
 function render(s,settings){
  if(s.chapter===2){
   const u=s.attack?s.killTime:0
   impact(u)
   stairs.draw(renderer,camera,s,settings)
   if(!s.scare)hands(s,0,0,settings.steady)
   else stairs.renderScare(renderer,s,camera,settings.steady)
   return
  }
  let {player:p,monster:e,time:t,attack,roar=0,bite=0,killTime:u=0}=s
  const d=distance(e,p),steady=settings.steady,dim=(s.blackout||0)*(steady?.42:1),flash=s.flash*(steady?.18:1)
  const c=s.crawler,ambush=s.killer==='crawler',foe=ambush?c:e,actor=ambush?crawler:enemy,cd=distance(c,p)
  const attackLady=ambush?0:attack
  const burst=(s.fire**4)*(steady?.11:1)
  const sway=sin(s.step)*s.speed*.003
  const tremor=roar*.006*(steady?.18:1)*min(1,7/(d+.01))
  const facing=(-(e.x-p.x)*sin(s.yaw)-(e.z-p.z)*cos(s.yaw))/max(d,.001)
  const tilt=s.gun?0:.19*(1-ease(1.32,5.66,d))*ease(.84,1,facing)*(1-ease(.06,.38,Math.abs(s.pitch)))
  camera.position.set(p.x,1.615+sin(s.step*2)*.006*s.speed+sin(t*2.4)*.006,p.z)
  camera.rotation.set(s.pitch+tilt+sin(t*26)*tremor,s.yaw+sin(t*31)*tremor,sway,'YXZ')
  runFov+=((s.sprint?3:0)-runFov)*.12
  camera.fov=65+max(0,1-camera.aspect)*24+runFov-attack*10
  camera.updateProjectionMatrix()
  let crouch=0,light=0
  for(let i=0;i<lanterns.length;i++){
   const l=lanterns[i],ds=distance(l,e)
   crouch=max(crouch,1-ease(.35,1.61,ds))
   light=max(light,(steady?.86:(s.voltage?.[i]??1))*(1-ease(1,5.5,ds)))
  }
  enemy.root.scale.set(1.39,1.285,1.32)
  enemy.root.position.set(e.x,0,e.z);enemy.root.rotation.y=e.yaw;enemy.root.visible=d<29
  enemy.animate(t,e.speed,attackLady,ambush?0:roar,ambush?0:bite)
  supplies(s)
  crawler.root.visible=cd<23
  crawler.root.position.set(c.x,c.y,c.z)
  crawler.root.rotation.set(c.pitch,c.yaw,c.roll,'YXZ')
  if(crawler.root.visible) crawler.animate(t,c.speed,c.alert,ambush?attack*(1-.6*bite):0,c.dead,c.rising,c)
  if(crawler.root.visible)crawler.head.rotation.x-=.6*max(0,-cos(c.roll)*cos(c.pitch))*(1-c.dead)
  // Weak bounced red light outlines the moving silhouette when the torch is stowed.
  if(c.mode==='dead'&&c.age<.57){
   strike.set(c.x,c.hitY,c.z)
   hitSpray(.818+c.age,strike,c.yaw)
  }else hitSpray(0,strike,c.yaw)
  edge.position.copy(crawlerPoint(c,.43,1.32,1.37))
  edge.intensity=cd>18?0:(1.73+c.alert*.6)*SIZE**1.65*(1-c.dead*.87)*(s.on?.24:1)

  const spine=enemy.head.parent
  spine.rotation.x+=.28*crouch*(1-attack)
  enemy.head.rotation.x-=.15*crouch*(1-attack)
  enemy.head.position.y-=.135*crouch*(1-attack)
  // Draw each elbow inward alongside the grandfather clock, cabinets and walls.
  if(d<18&&attack===0)for(const {shoulder,elbow,s:side} of enemy.arms){
   const ax=e.x+side*cos(e.yaw)*1.1+sin(e.yaw)*.3,az=e.z-side*sin(e.yaw)*1.1+cos(e.yaw)*.3
   let proximity=0
   for(const [x1,z1,x2,z2] of obstacles){
    const dx=max(0,x1-ax,ax-x2),dz=max(0,z1-az,az-z2)
    if(dx+dz>.85)continue
    proximity=max(proximity,1-ease(.045,.58,dx+dz))
   }
   shoulder.rotation.z-=side*proximity*(.125+.116*roar)
   shoulder.rotation.x-=proximity*.21
   elbow.rotation.x-=proximity*.28
  }
  if(e.stun>0){enemy.head.rotation.x-=.67*min(1,e.stun*2);enemy.head.rotation.z+=.23}
  if(attack>0){
   actor.head.getWorldPosition(face)
   actor.mouth.getWorldPosition(mouth)
   const jerk=.57*ease(.49,.846,u)-.39*ease(.89,1.34,u)+.282*ease(1.36,1.525,u)-.24*ease(1.56,1.95,u)+.315*ease(1.975,2.11,u)
   const radius=ambush?1.23*(.83-.21*ease(0,.53,u)-jerk*.75):1.12-.402*ease(0,.52,u)-jerk
   const shake=(.011+.017*bite)*(steady?.23:1)
   aim.copy(face).lerp(mouth,.34+.66*ease(.38,.81,u))
   camera.position.copy(aim)
   camera.position.x+=sin(foe.yaw)*radius+cos(foe.yaw)*.023*sin(u*12)
   camera.position.z+=cos(foe.yaw)*radius-sin(foe.yaw)*.023*sin(u*12)
   camera.position.y+=sin(u*22)*.012
   camera.rotation.set(.014+shake*sin(47*t),foe.yaw,shake*cos(29*t)-.085+.123*sin(11*u),'YXZ')
  }
  impact(u);splatter(u,mouth,foe.yaw)
  camera.getWorldDirection(forward);right.crossVectors(forward,camera.up).normalize()
  spot.position.copy(camera.position).addScaledVector(right,attack?.038:.17)
  spot.target.position.copy(camera.position).addScaledVector(forward,5)
  spot.color.set(attack&&u>.815?0xff8368:0xf4f2ee)
  const subject=(c.mode!=='dead'&&cd<d)?max(.9,Math.hypot(cd,c.y-1.61)):d
  spot.intensity=(attack>0?(ambush?.83:.87):s.on?min(41,1.69*max(.71,subject-.23)**2):0)+flash*56+burst*17
  ambient.intensity=.193+.094*light-.075*dim
  rim.intensity=.61+.28*light-.18*dim
  renderer.toneMappingExposure=settings.brightness*1.03
  house.update(s,camera,settings.brightness,steady)
  renderer.clear()
  renderer.render(scene,camera)
  hands(s,u,flash,steady)
 }
 function hands(s,u,flash,steady){
  const t=s.time
  if(u<.34){
   renderer.clearDepth()
   const fall=ease(0,.335,u),lower=sin(Math.PI*s.swap/.4)**2
   const shown=s.gun?gun:torch
   if(shown.root.parent!==cam2){
    cam2.remove((s.gun?torch:gun).root)
    cam2.add(shown.root)
   }
   shown.root.rotation.z=-fall*.82-lower*.29
   shown.root.position.y=-fall*.55-lower*.38
   if(s.gun)gun.animate(t,s.speed,s.sprint,s.fire*(steady?.41:1),s.reload,s.dx,s.dy)
   else torch.animate(t,s.speed,s.sprint,s.on,flash,s.dx,s.dy,s.repair||0)
   renderer.render(viewmodel,cam2)
  }
 }
 return {render,prepare,resize,canvas:renderer.domElement,scene,renderer,software}
}

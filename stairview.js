import * as T from 'three'
import {heightAt} from './descent'
import {createCorridor} from './corridor'
import {createSpecter} from './specter'
import {createHorde} from './horde'
import {ease} from './circuit'
const {PI,sin,cos,min,max,abs}=Math
const V=T.Vector3

export async function hallway(){
 const scene=new T.Scene()
 scene.background=new T.Color(0x07090b)
 scene.fog=new T.FogExp2(0x080a0a,.051)
 const corridor=await createCorridor(scene)
 const ghosts=createHorde(),specter=createSpecter()
 const key=new T.HemisphereLight(0xa4c6cd,0x89402b,.46)
 const rim=new T.DirectionalLight(0xacc6db,.63)
 rim.position.set(-3,6,-2)
 const torch=new T.SpotLight(0xfff2d4,40,18,.56,.78,1.68)
 const backlight=new T.PointLight(0xff8339,0,8.8,1.54)
 scene.add(specter.root,key,rim,torch,torch.target,backlight)
 for(let i=0;i<10;i++){scene.add(ghosts[i].root);ghosts[i].root.visible=false}
 const forward=new V(),face=new V()
 // A short independent lens keeps scare actors from intersecting the landing
 // or the viewmodel even if the player looks up or turns round at the trigger.
 const near=new T.Scene(),lens=new T.PerspectiveCamera(63,1,.012,8)
 const red=new T.PointLight(0xff5625,1.25,3,1.5)
 const pale=new T.PointLight(0xffebcc,1,4,1.68)
 const fill=new T.DirectionalLight(0x71aed4,1.29)
 fill.position.set(.98,1.35,-.71)
 near.add(red,pale,fill,new T.HemisphereLight(0x91acc7,0x702417,.31))
 const woman=createSpecter(),maw=ghosts[10]
 near.add(woman.root,maw.root)
 function renderScare(renderer,s,camera,steady){
  const a=s.scare
  if(!a)return
  const t=a.age,kind=a.kind,ending=kind==='caught',inverted=kind==='inverted'
  const lady=kind==='woman'||kind==='last',m=lady?woman:maw
  const lunge=ease(.008,kind==='last'?.31:.189,t)
  const snap=ending?0:ease(a.span-.195,a.span,t)
  const crush=ending?ease(.38,.726,t):0
  const recoil=.08*sin(15*t)*ease(.15,.22,t)
  const approach=(1-snap)*lunge
  const sway=(steady?.24:1)
  woman.root.visible=lady;maw.root.visible=!lady
  if(lady)woman.animate(s.time,approach)
  else maw.animate(s.time,2*(1-approach),lunge)
  m.root.rotation.set(.04*sin(23*t)*sway,.07*cos(14*t)*sway,(inverted?PI:0)+(.215*sin(7*t)-.098)*sway)
  m.head.getWorldPosition(face)
  lens.aspect=camera.aspect
  lens.fov=62+max(0,1-camera.aspect)*30
  lens.updateProjectionMatrix()
  const radius=(lady?.353:.746)*(1+recoil-.48*crush)+2.83*(1-lunge)**2+4*snap*snap
  const x=(1-lunge)*(lady?-.54:.38)+sway*.008*sin(t*39)
  const y=(lady?-.044:inverted?-.095:.104)+(1-lunge)*(lady?.23:inverted?-.69:.71)-.16*crush
  lens.position.copy(face).add(new V(x,y,radius))
  lens.rotation.set(sway*.015*sin(51*t),sway*.02*sin(37*t),sway*.02*cos(28*t))
  pale.intensity=(lady?3.1:3.45)*Math.pow(min(1.3,radius),1.68)*(1-.88*snap)
  pale.position.copy(lens.position).add(new V(-.135,.123,.015))
  red.position.copy(face).add(new V(.37,-.49,.065))
  red.intensity=(ending?.8:kind==='last'?.67:.27)*(1-snap)
  renderer.clearDepth()
  renderer.render(near,lens)
 }
 function draw(renderer,camera,s,settings){
  const t=s.time,d=s.depth,z=d%16,steady=settings.steady
  const stairs=ease(7.34,10.6,z)*(1-ease(14,16,z))
  const shake=steady?.14:1
  const glance=s.glance
  const yaw=s.yaw+PI*glance
  const tilt=-.276*stairs*cos(s.yaw)
  const pitch=(s.pitch+tilt)*(1-glance)+.254*glance
  const bob=.0048*s.speed*sin(s.step*2)+.009*cos(d*6*PI)*stairs
  camera.position.set(s.player.x,1.615+heightAt(d)+bob*shake+.007*sin(t*2.4),-d)
  camera.rotation.set(pitch,yaw,shake*(.003*s.speed*sin(s.step)+.06*sin(t*9)*s.pulse),'YXZ')
  camera.fov=65+max(0,1-camera.aspect)*24+(s.sprint?3:0)+glance*5
  camera.updateProjectionMatrix()
  camera.getWorldDirection(forward)
  torch.position.copy(camera.position)
  torch.target.position.copy(camera.position).addScaledVector(forward,4)
  // The woman waits only on certain landings. Each apparition is closer.
  let at=0,x=0,haunt=0
  if(d>25&&d<39.31){at=41.2;x=-.48;haunt=ease(36.6,39.3,d)*.42}
  else if(d>48.1&&d<54.48){at=56.66;x=1.08}
  else if(d>96.3&&d<106.51){at=108.5;x=.62*cos(d*.84);haunt=ease(103,106,d)}
  else if(d>111&&d<118.6){at=121.4-ease(116,118.6,d)*1.56;x=-.36;haunt=ease(117,118.6,d)}
  else if(d>146.4&&d<156.22){at=157.17;x=.66;haunt=.79}
  else if(d>161&&d<171){at=173-1.36*ease(169,171,d);x=.1;haunt=ease(168,171,d)}
  specter.root.visible=!!at
  if(at){
   specter.root.position.set(x,heightAt(at),-at)
   specter.root.rotation.y=Math.atan2(s.player.x-x,at-d)
   specter.animate(t,haunt)
  }
  let dist=at?Math.max(.74,at-d):18
  for(let i=0;i<10;i++){
   const a=ghosts[i],m=s.horde[i]
   a.root.visible=!!m&&d-m.depth<22&&cos(yaw)<.51
   if(!a.root.visible)continue
   const delta=d-m.depth
   const phase=m.depth%16
   const slope=ease(9.4,10.8,phase)*(1-ease(15,16,phase))
   a.root.position.set(m.x,heightAt(m.depth)+.021,-m.depth)
   a.root.rotation.y=Math.atan2(s.player.x-m.x,-max(.15,delta))
   a.animate(t,m.speed,.12+.45*(.5+.5*sin(5*t+m.phase))+.39*(1-ease(.6,2,delta)))
   a.head.parent.rotation.x+=.48*slope
   dist=min(dist,delta)
  }
  torch.intensity=s.on?min(56,2.74*max(1,dist-.24)**1.68):0
  backlight.position.set(-.73,camera.position.y+1.35,-d+(s.chasing?2.2:-4.4))
  backlight.intensity=s.chasing?4.68:at?1.07:.1
  corridor.update(s,camera,steady)
  renderer.toneMappingExposure=settings.brightness*1.13
  renderer.clear()
  renderer.render(scene,camera)
 }
 return {draw,renderScare}
}

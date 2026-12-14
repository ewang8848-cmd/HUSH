import * as T from 'three'
import {distance} from './layout'
import {haloTexture} from './house'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export function createSupplies(scene){
 // Frayed red tins with a stamped inventory band and a pale blue glint.
 const g=document.createElement('canvas')
 g.width=640;g.height=304
 const ctx=g.getContext('2d')
 ctx.fillStyle='#692a23';ctx.fillRect(0,0,640,304)
 ctx.fillStyle='#d1c4a3';ctx.fillRect(0,18,640,6);ctx.fillRect(0,280,640,6)
 ctx.fillRect(425,0,168,304)
 ctx.font='bold 101px Georgia,serif';ctx.fillText('AMMO',35,172)
 ctx.font='34px monospace';ctx.fillText('M A N O R    /   03',36,235)
 ctx.font='bold 132px Georgia,serif';ctx.fillStyle='#3f2a24';ctx.fillText('1',475,202)
 for(let i=0;i<8300;i++){ctx.fillStyle=i%2?'#e5b48e65':'#14090593';ctx.fillRect(Math.random()*640,Math.random()*304,Math.random()*5,Math.random()*2.2)}
 const band=new T.CanvasTexture(g);band.colorSpace=T.SRGBColorSpace
 const base=new T.Group()
 const tin=new T.MeshStandardMaterial({color:0x644e3d,roughness:.56,metalness:.3,emissive:0x16110a})
 const label=new T.MeshBasicMaterial({map:band,color:0xe3d8c5})
 function add(geo,mat,x,y,z){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z);base.add(m)
  return m
 }
 add(new RoundedBoxGeometry(.37,.185,.255,2,.015),tin,0,0,0)
 add(new RoundedBoxGeometry(.384,.04,.267,1,.008),tin,0,.083,0)
 const art=new T.PlaneGeometry(.345,.152)
 add(art,label,0,-.009,.1285)
 add(art,label,0,.104,0).rotation.x=-Math.PI/2
 const color=new T.MeshBasicMaterial({color:0xbde2dd})
 for(const n of [-1,1])add(new T.BoxGeometry(.084,.01,.009),color,n*.026,.253,0).rotation.z=n*.79
 const glow=new T.Sprite(new T.SpriteMaterial({color:0x8ee8f7,map:haloTexture(),opacity:.46,blending:T.AdditiveBlending,depthWrite:false}))
 glow.scale.setScalar(.78);glow.position.set(0,.22,-.02);base.add(glow)
 const tins=[base,base.clone(),base.clone()]
 for(const t of tins)scene.add(t)
 return s=>tins.forEach((m,i)=>{
  const a=s.supplies[i],p=s.player
  m.visible=!a.taken&&distance(a,p)<15
  if(!m.visible)return
  m.rotation.y=Math.atan2(p.x-a.x,p.z-a.z)+Math.sin(s.time+i)*.27
  m.position.set(a.x,.71+.025*Math.cos(s.time*2+i),a.z)
  m.children[4].position.y=m.children[5].position.y=.253+Math.sin(s.time*3)*.029
 })
}

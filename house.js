import {lanterns} from './circuit'
import {prepareTraces} from './traces'
import * as T from 'three'
import atlasUrl from './atlas.jpg'
import {propKit} from './props'
import {cells,walk,H,S,obstacles,distance,line,relics} from './layout'
import {vertexShader,fragmentShader} from './shaders'
const PI=Math.PI,D=S/2,V=T.Vector3
const style=(id,r,g,b)=>[r,g,b,id]
const paper=style(0,1.02,1.14,1.08),floor=style(1,1.2,1.14,1.04),wood=style(2,.94,1,1),ebony=style(2,.37,.53,.59),frame=style(2,.64,.89,.98),gold=style(4,.42,.23,.082),brass=style(4,.22,.119,.042),iron=style(4,.045,.052,.055),marble=style(2,1.05,1.87,2.1),cloth=style(2,.73,.19,.156),portrait=style(3,1.32,1.3,1.36),sky=style(6,1,1,1),bulb=style(5,6,2.96,1.04),ivory=style(4,.64,.52,.35)
const furniture=propKit({wood,darkWood:ebony,gold:brass,iron,cloth,paper:ivory,glass:frame})
let seed=936
function rnd(){return (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296}
function canvas(size){
 const el=document.createElement('canvas');el.width=el.height=size
 return el.getContext('2d')
}
function frostedWindow(){
 let c=canvas(512),g=c.createRadialGradient(212,200,40,236,196,366)
 g.addColorStop(0,'#a3d6e4');g.addColorStop(.5,'#498091');g.addColorStop(1,'#15282b');c.fillStyle=g;c.fillRect(0,0,512,512)
 function branch(x,y,a,r,depth){
  let X=x+Math.sin(a)*r,Y=y-Math.cos(a)*r
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(X-x)*.41+rnd()*5,y+(Y-y)*.53,X,Y);c.lineWidth=Math.max(.7,depth**2*.26);c.stroke()
  if(depth>0){branch(X,Y,a+rnd()*.75-.34,r*(.6+rnd()*.37),depth-1);branch(X,Y,a+(rnd()>.5?.56:-.56),r*.72,depth-1)}
 }
 c.strokeStyle='#06111095'
 branch(-40,476,.44,160,8);branch(540,469,-.48,140,7);branch(544,132,-1.42,89,6)
 c.globalAlpha=.6;c.filter='blur(4px)';c.drawImage(c.canvas,0,0);c.filter='none'
 for(let i=0;i<8300;i++){
  c.fillStyle=rnd()>.32?'#061b2452':'#e6f2f939'
  c.fillRect(512*rnd(),512*rnd(),.4+1.5*rnd(),rnd()**5*67+1)
 }
 let m=new T.CanvasTexture(c.canvas);m.colorSpace=T.SRGBColorSpace;return m
}
export function haloTexture(){
 const c=canvas(128),g=c.createRadialGradient(64,64,0,64,64,63)
 for(const [n,a] of [[0,1],[.09,.65],[.31,.25],[.55,.105],[1,0]])g.addColorStop(n,'rgba(255,255,255,'+a+')')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 return new T.CanvasTexture(c.canvas)
}
function outline(a,b,h,y){
 const shape=new T.Shape()
 shape.moveTo(-a,y);shape.lineTo(-a,h);shape.lineTo(a,h);shape.lineTo(a,y)
 shape.bezierCurveTo(b,y,b,h-.26,0,h-.26);shape.bezierCurveTo(-b,h-.26,-b,y,-a,y)
 return new T.ExtrudeGeometry(shape,{depth:.21,bevelEnabled:false,curveSegments:10})
}
const arch=outline(1.58,1.26,3.65,2.52)
const cube=new T.BoxGeometry(),quad=new T.PlaneGeometry(),cyl=new T.CylinderGeometry(1,1,1,12),orb=new T.SphereGeometry(1,12,8)
function mount(root,x,y,z,yaw=0){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;root.add(g);return g}
function add(p,g,m,x,y,z,w=1,h=1,d=1){
 let mesh=new T.Mesh(g,m);p.add(mesh);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);return mesh
}
const box=(p,...args)=>add(p,cube,...args)
const rod=(p,m,x,y,z,r,h)=>add(p,cyl,m,x,y,z,r,h,r)
const panel=(p,m,x,y,z,w,h)=>add(p,quad,m,x,y,z,w,h,1)
function trim(p,m,w,h,x,y,z,s=.034,d=.05){
 for(let i of [-1,1]){
  box(p,m,x+i*(w-s)*.5,y,z,s,h,d)
  box(p,m,x,y+i*(h-s)*.5,z,w-s*2,s,d)
 }
}
function painting(p){
 const g=mount(p,0,2.13,.062);g.rotation.z=.057*(rnd()-.2)
 box(g,ebony,0,0,0,1.23,1.52,.09)
 panel(g,portrait,0,0,.051,1,1.28)
 trim(g,gold,1.2,1.49,0,0,.06,.064)
 trim(g,brass,1.10,1.39,0,0,.063,.028)
 trim(g,gold,1.03,1.31,0,0,.068,.015)
 for(let i of [-1,1])for(let j of [-1,1])add(g,orb,gold,i*.554,j*.69,.092,.047,.066,.03)
}
function door(p,exit){
 for(let i of [-1,1]){
  box(p,ebony,i*.54,1.392,.072,1.07,2.78,.148)
  box(p,frame,i*1.22,1.45,.136,.19,2.9,.27)
  for(let [h,y] of [[1.56,1.897],[.75,.57]]){
   box(p,wood,i*.55,y,.15,.72,h,.049)
   trim(p,frame,.83,h+.06,i*.55,y,.206,.042)
   trim(p,brass,.71,h-.08,i*.55,y,.189,.014,.017)
  }
  box(p,brass,i*.16,1.22,.177,.127,.38,.066)
  add(p,orb,gold,i*.16,1.21,.259,.067,.067,.076)
 }
 box(p,ebony,0,2.88,.16,2.67,.19,.25)
 box(p,gold,0,2.985,.16,2.78,.036,.3)
 box(p,frame,0,3.05,.16,2.84,.096,.338)
 if(exit){
 box(p,ebony,0,2.3,.235,1.16,.32,.07)
 trim(p,brass,1.14,.304,0,2.3,.276,.023,.025)
 for(let x of [-.34,0,.34]){
  const a=mount(p,x,2.30,.29);a.rotation.z=PI/4
  box(a,gold,0,0,0,.16,.16,.026)
  box(a,style(5,1.3,.41,.11),0,0,.016,.093,.093,.016)
 }
 }
}
function curtain(p,j){
 let verts=[],uv=[],index=[],w=25,h=30
 for(let yi=0;yi<=h;yi++)for(let xi=0;xi<=w;xi++){
  let v=yi/h,u=xi/w,bunch=Math.exp(-Math.pow((v-.61)*9,2)),fold=Math.cos(u*25.12+Math.sin(v*5+u*5)*.58)
  let x=j*(1.31-u*(.67-v*.20-.35*bunch)+.055*Math.sin(v*5))
  let y=3.22-3.12*v+.027*fold*v**5-.1*u**3*Math.sin(v*3.65)
  let z=.328+.076*fold*(1-.65*bunch)+.139*v**7+.019*Math.sin(5*v+u*11)
  verts.push(x,y,z);uv.push(u,1-v)
  if(yi&&xi){
   let k=yi*(w+1)+xi
   if(j>0)index.push(k-w-2,k-w-1,k,k-w-2,k,k-1)
   else index.push(k-w-2,k,k-w-1,k-w-2,k-1,k)
  }
 }
 let geometry=new T.BufferGeometry()
 geometry.setIndex(index)
 geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.computeVertexNormals()
 const m=add(p,geometry,style(2,.52,.14,.133),0,0,0)
 const loop=add(p,orb,brass,1.18*j,1.295,.342,.145,.038,.109)
 loop.rotation.z=.17*j
 rod(p,brass,1.10*j,1.171,.435,.009,.22)
 add(p,orb,gold,1.10*j,1.053,.435,.021,.065,.02)
}
function bayWindow(p){
 rod(p,brass,0,3.22,.321,.029,2.85).rotation.z=Math.PI/2
 for(const j of [-1,1]){
  curtain(p,j);add(p,orb,gold,j*1.45,3.22,.321,.067,.047,.047)
 }
 box(p,ebony,0,1.99,.104,1.93,2.45,.159)
 panel(p,sky,0,2,.192,1.71,2.19)
 trim(p,frame,1.91,2.38,0,2,.195,.096,.15)
 trim(p,wood,1.76,2.24,0,2,.21,.039,.06)
 for(let i of [-1,1]){
  box(p,ebony,.309*i,2,.244,.054,2.2,.062)
  box(p,ebony,0,2+i*.39,.245,1.71,.045,.079)
  box(p,ebony,i*.858,2,.258,.054,2.24,.078)
 }
 box(p,marble,0,.81,.207,2.22,.106,.42)
 box(p,frame,0,.704,.122,2.07,.12,.22)
}
function elevatedArch(p){
 for(let j of [-1,1]){
  let x=1.573*j
  box(p,frame,x,1.75,0,.30,3.5,.29)
  box(p,ebony,x,1.55,0,.212,2.35,.326)
  box(p,frame,x,1.54,0,.158,2.29,.369)
  for(const [y,s,h,m] of [[.19,.45,.38,ebony],[.414,.41,.068,wood],[.49,.37,.086,frame],[2.49,.366,.067,wood],[2.552,.408,.055,brass],[2.63,.442,.128,frame],[2.72,.492,.057,ebony]]){
   box(p,m,x,y,0,s,h,s)
  }
 }
 add(p,arch,ebony,0,0,-.105)
 for(let i of [-1,1])box(p,frame,0,3.526,i*.11,3.46,.162,.08)
 const bez=new T.CubicBezierCurve3(new V(-1.58,2.52,0),new V(-1.26,2.52,0),new V(-1.26,3.39,0),new V(0,3.39,0))
 for(let j of [-1,1]){
  for(let i=0;i<10;i++){
   let a=bez.getPoint(i/10),b=bez.getPoint((i+1)/10)
   box(p,frame,j*(a.x+b.x)*.5,(a.y+b.y)*.5,0,a.distanceTo(b)+.019,.071,.275).rotation.z=j*Math.atan2(b.y-a.y,b.x-a.x)
  }
 }
 box(p,brass,0,3.407,0,.125,.16,.313)
}
function lantern(p,id){
 rod(p,ebony,0,3.618,0,.25,.061)
 rod(p,brass,0,3.555,0,.155,.082)
 const chain=mount(p,0,3.53,0,id*2.37)
 chain.rotation.z=.095+.06*Math.sin(id*1.8)
 rod(chain,iron,0,-.218,0,.014,.463)
 for(let i=0;i<6;i++)rod(chain,brass,0,-.037-.068*i,0,.025,.032)
 const wire=new T.CatmullRomCurve3([new V(.09,0,0),new V(.056,-.11,.04),new V(.082,-.26,-.03),new V(.019,-.343,-.027),new V(-.044,-.414,.01)])
 add(chain,new T.TubeGeometry(wire,18,.008,5),iron,0,0,0)
 const cover=mount(chain,0,-.441,0)
 cover.rotation.z=.23+.19*Math.cos(id*2.1)
 cover.rotation.x=-.19
 rod(cover,brass,0,-.044,0,.076,.124)
 add(cover,orb,brass,0,-.087,0,.221,.062,.221)
 // Cut an irregular edge through the opal glass. The smaller exposed
 // bulb inside, the loose retaining ring and cable share the crooked stem.
 const shell=new T.SphereGeometry(1,26,13)
 const {uv}=shell.attributes,faces=[]
 for(let i=0;i<shell.index.count;i+=3){
  const a=shell.index.getX(i),b=shell.index.getX(i+1),c=shell.index.getX(i+2)
  const u=(uv.getX(a)+uv.getX(b)+uv.getX(c))/3,v=(uv.getY(a)+uv.getY(b)+uv.getY(c))/3
  if(v>.356+.152*Math.cos(4*PI*u+id)+.075*Math.sin(46*PI*u+id*3))faces.push(a,b,c)
 }
 shell.setIndex(faces)
 add(cover,shell,style(5,2.34,1.02,.26),0,-.184,0,.208,.152,.208)
 add(cover,orb,bulb,0,-.188,0,.074,.104,.074)
 const rim=add(cover,new T.TorusGeometry(.209,.009,6,32),brass,0,-.168,0)
 rim.rotation.x=PI/2
 const broken=add(cover,new T.TorusGeometry(.203,.007,6,28,4.96),iron,-.026,-.255,0)
 broken.rotation.set(PI/2+.33,.25,.573)
 return cover.localToWorld(new V(0,-.184,0))
}
function coatWall(p,m){
 panel(p,m,0,H/2,0,S,H)
 box(p,ebony,0,.515,.039,S,1.03,.086)
 for(let i=-2;i<=2;i++){
  box(p,frame,i*.7,.537,.093,.6,.682,.029)
  trim(p,ebony,.646,.731,i*.7,.537,.117,.033,.052)
 }
 for(const [y,h,d,s] of [[.084,.171,.186,ebony],[.191,.044,.149,frame],[.956,.067,.125,wood],[1.016,.079,.187,ebony],[1.072,.028,.139,brass],[3.358,.059,.075,frame],[3.427,.088,.126,wood],[3.507,.082,.172,ebony],[3.596,.113,.271,frame]]){
 box(p,s,0,y,d*.49,S,h,d)
 }
 for(let i of [-1,1])box(p,ebony,i*1.712,2.218,.032,.076,2.34,.076)
}
function batch(p){
 const coords=[],uv=[],normals=[],colors=[],indices=[]
 const v=new V(),mt=new T.Matrix3()
 p.updateMatrixWorld(true)
 p.traverse(obj=>{
  if(!obj.isMesh)return
  const g=obj.geometry,a=g.attributes,start=coords.length/3
  mt.getNormalMatrix(obj.matrixWorld)
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i).applyMatrix4(obj.matrixWorld);coords.push(v.x,v.y,v.z)
   v.fromBufferAttribute(a.normal,i).applyMatrix3(mt).normalize();normals.push(v.x,v.y,v.z)
   uv.push(a.uv.getX(i),a.uv.getY(i));colors.push(...obj.material)
  }
  if(g.index)for(let i=0;i<g.index.count;i++)indices.push(start+g.index.getX(i))
  else for(let i=0;i<a.position.count;i++)indices.push(start+i)
 })
 const geom=new T.BufferGeometry()
 for(let [name,values,size]of [['position',coords,3],['normal',normals,3],['matInfo',colors,4],['uv',uv,2]])geom.setAttribute(name,new T.Float32BufferAttribute(values,size))
 geom.setIndex(indices);geom.computeBoundingSphere();return geom
}
export async function createHouse(scene){
 const atlas=await new T.TextureLoader().loadAsync(atlasUrl);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
 const moon=frostedWindow(),halo=haloTexture()
 const common={atlas:{value:atlas},moon:{value:moon},aim:{value:new V()},beast:{value:new V(-10,0,-10)},crawler:{value:new V(-10,0,-10)},item:{value:new V()},time:{value:0},torch:{value:1},level:{value:1},enabled:{value:1},pulse:{value:0},flare:{value:0}}
 const lamps=[],rooms=[]
 const ao=canvas(768)
 ao.fillStyle='#ffffff';ao.fillRect(0,0,768,768)
 ao.scale(768/(13*S),768/(13*S))
 function occlude(x,z,rx,rz){
   ao.save();ao.translate(x,z);ao.scale(rx,rz)
   const g=ao.createRadialGradient(0,0,0,0,0,1)
   g.addColorStop(0,'#000f');g.addColorStop(.39,'#000c');g.addColorStop(.7,'#0005');g.addColorStop(1,'#0000')
   ao.fillStyle=g;ao.fillRect(-1,-1,2,2);ao.restore()
 }
 function glow(x,y,z,color,size,opacity,owner=scene){
  let s=new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
  s.position.set(x,y,z);s.scale.setScalar(size);owner.add(s);return s
 }
 for(let [X,Z] of cells){
  let x=X*S,z=Z*S,g=mount(new T.Group(),x,0,z),parts=new T.Group()
  scene.add(parts)
  panel(g,floor,0,0,0,S,S).rotation.x=-PI/2
  panel(g,style(0,.51,.52,.54),0,H,0,S,S).rotation.x=PI/2
  const longX=walk(X+1,Z)&&walk(X-1,Z),longZ=walk(X,Z+1)&&walk(X,Z-1)
  if(X===6&&[10,7,4,2].includes(Z)||Z===6&&[4,8].includes(X)||[1,11].includes(X)&&[5,8].includes(Z)){
   elevatedArch(mount(g,0,0,0,X!==6&&Z===6?PI/2:0))
   for(let j of [-1,1])occlude(x+(Z===6?0:j*1.57),z+(Z===6?j*1.57:0),.72,.72)
  }
  const lampId=lanterns.findIndex(l=>l.x===x&&l.z===z)
  if(lampId!==-1){
   const at=lantern(g,lampId)
   const lamp={x:at.x,z:at.z,y:at.y-.115,p:2.25,id:lampId,glare:glow(at.x,at.y,at.z,0xffad51,2.44,.51,parts),core:glow(at.x,at.y,at.z,0xffdeac,.85,.32,parts)}
   lamp.vector=new T.Vector4(at.x,lamp.y,at.z,lamp.p)
   lamp.current={value:1};lamps.push(lamp)
  }
  for(let [dx,dz,a]of [[1,0,-PI/2],[-1,0,PI/2],[0,1,PI],[0,-1,0]]){
   if(walk(X+dx,Z+dz))continue
   let p=mount(g,D*dx,0,D*dz,a)
   coatWall(p,(X<4&&Z<4)||(X>8&&Z>8)?style(0,1.23,.739,.64):paper)
   let boundary=(Z===1&&dz===-1||Z===11&&dz===1||X===1&&dx===-1||X===11&&dx===1)
   if(X===6&&Z===11&&dz===1){door(p,true);continue}
   if(boundary&&(dx?[2,4,7,10].includes(Z):[2,6,10].includes(X))){
    bayWindow(p);lamps.push({x:x+dx*1.24,z:z+dz*1.24,y:2,p:-1.30})
    glow(x+dx*1.30,1.99,z+dz*1.30,0x82d3e6,5.4,.21,parts)
    continue
   }
   let r=rnd()
   if(X===6){
    if((Z===10&&dx===1)||(Z===8&&dx===-1)||(Z===5&&dx===1))r=.06
    else if(Z===10&&dx===-1)r=.58
    else if(Z===8&&dx===1)r=.52
    else if(Z===11)r=.86
   }
   if(r<.18){painting(p)}
   else if(r<.29){door(p,false)}
   else if(r<.64){
    let kind=r<.39?'books':r<.46?'chair':r<.53?'table':r<.59?'clock':'piano'
    if(Z<4&&X<4)kind='books'
    if(Z>8&&X>8&&r<.5)kind='piano'
    const prop=furniture(kind,(x+z)*347);prop.position.z=.149;p.add(prop)
    const w=({books:1.26,chair:.36,table:.91,clock:.46,piano:.83})[kind]
    let cx=x+1.36*dx,cz=z+1.36*dz,rx=dx?.431:w,rz=dx?w:.431
    occlude(cx,cz,rx+.72,rz+.72)
    obstacles.push([cx-rx,cz-rz,cx+rx,cz+rz])
   }
  }
  for(let i=0,n=rnd()<.25?11:2;i<n;i++){
   const leaf=panel(g,i%3?style(2,2.1,3.7,4.6):style(2,.34,.29,.25),rnd()*2.63-1.315,.002+i*.0002,rnd()*2.95-1.47,rnd()*.134+.07,rnd()*.28+.053)
   leaf.rotation.set(-PI/2,0,PI*2*rnd())
  }
  if(rnd()<.21||Z===10&&X===6){
   const stain=style(2,.52,.04,.055)
   for(let i=0;i<28;i++){
    let t=rnd(),radius=(1-t)*.069*rnd()+.006
    add(g,orb,stain,-.4+t*.53+(rnd()-.5)*.46,.001,(t-.5)*2.7,radius,.002,radius*1.36)
   }
  }
  rooms.push({x,z,X,Z,parts,geom:batch(g)})
 }
 Object.assign(common,prepareTraces(rooms,occlude))
 const contacts=new T.CanvasTexture(ao.canvas)
 contacts.flipY=false
 common.contacts={value:contacts}
 for(let room of rooms){
  const {x,z,X,Z,parts,geom}=room
  const sorted=lamps.slice().sort((a,b)=>distance(a,room)-distance(b,room))
  const points=sorted.filter(l=>line(room,l,.015))
  function attr(l){return l?.vector||(l?new T.Vector4(l.x,l.y,l.z,l.p):new T.Vector4(0,0,0,0))}
  const mat=new T.ShaderMaterial({uniforms:{...common,bulbPower:points[0]?.current||{value:1},center:{value:new T.Vector2(x,z)},walls:{value:new T.Vector4(+!walk(X+1,Z),+!walk(X-1,Z),+!walk(X,Z+1),+!walk(X,Z-1))},light0:{value:attr(points[0])},light1:{value:attr(points[1])}},vertexShader,fragmentShader})
  parts.add(new T.Mesh(geom,mat))
 }
 const tokens=relics.map((r,i)=>{
  let group=mount(scene,r.x,1.34,r.z),gold=new T.MeshStandardMaterial({color:0xeeb66c,emissive:0xf49727,emissiveIntensity:.59,roughness:.21,metalness:.72})
  let badge=mount(group,0,0,0)
  for(let radius of [.19,.225])add(badge,new T.TorusGeometry(radius,.011,6,36),gold,0,0,0)
  for(let i=0;i<8;i++)add(badge,new T.OctahedronGeometry(i%2?.02:.032),gold,.209*Math.cos(i*PI/4),.209*Math.sin(i*PI/4),0)
  const c=canvas(256),g=c.createRadialGradient(128,122,20,128,128,124)
  g.addColorStop(0,'#693a17');g.addColorStop(1,'#160f08');c.fillStyle=g;c.beginPath();c.arc(128,128,127,0,PI*2);c.fill()
  c.fillStyle='#ffdda0';c.font='bold 152px "Noto Serif CJK SC",serif';c.textAlign='center';c.textBaseline='middle';c.fillText(r.glyph,128,120)
  const map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace
  panel(badge,new T.MeshBasicMaterial({map,transparent:true,alphaTest:.1}),0,0,0,.38,.38)
  glow(0,0,0,0xffa439,1.65,.42,group)
  return group
 })
 const exitGlow=glow(6*S,2.3,11*S+1.25,0xff7127,1.7,.46)
 const motes=new T.BufferGeometry(),dust=[]
 for(let i=0;i<5800;i++)dust.push(rnd()*42,rnd()*3.8,rnd()*42)
 motes.setAttribute('position',new T.Float32BufferAttribute(dust,3))
 const points=new T.Points(motes,new T.PointsMaterial({size:.048,transparent:true,opacity:.37,color:0xffedd4,depthWrite:false,map:halo,blending:T.AdditiveBlending}))
 scene.add(points)
 let last={x:-100,z:-100}
 function update(s,camera,level,steady){
  for(const l of lamps)if(l.current){
   const flow=steady?.84-.36*(s.blackout||0):(s.voltage?.[l.id]??1)
   l.vector.w=l.p*flow
   l.current.value=flow
   l.glare.material.opacity=.51*flow
   l.core.material.opacity=.32*flow
  }
  const {time:t,player:p,monster:e}=s
  points.position.set(.14*Math.cos(t*.46),.12*Math.sin(t*.63),.19*Math.sin(t*.33))
  common.time.value=t;common.torch.value=s.on&&!s.gun?1:0;common.level.value=level;common.pulse.value=s.flash*(steady?.22:1)
  common.flare.value=s.gun?(s.fire||0)**3*(steady?.09:1):0
  if(s.crawler)common.crawler.value.set(s.crawler.x,s.crawler.y,s.crawler.z)
  else common.crawler.value.set(-10,0,-10)
  camera.getWorldDirection(common.aim.value);common.beast.value.set(e.x,0,e.z)
  let nearest=100
  for(let i=0;i<3;i++){
   let m=tokens[i],r=s.relics[i],d=distance(r,p)
   m.position.x=r.x;m.position.z=r.z
   m.visible=!s.taken[i]&&d<22
   if(m.visible){
    m.position.y=1.32+.058*Math.sin(2*t+i);m.rotation.y=Math.atan2(p.x-m.position.x,p.z-m.position.z)+Math.sin(t*1.65)*.45
    if(d<nearest){common.item.value.copy(m.position);nearest=d}
   }
  }
  common.enabled.value=nearest<10?1:0
  exitGlow.material.color.set(s.count===3?0x73fff2:0xe86532)
  if(distance(last,p)>.19){
   last={x:p.x,z:p.z}
   for(let r of rooms){
    let d=distance(r,p),show=d<7
    if(!show&&d<32){
     for(let i of [0,1.72,-1.72]){
      for(let j of [0,1.72,-1.72])if(line(p,{x:r.x+i,z:r.z+j},-.35)){show=true;break}
      if(show)break
     }
    }
    r.parts.visible=show
   }
  }
 }
 return {update,lamps}
}

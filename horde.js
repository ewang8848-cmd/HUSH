// The choir: a continuous ring mesh runs from the back of the skull through
// the inside of the throat. Both jaw shapes have matching topology.
import * as T from 'three'
import muscle from './climber.jpg'
const {sin,cos,PI,abs,max,min,pow,sqrt}=Math,TAU=2*PI
const V=(x,y,z)=>new T.Vector3(x,y,z)
const sat=n=>max(0,min(1,n))
const ivory=[1.09,1.86,1.53],flesh=[.87,1.19,1.09],gum=[.85,.49,.42],
  wound=[.48,.18,.15],pale=[.88,1.51,1.42],bruise=[.35,.36,.54],red=[.65,.19,.13],
  bone=[1.36,2.18,1.64],dark=[.003,.002,.003],vein=[.35,.18,.23]
const mix=(a,b,t)=>a+(b-a)*t
const color=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
function piece(parent){
 const g=new T.Group();if(parent)parent.add(g)
 return g
}
function mesh(g,m,parent){
 const o=new T.Mesh(g,m);parent.add(o);return o
}
// Build one indexed mesh per joint and share these between all ten runners.
class Batch{
 constructor(fine=false){
  this.high=fine;this.xyz=[];this.uv=[];this.tint=[];this.index=[];this.seams=[]
 }
 rings(n,m,vertex){
  const base=this.xyz.length/3
  for(let j=0;j<=m;j++){
   const k=base+j*(n+1);this.seams.push([k,k+n])
   for(let i=0;i<=n;i++){
    const a=k+i,b=a+n+1
    vertex(i/n,j/m,i,j)
    if(i<n&&j<m)this.index.push(a,a+1,b,a+1,b+1,b)
   }
  }
 }
 pt(x,y,z,rgb,lux=1,u=.2+x*.6,v=.055+y*.39){
  this.xyz.push(x,y,z)
  this.uv.push(u,v)
  for(let i=0;i<3;i++)this.tint.push(rgb[i]*lux)
 }
 bulb(x,y,z,rx,ry,rz,rgb,lux=1,slant=0,n=8){
  if(this.high)n=Math.ceil(n*1.62)
  this.rings(n,Math.ceil(n*.61),(u,v)=>{
   const a=u*TAU,b=(v-.5)*PI,r=1+.018*(sin(5*a+b)+.54*sin(3*a-b))*cos(b)
   const xx=r*rx*cos(a)*cos(b),zz=-rz*r*sin(a)*cos(b),yy=ry*sin(b)+slant*xx
   this.pt(x+xx,y+yy,z+zz,rgb,lux*(.9+.16*sin(b)),.54+(x+xx)*1.24,.091+(y+yy)*.33)
  })
 }
 strand(arr,rr,rgb,lux=1,n=5,m=5,fiber=false){
  if(this.high){n+=3;m+=4}
  const path=new T.CatmullRomCurve3(arr.map(p=>V(...p)))
  const points=path.getSpacedPoints(m),axes=path.computeFrenetFrames(m,false)
  const tex=.32+.26*cos(this.xyz.length*.74)
  this.rings(n,m,(u,v,i,j)=>{
   const a=u*TAU,t=v*(rr.length-1),k=min(rr.length-2,t|0),r=mix(rr[k],rr[k+1],t-k)*(1+.028*sin(3*a+5*v))
   const p=points[j].clone().addScaledVector(axes.normals[j],r*cos(a)).addScaledVector(axes.binormals[j],r*sin(a))
   const tint=rgb===bone?color(gum,bone,sat(1.86*v+.09*sin(a*3))):rgb
   this.pt(p.x,p.y,p.z,tint,lux*(.85+.15*sin(PI*v)+.07*sin(a*3+12*v)),tex+.26*u,(fiber?.535:.035)+v*.425)
  })
 }
 build(){
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',this.xyz,3],['color',this.tint,3],['uv',this.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  g.setIndex(this.index)
  g.computeVertexNormals()
  const normal=g.attributes.normal
  for(const [a,b] of this.seams){
   const p=V().fromBufferAttribute(normal,a).add(V().fromBufferAttribute(normal,b)).normalize()
   normal.setXYZ(a,p.x,p.y,p.z);normal.setXYZ(b,p.x,p.y,p.z)
  }
  g.computeBoundingSphere()
  return g
 }
}
// Radii, vertical center, depth, wash, anatomical region.
function skull(fine,open){
 const f=new Batch(fine)
 const high=.677+.055*open,low=.405-.132*open,cy=(low+high)*.5,ry=(high-low)*.5,rx=.087+.053*open
 const skin=[
 [0,.001,cy,-.128,.01,dark],[.03,.074,cy,-.119,.12,wound],
 [.42*rx,.61*ry,cy,-.088,.24,red],[.45*rx,.65*ry,cy,-.035,.33,wound],
 [.54*rx,.74*ry,cy,.042,.4,red],[.62*rx,.82*ry,cy,.077,.51,wound],
 [.66*rx,.86*ry,cy,.096,.67,gum],[.75*rx,.9*ry,cy,.132,.79,wound],
 [.81*rx,.96*ry,cy,.151,.96,gum],[.87*rx,.97*ry,cy,.171,.86,red],
 [.93*rx,ry,cy,.201,.99,flesh],[rx,ry+.006,cy,.211,.97,gum],
 [rx+.009,ry+.015,cy,.225,1.01,ivory],[rx+.017,ry+.022,cy,.231,1.02,pale],
 [rx+.027,ry+.029,cy,.215,.8,wound],[rx+.036,ry+.036,cy,.211,1.05,pale],
 [rx+.048,ry+.052,cy,.211,1.0,ivory],[rx+.061,ry+.073,cy+.004,.183,.93,flesh],
 [rx+.074,ry+.081,cy+.01,.161,.65,gum],
 [.222,.356,.571,.147,.97,pale],[.245,.401,.588,.111,.94,ivory],
 [.25,.423,.598,.063,.91,flesh],[.233,.415,.611,-.043,.89,pale],
 [.19,.359,.613,-.119,.83,flesh],[.087,.224,.617,-.19,.77,bruise],
 [.002,.001,.621,-.207,.55,wound]]
 const samples=fine?116:54,sections=fine?100:39
 const hermite=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
 f.rings(samples,sections,(u,v)=>{
  const a=u*TAU,dx=sin(a),dy=cos(a),w=v*(skin.length-1),k=min(skin.length-2,w|0),g=w-k
  const at=i=>hermite(skin[max(k-1,0)][i],skin[k][i],skin[k+1][i],skin[min(k+2,skin.length-1)][i],g)
  const inner=sat((16-w)*.22),outer=sat((w-15)*.23)
  const asym=sin(a*3+1.8*w*.28)*.011+sin(5*a-w*.51)*.007
  const form=1+asym+.046*sin(8*a+.78*w)*inner+.016*sin(a*15+.5*w)
  const flare=(.94-.18*dy+.05*cos(a*6))*inner+outer*(1-.13*cos(a*5))+(1-inner-outer)
  const x=dx*at(0)*form*flare+.007*sin(6*v+2*dy)+.01*dy
  const y=dy*at(1)*form+at(2)
  const palate=sin(w*5.85+dx*3.1)*.006*sat((12-w)/4)
  const pinch=.032*max(0,dy)**3*sat((w-13)/6)
  const z=at(3)+palate+pinch+.011*sin(6*a+v*7)+.006*cos(15*a+3*v)
  const tint=color(skin[k][5],skin[k+1][5],g)
  f.pt(x,y,z,tint,at(4)*(1+asym*4+.066*sin(17*a+3*v)),.49+x*1.48,.044+y*.413)
 })
 // The orbits and nose sit on top of the raised upper gum. The nose grows
 // up from the lip instead of sliding into the skull when it opens.
 const nose=.811+.008*open
 f.bulb(0,.865,.042,.199,.171,.148,pale,1,0,19)
 f.bulb(.008,.864,.164,.039,.111,.048,flesh,1,-.07,11)
 f.bulb(.008,nose,.2,.032,.048,.054,ivory,1,-.08,12)
 for(let s of [-1,1]){
  const X=s*.099+.006,Y=.892+s*.003
  const q=points=>points.map(([x,y,z])=>[s*x+.006,y,z])
  f.bulb(X,Y-.016,.156,.075,.067,.045,bruise,.38,.09*s,11)
  f.bulb(X,Y-.009,.179,.055,.049+s*.004,.03,dark,.72,.136*s,12)
  f.bulb(X-.003*s,Y-.007,.202,.024,.024,.015,bruise,.19,.09*s,9)
  f.bulb(X-.008*s,Y+.001,.217,.0029,.003,.003,bone,.83,0,7)
  f.strand(q([[.026,Y+.012,.191],[.065,Y+.043,.191],[.12,Y+.05,.165],[.16,Y+.033,.127],[.19,Y-.028,.081]]),[.009,.021,.029,.033,.023,.01],pale,1,9,11)
  f.strand(q([[.04,Y-.021,.195],[.077,Y-.059,.184],[.137,Y-.059,.159],[.186,Y-.022,.117]]),[.009,.016,.022,.019,.007],flesh,.88,6,7)
  f.bulb(.007+s*.032,nose-.004,.201,.028,.027,.035,pale,.94,-s*.3,12)
  f.strand(q([[.025,.812,.222],[.039,.839,.207],[.047,.871,.191],[.059,.88,.174]]),[.014,.015,.01,.002],flesh,.89,5,8)
  f.strand(q([[.013,.807,.252],[.023,.791,.246],[.031,.791,.234],[.042,.808,.228]]),[.003,.007,.006,.004],gum,.8,5,9)
  for(let j=0;j<3;j++){
   const off=j*.007
   f.strand(q([[.051,Y-.024-off,.183],[.073,Y-.046-off,.195-off*.4],[.111,Y-.05-off,.185-off*.83],[.137,Y-.039-off,.168],[.153,Y-.018-off,.152]]),[.001,.004,.005,.003,.001],j===1?bruise:flesh,.69+j*.11,5,10)
   f.strand(q([[.043,Y-.005+off,.199],[.056,Y+.026+off,.198],[.108,Y+.047+off,.193-off],[.151,Y+.02+off,.15],[.175,Y-.007,.119]]),[.002,.005,.006,.003,.001],j===1?bruise:flesh,.84,5,10)
  }
  if(fine)for(let j=0;j<3;j++){
   const shift=.02*j
   f.strand(q([[.059+shift,.864,.186],[.073+shift,.834,.185],[.098+shift,.798,.191-shift*.44],[.139+shift,.753,.182-shift*.5]]),[.002,.004,.002,.0003],j===1?red:vein,.51,4,8)
  }
  f.bulb(.007+s*.022,nose-.009,.236,.011,.018,.011,dark,1,-s*1.16,11)
  f.strand(q([[.033,.931,.155],[.01,.964,.142],[.027,.997,.119]]),[.004,.012,.002],flesh,.89,5,5)
  // Zygomatic arch, cords of the cheeks, raw tongue muscles and trailing
  // hairlike capillaries. Vary the tension as the jaw opens.
  const a=rx*.95
  f.strand(q([[.047,nose-.013,.209],[.109,.794,.183],[.177,.798,.117],[.221,.759,.072],[.226,.7,.023]]),[.012,.038,.051,.039,.011],ivory,.93,10,10)
  f.strand(q([[.055,nose-.018,.196],[a*.69,high+.012,.232],[a+.037,cy+.058,.204],[a+.036,cy-.129,.203],[.102,low-.027,.181]]),[.018,.021,.016,.021,.008,.003],ivory,1,8,12)
  f.strand(q([[.139,.801,.163],[a+.068,.673,.152],[a+.089,.511,.128],[a+.061,.359,.15],[.087,low-.04,.17]]),[.009,.017,.025,.029,.015,.002],gum,.74,6,10,true)
  for(let j=0;j<3;j++){
   const off=.011*j
   f.strand(q([[.139+off,.784,.151],[a+.049+off,.667,.184-off*.8],[a+.057+off,.528,.188-off*.82],[a+.038+off,cy-.082,.2-off*.61],[.125+off,low+.023,.198-off]]),
    [.003,.009,.012,.008,.002],j===1?red:pale,.86,6,8,j===1)
  }
  if(fine)for(let j=0;j<5;j++){
   const w=j*.011
   f.strand(q([[.06+w,.819,.198],[.084+w,.78,.203],[.12+w,.773,.194],[a+.016+w,.694,.183],[a+.02+w,cy+.098,.201]]),[.0004,.0019,.001,.002,.0004],j%2?vein:red,.63,4,11)
  }
  for(let j=0;j<4;j++){
   const z=-.084+.04*j
   f.strand(q([[.129,.861,z],[.22,.74+.02*j,z],[.226,.62,z-.022],[.193,.466,z-.045]]),[.009,.035,.031,.006],j===2?gum:flesh,.93,6,7)
  }
  f.bulb(.227*s,.718,-.051,.052,.074,.034,flesh,.94,s*.41,8)
  f.bulb(.245*s,.724,-.026,.022,.043,.012,wound,.73,s*.5,7)
 }
 // Broken little teeth inside the lips, never closing up the long black maw.
 for(const s of [1,-1])for(let j=0;j<13;j++){
  const a=(j-6)*.136+(s<0?.035:0),size=.026+.014*abs(sin(3.9*j+s))+.021*(j%5===0)
  const x=rx*.91*sin(a)*(s>0?.79:1.13)+s*.013,y=cy+s*ry*.934*cos(a),z=.177+.008*sin(j)
  f.strand([[x,y+.015*s,z-.02],[x,y,z],[x*.95,y-s*size*.56,z+.003],[x*.91+.006*sin(5*j),y-s*size,z-.009]],[.009,.012,.008,.004,.0001],bone,.91,5,5)
 }
 f.bulb(.002,high-.014,.115,.019,.052,.031,red,.75,.05,9)
 if(fine){
  for(const s of [-1,1])for(let j=0;j<4;j++){
   const xx=(rx*.83+j*.003)*s,off=.009*j
   f.strand([[xx,cy+.108+off,.181+off],[xx*.91,cy+.026,.176+off],[xx*.86,cy-.07,.183+off],[xx*1.18,cy-.157-off,.178+off]],[.002,.00085,.00054,.0015,.003],pale,.76,3,7)
  }
 }
 f.strand([[-.126,low+.024,.151],[-.077,low-.035,.184],[-.018,low-.052,.191],[.051,low-.04,.188],[.117,low+.007,.16]],[.008,.019,.023,.02,.005],pale,.97,8,12)
 const g=f.build()
 g.translate(0,-.54,-.22)
 return g
}
function pair(fine){
 const g=skull(fine,0),wide=skull(fine,1)
 g.morphAttributes.position=[wide.attributes.position]
 g.morphAttributes.normal=[wide.attributes.normal]
 g.computeBoundingSphere()
 return g
}
function arm(){
 const b=new Batch()
 // Arms hang bent forward, joining the cheek flaps on each side.
 b.strand([[0,.034,-.041],[.028,-.007,.006],[.047,-.093,.038],[.067,-.171,.076],[.04,-.171,.171],[.018,-.144,.234]],
  [.004,.071,.066,.032,.045,.034,.026],flesh,.97,10,13)
 b.strand([[.021,-.016,.06],[.057,-.103,.083],[.061,-.148,.117],[.039,-.125,.189],[.017,-.102,.244]],[.013,.017,.006,.012,.004],ivory,.94,5,8)
 b.bulb(.066,-.178,.081,.038,.037,.043,gum,.86,0,8)
 b.bulb(.007,-.137,.245,.064,.038,.056,pale,1,.14,10)
 for(let i=0;i<4;i++){
  const k=i-1.5,x=k*.03+.01,y=-.14+k*.005,z=.3-.011*abs(k)
  b.strand([[x*.66,-.159,.226],[x,-.11,.273],[x+.008,y,z],[x*.81,y+.027,z+.03]],[.008,.018,.014,.018,.014],ivory,.98,6,6)
  b.strand([[x*.81,y+.019,z+.017],[x*.82,y+.032,z+.034],[x*.72,y+.054,z+.042],[x*.47,y+.077,z+.032]],[.008,.012,.009,.002,.00015],bone,1,6,5)
 }
 b.strand([[-.03,-.14,.243],[-.068,-.129,.27],[-.084,-.094,.276],[-.064,-.07,.269]],[.019,.018,.015,.002],flesh,1,6,6)
 return b.build()
}
function legs(){
 const u=new Batch(),l=new Batch()
 u.strand([[0,.05,-.018],[.011,.002,-.02],[.019,-.078,.019],[.018,-.119,.043]],[.034,.079,.065,.045,.033],flesh,.85,9,9)
 u.bulb(.018,-.105,.045,.041,.051,.039,ivory,.91,0,8)
 l.strand([[0,.011,0],[-.018,-.054,-.038],[-.025,-.108,-.04]],[.034,.039,.022,.019],pale,.9,8,8)
 l.bulb(-.016,-.102,.006,.05,.025,.08,flesh,.96,0,8)
 for(let i=0;i<3;i++){
  const k=i-1
  l.strand([[k*.026-.011,-.101,.027],[k*.034-.006,-.105,.069],[k*.038-.003,-.108,.099],[k*.039,-.114,.119]],[.014,.016,.013,.0003],bone,.92,5,5)
 }
 return [u.build(),l.build()]
}
export function createHorde(){
 const tex=new T.TextureLoader().load(muscle)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2
 const material=new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.00126,roughness:.4,metalness:.018,
   vertexColors:true,emissive:0x563123,emissiveMap:tex,emissiveIntensity:.16,side:T.DoubleSide})
 const faces=[pair(false),pair(true)],hand=arm(),[thigh,shin]=legs()
 const stains=[0xfff0da,0xb2b0a0,0xeaa882,0xd0cdbc,0xebb198,0xddd1b9,0xe9dbd8,0xe29b90,0xc9b7a6,0xf3d0bd,0xffeee3]
 const actors=[]
 for(let i=0;i<11;i++){
  const solo=i===10,salt=i*2.399963
  const root=piece(),pivot=piece(root),head=piece(pivot)
  const mat=material.clone()
  mat.color.set(stains[i])
  const jaw=mesh(faces[+solo],mat,head)
  head.position.set(0,0,.22)
  const w=solo?1:.98+.081*cos(salt),h=solo?1:.96+.077*sin(3*salt)
  const limbs=[]
  for(const s of [-1,1]){
   const shoulder=piece(pivot),hip=piece(root)
   shoulder.scale.x=hip.scale.x=s
   shoulder.position.set(.212*s,-.037,0)
   mesh(hand,mat,shoulder)
   mesh(thigh,mat,hip)
   const knee=mesh(shin,mat,hip)
   knee.position.set(.018,-.119,.043)
   limbs.push({s,shoulder,hip,knee})
  }
  let phase=salt,last=-1
  function animate(t=0,speed=0,lunge=0){
   const dt=last>=0?max(0,min(.1,t-last)):0
   last=t
   const run=sat(speed/2.65),reach=sat(lunge)
   phase+=dt*(3.7+13.8*run)*(1+.033*sin(salt))
   const rocking=sin(1.83*t+salt),wave=sin(phase),jump=.048*run*wave*wave
   const spasm=pow(max(0,cos(2.16*t+salt)),21)*sin(36*t)
   const call=.32+.27*sin(4.63*t+salt)+.19*run+.125*sin(2*phase)
   jaw.morphTargetInfluences[0]=mix(sat(call),1,reach)
   pivot.scale.set(w,h*(1+.012*rocking),1)
   pivot.position.set(.02*wave*run,.539+jump+.011*rocking+.077*reach,.011*sin(phase*2)+.081*reach)
   pivot.rotation.set(-.085-.12*run-.041*rocking-.08*spasm+.095*reach,.098*wave*run+.055*cos(t+salt),.092*rocking-.052*run*wave+.17*spasm,'YXZ')
   for(const {s,shoulder,hip,knee} of limbs){
    const stride=s*wave*run,flex=max(0,s*cos(phase))*run
    hip.position.set(s*.107,.246+jump*.72,-.03)
    hip.rotation.x=-stride*.89+.05+.21*reach
    knee.rotation.x=.04+.86*flex+.08*run
    // Plant the supporting foot with a short spring through the hip.
    const yTip=-.119*cos(hip.rotation.x)-.043*sin(hip.rotation.x)
     +min(-.127*cos(hip.rotation.x+knee.rotation.x)+.072*sin(hip.rotation.x+knee.rotation.x),
      -.118*cos(hip.rotation.x+knee.rotation.x)-.12*sin(hip.rotation.x+knee.rotation.x))
    hip.position.y=max(.17,.003-yTip+.065*flex+.032*reach)
    shoulder.rotation.set(.17+.55*stride+.09*sin(salt+3*t+s)-.86*reach,-.057+.14*flex-.14*reach,.06*s+.13*cos(phase+s)+.22*reach)
   }
  }
  animate()
  actors.push({root,head,animate})
 }
 return actors
}

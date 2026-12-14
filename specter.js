// The tenant of the landing. Metres, Y up. Each batch shares a joint and fabric.
import * as T from 'three'
import warp from './creature.jpg'
const {PI,sin,cos,abs,min,max,exp,pow,sqrt}=Math, tau=PI*2
const v=(...a)=>new T.Vector3(...a), sat=t=>max(0,min(1,t))
function soft(a,b,t){t=sat((t-a)/(b-a));return t*t*(3-2*t)}
function node(p,x=0,y=0,z=0){const n=new T.Group();n.position.set(x,y,z);if(p)p.add(n);return n}
const nrm=(x,y)=>.41*sin(x*3.173+cos(y*2.227))+.23*cos(y*17.13+sin(2.1*x))+.36*cos(x*13.33+y*8.405)
const tint=(col,f)=>col.map(x=>x*f)
function sample(rows,t){
 let i=1
 while(i<rows.length-1&&rows[i][0]<t)i++
 const a=rows[i-1],b=rows[i],c=rows[max(0,i-2)],d=rows[min(rows.length-1,i+1)]
 const f=sat((t-a[0])/(b[0]-a[0]))
 return a.slice(1).map((x,j)=>{
  const k=j+1,m=(b[k]-c[k])*(b[0]-a[0])/(b[0]-c[0]),n=(d[k]-x)*(b[0]-a[0])/(d[0]-a[0])
  return x+f*(m+f*(3*(b[k]-x)-2*m-n+f*(2*(x-b[k])+m+n)))
 })
}
class Surface {
 constructor(){this.points=[];this.uv=[];this.col=[];this.idx=[];this.morph=[]}
 patch(n,m,point,skip){
  let k=this.points.length/3
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++,k++){
   const [x,y,z,rgb,uv=[i/n,j/m],delta]=point(i/n,j/m,i,j)
   this.points.push(x,y,z);this.uv.push(...uv);this.col.push(...rgb)
   if(delta)this.morph.push(...delta)
   if(i<n&&j<m&&!(skip&&skip(i,j)))this.idx.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
  }
 }
 ell(x,y,z,rx,ry,rz,col,delta,n=12,m=8){
  this.patch(n,m,(u,t)=>{const a=(u-.5)*tau,b=t*PI;return [x+rx*sin(a)*sin(b),y+ry*cos(b),z+rz*cos(a)*sin(b),tint(col,.8+.18*cos(a)),[.29+u*.15,.09+t*.14],delta]})
 }
 tube(pts,r,w,col,m=12,n=5){
  const line=new T.CatmullRomCurve3(pts.map(p=>v(...p)))
  const ps=line.getPoints(m),f=line.computeFrenetFrames(m,false)
  this.patch(n,m,(u,t,i,j)=>{
   const rad=r*(1-t)+t*w,a=u*tau
   const p=ps[j].clone().addScaledVector(f.normals[j],rad*cos(a)).addScaledVector(f.binormals[j],-rad*sin(a))
   return [p.x,p.y,p.z,tint(col,.8+.19*sin(a)),[.32+.12*u,.047+.168*t]]
  })
 }
 build(parent,mat){
  const g=new T.BufferGeometry()
  for(const [n,b,d] of [['position',this.points,3],['uv',this.uv,2],['color',this.col,3]])g.setAttribute(n,new T.Float32BufferAttribute(b,d))
  g.setIndex(this.idx);g.computeVertexNormals()
  if(this.morph.length){
   g.morphTargetsRelative=true
   g.morphAttributes.position=[new T.Float32BufferAttribute(this.morph,3)]
   const open=g.clone(),p=open.attributes.position
   for(let i=0;i<p.array.length;i++)p.array[i]+=this.morph[i]
   open.computeVertexNormals();const n=open.attributes.normal
   for(let i=0;i<n.array.length;i++)n.array[i]-=g.attributes.normal.array[i]
   g.morphAttributes.normal=[n]
   open.dispose()
  }
  const mesh=new T.Mesh(g,mat);parent.add(mesh);return mesh
 }
}
const ivory=[1.18,1.59,1.79],rust=[.31,.079,.042],blood=[.35,.012,.01]
function cranium(head,skin,raw,teeth,wet){
 // A hollow continuous face with a lip boundary shared by the gums and throat.
 const rows=[[-151,1,-40,2],[-136,55,-34,53],[-112,86,-32,83],[-76,98,-26,99],[-37,97,-21,107],[-9,91,-18,103],[0,92,-16,100],[25,94,-10,94],[47,84,-7,91],[66,76,-6,92],[90,72,6,83],[111,60,22,66],[127,44,42,49],[138,21,57,27],[141,1,60,1]]
 const face=new Surface(),cols=192,L=78,R=114,U=81,B=96,last=120
 function sculpt(i,j){
  const a=(i/cols-.5)*tau, q=abs(i-cols*.5)/18
  const y0=j<U?-151+215*j/U:j<=B?64+(j-U)*1.12:80.8+60.2*(j-B)/(last-B)
  const f=max(0,cos(a)),[rx,cz,rz]=sample(rows,y0),x=rx*sin(a),w=abs(x)
  const corner=pow(min(1,q),4)*(1-soft(1,1.48,q)),k=sat((j-U)/(B-U))
  const y=y0+corner*soft(44,64,y0)*(1-soft(81,107,y0))*(-4-5*k)+.028*x
  const G=(X,Y,Xr,Yr)=>exp(-(((w-X)/Xr)**2+((y-Y)/Yr)**2))
  const socket=G(39,0,26,18),circle=G(41,4,33,25),tears=G(48,19,26,16)
  const top=G(37,-19+.047*x,28,8),brow=G(43,-23,42,13)
  const tip=G(0,38,12,9),hole=G(9.5,42.5,5,3.4),wing=G(13.4,39,5.2,5.8)
  const nose=G(0,24,9.7,31),bridge=G(0,2,14,32)
  const hollow=G(63,61,23,20),fold=G(19+.54*(y-35),52,3,23)
  const d=58-8*pow(min(1,q),4)+.025*x
  const mouth=soft(1.42,.65,q),topLip=G(10,d+3.8,33,4.1)*mouth
  const baseLip=G(0,84-14*pow(min(1,q),4),35,3.4)*mouth
  const broad=G(0,76,42,34)
  const wrinkle=sin(w*.58+y*.65)*G(64,7,18,12)+sin(y*.95+.067*w)*G(14,-52,63,16)
  const relief=-19*socket-6*circle+7*brow+5*top+6*G(14,-18,8,15)
    +10*bridge+18*nose+13*tip-9*hole+9*wing-4*G(0,47,18,3.5)+3*G(5,53,3,10)
    +9*G(57,25,20,13)-12*hollow-4.2*fold+2*G(18+.45*(y-36),58,8,25)
    +8*broad+5*topLip+4.5*baseLip-4*G(0,94,21,8)+11*G(0,114,25,19)
    +.75*wrinkle+.44*nrm(x*.25,y*.25)
  const z=cz+rz*(cos(a)<0?cos(a):pow(f,.64))+relief*soft(.08,.64,f)
  const shade=(1-.82*G(38,-11,32,10))*(1-.98*circle)*(1-.94*socket)*(1-.96*hole)*(1-.71*fold)*(1-.44*hollow)*(1-.24*tears)
  let streak=0
  for(let b=0;b<5;b++){
   const offset=21+7.13*b+sin(b*12)*(x<0?2:-2)
   const w0=offset+.21*y+1.3*sin(.204*y+b)
   const g=exp(-(((w-w0)/(1.6+1.4*cos(b*6.9)))**2))
   streak+=g*soft(1,12,y)*(1-soft(23+18*sin(b+1),52+26*cos(b+Math.sign(x)),y))
  }
  const grit=nrm(x*.145,y*.127)*.25
  const stain=soft(.05,.4,topLip+baseLip+.54*broad+grit*2*G(0,95,49,18))
  const lum=(.81+.35*f+.076*wrinkle+grit)*max(.02,1-(1-shade+.84*streak)*soft(.21,.55,f))*(1-.62*soft(66,113,-y))
  const cornerVein=soft(54,67,y)*(1-soft(79,93,y))*soft(.73,.94,q)*(1-soft(1.18,1.56,q))
  const venous=.63*cornerVein+.32*cornerVein*abs(sin(1.74*x+.094*y))
  const browline=G(43,-23-5*cos(.093*(w-42))-.064*x,32,3.4)
  const c=tint([1.13-.65*stain,.97*(1.61-1.56*stain)*(1-venous),1.72*(1-.94*stain)*(1-venous)],lum*(1-.83*browline))
  const open=soft(U-.4,B+.3,j),width=1-soft(.71,2.9,q)
  const dx=6*sin(a*4)*G(0,73,57,43)-11*sin(a*2)*sin(PI*k)*soft(.5,.98,q)*(1-soft(1.2,1.89,q))
  const chin=soft(82,129,y0),lift=width*(1-.148*corner)
  const dy=(lift*(1-chin)+chin)*open*86-7*width*(1-open)*soft(49,65,y)
  const dz=-open*(width*(1-chin)+chin)*(7+8*soft(86,132,y))+3*width*soft(43,65,y)*(1-open)
  return [x*.001,-y*.001,z*.001,c,[.52+.00092*x,.155-y*.00095],[dx*.001,-dy*.001,dz*.001]]
 }
 face.patch(cols,last,(u,t,i,j)=>sculpt(i,j),(i,j)=>i>=L&&i<R&&j>=U&&j<B)
 const morph=[face.build(head,skin)]
 const rim=[]
 for(let i=L;i<R;i++)rim.push(sculpt(i,U))
 for(let i=U;i<B;i++)rim.push(sculpt(R,i))
 for(let i=R;i>L;i--)rim.push(sculpt(i,B))
 for(let i=B;i>U;i--)rim.push(sculpt(L,i))
 const throat=new Surface()
 throat.patch(rim.length,22,(u,t,i)=>{
  const [x,y,z,,uv,del]=rim[i%rim.length],f=1-t*t
  const groove=.0047*sin(PI*t)*(cos(u*tau*14+t*1.2)+.6*cos(t*33-1.8*sin(38*u))),g=(.21+.12*cos(59*u+4*t))*soft(.54,.09,t)
  const l=1-.19*soft(0,.08,t)*(1-soft(.08,.25,t))
  return [x*f*l,-.073+(y+.073)*f*l,z*(1-t)+t*.045+groove,tint([.42,.038,.045],g),uv,[del[0]*f,-.039+(del[1]+.039)*f,del[2]*f]]
 })
 morph.push(throat.build(head,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83})))
 const tongue=new Surface()
 tongue.patch(40,30,(u,t)=>{
  const a=u*tau,b=sin(PI*t),l=.047+.042*max(0,cos(a))
  return [.026*sin(a)*b,-.078+.004*cos(a)*b,.065+.012*cos(t*PI),[l,.008,.009],[u,t],[-.005*b,-.066+.010*cos(a)*b+.003*cos(4*a)*b,.013*(1-t)]]
 })
 morph.push(tongue.build(head,raw))
 const enamel=new Surface()
 for(const upper of [true,false]){
  const n=upper?13:12
  for(let i=0;i<n;i++){
   if((upper&&i===2)||(!upper&&i===8))continue
   const [x,y,z,,,delta]=sculpt(L+(i+.5)/n*(R-L),upper?U:B),factor=upper?1:-1
   const height=(.0117+.0028*sin(i*4.49+factor)+.0029*(i===3||i===9))*(i===6&&!upper?.52:1)
   const width=(upper?.00455:.0042)*(.91+.162*sin(i*2.52))
   const shear=.003*cos(3.7*i+factor)
   enamel.patch(9,10,(u,t)=>{
    const q=upper?t:1-t,a=(u-.5)*tau,r=sin(PI*pow(q,.83))**.32
    const l=(.125+.20*q+.077*cos(a)+.039*sin(5*a+q*2))*(.82+.25*sin((i+1)*19))*soft(-.16,.56,q)
    return [x+width*r*sin(a)+q*shear,y+factor*(.002-q*height),z-.0025+(upper?.003:-.002)+r*.0032*cos(a)-.001*cos(q*tau),tint([1,.82,.54],l),[u,q],delta]
   })
  }
 }
 morph.push(enamel.build(head,teeth))
 // Lacrimal strands follow both jaws. They retract into the gums when her mouth closes.
 const saliva=new Surface()
 for(const k of [2,4,6,22,31,33]){
  const [x,y,z,,,t]=sculpt(L+k,U),[bx,by,bz,,,b]=sculpt(L+k,B)
  saliva.patch(5,16,(u,v)=>{
   const rad=.00027+.0012*pow(abs(2*v-1),8),a=u*tau
   return [x*(1-v)+bx*v+sin(a)*rad,y+(by-y)*v,z+(bz-z)*v+.001+cos(a)*rad,[.27,.18,.13],[u,v],[
    t[0]*(1-v)+b[0]*v-.004*sin(v*PI),t[1]*(1-v)+b[1]*v,t[2]*(1-v)+b[2]*v-.007*sin(v*PI)
   ]]
  })
 }
 morph.push(saliva.build(head,wet))
 return morph
}
function crown(head,skin,raw,wet){
 const flesh=new Surface(),eye=new Surface(),hair=new Surface(),nostrils=new Surface()
 let seed=364789
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Cornea, pupil, socket and a single milky marble eye.
 for(const s of [-1,1]){
  const x=s*.039,y=.001*s,z=.053,lit=s<0
  nostrils.ell(s*.0098,-.042,.108,.0048,.0024,.0024,[.009,.002,.001])
  flesh.ell(s*.089,-.013,-.006,.015,.031,.021,ivory)
  flesh.tube([[s*.091,.011,.007],[s*.103,.006,.002],[s*.106,-.014,-.004],[s*.098,-.039,-.002]],.0036,.0022,ivory)
  eye.ell(x,y,z,.019,.014,.017,lit?[.171,.116,.094]:[.013,.003,.002],null,24,18)
  if(lit){
   eye.patch(64,21,(u,t)=>{
    const a=tau*u,cloud=.185+.087*cos(t*19+sin(a*8))+.056*nrm(cos(a)*3*t,sin(a)*3*t),l=cloud*soft(1,.69,t)
    return [x+.002+t*.013*sin(a),y+.001+t*.011*cos(a),z+.0188-.0069*t*t,[l+.012,l+.01,l+.005],[u,t]]
   })
  }
  
  eye.ell(x-.002,y+.004,z+(lit?.018:.016),.0014,.0014,.001,[.65,.68,.57])
  for(const b of [-1,1]){
   let lid=[]
   for(let j=0;j<=14;j++){
    const q=j/14
    lid.push([x+s*(.048*q-.024),y+(b===1?.012:-.010)*sin(PI*q)+.005*(q-.5),.065+.008*sin(PI*q)-.014*q+.008*(1-q)])
   }
   flesh.tube(lid,.0038,.0032,[.49,.235,.191],17)
  }
  for(let i=0;i<39;i++){
   const a=rng()*.003
   if(i%4!==0)continue
   hair.tube([[s*(.016+i*.00114),.023+a+.004*sin(i*.18),.097-.019*i/39],[s*(.03+i*.001),.026+a+.004*sin(i*.18),.097-.023*i/39],[s*(.041+i*.001),.025-.003*i/39,.088-.027*i/39]],.00038,.00007,[.065,.044,.029],4,3)
  }
 }
 nostrils.build(head,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));flesh.build(head,skin);eye.build(head,new T.MeshStandardMaterial({vertexColors:true,roughness:.29,side:T.DoubleSide}))
 const ash=[.046,.035,.026]
 hair.patch(112,40,(u,t)=>{
  const a=(u-.5)*tau
  const b=t*(1.92-.939*cos(a)+.036*sin(14*a)+.022*cos(26*a)+.057*exp(-a*a/.084))
  const r=.114+.005*cos((b-1)*2.2)+.0015*sin(a*45+2*t)+.0014*cos(a*76-t)
  return [r*sin(a)*sin(b),.161*cos(b)-.005,-.024+(r+.014)*cos(a)*sin(b),tint(ash,.71+.35*sin(33*a)+.32*cos(41*a)+.09*cos(t*5))]
 })
 hair.ell(.035,.059,-.135,.062,.067,.062,tint(ash,.42),null,35,20)
 for(let i=0;i<192;i++){
  const s=i%2?1:-1,a=rng()*.4+.76,b=rng(),f=rng(),end=.118+.176*f
  const r=.099+.019*b,x=r*s,thick=rng()**2*.00215+.00028
  const path=[[.012*s,.137,-.034],[s*.083,.097,.023-.038*b],[x,.044,.032-.081*b],[x*1.08,-.015,.044-.115*b],[x*(1.06+.22*f),-.075,.048-.127*b],[x*(.95+.22*f),-end*.74,.083-.154*b],[x*(.91+.4*f),-end,.073-.187*b]]
  if(i<32){
   const x=s*(.054+.017*b)
   path[0]=[x*.1,.131,.023];path[1]=[x*.62,.087,.071];path[2]=[x*a,.053,.085];path[3]=[x*(1.03+.37*f),.016,.097-.02*f];path[4]=[x*1.42,-.034,.094-.036*f]
   path.splice(5,2,[s*(.083+.019*f),-.113,.089-.03*f])
  }
  hair.tube(path,thick,.00009,tint(ash,.26+.99*rng()+.7*(i%8===0)),13,3)
 }
 hair.build(head,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.69}))
}
function garment(root,lace,skin){
 const body=new Surface(),hem=new Surface(),collar=new Surface()
 const rows=[[0,.084,.068,0,.013],[.028,.199,.106,0,.018],[.074,.234,.128,0,.021],[.162,.206,.153,.005,.017],[.26,.182,.132,.012,.008],[.36,.163,.151,.019,.032],[.49,.21,.196,.024,.064],[.622,.22,.196,.023,.055],[.773,.208,.159,.012,.032],[.971,.201,.147,-.009,.019],[1.198,.229,.156,-.02,.012],[1.46,.285,.196,-.044,-.007],[1.595,.301,.225,-.048,-.039]]
 body.patch(120,97,(u,t,i,j)=>{
  const a=(u-.5)*tau
  const d=1.595*t,[rw,rd,x,z]=sample(rows,d)
  const split=sin(17*a+sin(4*d)+.26*sin(29*a+7*d))
  const growth=.004+.019*t
  const tuck=growth*(split+.42*sin(31*a+sin(d*6))+.22*cos(48*a-d*5))+(.0024+.0035*(1-t))*sin(5*a+33*d)
  const stain=soft(.48,.97,t+.037*nrm(a,d)+.08*sin(a*3))
  const shade=(.84+.14*split+.05*cos(d*26))*(1-.8*stain)*(1-.4*soft(.16,.34,d)*(1-soft(.31,.44,d)))
  const y=-d+soft(.79,.998,t)*(.075*sin(2*a+1)+.036*sin(17*a)+.031*nrm(a*4,12*t))
  return [x+(rw+tuck)*sin(a),y,z+(rd+tuck)*cos(a),tint([.87,.96,1.04],shade),[u,.998-.674*t]]
 },(i,j)=>j>79+14*(.5+.5*sin(i*.12))&&(i%29===1||i%43===5))
 body.build(root,lace)
 hem.patch(72,26,(u,t)=>{
  const a=(u-.5)*tau
  return [-.046+(.187+.066*t)*sin(a),-.67-.994*t,.004+(.132+.043*t)*cos(a),[.038,.027,.026],[u,.52-.2*t]]
 })
 hem.build(root,lace)
 for(const s of [-1,1]){
  // Separate shoulder straps and a grease-black welt at the wrist of the neck.
  collar.tube([[0,-.102,.166],[s*.076,-.077,.154],[s*.129,-.039,.099],[s*.126,-.006,.034],[s*.097,-.027,-.062]],.006,.004,ivory)
 }
 for(let i=0;i<5;i++)collar.ell(0,-.126-.038*i,.165+.009*sin(i*1.1),.006,.006,.004,[.43,.28,.16])
 collar.build(root,skin)
 const neck=new Surface()
 neck.patch(40,22,(u,t)=>{
  const a=(u-.5)*tau,r=.047+.038*(1-t)+.003*cos(8*a+t)
  return [r*sin(a),-.047+.289*t,.018+.022*t+r*cos(a),tint(ivory,(.58+.22*sin(5*a-t*3))*(1-.71*t)),[.23+.26*u,.07+.19*t]]
 })
 neck.build(root,skin)
}
function arms(parent,s,lace,skin,raw){
 const upper=node(parent,s*.19,-.073,.015),fore=node(upper,0,-.34,0),wrist=node(fore,0,-.309,.002)
 function sleeve(p,sleeveLength,rTop,rEnd){
  const cloth=new Surface()
  cloth.patch(32,24,(u,t)=>{
   const a=(u-.5)*tau,r=(rTop+(rEnd-rTop)*t+.004*sin(a*9+2*t)+.002*cos(a*3+t*37))*(.44+.56*soft(0,.17,t))
   return [r*sin(a),.061-(sleeveLength+.076)*t,r*cos(a),tint([.91,.98,1.04],.77+.16*sin(9*a+t*2)),[.24+.32*u,.98-.62*t]]
  })
  cloth.build(p,lace)
 }
 sleeve(upper,.34,.083,.054);sleeve(fore,.305,.059,.05)
 const b=new Surface(),bone=new Surface()
 b.ell(0,-.041,0,.038,.073,.025,ivory)
 for(let i=0;i<5;i++){
  const tx=(i-2)*.017*s,thumb=i===0
  const end=-.153-.037*sin(i*.78)+.048*thumb,xend=tx*(1.41+.44*thumb),z=.034-.019*cos(i*3)
  b.tube([[tx*.62,-.051,0],[tx*1.1,-.093,-.006],[xend*.99,end+.036,.008],[xend,end,z]],.013,.0065,tint(ivory,.72),9,7)
  bone.tube([[xend,end+.011,z-.013],[xend,end-.011,z+.002],[xend*.93,end-.027,z+.021]],.0067,.0001,[.188,.107,.086],6)
 }
 b.build(wrist,skin);bone.build(wrist,raw)
 return {upper,fore,wrist,s}
}
export function createSpecter(){
 const root=node(),spine=node(root,0,1.664),head=node(spine,0,.224,.077)
 const tex=new T.TextureLoader().load(warp)
 tex.anisotropy=3;tex.colorSpace=T.SRGBColorSpace
 const make=setup=>new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,...setup})
 const skin=make({map:tex,bumpMap:tex,bumpScale:.00076,roughness:.61,emissiveMap:tex,emissive:0x1d1a14,emissiveIntensity:.22})
 const lace=make({map:tex,bumpMap:tex,bumpScale:.00154,roughness:.86})
 const raw=make({roughness:.49}),enamel=make({roughness:.36}),wet=make({roughness:.15,transparent:true,opacity:.55,depthWrite:false})
 const grimace=cranium(head,skin,raw,enamel,wet)
 crown(head,skin,raw,wet)
 garment(spine,lace,skin)
 const limbs=[-1,1].map(s=>arms(spine,s,lace,skin,raw))
 function animate(t,h=0){
  const breath=sin(1.7*t),spasm=pow(max(0,cos(t*2.12)),12)*sin(t*34)
  spine.rotation.set(.052+.01*breath,.047*sin(.82*t),.045+.02*sin(t*.57))
  spine.position.y=1.664+.005*breath
  head.position.set(-.017+.008*sin(t*.67),.224-.049*h+.003*breath,.094+.126*h)
  head.rotation.set(.112-.145*h+.021*sin(1.43*t)+.04*spasm,.05*cos(t*1.79)+.048*spasm,.223-.367*h+.033*sin(t*1.24)+.068*spasm,'YXZ')
  for(const m of grimace)m.morphTargetInfluences[0]=.012+.012*breath+h*(.94+.036*sin(t*13))
  for(const {s,upper,fore,wrist} of limbs){
   upper.rotation.set(.081-h*1.27+.042*sin(.91*t+s),.17*s,s*(.085+.24*h))
   fore.rotation.set(-.136-.58*h+.052*cos(t*1.16+s),-.068*s,s*(.036*sin(1.63*t)+.058))
   wrist.rotation.set(.112+.21*h,-s*(.79-.65*h),s*.082*sin(1.8*t+s))
  }
 }
 animate(0)
 return {root,head,animate}
}

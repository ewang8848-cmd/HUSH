import * as T from 'three'

// The long axis follows the floor. Distal end towards +Z. All coordinates in metres.
const {cos,sin,PI,max,min,abs,pow} = Math, tau=PI*2
const mix=(a,b,t)=>a+(b-a)*t, clamp=t=>max(0,min(1,t)), V=T.Vector3
const colors=new Map()
function tint(hex){
 if(!colors.has(hex)) colors.set(hex,new T.Color(hex))
 return colors.get(hex)
}
let shared
function surfaces(){
 if(shared)return shared
 // Fine cloth fibres / skin mottling; one tiny, shared texture for all the props.
 const n=128, bytes=new Uint8Array(n*n*4)
 let k=2117,rand=()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)
 const noise=new Float32Array(n*n).map(rand)
 function value(i,j,step){
  const a=i/step,b=j/step,x=a|0,y=b|0
  const sample=(x,y)=>noise[(x*step%n)+(y*step%n)*n]
  return mix(mix(sample(x,y),sample(x+1,y),a-x),mix(sample(x,y+1),sample(x+1,y+1),a-x),b-y)
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  let f=122+value(i,j,32)*47+value(i,j,8)*33+value(i,j,4)*25+36*rand()-16*((i+j)%2)
  f=clamp((f-26-34*value(i,j,16)*value(i,j,2))*1.12/255)*255
  bytes.set([f,f,f,255],(i+j*n)*4)
 }
 const map=new T.DataTexture(bytes,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 shared=[.79,.36].map((roughness,i)=>new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:map,bumpScale:i?.00067:.0034,roughness,side:T.DoubleSide}))
 return shared
}

export function makeRemains(kind='arm',seed=1){
 const leg=kind==='leg'
 seed=(Number(seed)>>>0)+4521
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const phase=rnd()*tau,grit=a=>sin(4*a+phase)+.64*cos(a*9+.6)+.34*sin(17*a+phase)
 const skin=[0xcdb299,0xcfb1a1,0xb3a194,0xbda592][seed%4]
 const coat=leg?[0x54514e,0x45403f,0x4b463e,0x424549][seed%4]:[0xb0a395,0x979384,0x9e9185,0x827970][seed%4]
 const red=0x790f0b,clot=0x340509,sinew=0xb83c2f,marrow=0xe5c4a1,oxford=0x3c2c26
 const parts=[0,1].map(()=>({p:[],c:[],uv:[],i:[]}))
 // Each profile is baked directly into a single indexed buffer per surface.
 function grid(w,h,wet,fn){
  const {p,c,uv,i}=parts[+wet]
  for(let b=0;b<=h;b++)for(let a=0;a<=w;a++){
   const u=a/w,v=b/h
   let [x,y,z,color,l=1,dye=0,ink=red]=fn(u,v,a,b)
   let t=clamp(dye),base=tint(color),stain=tint(ink)
   let amp=l*(.89+.22*rnd())*(.46+.54*clamp(y*30))
   const k=p.length/3
   c.push(mix(base.r,stain.r,t)*amp,mix(base.g,stain.g,t)*amp,mix(base.b,stain.b,t)*amp)
   p.push(x,max(.001,y),z)
   uv.push((x+y*.37)*3.5,(z+y*.82)*3.5)
   if(a<w&&b<h)i.push(k,k+1,k+w+1,k+1,k+w+2,k+w+1)
  }
 }
 // Tilted elliptical layers. Each row is z, center x/y, radii x/y, local shade.
 function profile(rows,tone,n=14,wet=false,wave=null){
  grid(n,rows.length-1,wet,(u,v,_,j)=>{
   const [z,x,y,w,h,l=1]=rows[j],a=u*tau
   const [fold=1,dz=0,shade=1,dye=0,ink=red,dx=0,dy=0]=wave?wave(a,v,j):[]
   return [x+w*cos(a)*fold+dx,y+h*sin(a)*fold+dy,z+dz,tone,l*shade,dye,ink]
  })
 }
 function oval(x,y,z,w,h,d,color,wet=false,count=8,ang=0,tilt=0){
  grid(count,5,wet,(u,v)=>{
   const a=tau*u,t=PI*v,fx=w*cos(a)*sin(t),fz=-d*cos(t),fy=h*sin(a)*sin(t)
   return [x+cos(ang)*fx+sin(ang)*fz,y+fy+tilt*fz,z+cos(ang)*fz-sin(ang)*fx,color,.85+.15*sin(a)]
  })
 }
 function line(points,r0,r1,col,wet=false,n=6,edges=5){
  const spline=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
  const path=spline.getPoints(n),f=spline.computeFrenetFrames(n,false)
  grid(edges,n,wet,(u,v,a,j)=>{
   const r=mix(r0,r1,v),p=path[j].clone().addScaledVector(f.normals[j],cos(u*tau)*r).addScaledVector(f.binormals[j],sin(u*tau)*r)
   return [p.x,p.y,p.z,col]
  })
 }
 function stump(z,x,r,h){
  const y=h+.006,s=.58*h
  function shape(a){return 1+.063*grit(a)}
  const fibers=[[0,0,.34],[.22,.007,.39],[.36,-.005,1.06],[.53,-.002,.61],[.61,-.009,1.03],[.76,.001,.51],[.85,-.006,.72],[.9,-.019,.92],[1,.002,.81]]
  grid(34,8,true,(u,v,_,j)=>{
   const a=tau*u,[f,d,l]=fibers[j],k=f*shape(a)
   return [x+cos(a)*r*k,y+sin(a)*h*k,z+s*sin(a)*k+d+f*.009*grit(a)+(.5-rnd())*.009*f, j>6?red:j%2?clot:sinew,l,.44*rnd(),red]
  })
  profile([[z,x,y,r,h],[z+.043,x,y,r*1.005,h],[z+.124,x,y,r*.95,h*.95]],red,34,true,
    (a,v)=>[mix(shape(a),1,v),(s*sin(a)+.009*grit(a))*(1-v),.7+.2*grit(a)])
  profile([[-.058,.08,.10,.031,.038,.54],[-.053,.07,.07,.187,.17,.97],[-.046,.06,.045,.19,.15,.78],[-.029,.038,.022,.15,.145,.77],[.014,.04,.02,.21,.19,.49]].map(([d,c,b,w,a,l])=>[z+d,x+c*r,y+b*h,w*r,a*h,l]),marrow,10,true,
    (a,v)=>[1+.093*grit(a),.006*grit(a)*(1-v),1,v*.89,red])
  for(let j=0;j<11;j++){
   let a=j*2.399,f=.42+.41*rnd()
   oval(x+r*f*cos(a),y+h*f*sin(a),z+s*f*sin(a)-.008,r*.16,h*(.1+.09*rnd()),.018,j%4?red:sinew,true,6)
  }
  for(let j=0;j<6;j++){
   let a=rnd()*PI
   line([[x+.74*r*cos(a),y+.78*h*sin(a),z+.047*sin(a)],[x+.7*r*cos(a),y+.64*h*sin(a),z-.022],[x+.46*r*cos(a),y+.19*h*sin(a),z-.038-rnd()*.034]],.004,.0014,j%2?red:0xa9523f,true,5)
  }
 }
 function sleeve(rows,wrinkles){
  const start=parts[0].p.length/3
  profile(rows,coat,25,false,(a,v,j)=>{
   const folds=.52*sin(a*8+v*6)+.3*cos(a*13+v*11)+.25*sin(a*4-v*12)
   const creases=sin(v*36+sin(a*2+v*3)*2.1)+.56*sin(v*54+sin(a*3)*1.82)
   const rag=grit(a),edge=clamp(1-v*3)
   const scale=1+(.068+.033*edge)*folds+.048*creases*wrinkles(v)
   const dye=clamp(1.28-v*3.8+.21*rag+.49*rnd()**10)
   return [scale,edge*(.018*rag+.034*sin(a))+.007*sin(2*a+v*13),.76+.14*folds+.15*creases*wrinkles(v),dye,j<3&&sin(a*4)>.2?red:clot]
  })
  // Sample the folded cloth itself, including the alternating diagonals at creases.
  function garment(u,v,offset=.002){
   const lo=clamp(v)*(rows.length-1),left=clamp(u)*25
   const j=min(rows.length-2,lo|0),i=min(24,left|0)
   const x=left-i,y=lo-j
   const vertex=(i,j)=>new V().fromArray(parts[0].p,(start+j*26+i)*3)
   const p=x+y<=1?vertex(i,j).multiplyScalar(1-x-y).addScaledVector(vertex(i+1,j),x).addScaledVector(vertex(i,j+1),y):
    vertex(i+1,j+1).multiplyScalar(x+y-1).addScaledVector(vertex(i,j+1),1-x).addScaledVector(vertex(i+1,j),1-y)
   p.x+=cos(tau*u)*offset;p.y+=sin(tau*u)*offset
   return [p.x,p.y,p.z]
  }
  if(leg)grid(2,(rows.length-1)*3,false,(u,v,i)=>[...garment(.24+(u-.5)*.01,v,i===1?.0025:.00015),0x463832,i===1?1:.48])
  // Irregular soaked spots over the torn fabric.
  for(let dot=0;dot<35;dot++){
   const u=.025+rnd()*.45,v=.088+rnd()**1.65*.47,r=.003+.013*rnd()**3
   grid(6,1,true,(q,w)=>[...garment(u+r*cos(tau*q)*w,v+r*sin(tau*q)*w*1.1,.0017),dot%2?red:clot])
  }
  const [z,x,y,rx,ry]=rows[0]
  for(let k=0;k<14;k++){
   const angle=phase+tau*k/14,sw=.13+rnd()*.26,l=.012+.058*rnd()
   grid(2,3,false,(u,v)=>{
    let a=angle+(u-.5)*sw*(1-v*.82)+v*.08
    const r=1+.075*grit(a)+v*.045
    return [x+rx*r*cos(a),y+ry*r*sin(a)-.021*v*v,z+.024-l*v+.028*sin(a)+.016*grit(a),coat,1,.68+.3*rnd(),k%3?clot:red]
   })
  }
 }
 function arm(){
  stump(-.365,-.027,.067,.067)
  sleeve([[-.324,-.021,.076,.076,.075,.86],[-.299,-.009,.079,.08,.078],[-.286,-.004,.081,.083,.079],[-.248,.012,.077,.077,.074],[-.215,.021,.072,.068,.071],[-.189,.033,.072,.074,.072],[-.16,.037,.069,.066,.068],[-.131,.041,.062,.062,.061],[-.113,.045,.055,.067,.057],[-.098,.046,.056,.058,.054,.7],[-.074,.037,.057,.057,.052],[-.058,.035,.06,.063,.058],[-.04,.031,.057,.065,.057],[-.018,.024,.058,.059,.057],[-.003,.018,.057,.067,.058],[.015,.014,.057,.062,.055],[.035,.006,.054,.059,.053],[.05,.002,.055,.061,.054]],v=>.6+.8*v)
  profile([[.021,.009,.05,.046,.043,.43],[.053,.001,.051,.046,.04,.72],[.079,-.006,.048,.043,.041],[.10,-.013,.045,.042,.039],[.13,-.021,.039,.039,.036],[.173,-.031,.035,.035,.031],[.187,-.034,.035,.036,.033],[.201,-.038,.035,.037,.030],[.213,-.039,.034,.036,.028],[.224,-.041,.035,.041,.03],[.244,-.042,.039,.05,.032],[.264,-.044,.04,.052,.03],[.281,-.044,.042,.052,.026],[.301,-.044,.042,.05,.025],[.316,-.043,.041,.04,.021],[.328,-.044,.04,.019,.01]],skin,19,false,
  (a,v)=>[1+.015*grit(a),.0015*cos(2*a+v*3),1,clamp(.3-v*.62+.12*sin(a*3)+.1*rnd()),0x7b4944])
  // Rolled shirt cuff
  profile([[.004,.016,.056,.057,.051,.55],[.011,.014,.06,.067,.057,.95],[.023,.009,.06,.069,.062,.72],[.032,.008,.059,.059,.055,.55],[.044,.004,.062,.062,.055,.95],[.054,.001,.061,.059,.052,.7],[.06,0,.056,.059,.054],[.071,-.005,.052,.052,.045],[.068,-.006,.051,.044,.04,.6]],coat,21,false,(a,v)=>[1+.048*grit(a),.01*sin(2*a+v*1.4),.9,.12+.67*rnd()**7])
  oval(.034,.108,.041,.009,.003,.009,0x9e8c74)
  for(let i=0;i<4;i++){
   // Arched knuckles, bent tips and small split nails.
   let q=i-1.5,k=-.043+q*.024,o=q*.011-.006,l=[.073,.097,.113,.104][i],u=[.0119,.0128,.0135,.013][i]
   let z=.308-.005*q*q,y=.041-.005*abs(q),curl=rnd()*.007
   const pts=[[-.16,.73,.002],[-.025,.99,.006],[.035,1.05,.007],[.12,.89,.008],[.34,.78,.009],[.405,.93,.009],[.485,.89,.007],[.55,.77,.004],[.71,.73,-.003],[.748,.77,-.009],[.84,.71,-.014],[.925,.68,-.019],[.98,.52,-.023],[1,.15,-.025]]
   profile(pts.map(([v,w,h])=>[z+v*l,k+o*v,y+h+curl*v,w*u,w*u]),skin,8,false,
    (a,v,j)=>[1,0,1-(j===3||j===7?.15:0),.1+.07*sin(a)+.42*v**4+.25*rnd()**5,0x712420])
   oval(k+o*.89,y-.009+curl*.85,z+l*.875,u*.52,.0029,.0078,i===1?0x922120:0xb28e78,true,8,Math.atan2(o,l),-.61)
   line([[-.038+q*.011,.060,.206],[-.043+q*.017,.068-.004*abs(q),.253],[k,.064-.004*abs(q),z],[k+o*.2,y+.017,z+.02]],.0038,.0016,0xbfa48d,false,7)
  }
  // Separated thumb and thenar pad.
  line([[-.014,.033,.217],[.003,.035,.24],[.019,.022,.258],[.035,.014,.274],[.047,.012,.304]],.026,.0115,skin,false,11,9)
  oval(.047,.013,.303,.0126,.012,.014,0xb59184)
  oval(.053,.022,.301,.006,.0027,.009,0xaa7f79,true,8,.3)
  line([[-.012,.085,.084],[-.018,.08,.099],[-.012,.072,.133],[-.03,.066,.182],[-.054,.061,.209]],.0012,.0016,0xa79588)
  line([[-.02,.079,.102],[-.03,.071,.125],[-.039,.064,.159],[-.043,.065,.186]],.0028,.0011,red,true)
  for(let j=0;j<8;j++){
   const x=-.026+rnd()*.031
   oval(x,.082-.019*abs(x+.014)/.03,.098+rnd()*.022,.001+rnd()*.001,.0015,.0022,clot,true,6)
  }
 }
 function trouser(){
  stump(-.449,.028,.093,.093)
  sleeve([[-.408,.021,.102,.103,.098],[-.39,.018,.103,.108,.103],[-.373,.014,.102,.108,.098],[-.351,.012,.1,.104,.099],[-.309,.004,.098,.098,.095],[-.265,-.004,.092,.091,.089],[-.235,-.011,.089,.089,.086],[-.198,-.023,.086,.081,.081],[-.169,-.03,.084,.084,.085],[-.142,-.035,.078,.077,.073],[-.111,-.038,.073,.071,.069],[-.076,-.05,.068,.067,.064],[-.060,-.051,.065,.068,.068],[-.04,-.048,.066,.064,.066],[-.015,-.043,.062,.068,.064],[.015,-.03,.069,.067,.061],[.039,-.022,.07,.072,.071],[.068,-.017,.070,.073,.066],[.095,-.014,.069,.078,.069],[.119,-.01,.066,.074,.064],[.158,-.011,.063,.07,.063],[.183,-.012,.059,.066,.058],[.216,-.014,.058,.062,.06],[.226,-.011,.054,.058,.054],[.246,-.008,.051,.066,.056],[.252,-.008,.057,.062,.053],[.267,-.009,.055,.068,.054],[.286,-.009,.056,.061,.052],[.293,-.009,.052,.065,.054],[.315,-.009,.052,.062,.051],[.319,-.009,.052,.053,.043]],v=>.65+.75*pow(abs(sin(5*v)),2))
  profile([[.288,-.012,.053,.048,.047],[.31,-.015,.052,.043,.048],[.34,-.016,.053,.041,.05],[.366,-.017,.054,.043,.049],[.397,-.02,.057,.049,.056]],0x2b2824)
  // Old leather shoe resting on its outside edge. Sole extends along X.
  function shoe(rows,color,shine=false,t=0){
   grid(14,rows.length-1,shine,(u,v,_,i)=>{
    let [x,w,b,z,l=1]=rows[i],a=u*tau
    let f=sin(a),e=cos(a),sx=Math.sign(f)*pow(abs(f),.74),sy=Math.sign(e)*pow(abs(e),.74)
    return [x,.009+w*(1+sy)+t,z+sx*b,color,l,.15*rnd()]
   })
  }
  shoe([[-.106,.005,.012,.429],[-.101,.033,.033,.422],[-.087,.048,.049,.416],[-.07,.05,.058,.41],[-.037,.053,.066,.400],[-.008,.053,.068,.394],[.019,.05,.074,.386],[.046,.045,.072,.386],[.062,.046,.059,.394],[.084,.051,.049,.403],[.101,.056,.046,.409],[.129,.058,.039,.417],[.153,.055,.034,.419],[.178,.048,.031,.421],[.194,.034,.024,.428],[.202,.017,.012,.433],[.206,.002,.004,.437]],oxford,true)
  shoe([[-.111,.003,.002,.468],[-.105,.029,.014,.468],[-.084,.05,.014,.468],[-.067,.055,.014,.468],[-.019,.054,.014,.468],[.02,.043,.013,.465],[.07,.051,.014,.458],[.122,.061,.016,.457],[.152,.058,.016,.457],[.181,.053,.016,.456],[.2,.037,.014,.454],[.211,.019,.009,.445],[.213,.005,.002,.445]],0x181618)
  shoe([[-.108,.012,.008,.492],[-.089,.045,.012,.493],[-.059,.05,.015,.493],[-.018,.049,.014,.493],[-.014,.046,.014,.493],[-.013,.014,.002,.493]],0x221b18)
  line([[-.102,.062,.467],[-.083,.103,.465],[-.027,.111,.458],[.026,.091,.454],[.126,.129,.447],[.171,.116,.444],[.209,.047,.438]],.003,.0024,0x785335,false,26)
  line([[.116,.058,.373],[.107,.104,.383],[.106,.12,.404],[.107,.12,.449]],.0016,.0014,0x231713,false,8)
  for(let j=0;j<4;j++){
   const x=.015+.015*j,z=.31+.009*j
   oval(x,.088,z+.012,.004,.004,.005,0x6a4b33,true)
   line([[x-.005,.02,z+.021],[x+.001,.056,z+.001],[x+.01,.093,z+.021]],.0023,.0022,0x170e0a,false,5)
  }
  line([[.018,.086,.342],[.058,.128,.354],[.069,.1,.343],[.02,.085,.342],[-.035,.107,.337],[-.058,.094,.344],[.014,.086,.332],[-.02,.085,.317]],.0026,.0018,0x251712,false,20)
 }
 if(leg)trouser();else arm()
 const group=new T.Group()
 group.name=leg?'Fallen victim / leg':'Fallen victim / arm'
 const mats=surfaces()
 const sign=rnd()<.5?-1:1
 parts.forEach(({p,c,uv,i},k)=>{
  let geom=new T.BufferGeometry()
  for(let [attr,values,n] of [['position',p,3],['uv',uv,2],['color',c,3]])geom.setAttribute(attr,new T.Float32BufferAttribute(values,n))
  geom.setIndex(i);geom.computeVertexNormals()
  let mesh=new T.Mesh(geom,mats[k])
  mesh.scale.x=sign
  group.add(mesh)
 })
 const bounds=new T.Box3().setFromObject(group)
 const center=bounds.getCenter(new V())
 for(const mesh of group.children)mesh.position.set(-center.x,0,-center.z)
 return group
}

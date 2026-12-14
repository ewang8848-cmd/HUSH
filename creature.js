// The Lady. Dimensions are in metres. Anatomical cross sections run from top to bottom.
import * as T from 'three'
import skinFile from './creature.jpg'
import faceFile from './face.jpg'
const {sin, cos, abs, exp, pow, sqrt, PI, min, max} = Math, TAU=2*PI
const sat = x=>max(0,min(x,1))
function smooth(a,b,x){ const t=sat((x-a)/(b-a));return t*t*(3-2*t) }
function group(parent,x=0,y=0,z=0){
  const o=new T.Group()
  o.position.set(x,y,z)
  if(parent)parent.add(o)
  return o
}
function cross(section,x) {
  let i=1
  while(i<section.length-1 && section[i][0]<x)i++
  const a=section[i-1],b=section[i],p=section[max(0,i-2)],q=section[min(section.length-1,i+1)]
  const w=b[0]-a[0], t=sat((x-a[0])/w)
  return a.slice(1).map((v,j)=>{
    const k=j+1, d=b[k]-v
    const v1=w*(b[k]-p[k])/(b[0]-p[0]), v2=w*(q[k]-v)/(q[0]-a[0])
    return v + t*(v1+t*(3*d-2*v1-v2+t*(v1+v2-2*d)))
  })
}
// Build indexed, vertex-shaded pieces per joint. Geometry at the same joint gets one draw call.
class Part{
  constructor(){this.p=[];this.uv=[];this.c=[];this.f=[];this.delta=[]}
  vertex(x,y,z,u,v,lum=1,r=1,g=1,b=1){
    this.p.push(x,y,z);this.uv.push(u,v);this.c.push(lum*r,lum*g,lum*b)
  }
  grid(w,h,fn){
    let k=this.p.length/3
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++,k++){
      fn(i/w,j/h,i,j)
      if(j<h && i<w)this.f.push(k,k+w+1,k+1,k+1,k+w+1,k+w+2)
    }
    return this
  }
  build(node,material){
    const geo=new T.BufferGeometry()
    for(const [n,a,d] of [['position',this.p,3],['uv',this.uv,2],['color',this.c,3]])geo.setAttribute(n,new T.Float32BufferAttribute(a,d))
    geo.setIndex(this.f)
    if(this.delta.length) {
      geo.morphTargetsRelative=true
      geo.morphAttributes.position=[new T.Float32BufferAttribute(this.delta,3)]
    }
    geo.computeVertexNormals()
    const m=new T.Mesh(geo,material)
    m.castShadow=true
    node.add(m)
    return m
  }
  // Section rows: distance down the bone, X/Z radii, X/Z offsets, baked cavity tint.
  section(rows,n=16,j=rows.length*2,amplitude=.028,uv=[.2,.55,.30,.014],rgb=[.92,1.02,1.11]){
    this.grid(n,j,(u,v)=>{
      const a=(u-.5)*TAU, y=rows[0][0]+(rows.at(-1)[0]-rows[0][0])*v
      const [rx,rz,x=0,z=0,shade=1]=cross(rows,y)
      const sc=1+amplitude*(.75*sin(a*5+v*7)+.6*cos(a*3-v*6)+.3*sin(a*11-v*5))
      this.vertex(x+rx*sin(a)*sc,-y,z+rz*cos(a)*sc,uv[0]+uv[1]*u,uv[2]+(uv[3]-uv[2])*v,shade*(1+.15*sin(a+1)),...rgb)
    })
    return this
  }
  // Soft vessels, tendons, collar piping and nail tips.
  cord(path,r1,r2,col,n=8,sides=5){
    const line=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
    const pts=line.getPoints(n),frame=line.computeFrenetFrames(n,false)
    this.grid(sides,n,(u,v,i,j)=>{
      const a=u*TAU,r=r1*(1-v)+r2*v
      const p=pts[j].clone().addScaledVector(frame.normals[j],cos(a)*r).addScaledVector(frame.binormals[j],-sin(a)*r)
      this.vertex(p.x,p.y,p.z,.25+.03*u,.286-.12*v,1,...col)
    })
    return this
  }
}

function makeHead(head,face,skin,pigment) {
  // Coordinates in source face space. Geometry recesses the eye sockets, palate and nostrils.
  const contour=[
    [5, 12,-106,-115],[32,149, 57,-278],[100,276,189,-364],[202,362,287,-416],
    [304,399,332,-435],[410,411,333,-427],[520,416,323,-410],[620,399,323,-366],
    [707,384,312,-327],[806,350,302,-263],[920,338,312,-195],[1000,310,305,-114],
    [1095,225,312,18],[1160,155,306,93],[1200,108,292,141],[1231,73,272,190],[1246,19,241,222]
  ]
  const unit=.000405
  function relief(x,y){
    const xx=abs(x),eye=505-x*.023
    const G=(u,v,w,d)=>exp(-(((xx-u)/w)**2+((y-v)/d)**2))
    let d=-76*G(192,eye,145,89)+47*G(194,eye,70,39) // eye sockets and eyes
      +45*G(205,395-x*.08,183,55) +33*G(76,419,49,70)
      +23*G(260,606,95,58)-30*G(267,774,85,118)
      +70*G(0,565,55,120)+105*G(0,672,71,46)+58*G(74,680,35,35)
      -26*G(59,714,25,19)+11*G(35,754,48,37)
      +36*G(0,876,156,140)+14*G(0,795,119,24)+23*G(0,976,136,32)
      -35*G(185,868,51,66)-21*G(0,1019,100,24)+47*G(0,1114,115,85)
    // Side folds around the mouth and relief between teeth.
    d+=15*G(98+.55*(y-645),755,28,110)-15*G(82+.52*(y-650),746,14,100)
    d-=6*pow(.5+.5*cos(xx*.131),6)*G(0,874,156,86)
    return d
  }
  // The lip edge is an actual hole in the face surface. Its boundary vertices also
  // anchor the gums and throat, so the teeth and skin stay joined through a bite.
  const part=new Part(),cols=112,le=35,ri=77
  const rows=[5,12,23,36,51,70,91,114,138,165,194,221,247]
  for(let i=268;i<795;i+=8)rows.push(i)
  const top=rows.length
  rows.push(798,802,810,822,837,850,862,874,886,898,910,922,930,939,947,954,961,967)
  const base=rows.length-1
  rows.push(972,979,987,996,1007,1018,1027,1035,1044,1055,1064,1074,1084,1095,1107,1116,1127,1138,1148,1158,1169,1181,1194,1208,1220,1232,1241,1246)
  const fib=(x,y)=>.47*sin(x*.134+y*.308)+.32*sin(x*.61-y*.337)+.21*sin(x*.041+y*.098)
  function stains(x,y){
    const ridge=fib(x,y),r=abs(x),g=abs(x+154+.14*(y-980)+7*sin(y*.047))
    const band=smooth(789,844,y)*(1-smooth(940,1038,y))*(1-smooth(178,224,r))
    let m=.95*band
    for(const [a,thickness,end]of [[-166,19,1119],[-131,30,1178],[-62,16,1104],[-38,11,1210],[25,19,1143],[54,8,1065],[116,36,1153],[163,24,1114]]){
      const run=abs(x-a+Math.sign(a)*max(0,y-977)*.26+10*sin(y*.035+a))
      m=max(m,smooth(910,966,y)*(1-smooth(end-70,end,y))*(1-smooth(thickness*.44,thickness*1.63,run)))
    }
    m=max(m,.91*(1-smooth(0,98,abs(y-975)))*(1-smooth(83,238,r)))
    m=max(m,(1-smooth(0,36,g))*smooth(836,914,y)*(1-smooth(1040,1108,y)))
    m=max(m,.79*(1-smooth(0,24,abs(x+196+16*sin(y*.013))))*smooth(520,541,y)*(1-smooth(667,749,y)))
    m=max(m,.91*(1-smooth(0,26,abs(x+127-y*.75+14*cos(y*.071))))*smooth(302,353,y)*(1-smooth(452,538,y)))
    return sat(m*(1.04+ridge*.56)+max(0,ridge-.65)*.77)
  }
  part.grid(cols,rows.length-1,(u,v,i,j)=>{
    const angle=(u-.5)*PI, row=rows[j], q=min(1,abs(i-56)/21)
    const corner=pow(q,6)*(1-smooth(21,29,abs(i-56)))
    const y=row+corner*(29*smooth(735,793,row)-57*smooth(798,967,row)+28*smooth(967,1050,row))
    const [rx,front,back]=cross(contour,y), x=rx*sin(angle), t=abs(x)
    const dip=-15*smooth(60,181,t)*(1-smooth(5,137,abs(y-886)))
    const z=(front+back)*.5+(front-back)*.5*pow(max(0,cos(angle)),.71)+relief(x,y)*smooth(0,.38,cos(angle))
    const lip=1-smooth(187,242,t)
    const shade=(.68+.45*pow(max(0,cos(angle)),.4))*(.62+.38*smooth(100,245,y))*(1-.28*smooth(1160,1244,y))
    const m=stains(x,y+dip)
    const shadow=1-.3*exp(-(((t-194)/103)**2+((y-500)/80)**2))
    part.vertex(x*unit,(601-y-dip)*unit,z*unit,(627+x*.99)/1254,1-(y+dip)/1254,shade*shadow,1.05-.36*m,1.05-.997*sqrt(m),1.04-.98*sqrt(m))
    const lower=smooth(802,961,row),mouth=1-smooth(122,297,t)
    const open=lower*(211*mouth+9)*(1-.18*smooth(1050,1260,y))-26*lip*(1-smooth(0,113,abs(y-795)))
    const deltaX=x*.043*exp(-(((y-908)/147)**2))*mouth
    const deltaZ=-lower*mouth*32+lip*7*(1-lower)
    part.delta.push(deltaX*unit,-open*unit,deltaZ*unit)
  })
  // Remove both triangles of each quad inside the lips.
  part.f=part.f.filter((_,k)=>{
    const q=Math.floor(k/6),i=q%cols,j=Math.floor(q/cols)
    return i<le||i>=ri||j<top||j>=base
  })
  const rimIndex=[]
  for(let i=le;i<ri;i++)rimIndex.push(top*(cols+1)+i)
  for(let j=top;j<base;j++)rimIndex.push(j*(cols+1)+ri)
  for(let i=ri;i>le;i--)rimIndex.push(base*(cols+1)+i)
  for(let j=base;j>top;j--)rimIndex.push(j*(cols+1)+le)
  function edge(j,q){
    const i=le+sat(q)*(ri-le),k=min(ri-1,Math.floor(i)),f=i-k
    const id=(j*(cols+1)+k)*3
    return [part.p,part.delta].flatMap(a=>[0,1,2].map(j=>a[id+j]*(1-f)+a[id+j+3]*f))
  }
  const throat=new Part()
  throat.grid(rimIndex.length,17,(u,v,i,j)=>{
    const k=rimIndex[i%rimIndex.length]*3
    const [x,y,z]=part.p.slice(k,k+3),[dx,dy,dz]=part.delta.slice(k,k+3)
    const center=-.114,ridge=sin(u*TAU*19+v*3)+sin(v*47+u*29)*.6
    const factor=1-pow(v,2.3),gum=smooth(0,.09,v)*(1-smooth(.09,.32,v))
    const f=factor*(1-.214*gum+.032*ridge*sin(PI*v))
    let lum=(.073+.016*ridge)*(1-smooth(0,.61,v))
    throat.vertex(x*factor,center+(y-center)*f,z*(1-v)+v*.043+.002*ridge*sin(v*PI),u,v,lum,.61,.034,.027)
    throat.delta.push(dx*f,dy*f-.035*(1-f),dz*f)
  })
  const gumMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const cavity=throat.build(head,gumMat)
  const teeth=new Part()
  const toothProfiles=[[0,.34,.12],[.09,.88,.37],[.28,.97,.73],[.46,1,.91],[.67,.93,1],[.83,.78,1.07],[.94,.6,.97],[1,.04,.74]]
  // Each tooth has its own curved crown in the original face's texture coordinates.
  const upper=[[461,19,844,881],[482,20,820,884],[508,34,815,886],[551,34,817,887],[599,45,814,887],[659,45,814,887],[710,31,812,883],[748,31,811,880],[775,18,819,877],[796,16,825,876]]
  const lower=[[469,14,883,920],[486,19,889,934],[510,24,890,950],[543,23,895,949],[568,23,894,949],[612,31,899,951],[650,31,900,951],[693,23,895,948],[726,24,891,944],[750,18,888,938],[778,18,889,933],[792,16,878,920]]
  for(const bot of [false,true]){
    const list=bot?lower:upper
    for(let k=0;k<list.length;k++){
      const [tx,tw,yt,yb]=list[k]
      const side=(k+.5)/list.length,t=abs(side-.5)*2
      const [x,y,z,dx,dy,dz]=edge(bot?base:top,side)
      const fang=(!bot&&(k===2||k===7))||(bot&&(k===1||k===9))
      const direction=bot?1:-1,tilt=sin(k*31+(bot?12:0))*.0036
      const length=(.040+(fang?.009:0)-.004*t+.002*sin(k*5.15+2.16*direction))
      const width=(bot?.00735:.00885)*(1.14-t*.22+.085*cos(4.17*k))
      teeth.grid(12,13,(u,v)=>{
        const f=bot?1-v:v,a=(u-.5)*TAU
        const [r,lum]=cross(toothProfiles,f)
        const dist=r*(fang?1-.73*pow(f,2.4):1)
        const sx=sin(a),cz=cos(a)
        const px=Math.sign(sx)*pow(abs(sx),.79),pz=Math.sign(cz)*pow(abs(cz),.86)
        const enamel=lum*(1-.33*t)*(.84+.15*cz)
        const ox=width*px*dist+tilt*f+(x*.031)*f
        const oy=(f*length-.0028)*direction+.00065*px*f*cos(2*k+f)
        const oz=.007*pz*dist-.004+.005*sin(f*PI)+.003*cz*f-(bot?.006:0)+.002*cos(4.31*k)
        teeth.vertex(x+ox,y+oy,z+oz,(tx+tw*px*.48)/1254,1-(yt+v*(yb-yt))/1254,enamel,1.12,.93-.52*(1-lum),.81-.41*(1-lum))
        teeth.delta.push(dx,dy,dz)
      })
    }
  }
  const enamel=teeth.build(head,new T.MeshStandardMaterial({map:face.map,vertexColors:true,roughness:.295,side:T.DoubleSide}))
  // Dorsal ridges on an arched tongue. The tip curls up as the jaw opens.
  const wet=new Part()
  wet.grid(34,24,(u,v)=>{
    const a=(u-.5)*TAU,b=PI*v,shape=sin(b),x=.053*sin(a)*shape
    const y=-.133+.014*cos(a)*shape+.005*cos(b)+.0014*sin(24*a)*shape
    const z=.066+.044*cos(b)-.009*abs(sin(a))*shape
    wet.vertex(x,y,z,u,v,(.27+.055*cos(4*a+v*8))*(1-v),.48,.032,.038)
    wet.delta.push(.006*shape,-.065+.009*cos(b),-.011+.007*shape)
  })
  const tongue=wet.build(head,new T.MeshStandardMaterial({roughness:.42,vertexColors:true,side:T.DoubleSide,metalness:.35}))
  const saliva=new Part()
  for(const q of [.095,.14,.317,.753,.888]){
    const a=edge(top,q),b=edge(base,q+.021)
    saliva.grid(5,10,(u,v)=>{
      const r=.00029+.00076*pow(abs(2*v-1),5)
      const sag=sin(v*PI)
      const mix=k=>a[k]*(1-v)+b[k]*v
      saliva.vertex(mix(0)+r*sin(TAU*u),mix(1),mix(2)+.004+r*cos(TAU*u),u,v,.4,.59,.21,.18)
      saliva.delta.push(mix(3)+sag*sin(q*28)*.004,mix(4),mix(5)-.011*sag)
    })
  }
  const threads=saliva.build(head,new T.MeshStandardMaterial({roughness:.16,opacity:.54,transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide}))
  const mouth=part.build(head,face)
  const backPart=new Part()
  backPart.grid(24,34,(u,v)=>{
    const a=(u+.5)*PI,y=5+1241*v,[rx,f,b]=cross(contour,y)
    backPart.vertex(unit*rx*sin(a),unit*(601-y),unit*((f+b)*.5+(f-b)*.5*cos(a)),.3+.45*u,.30-.26*v,.55)
  })
  for (const side of [-1,1]) {
    backPart.section([[-.031,.002,.005,.167*side,.003,.5],[0,.028,.023,.167*side,.012,.86],[.034,.017,.025,.168*side,.01,.72],[.069,.012,.016,.16*side,.006,.57],[.087,.001,.003,.158*side,.007,.4]],10,10)
  }
  for(let j=0;j<backPart.p.length;j+=3){
    const y=601-backPart.p[j+1]/unit, x=abs(backPart.p[j]/unit), z=backPart.p[j+2]/unit
    const m=1-smooth(122,297,x), f=smooth(802,961,y)*smooth(-187,80,z)
    backPart.delta.push(0,-f*(211*m+9)*(1-.18*smooth(1050,1260,y))*unit,-32*m*f*unit)
  }
  const skull=backPart.build(head,skin)
  // Catchlights on the cloudy corneas.
  const corneas=new Part()
  for(const s of [-1,1]){
    const x=194*s, y=505-x*.023
    const [r,f,b]=cross(contour,y), z=(f+b)*.5+.5*(f-b)*pow(sqrt(1-(x/r)**2),.71)+relief(x,y)
    corneas.grid(38,24,(u,v)=>{
      const a=(u-.5)*TAU,c=PI*v
      const pupil=Math.hypot(sin(a)*sin(c)+s*.107,cos(c)+.077)
      const iris=smooth(.17,.31,pupil)*(1-smooth(.37,.56,pupil)),white=smooth(.42,.68,pupil)
      const glint=exp(-61*((sin(a)-.1)**2+(cos(c)-.27)**2))
      const luminosity=.004+.27*white+.14*iris*(.69+.3*cos(31*a))+glint
      corneas.vertex(x*unit+.0137*sin(a)*sin(c),(601-y)*unit+.0115*cos(c),z*unit-.007+.012*cos(a)*sin(c),u,v,luminosity*max(.2,.35+.65*cos(a)),.81,1,1.01)
    })
  }
  const eyes=corneas.build(head,pigment)
  eyes.castShadow=false
  return [mouth,cavity,enamel,tongue,threads,skull]
}

function hair(head,rng) {
  // Layer tapered, hand-combed bundles with a sparse cutout strand atlas.
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=768
  const ctx=canvas.getContext('2d')
  for(let k=0;k<166;k++){
    const x=128+(rng()+rng()-1)*135, variation=rng()*17+5, phase=rng()*TAU
    const width=.7+2.8*rng(), col=60+135*rng()
    ctx.lineWidth=width
    ctx.strokeStyle='rgb('+col+','+(col*.986)+','+(col*.9)+')'
    ctx.beginPath()
    const length=515+rng()*256
    for(let i=0;i<length;i+=6){
      const t=i/768
      ctx.lineTo(x+(128-x)*(.5*t)+sin(t*18+phase)*variation*t,i)
    }
    ctx.stroke()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,alphaTest:.24,roughness:.54,vertexColors:true})
  const bundle=new Part()
  for(let i=0;i<87;i++){
    const side=i%2?-1:1
    const a=(.73+rng()*2.45)*side
    const length=.44+.49*rng(),rad=.015+.025*rng(),w=.044+.15*rng(),c=.39+.35*rng()
    const hanging=rng(),turn=rng()*1.37-.68
    let line=new T.CatmullRomCurve3([
      new T.Vector3(-.016*side,.211,.027-.06*rng()),
      new T.Vector3(.09*sin(a),.229+rad*.35,.1*cos(a)-.012),
      new T.Vector3((.137+rad)*sin(a),.163+rad,.142*cos(a)-.007),
      new T.Vector3((.174+rad)*sin(a),.052,.177*cos(a)-.003),
      new T.Vector3((.18+rad)*sin(a)-.014,-.07,.181*cos(a)+.017),
      new T.Vector3((.216+rad)*sin(a)-.034,-.32*length,.186*cos(a)+.035),
      new T.Vector3((.238+rad)*sin(a)-.058,-.57*length,.22*cos(a)+.065),
      new T.Vector3((.23+rad)*sin(a)-.124,-.8*length,.20*cos(a)+.064*hanging)
    ])
    const points=line.getPoints(17)
    const phase=TAU*rng()
    bundle.grid(2,17,(u,v,ii,j)=>{
      const pt=points[j],f=smooth(.38,1,v),hw=(u-.5)*w*(.67+v)*(1-.53*f),yaw=a+turn+.52*sin(phase+v*11)
      bundle.vertex(pt.x+hw*cos(yaw)+sin(phase+v*35)*(.003+f*.018),pt.y+hw*.6*(1-f)*sin(yaw),pt.z-hw*sin(yaw)+cos(v*28+phase)*.018*f,u,1-v,c*(.54+.47*sin(v*2.5)))
      bundle.delta.push(f*(.085+sin(phase)*.052),f*.023,f*sin(phase+.3)*.07)
    })
  }
  const hair=bundle.build(head,mat)
  hair.castShadow=false
  return hair
}

function dress(torso,rng,fabric,skin) {
  const rows=[
    [0,.061,.09,.011,.118,.44],
    [.042,.208,.17,.018,.068,.57],
    [.13,.344,.212,.01,.046,.84],
    [.24,.361,.26,-.01,.023,.83],
    [.39,.333,.289,-.034,.021,.96],
    [.52,.286,.249,-.043,-.014,.65],
    [.62,.272,.235,-.048,-.027,.86],
    [.76,.333,.285,-.049,-.011,.8],
    [.92,.425,.356,-.025,.025,1],
    [1.08,.494,.426,-.001,.05,1.03],
    [1.25,.521,.452,.021,.051,1],
    [1.45,.504,.417,.034,.027,.92],
    [1.59,.498,.415,.029,.012,.73],
    [1.71,.493,.416,.027,.008,.6]
  ]
  const dress=new Part()
  function fold(a,y){
    const [xw,zw,x,z,l]=cross(rows,y),u=(a/TAU)+.5,v=y/1.71
    const t=a+.07*cos(4*y+1)+.049*sin(6*y-3*a)
    const weave=.6*cos(26*t)+.37*sin(15*t)+.39*sin(33*t-2)+.34*cos(51*t)
    const ripple=.5*sin(y*47+3*sin(2*a+y*4))+.6*sin(y*71+cos(t*4)*2+.3)
    const scale=.009+(.03*smooth(1.13,1.71,y))+.012*exp(-((y-.69)**2)*53)
    const wrinkle=weave*scale+ripple*.017*exp(-((y-.59)**2)*11)+.003*cos(2*t+122*y)
    const shift=.047*sin(t-.79)*smooth(.18,.02,v)+pow(v,12)*(.055*cos(a*8)+.086*sin(a*4)+.068*cos(a*19)+.034*sin(a*39))
    const luma=l*(.85+.16*weave+.12*ripple)
    const stain=sat((1-smooth(.14,.61,y))*(1-smooth(.18,.73,abs(a-.14-.12*sin(9*y))))*(.6+.39*sin(a*56+y*4)+.21*cos(y*49-a*18)))
    const Y=1.083-y+shift
    return [x+(xw+wrinkle)*sin(a),Y,z+(zw+wrinkle)*cos(a),u,.997-.675*v,luma,.79-.34*stain,.94-.918*sqrt(stain),1.1-1.064*sqrt(stain)]
  }
  dress.grid(112,65,(u,v)=>{
    const a=(u-.5)*TAU,pos=fold(a,v*1.71),f=smooth(.57,1,v)
    pos[1]-=.086*rng()*pow(v,22)
    dress.vertex(...pos)
    dress.delta.push(-.086*f,f*(.04+.045*cos(a*4)),.076*f*cos(3*a))
  })
  for(let i=0;i<61;i++){
    const a=(rng()-.5)*TAU,w=.009+.067*rng(),h=.04+rng()*.18,tip=rng()-.5
    const y=1.64
    dress.grid(1,4,(u,v)=>{
      const t=a+w*(u-.5)*(1-v*.82),p=fold(t,y+v*.067)
      p[1]-=v*h
      p[2]+=.016*cos(t)*sin(v*3.2)+tip*v*.038
      dress.vertex(...p)
      dress.delta.push(-.086,.04+.045*cos(t*4),.076*cos(3*t))
    })
  }
  // Folded high collar with a tarnished mourning brooch.
  const c=new Part()
  c.section([[-1.115,.11,.155,0,.15,.61],[-1.092,.175,.2,0,.135,.69],[-1.066,.203,.209,0,.11,.9],[-1.039,.177,.208,0,.1,.73],[-1.015,.212,.227,0,.09,.75],[-.993,.215,.23,0,.08,.76],[-.95,.20,.208,0,.075,.56],[-.898,.153,.183,0,.08,.59]],42,17,.029,[.05,.79,.992,.91])
  c.section([[-.92,.017,.011,.033,.306,.54],[-.905,.027,.019,.033,.306,.77],[-.873,.03,.017,.03,.306,.7],[-.855,.015,.015,.03,.306,.45]],12,10,.005,[.33,.065,.29,.25],[1.3,.96,.42])
  c.section([[-.916,.007,.003,.033,.317,.49],[-.884,.021,.012,.033,.319,.73],[-.865,.006,.004,.032,.32,.55]],10,9,.003,[.3,.04,.21,.24],[.27,.098,.079])
  for(let s of [-1,1]){
    c.cord([[0,.83,.293],[.14*s,.808,.269],[.207*s,.84,.224],[.27*s,.901,.164],[.32*s,.965,.07]],.009,.009,[.57,.46,.35],22)
  }
  c.build(torso,skin)
  return dress.build(torso,fabric)
}

function arm(torso,s,skin){
  const shoulder=group(torso,s*.343,.898-.053*s,.064)
  const elbow=group(shoulder,.024*s,-.536,-.006)
  const wrist=group(elbow,.014*s,-.546,.004)
  const upper=new Part()
  upper.section([
    [-.112,.006,.008,-.024*s,0,.71],[-.087,.088,.092,-.021*s,0,.91],
    [-.03,.132,.124,-.008*s,0,1.05],[.048,.124,.122,0,0,.94],[.135,.099,.106,.01*s,0,.86],
    [.205,.081,.086,.01*s,0,.8],[.29,.084,.091,.015*s,.004,.92],[.376,.071,.081,.016*s,-.002,.93],
    [.454,.054,.066,.021*s,-.014,.75],[.504,.064,.062,.021*s,-.014,.64],[.55,.061,.069,.024*s,-.021,.82],
    [.59,.046,.043,.025*s,-.022,.73],[.611,.007,.007,.024*s,-.011,.72]
  ],18,28,.035,[s<0?.01:.546,.44,.298,.014])
  upper.section([[-.136,.008,.009,-.046*s,0,.87],[-.11,.093,.096,-.03*s,0,.94],[-.035,.142,.136,-.018*s,0,.95],[.029,.137,.135,-.011*s,0,.84],[.097,.124,.133,0,0,.96],[.149,.115,.122,.009*s,0,.88],[.156,.097,.105,.009*s,0,.74]],25,14,.064,[.39,.41,.859,.98],[.75,.91,1.02])
  upper.cord([[.095*s,-.144,.061],[.075*s,-.25,.059],[.056*s,-.311,.079],[.07*s,-.391,.048],[.055*s,-.465,.042]],.006,.0035,[.66,.66,.62],12)
  upper.build(shoulder,skin)
  const fore=new Part()
  fore.section([
    [-.052,.003,.005,0,-.01,.59],[.001,.057,.058,.003*s,0,.76],[.061,.078,.079,.003*s,.002,.95],
    [.13,.083,.089,0,.009,.99],[.225,.069,.074,.004*s,.012,.88],[.329,.05,.06,.014*s,.011,.94],
    [.44,.039,.049,.011*s,.007,.84],[.492,.039,.044,.014*s,.006,.79],[.529,.045,.048,.014*s,.006,.92],
    [.563,.039,.041,.014*s,.005,.73],[.589,.007,.008,.014*s,.005,.54]
  ],16,22,.05,[s<0?.53:.073,.38,.02,.298])
  const strapL=s<0?.066:.375, strapR=s<0?.093:.058, strapX=s<0?.003*s:.012*s
  fore.section([[-.015,.86],[0,1],[.006,1.06],[.046,1],[.054,1.05],[.061,.84]].map(([h,f])=>[h+strapL,f*strapR,f*strapR+.004,strapX,.008,.87]),16,11,.016,[.032,.42,.268,.198],[.14,.105,.089])
  for(let k=-1;k<=1;k++){
    const a=k*.53
    fore.section([[0,.005],[.01,.009],[.02,.004]].map(([h,r])=>[strapL+.018+h,r,r,strapX+strapR*sin(a),.015+strapR*cos(a),.8]),7,4,.005,[.04,.14,.041,.022],[.91,.69,.48])
  }
  for(let k of [-1,1]){
    fore.cord([[.046*k,-.106,.067],[.022*k,-.214,.083],[.024*k,-.331,.064],[.016*k,-.459,.047],[.012*k,-.525,.041]],.006,.004,[.82,.89,.86])
  }
  fore.build(elbow,skin)
  const hand=new Part()
  hand.section([
    [-.023,.023,.022,0,0,.7],[.018,.045,.046,0,0,.9],[.069,.076,.047,0,.002,.95],
    [.117,.087,.037,0,.009,.86],[.154,.084,.036,0,.012,.9],[.175,.042,.018,0,.01,.71]
  ],16,14,.061,[.318,.24,.29,.134])
  for(let i=0;i<4;i++){
    let f=(1.5-i)*s, x=f*.042, l=[.188,.229,.235,.22][i]
    let z=.016+.004*i
    hand.cord([[x*.18,-.019,.037],[x*.67,-.087,.048],[x,-.151,z+.018]],.004,.007,[1.18,1.24,1.36],6)
    const points=[[0,.012,0,0],[.08,.024,.003,.002],[.175,.021,.007,.001],[.35,.016,.013,-.001],
                  [.465,.021,.015,.001],[.553,.017,.017,-.004],[.719,.014,.022,-.024],
                  [.784,.016,.023,-.03],[.915,.012,.023,-.058],[1,.003,.02,-.076]]
    const base=.124-.013*abs(f)
    hand.section(points.map(([t,r,d,dz])=>[base+t*l,r,r*1.04,x+f*d,z+dz,.86+.08*cos(10*t)]),8,14,.024,[.084*i+.009,.073,.152,.284],[.91,.91,1])
    hand.cord([[x+.022*f,-base-l*.763,z-.017],[x+f*.023,-base-l*.94,z-.045],[x+f*.021,-base-l*1.041,z-.082]],.010,.001,[.39,.31,.25],5,6)
  }
  hand.cord([[-s*.038,-.055,.005],[-s*.088,-.082,-.01],[-s*.112,-.125,-.038],[-s*.117,-.157,-.056],[-s*.1,-.196,-.072]],.033,.014,[.81,.87,.93],10,8)
  hand.cord([[-s*.114,-.149,-.046],[-s*.105,-.188,-.061],[-s*.088,-.22,-.09]],.013,.001,[.31,.25,.2],5)
  for(let k=0;k<hand.p.length;k+=3){
    const x=hand.p[k],y=hand.p[k+1],z=hand.p[k+2]
    const m=sat(smooth(.04,.22,-y)+.25*sin(68*x+11*y)+.18*cos(91*y+48*z))
    hand.c[k]*=1-.38*m
    hand.c[k+1]*=1-.966*m
    hand.c[k+2]*=1-.958*m
  }
  hand.build(wrist,skin)
  return {s,shoulder,elbow,wrist}
}
function leg(torso,s,skin) {
  const hip=group(torso,s*.20,0,-.03),knee=group(hip,0,-.51,0),foot=group(knee,0,-.476,.002)
  new Part().section([[-.046,.09,.125],[.09,.147,.151],[.338,.104,.099],[.49,.071,.082],[.558,.048,.044]],12,11,.03,[.33,.38,.286,.01],[.37,.35,.34]).build(hip,skin)
  new Part().section([[-.058,.042,.044,0,0,.57],[.016,.075,.075,0,0,.6],[.112,.084,.094,0,-.013,.73],[.218,.067,.076,0,-.013,.83],[.321,.04,.05,0,-.005,.84],[.419,.033,.042,0,0,.8],[.46,.046,.052,0,0,.64],[.5,.026,.024,0,0,.7]],13,14,.04,[s<0?.34:.07,.38,.296,.01],[.55,.58,.63]).build(knee,skin)
  const f=new Part()
  f.section([[-.04,.029,.043,0,.004,.63],[.009,.053,.078,0,.017,.72],[.04,.066,.148,0,.081,.67],[.059,.074,.153,0,.084,.56],[.072,.047,.121,0,.063,.44]],14,8,.043,[.2,.2,.294,.202],[.73,.67,.58])
  for(let i=0;i<5;i++)f.cord([[(i-2)*.024*s,-.049,.164],[(i-2)*.029*s,-.053,.216],[(i-2)*.029*s,-.058,.26-.009*i]],.021-i*.001,.009,[.59,.55,.49],5,6)
  f.build(foot,skin)
  return {hip,knee,foot,s}
}
export function createCreature(){
  let seed=435473
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const loader=new T.TextureLoader()
  function material(file,roughness,bumpScale) {
    const map=loader.load(file)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=3
    return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale,roughness,vertexColors:true,side:T.DoubleSide})
  }
  const skin=material(skinFile,.64,.0044)
  const fabric=skin.clone()
  fabric.roughness=.91;fabric.bumpScale=.0075
  const face=material(faceFile,.55,.0018)
  const pigment=new T.MeshStandardMaterial({vertexColors:true,roughness:.20,emissive:0x516c6c,emissiveIntensity:.45})
  const root=group(),torso=group(root,0,1.038,0),head=group(torso,.095,1.065,.415)
  const jaws=makeHead(head,face,skin,pigment), mouth=group(head,0,-.115,.124)
  const locks=hair(head,rng)
  const hem=dress(torso,rng,fabric,skin)
  // Neck inclines sharply towards the projecting skull.
  new Part().section([[-1.175,.076,.095,.069,.286,.49],[-1.089,.137,.204,.036,.219,.69],[-.974,.143,.183,.017,.178,.59],[-.91,.098,.147,0,.131,.51]],18,11).build(torso,skin)
  const arms=[arm(torso,-1,skin),arm(torso,1,skin)]
  const legs=[leg(torso,-1,skin),leg(torso,1,skin)]
  let phase=.5,last=0
  function animate(time,speed=0,attack=0,roar=0,bite=0) {
    const dt=max(0,min(.12,time-last));last=time
    const run=sat(speed/3.5),move=sat(speed*1.65),breath=sin(2.63*time),strike=smooth(0,.84,attack)
    phase+=dt*(4.4+run*5.83)*move
    const gait=sin(phase),step=sin(2*phase+.46)*move,weight=cos(phase)*move
    const grunt=pow(max(0,sin(time*1.59)),16),twitch=sin(time*26.2)*grunt
    torso.position.set(.034*weight+.013*breath,1.027+.008*breath+.024*step-.031*run-.052*strike,.05*run+.113*strike)
    torso.rotation.set(.036*run+.084*strike+.009*breath,-.122*gait*move,.035*weight-.023)
    head.position.set(.089+.016*breath-.09*strike,1.069+.012*sin(phase+1)*move-.129*strike,.396+.036*grunt+.095*strike)
    head.rotation.set(.172+.038*breath+.042*step-.172*strike,-torso.rotation.y-.057+.092*sin(time*1.55)+.066*twitch,-.224+.07*breath+.076*weight+.304*grunt+.26*strike+.07*twitch)
    head.rotation.x+=.13*bite-.182*roar*(1-strike)+.02*roar*sin(time*34)
    head.rotation.z*=1-.7*strike
    head.position.z+=.053*bite+.028*roar
    head.position.y+=.054*roar-.026*bite
    pigment.emissiveIntensity=.23+.12*grunt+.12*strike+.11*roar
    locks.morphTargetInfluences[0]=.18+.27*weight+.2*breath-.46*grunt
    hem.morphTargetInfluences[0]=.075*breath+.76*gait*move
    const jaw=sat(max(.021+.014*breath+.072*grunt+.069*run,roar)*(1-bite))-.068*bite
    for(const mesh of jaws)mesh.morphTargetInfluences[0]=jaw
    mouth.position.set(0,-.115-.037*jaw,.124-.006*jaw)
    for(const {shoulder,elbow,wrist,s} of arms){
      const swing=s*move*gait,reach=roar*(1-strike)
      shoulder.rotation.set(.104+.28*swing-.128*run-(1.34+.06*s)*strike-.24*reach+.079*breath,.07*s+.12*weight,s*(.33+.075*run-.19*strike+.13*reach)+.046*weight)
      elbow.rotation.set(-.31+.139*s-.28*run-.185*swing-.2*strike+.059*sin(time*3+s),-s*(.14+.16*strike),-s*(.225+.17*strike))
      wrist.rotation.set(.29+.194*sin(phase+s)*move+ .125*breath-.48*strike-.34*bite,-.79*s+.31*s*strike,.12*s+.112*sin(time*4.5+s))
    }
    for(const {hip,knee,foot,s} of legs){
      const forward=s*gait*move, lift=max(0,s*weight)
      const bend=.31+(.38+run*.59)*lift+.15*run
      hip.rotation.x=-forward*(.28+run*.28)-bend*.51-.055
      knee.rotation.x=bend
      foot.rotation.x=-hip.rotation.x-knee.rotation.x+.37*lift
    }
  }
  animate(0)
  return {root,head,mouth,arms,animate}
}

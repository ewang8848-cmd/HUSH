// The ceiling hunter. Metres, feet on Y=0, facing +Z. World placement belongs to the game.
import * as T from 'three'
import {H,obstacles} from './layout'
import tissueImage from './climber.jpg'
const {sin,cos,PI,sqrt,abs,min,max,pow}=Math, TAU=2*PI
const clamp=x=>max(0,min(1,x))
const V=(...a)=>new T.Vector3(...a)
function group(parent,x=0,y=0,z=0){
  const n=new T.Group()
  n.position.set(x,y,z)
  if(parent)parent.add(n)
  return n
}

// The top half of the texture is longitudinal muscle. The bottom is fascia/skin.
const meat=[.69,1.1,1.09], raw=[.92,1.38,1.34], scar=[.88,.62,.51], vein=[.28,.16,.21],
      tendon=[.75,.68,.56], dark=[.33,.32,.32], tooth=[1,.87,.67], blood=[.39,.135,.18],
      rootTooth=[.41,.24,.12], black=[.023,.008,.012], bone=[.93,.77,.59]
// Indexed ring strips. Bundle organs attached to each bone in one mesh.
class Part{
  constructor(){this.p=[];this.uv=[];this.c=[];this.f=[];this.seams=[]}
  rings(n,m,fn){
    const k=this.p.length/3
    for(let j=0;j<=m;j++){
      const left=k+j*(n+1)
      this.seams.push([left,left+n])
      for(let i=0;i<=n;i++){
        fn(i/n,j/m,i,j)
        const a=left+i,b=a+n+1
        if(j<m&&i<n)this.f.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
  add(x,y,z,u,v,c,lum){
    this.p.push(x,y,z)
    this.uv.push(u,v)
    this.c.push(lum*c[0],lum*c[1],lum*c[2])
  }
  flesh(path,radii,c=meat,n=10,m=8,skin=false,flute=.034){
    const line=new T.CatmullRomCurve3(path.map(p=>V(...p)))
    const pt=line.getSpacedPoints(m),frame=line.computeFrenetFrames(m,false)
    const offset=.13+.1*sin(this.p.length),base=skin?.018:.517
    this.rings(n,m,(u,v,i,j)=>{
      const a=u*TAU,t=v*(radii.length-1),k=min(radii.length-2,Math.floor(t)),f=t-k
      const r=(radii[k]+f*(radii[k+1]-radii[k]))*(1+flute*(sin(5*a+v*4)+.53*cos(3*a-v*5)))
      const p=pt[j].clone().addScaledVector(frame.normals[j],cos(a)*r).addScaledVector(frame.binormals[j],sin(a)*r)
      let lum=.77+.24*sin(v*PI)+flute*2*sin(a*7-v*8)
      if(c===tooth||c===bone){
        // Darkened roots, ivory tips and lines of staining on the enamel.
        const dye=clamp(.17+v*1.31+.08*sin(a*9)+.06*sin(a*3+v*8))
        lum*=.58+.38*dye+.062*sin(6*a+v*3)
        this.add(p.x,p.y,p.z,.09+.18*u,.12+.22*v,[c[0]*.89,c[1]*(.31+.51*dye),c[2]*(.19+.48*dye)],lum)
        return
      }
      this.add(p.x,p.y,p.z,offset+u*(n>9?.69:.14),base+v*.46,c,lum)
    })
    return this
  }
  // Ellipsoids with surface displacement for bone plates and cranial folds.
  lobe(p,r,c=raw,n=12,m=7,skin=false,amp=.04){
    this.rings(n,m,(u,v)=>{
      const a=u*TAU,b=(v-.5)*PI,x=cos(a)*cos(b),y=sin(b),z=-sin(a)*cos(b)
      const detail=sin(6*x+3*y+4*z)+.65*sin(6*y-5*z+2*x)+.35*sin(11*y+13*x)
      const k=1+amp*detail
      this.add(p[0]+k*x*r[0],p[1]+k*y*r[1],p[2]+k*z*r[2],.04+.92*u,(skin?.015:.515)+.47*v,c,.9+.1*y+amp*detail)
    })
    return this
  }
  build(parent,material){
    const g=new T.BufferGeometry()
    for(const [key,a,size] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(a,size))
    g.setIndex(this.f); g.computeVertexNormals()
    const norm=g.attributes.normal
    for(const [a,b] of this.seams){
      const x=V().fromBufferAttribute(norm,a).add(V().fromBufferAttribute(norm,b)).normalize()
      norm.setXYZ(a,x.x,x.y,x.z);norm.setXYZ(b,x.x,x.y,x.z)
    }
    const mesh=new T.Mesh(g,material)
    mesh.castShadow=true
    parent.add(mesh)
    return mesh
  }
}

function trunk(parent,tissue){
  const p=new Part()
  // Sections down the vertebral column, from the pelvis to the neck.
  const profile=[[-.744,.424,.012,.019],[-.69,.426,.146,.126],[-.56,.452,.228,.192],[-.38,.469,.20,.162],
    [-.23,.52,.169,.14],[-.097,.551,.208,.184],[.05,.576,.277,.248],[.21,.594,.328,.268],
    [.32,.614,.27,.246],[.405,.605,.215,.173],[.55,.587,.144,.137],[.65,.593,.095,.107]]
  const body=new T.CatmullRomCurve3(profile.map(([z,y,x])=>V(x,y,z)) ,false,'catmullrom')
  const depths=new T.CatmullRomCurve3(profile.map(([z,y,x,r])=>V(r,y,z)),false,'catmullrom')
  p.rings(40,38,(u,v)=>{
    const pos=body.getPoint(v),r=depths.getPoint(v).x,a=u*TAU-PI*.5
    const ribs=sin(v*54+2*cos(a*2))*clamp(1-3*abs(v-.52))
    const f=1+.052*ribs+.023*sin(7*a+5*v)
    const y=sin(a)
    p.add(pos.x*cos(a)*f,pos.y+r*y*f,pos.z,.02+.96*u,.515+.46*v,y<-.33?dark:meat,.81+.16*ribs+.16*y)
  })
  for(const s of [-1,1]){
    p.flesh([[s*.135,.58,-.34],[s*.167,.72,.036],[s*.116,.836,.255],[s*.08,.68,.522]],[.022,.055,.083,.076,.02],meat,14,17)
    p.flesh([[s*.322,.623,.222],[s*.238,.699,.317],[s*.111,.651,.566]],[.06,.102,.088,.034],raw,14,10)
    p.flesh([[s*.33,.582,.185],[s*.248,.48,.319],[s*.044,.426,.38]],[.094,.103,.070,.024],meat,12,11)
    p.flesh([[s*.32,.617,.301],[s*.235,.53,.39],[s*.08,.483,.428]],[.024,.046,.022,.004],tendon,9,9,true)
    p.flesh([[s*.176,.441,-.48],[s*.148,.385,-.193],[s*.115,.344,.103]],[.06,.063,.038],meat,10,10)
    for(let i=0;i<6;i++){
      const b=i/5, z=.204-.071*i, w=.307-.133*b
      p.flesh([[s*w*.68,.684-.1*b,z],[s*w,.536-.041*b,z-.054],[s*w*.75,.396-.005*b,z-.103],[s*.031,.327+.048*b,z-.028]],
        [.023,.034,.028,.027,.015],i%2?scar:raw,7,9,i%2===1)
    }
    p.flesh([[s*.04,.627,-.49],[s*.038,.663,-.18],[s*.053,.79,.044],[s*.056,.839,.282],[s*.042,.711,.42]],[.019,.033,.047,.05,.013],raw,9,16)
    p.flesh([[s*.254,.599,.362],[s*.144,.525,.496],[s*.101,.537,.629]],[.023,.052,.044],raw)
    p.flesh([[s*.295,.6,.34],[s*.185,.578,.453],[s*.147,.557,.636]],[.009,.012,.005],scar,6,8,true)
  }
  for(let i=1;i<=12;i++){
    const v=.184+i*.051,q=depths.getPoint(v)
    p.lobe([0,q.y+q.x-.005,q.z],[.044,.043,.04],scar,8,5,true,.075)
  }
  p.build(parent,tissue)
}

// Smoothly remodel a soft filament while retaining the indexed mesh and all UVs.
function filament(parent,mat,colors,n,m,radius){
  const p=new Part()
  p.rings(n,m,(u,v)=>p.add(0,0,0,.19+u*.28,.517+.46*v,colors,(.82+.18*sin(v*PI))*(.17+.83*clamp(v*4))))
  const o=p.build(parent,mat),g=o.geometry,at=g.attributes
  o.frustumCulled=false
  const vertex=V(),normal=V(),line=new T.CatmullRomCurve3()
  return points=>{
    line.points=points
    line.needsUpdate=true
    const frame=line.computeFrenetFrames(m,false),pt=line.getSpacedPoints(m)
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const k=j*(n+1)+i,a=i/n*TAU,r=radius(j/m)
      normal.copy(frame.normals[j]).multiplyScalar(cos(a)).addScaledVector(frame.binormals[j],sin(a))
      vertex.copy(pt[j]).addScaledVector(normal,r)
      at.position.setXYZ(k,vertex.x,vertex.y,vertex.z)
      at.normal.setXYZ(k,normal.x,normal.y,normal.z)
    }
    at.position.needsUpdate=at.normal.needsUpdate=true
  }
}

// Lobes meet in a deep sagittal cleft. Use the same surface coordinates for the winding vessels.
function cortex(p,s){
  function point(a,b){
    const x=cos(a)*cos(b),y=sin(b),z=-sin(a)*cos(b)
    const turn=12*x+5*y-5*z+2.65*sin(5*z+5*y+x*s)+sin(4*x+6*y+z)
    const k1=sin(turn),k2=sin(15*y-8*x+4*z+3*cos(3*x-6*z))
    const t=.65*k1+.35*k2
    const ridge=pow(1-t*t,6)
    const f=1+.049*cos(7*x+6*y+z)+.025*sin(8*z+5*x-2*y)-.083*ridge
    const v=[s*.073+x*.10*f+.017*s*z,.084+y*.136*f+.018*z,.017+z*.201*f]
    return [v,(1-.56*ridge)*(.86+.17*y)*(1-.57*clamp(1-abs(v[0])*95))]
  }
  p.rings(56,34,(u,v)=>{
    const [q,f]=point(u*TAU,(v-.5)*PI)
    p.add(...q,.024+.93*u,.018+.46*v,bone,f)
  })
  for(let i=0;i<6;i++){
    const path=[]
    for(let j=0;j<10;j++){
      const t=j/9
      const a=-PI/2+s*(.58*i-1.11+.29*sin(4*t+i)+.15*cos(12*t+i))
      const b=-.47+1.86*t
      path.push(point(a,b)[0])
    }
    p.flesh(path,[.0036,.003,.00028],i%2?vein:blood,5,12,true)
  }
  // A split between the folds of the left lobe, bordered by torn tissue.
  if(s<0){
    const tear=(offset,n=13)=>Array.from({length:n},(_,i)=>{
      const t=i/(n-1)
      return point(-1.21-.77*t+.075*sin(12*t)+offset,-.21+1.27*t)[0]
    })
    p.flesh(tear(0),[.001,.012,.018,.013,.02,.004],blood,8,19)
    p.flesh(tear(.014),[.001,.006,.013,.005,.008,.001],vein,6,19)
    for(const a of [-1,1])p.flesh(tear(.129*a),[.001,.009,.006,.014,.009,.001],raw,7,16)
  }
}
function dentition(parent,enamel,tissue,upper){
  const t=new Part(),rim=new Part(),sign=upper?-1:1,N=19
  function location(u){
    const a=u*1.31
    return [.118*sin(a),upper?-.001-.025*u*u:-.019+.012*u*u,.056+(upper?.153:.146)*cos(a)]
  }
  const gums=Array.from({length:17},(_,i)=>location((i-8)/8))
  rim.flesh(gums,[.018,.026,.023,.022,.016],blood,10,24,true)
  for(let i=0;i<N;i++){
    const u=((i+.5)/N-.5)*2,[x,y,z]=location(u)
    const fang=i===4||i===14,broken=i===(upper?12:6)
    const length=((upper?.055:.045)+.012*sin(i*4.3)+.007*cos(i*1.81)+(fang?(upper?.041:.026):0))*(broken?.57:1)
    const r=(fang?.012:.0095)+.0018*sin(i*3.8)
    rim.lobe([x,y,z+.007],[r*1.34,.018,.015],scar,7,5,true)
    t.flesh([[x,y,z+.011],[x+.003*sin(i*14),y+sign*length*.48,z+.015],[x*.95+.008*cos(i*5),y+sign*length,z+.002-.005*sin(i*12)]],[r*.85,r,r*.77,r*.53,broken?.004:.00035],tooth,9,7,false,.071)
    if(i%2===0)t.flesh([[x*.95,y,z-.008],[x*.909,y+sign*length*.68,z-.019]],[.007,.005,.0002],rootTooth,6,4)
    if(upper&&i>4&&i<14){
      const ax=x*.85+.004*sin(i*31)
      t.flesh([[ax,y+.003,z-.019],[ax,y-.033,z-.018],[ax+.007*cos(i*17),y-.047-.021*cos(i*2.8),z-.032]],
        [.008,.007,.005,.00023],bone,7,5,false,.053)
    }
  }
  rim.build(parent,tissue);t.build(parent,enamel)
}
// Stretch saliva between unevenly spaced points on both jaws. All threads
// share a dynamic mesh, and the lower anchors follow the actual jaw bone.
function saliva(head,jaw,mat){
  const p=new Part(),links=[],n=5,m=10
  for(const [a,b,width] of [[-.82,-.77,1.09],[-.69,-.67,.7],[-.45,-.58,.55],[.51,.64,.69],[.67,.7,1.22],[.72,.8,.81],[.84,.85,.67]]){
    const top=V(.118*sin(1.31*a),-.025*a*a,.063+.153*cos(1.31*a))
    const bottom=V(.118*sin(1.31*b),-.02+.012*b*b,.064+.146*cos(1.31*b))
    links.push({top,bottom,width})
    p.rings(n,m,(u,v)=>p.add(0,0,0,u,v,[.89,.84,.71],.45+.32*sin(PI*v)+.3*cos(u*TAU)))
  }
  const mesh=p.build(head,mat),at=mesh.geometry.attributes
  mesh.frustumCulled=false
  const lower=V(),pos=V()
  return (t,gape)=>{
    let idx=0
    for(const {top,bottom,width} of links){
      lower.copy(bottom).applyQuaternion(jaw.quaternion).add(jaw.position)
      const drift=.0035*sin(5.1*t+idx*2.9)*gape
      const drop=.32+.18*sin(1.18*t+idx)
      for(let j=0;j<=m;j++){
        const f=j/m,k=sin(PI*f)
        pos.copy(top).lerp(lower,f)
        pos.x+=drift*k;pos.z+=k*(.009+drift)
        const r=width*(.00113+.0037*pow(1-k,4)+.00147*max(0,1-abs(f-drop)*11))*(1.25-.38*gape)
        for(let i=0;i<=n;i++){
          const a=i/n*TAU,x=cos(a),z=sin(a)
          at.position.setXYZ(idx,pos.x+x*r,pos.y,pos.z+z*r)
          at.normal.setXYZ(idx++,x,0,z)
        }
      }
    }
    at.position.needsUpdate=at.normal.needsUpdate=true
  }
}
function skull(head,tissue,enamel,inner){
  const jaw=group(head,0,-.038,.005),throat=group(head,0,-.012,0),mouth=group(head,0,-.094,.152)
  const p=new Part(),j=new Part(),g=new Part()
  p.lobe([0,.032,-.061],[.15,.123,.152],dark,24,14)
  p.lobe([0,.012,.076],[.14,.056,.131],blood,22,11)
  p.lobe([0,.029,.174],[.095,.036,.039],scar,18,10,true)
  j.lobe([0,-.039,.122],[.12,.039,.097],blood,20,11,true)
  j.lobe([0,-.017,.113],[.098,.013,.08],dark,16,8)
  new Part().lobe([0,-.089,.045],[.116,.11,.057],black,18,12).build(throat,new T.MeshBasicMaterial({map:tissue.map,color:0x421320}))
  for(const s of [-1,1]){
    cortex(p,s)
    // Reach from the side of the skull into the cheek and around the roots of the incisors.
    p.flesh([[s*.11,.04,-.08],[s*.142,.01,.018],[s*.121,.033,.132],[s*.077,.011,.173],[s*.01,.018,.175]],[.041,.035,.033,.023,.006],raw,11,20)
    p.flesh([[s*.151,.022,-.029],[s*.145,.017,.054],[s*.132,.041,.119],[s*.057,.026,.19]],[.007,.013,.011,.006],tendon,8,10,true)
    p.flesh([[s*.13,.009,-.082],[s*.158,-.051,-.025],[s*.126,-.08,.069],[s*.112,-.031,.103]],[.022,.035,.022,.012],meat)
    for(let i=0;i<3;i++){
      const x=.105+i*.01
      p.flesh([[s*x,-.046,.1],[s*(x+.012),-.065,.044],[s*(x+.021),-.022,-.081]],[.007,.008,.004],i===1?scar:raw,6,6,i===1)
      j.flesh([[s*(x+.012),-.007,.012],[s*x,-.036,.092],[s*.078,-.047-i*.006,.164],[s*.029,-.056-i*.006,.201]],[.014,.016,.009,.004],i===1?tendon:raw,7,9,i===1)
    }
    j.flesh([[s*.121,0,.009],[s*.104,-.029,.108],[s*.06,-.049,.181],[0,-.045,.193]],[.024,.028,.026,.017],meat,11,11)
    j.flesh([[s*.117,0,.012],[s*.12,-.002,.101],[s*.091,-.006,.147]],[.009,.018,.004],scar,8,7,true)
    // Glossy stretched corners of the mouth.
    g.flesh([[s*.122,0,.081],[s*.113,-.082,.077],[s*.098,-.17,.094]],[.022,.018,.014,.022],vein,7,7)
    g.flesh([[s*.124,0,.114],[s*.11,-.079,.117],[s*.096,-.157,.113]],[.009,.003,.001,.008],scar,6,6)
  }
  p.build(head,tissue);j.build(jaw,tissue);g.build(throat,tissue)
  const strands=saliva(head,jaw,inner)
  dentition(head,enamel,tissue,true);dentition(jaw,enamel,tissue,false)
  const drawTongue=filament(head,tissue,[1.11,.68,.64],12,48,t=>.00065+.029*pow(1-t,.68)*(.92+.09*cos(19*t)))
  return {mouth,snarl(time,alert,attack,dead,rising){
    const living=1-dead,spasm=sin(time*5.37)+.35*cos(time*12.7)
    const gape=.26+(.2+.14*sin(time*3.9)+.05*spasm+alert*(.5+.061*spasm))*(1-attack)+attack*.845
    jaw.rotation.x=gape*living+.13*dead
    jaw.rotation.z=-.044*alert*living+.057*rising
    strands(time,jaw.rotation.x)
    throat.scale.y=.295+.83*sin(jaw.rotation.x)
    throat.scale.z=1-.15*jaw.rotation.x
    mouth.position.y=-.06-.075*sin(jaw.rotation.x)
    mouth.position.z=.158-.029*sin(jaw.rotation.x)
    const whip=pow(max(0,cos(2.9*time+.4)),5)*alert*living*(1-attack)
    const shift=(.44+.18*sin(1.86*time)+.054*alert)*living
    const lash=(.17+.43*alert+.1*sin(2.05*time))*living*(1-.78*attack)
    const tip=sin(5*time),wave=cos(4.1*time)
    const y=mouth.position.y-.004
    drawTongue([V(0,y*.85,.068),V(.008,y,.196),V(-.022*shift,y-.028*living,.251+.046*lash),
      V(-.18*shift+.08*whip,y-.031+.043*wave*lash,.278+.165*lash),
      V(-.38*shift+.135*whip,y+.076*shift+.063*tip*lash,.245+.193*lash+.055*whip),
      V(-.411*shift+.051*tip*lash+.14*whip,y+.201*shift+.072*wave*lash-.118*whip,.253+.127*lash+.086*whip),
      V(-.266*shift+.14*wave*lash+.13*whip,y+.258*shift+.129*tip*lash-.228*whip,.25+.089*lash+.191*whip)])
  }}
}

// Build limbs around their local -Y axis. Only the axial lengths vary as the claws plant.
function hand(parent,s,front,tissue,enamel){
  const p=new Part(),n=new Part()
  p.lobe([0,-.018,.075],[.12,.074,.128],meat,16,9)
  for(let i=0;i<4;i++){
    const a=(i-1.5)*s,x=.05*a,b=.079*a,z=.162-.017*abs(a),reach=.27-.034*abs(a)+.016*sin(i*4)
    p.flesh([[x*.63,.046,-.048],[x,.041,.078],[b,-.009,z],[a*.096,-.006,reach-.044],[a*.112,-.036,reach]],
      [.012,.022,.031,.029,.035,.027,.025,.021],meat,9,13)
    p.flesh([[x*.57,.062,-.055],[x,.052,.079],[b,.015,z],[a*.098,.012,reach-.032],[a*.112,-.017,reach]],
      [.003,.009,.007,.004,.002],tendon,6,9,true)
    p.lobe([b,-.004,z],[.035,.035,.047],raw,8,6)
    p.lobe([a*.112,-.036,reach],[.027,.031,.033],vein,8,6,true)
    n.flesh([[a*.111,-.04,reach],[a*.118,-.047,reach+.03],[a*.127,-.078,reach+.079],[a*.13,-.142,reach+.125]],
      [.016,.024,.021,.012,.006,.0004],bone,9,9,false,.05)
  }
  p.flesh([[-.062*s,.01,.021],[-.107*s,-.034,.065],[-.132*s,-.05,.101]],[.028,.034,.024],meat,8,6)
  n.flesh([[-.132*s,-.047,.099],[-.166*s,-.066,.13],[-.191*s,-.118,.148]],[.019,.018,.009,.0005],tooth,8,7)
  p.build(parent,tissue);n.build(parent,enamel)
  parent.scale.setScalar(front?1:.78)
}
function limb(root,s,front,tissue,enamel){
  const base=group(root),elbow=group(root),palm=group(root)
  const upper=new Part(),lower=new Part()
  const r=front?1:1.08
  upper.flesh([[0,.18,0],[.019*s,-.16,0],[.011*s,-.66,-.014],[0,-1.13,0]],
    [.04,.133*r,.146*r,.128,.115,.107,.077,.071,.023],meat,20,23)
  upper.lobe([.011*s,-.066,.011],[.157*r,.339,.158*r],raw,20,13)
  upper.flesh([[.004*s,-.11,.097],[.037*s,-.48,.078],[.016*s,-.846,.048],[0,-.981,.057]],
    [.031,.058,.069,.055,.034,.009],raw,12,14)
  upper.flesh([[.068*s,-.012,-.062],[.107*s,-.35,-.045],[.069*s,-.74,-.042],[0,-1.015,-.044]],
    [.022,.047,.065,.056,.033,.026,.009],meat,12,13)
  upper.flesh([[.104*s,.042,.044],[.144*s,-.116,.064],[.111*s,-.416,.064],[.064*s,-.783,.068],[.053*s,-.975,.029]],
    [.006,.009,.005,.011,.004],scar,6,12,true)
  upper.flesh([[0,-.31,-.112],[.018*s,-.661,-.078],[.004*s,-1,-.073]],[.019,.012,.016],tendon,6,8,true)
  lower.flesh([[0,.088,-.02],[0,-.223,.011],[.011*s,-.564,.005],[0,-.912,.003],[0,-1.075,.009]],
    [.031,.089,.123,.124,.116,.105,.091,.073,.065,.066,.046],meat,18,24)
  lower.lobe([0,-.015,-.027],[.088,.14,.083],scar,13,8,true)
  lower.flesh([[.06*s,0,.011],[.085*s,-.303,.07],[.056*s,-.58,.059],[.026*s,-.966,.054]],
    [.01,.036,.046,.038,.022,.016,.009],raw,11,12)
  for(let i=0;i<4;i++){
    const a=.31+i*1.01,x=cos(a)*s,z=sin(a)
    lower.flesh([[x*.052,-.025,z*.068],[x*.124,-.302,z*.12],[x*.087,-.664,z*.088],[x*.064,-.851,z*.067],[x*.047,-1.023,z*.042]],
      [.006,.012,.014,.013,.009,.005,.008],i===2?raw:tendon,7,11,i!==2)
  }
  // A raised vessel crosses the striated bundles on the outside of the forearm.
  lower.flesh([[s*.068,-.11,.074],[s*.101,-.315,.09],[s*.073,-.457,.092],[s*.089,-.601,.048],[s*.061,-.782,.031]],
    [.001,.006,.005,.004,.001],vein,5,14,true)
  upper.build(base,tissue);lower.build(elbow,tissue)
  hand(palm,s,front,tissue,enamel)
  return {base,elbow,palm,s,front}
}

export function createClimber(){
  const root=group(),torso=group(root),head=group(torso,0,.59,.65)
  const tex=new T.TextureLoader().load(tissueImage)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=3
  const tissue=new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.00145,roughness:.415,
    vertexColors:true,emissiveMap:tex,emissive:0x552e21,emissiveIntensity:.31,side:T.DoubleSide})
  tissue.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec4 muscle = texture2D(map,vMapUv);
        if(vMapUv.y>.5){
          // Keep the surface sheen independent of the silky highlights in the fibres.
          muscle.rgb=pow(muscle.rgb,vec3(.86,.77,.77))*vec3(.9,.78,.65);
          muscle.rgb=min(muscle.rgb,vec3(.36,.115,.115))+.15*muscle.rgb;
        }
        diffuseColor*=muscle;
      #endif`)
  }
  const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.34,bumpMap:tex,bumpScale:.00073,emissive:0x956b48,emissiveIntensity:.14,side:T.DoubleSide})
  const inner=new T.MeshStandardMaterial({vertexColors:true,roughness:.105,transparent:true,opacity:.56,depthWrite:false})
  trunk(torso,tissue)
  const {snarl,mouth}=skull(head,tissue,enamel,inner)
  const limbs=[]
  for(const front of [true,false])for(const s of [-1,1])limbs.push(limb(root,s,front,tissue,enamel))
  let phase=0,lastTime=0
  const axis=V(0,-1,0),dir=V(),joint=V(),bend=V()
  function pose(bone,a,b,thickness){
    bone.position.copy(a)
    dir.subVectors(b,a)
    bone.scale.set(thickness,dir.length(),thickness)
    bone.quaternion.setFromUnitVectors(axis,dir.normalize())
  }
  const local=V(),world=V(),clear=V(),inv=new T.Quaternion()
  const clawBounds=[V(-.196,-.14,.33),V(.196,-.14,.33),V(0,-.142,.394),V(0,.062,.122),V(0,0,-.052)]
  // Place the claws against the next surface before the torso has rounded
  // the corner. Solve the wrists and elbows before stretching the limb bones.
  function plant(c,palm,bend,front){
    const scale=root.scale.x
    if(c.mode==='climb'){
      if(front){
        const upper=c.pitch<-PI*.5
        const gap=upper?H-c.y:c.toWall
        const grip=clamp((1.43-gap)/.75)
        palm.rotation.x-=(c.pitch+(upper?PI:PI*.5))*grip
      }
      function limit(x,y,z,gap){
        local.set(x,y,z).applyQuaternion(inv)
        let support=0
        for(const tip of clawBounds) support=max(support,-clear.copy(tip).applyQuaternion(palm.quaternion).dot(local)*palm.scale.x)
        const amount=max(0,support-gap/scale-local.dot(palm.position))
        palm.position.addScaledVector(local,amount)
        bend.addScaledVector(local,amount*.32)
      }
      limit(0,1,0,c.y)
      limit(0,-1,0,H-c.y)
      limit(-sin(c.yaw),0,-cos(c.yaw),c.toWall)
    }else if(c.y<.35&&c.roll<.01){
      // Give a passing cabinet room by folding the elbow inwards.
      world.copy(palm.position).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position)
      for(const [x0,z0,x1,z1] of obstacles){
        if(world.x<x0-.34||world.x>x1+.34||world.z<z0-.34||world.z>z1+.34)continue
        const x=c.x-min(x1,max(x0,c.x)),z=c.z-min(z1,max(z0,c.z))
        if(!x&&!z)continue
        const sep=clear.set(x,0,z).normalize()
        const d=sep.x*(world.x-c.x+x)+sep.z*(world.z-c.z+z)
        if(d>=.32)continue
        const pull=min(.51,.32-d)
        world.addScaledVector(sep,pull)
        local.copy(sep).applyQuaternion(inv)
        palm.position.addScaledVector(local,pull/scale)
        bend.addScaledVector(local,.66*pull/scale)
      }
    }
  }
  function animate(time,speed=0,alert=0,attack=0,dead=0,rising=0,c=null){
    if(c)inv.copy(root.quaternion).invert()
    const dt=clamp((time-lastTime)*8)*.125
    lastTime=time
    const live=1-dead,run=clamp(speed/4.5),move=clamp(speed*2)*live*(1-attack)
    phase+=dt*(3.9+run*13.1)*move
    const bob=move*sin(2*phase+.47),sway=move*cos(phase),breath=live*sin(time*(2.62+alert*1.63))
    // Draw one shoulder up as it listens, then snap the gaze across.
    const listen=alert*live*(1-attack),fix=pow(max(0,cos(time*2.17)),7)
    const twitch=fix*sin(10*time)*live
    const crane=listen*(.63+.36*sin(3.7*time))+.45*rising
    torso.position.set(.035*sway+.023*crane,-.029*bob+.015*breath-.039*run+.042*attack-.192*dead+.053*rising,.09*attack+.017*bob-.033*crane)
    torso.rotation.set(.028*bob-.032*attack+.128*dead-.063*rising,.078*sway-.054*crane,.042*move*sin(phase)-.13*dead+.083*crane+.14*rising)
    torso.scale.y=1+.013*breath-.266*dead
    torso.updateMatrix()
    head.position.set(.017*breath-.023*crane,.578+.024*breath+.023*alert+.034*attack+.017*twitch+.007*dead+.055*rising,.65+.027*alert+.02*breath+.047*attack+.033*fix*listen)
    // Pitch towards the floor while inverted and lock onto approaching prey.
    head.rotation.set(.096-.11*alert-.08*attack+.04*breath+.067*twitch-.29*dead-.19*rising,
      -torso.rotation.y+.138*live*sin(time*1.66)*(1-.88*alert)+.11*twitch-.31*dead+.26*rising,
      .088*breath+.09*sway+.093*twitch-.43*dead-.32*crane+.16*fix*listen+.37*rising)
    snarl(time,alert,attack,dead,rising)
    tissue.emissiveIntensity=.29+.15*alert-.16*dead
    enamel.emissiveIntensity=.14+.076*alert-.12*dead
    for(const {base,elbow,palm,s,front} of limbs){
      const beat=phase+(s===1?0:PI)+(front?0:PI+.34)
      const step=move*sin(beat),lift=move*max(0,cos(beat))
      const stride=step*(.157+.111*run)
      if(front){
        joint.set(s*.306,.65,.224).applyMatrix4(torso.matrix)
        bend.set(s*(.553+.044*lift+.11*dead-.065*attack),.403+.1*lift+.043*step-.291*dead+.082*attack+s*.046*crane+.077*rising,
          .013+.53*stride+.388*attack-.125*dead+.033*s*crane)
        palm.position.set(s*(.551+.042*lift+.117*dead-.077*attack),.145+.181*lift+.235*attack,
          .489+stride+.462*attack-.167*dead)
        palm.rotation.set(.29*lift+.313*attack-.12*dead,s*(.039+.122*step+.41*dead-.39*attack),s*(.133*lift-.21*attack))
      }else{
        joint.set(s*.177,.452,-.489).applyMatrix4(torso.matrix)
        bend.set(s*(.461+.046*step+.072*dead),.302+.072*lift-.18*dead,-.184+.51*stride-.057*dead)
        palm.position.set(s*(.397+.083*lift+.069*dead),.115+.136*lift,-.786+.76*stride-.074*attack)
        palm.rotation.set(.24*lift,s*(.914+.099*step+.64*dead),s*.14*lift)
      }
      if(c)plant(c,palm,bend,front)
      pose(base,joint,bend,1)
      pose(elbow,bend,palm.position,front?1:.79)
    }
  }
  animate(0)
  return {root,head,mouth,animate}
}

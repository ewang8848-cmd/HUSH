// The same rooms descend in increments of one storey. Local +Z faces up the
// stairs and the body of each room is shared between all of its repetitions.
import * as T from 'three'
import atlasURL from './atlas.jpg'
import {propKit} from './props'

const {sin,cos,PI,max,min,abs}=Math
const V=T.Vector3,Q=PI/2
const cube=new T.BoxGeometry(),quad=new T.PlaneGeometry(),sphere=new T.SphereGeometry(1,12,7)
const cyl=new T.CylinderGeometry(1,1,1,12),fine=new T.CylinderGeometry(1,1,1,6)
const mat=(type,r,g,b)=>[r,g,b,type]
const wall=mat(0,1.94,1.79,1.5),ceiling=mat(0,1.49,1.43,1.27)
const floor=mat(1,1.2,1.09,.93),oak=mat(2,.77,.82,.84),dark=mat(2,.22,.29,.31)
const ivory=mat(4,.54,.50,.38),warm=mat(4,.72,.69,.52),sage=mat(4,.263,.345,.298)
const black=mat(4,.012,.016,.021),iron=mat(5,.055,.057,.052),gold=mat(5,.59,.30,.094),steel=mat(5,.22,.27,.28)
const ox=mat(2,.93,.125,.064),glass=mat(5,.105,.28,.26),art=mat(3,1.46,1.45,1.42),sky=mat(6,1,1,1)
const lantern=mat(7,3,2.03,.92),stairLamp=mat(8,2,1.32,.72),hands=mat(9,1,1,1),clockFace=mat(10,1,1,1)
const doorLight=mat(11,1.8,.102,.016),ending=mat(12,3.,3.,3.),runner=mat(13,.67,.17,.081),voidBlack=mat(4,.0009,.0007,.0007)
const cabinet=propKit({wood:oak,darkWood:dark,gold,iron,cloth:ox,paper:ivory,glass})
const split=[-1,1]
const clamp=t=>max(0,min(1,t))
function ease(a,b,t){const n=clamp((t-a)/(b-a));return n*n*(3-2*n)}
function mount(p,x=0,y=0,z=0,ry=0){
 const g=new T.Group()
 if(p)p.add(g)
 g.position.set(x,y,z);g.rotation.y=ry
 return g
}
function add(p,g,m,x,y,z,w=1,h=1,d=1){
 const a=new T.Mesh(g,m);a.position.set(x,y,z);a.scale.set(w,h,d);p.add(a);return a
}
const box=(p,...a)=>add(p,cube,...a)
const plate=(p,...a)=>add(p,quad,...a)
const oval=(p,...a)=>add(p,sphere,...a)
const tube=(p,m,x,y,z,r,h,geom=cyl)=>add(p,geom,m,x,y,z,r,h,r)
const flank=(p,s,d)=>mount(p,s*1.65,0,-d,-s*Q)
const lathe=pts=>new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(x,y)),20)
function frame(p,m,x,y,z,w,h,t=.04,d=.055){
 for(const s of split){
  box(p,m,x+s*(w-t)/2,y,z,t,h,d)
  box(p,m,x,y+s*(h-t)/2,z,w-2*t,t,d)
 }
}
function span(p,m,a,b,r,round=false){
 const dir=new V().subVectors(b,a),c=new V().lerpVectors(a,b,.5)
 const mesh=add(p,round?cyl:cube,m,c.x,c.y,c.z,r,dir.length(),r)
 mesh.quaternion.setFromUnitVectors(new V(0,1,0),dir.normalize())
 return mesh
}
// Merge material indices and tint into vertex data once. Moving details keep
// their own local pivots and share the room shader.
function bake(g){
 const pos=[],normal=[],uv=[],surface=[],tri=[],v=new V(),n=new T.Matrix3()
 g.updateMatrixWorld(true)
 g.traverse(o=>{
  if(!o.isMesh)return
  const {attributes:a,index}=o.geometry,base=pos.length/3
  n.getNormalMatrix(o.matrixWorld)
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld)
   pos.push(v.x,v.y,v.z)
   v.fromBufferAttribute(a.normal,i).applyMatrix3(n).normalize()
   normal.push(v.x,v.y,v.z)
   uv.push(a.uv.getX(i),a.uv.getY(i));surface.push(...o.material)
  }
  if(index)for(let i=0;i<index.count;i++)tri.push(base+index.getX(i))
  else for(let i=0;i<a.position.count;i++)tri.push(base+i)
 })
 const geom=new T.BufferGeometry()
 for(const [k,arr,c] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['surface',surface,4]])geom.setAttribute(k,new T.Float32BufferAttribute(arr,c))
 geom.setIndex(tri)
 return geom
}
function texture(w,h,fn){
 const el=document.createElement('canvas');el.width=w;el.height=h
 fn(el.getContext('2d'))
 const a=new T.CanvasTexture(el);a.anisotropy=4;return a
}
function details(){
 let seed=164763
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const rain=texture(512,512,c=>{
  const bg=c.createLinearGradient(0,0,0,512)
  bg.addColorStop(0,'#2c4d62');bg.addColorStop(.33,'#9ababf');bg.addColorStop(.85,'#1f3844');bg.addColorStop(1,'#17242e')
  c.fillStyle=bg;c.fillRect(0,0,512,512)
  function tree(x,y,h,a,n){
   const u=x+h*cos(a),v=y+h*sin(a)
   c.lineWidth=.25+n*n*.45;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+u)/2+h*(rnd()-.5)*.27,(y+v)/2,u,v);c.stroke()
   if(n>0){tree(u,v,h*(.55+rnd()*.45),a+.08+rnd()*.6,n-1);tree(u,v,h*(.67+rnd()*.34),a-.76*rnd(),n-1)}
  }
  c.strokeStyle='#06151c';tree(-12,467,141,-.87,7);tree(509,536,186,-1.71,7)
  c.filter='blur(2px)';c.drawImage(c.canvas,0,0);c.filter='none'
  for(let i=0;i<10000;i++){
   c.fillStyle=i%3?'#040a1247':'#bbdcf74c'
   c.fillRect(rnd()*512,rnd()*512,.29+rnd(),rnd()**6*72+1)
  }
 })
 const prints=texture(512,512,c=>{
  c.fillStyle='#000';c.fillRect(0,0,512,512)
  c.fillStyle='white'
  function e(x,y,w,h,a=0,v=1){
   c.globalAlpha=v;c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fill()
  }
  for(const [x,y,a,sz] of [[160,157,-.24,1.02],[357,278,.14,.86]]){
   c.save();c.translate(x,y);c.rotate(a);c.scale(sz,sz)
   for(let k=0;k<670;k++){
    const u=rnd()*PI*2,d=rnd()**.59
    e(44*d*sin(u),49*d*cos(u),1+rnd()*5,1+rnd()*8,.07,rnd()*.77)
   }
   for(let j=0;j<5;j++){
    const u=[-51,-32,-7,16,34][j],v=[-27,-90,-110,-103,-81][j]
    for(let n=0;n<3;n++)e(u*(1-n*.19),v+n*21,6+rnd()*3,9+.83*n,-u*.008,.87)
    for(let n=0;n<20;n++)e(u+rnd()*6,v+(rnd()*.37+.14)*120,rnd()*2,rnd()*47,-.07,.26)
    const drip=95+rnd()*136
    c.fillRect(u*.68,8,1.3,drip);e(u*.68,drip+8,2.8,6)
   }
   for(let j=0;j<440;j++){
    const u=rnd()*PI*2,d=rnd()**1.75,size=.32+rnd()**6*4.15
    e(118*d*sin(u),118*d*cos(u),size,size*(1+rnd()),u,rnd())
   }
   c.restore()
  }
 })
 const clock=texture(512,512,c=>{
  c.fillStyle='#a09775';c.fillRect(0,0,512,512)
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#271e16'
  c.beginPath();c.arc(256,256,215,0,PI*2);c.lineWidth=3;c.stroke()
  c.font='bold 39px Georgia, serif'
  for(let k=0;k<60;k++){
   const a=k*PI/30
   c.save();c.translate(256,256);c.rotate(a);c.fillRect(-2,-211,4,k%5===0?21:9);c.restore()
   if(k%5===0)c.fillText(String(k? k/5:12),256+sin(a)*164,256-cos(a)*164)
  }
  c.font='italic 18px Georgia, serif';c.fillText('Rosenfeld',256,326)
  for(let i=0;i<3400;i++){
   c.fillStyle='#4d2a1628';c.fillRect(rnd()*512,rnd()*512,1+rnd()*2,1+rnd()*4)
  }
 })
 const halo=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [t,v] of [[0,1],[.14,.49],[.45,.135],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+v+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 return {rain,prints,clock,halo}
}
function millwork(p,length=10){
 const panel=plate(p,wall,0,1.6,0,length,3.2)
 for(const [y,h,d,m] of [[.073,.147,.095,ivory],[.156,.021,.085,warm],[.19,.054,.068,ivory],[.225,.019,.043,warm],[2.979,.031,.033,ivory],[3.021,.061,.074,ivory],[3.079,.047,.096,warm],[3.124,.064,.154,ivory],[3.181,.039,.229,warm]]){
  box(p,m,0,y,d/2,length,h,d)
 }
}
function entrance(p,width,top){
 for(const s of split){
  const x=(width/2+.116)*s
  box(p,ivory,x,top/2,0,.232,top,.276)
  for(const j of split)box(p,warm,x+.083*j,top*.5,.149,.019,top,.031)
  box(p,sage,x,.218,0,.259,.436,.304)
  box(p,warm,x,.449,0,.284,.055,.332)
  box(p,warm,x,top-.141,0,.258,.047,.311)
  box(p,ivory,x,top-.079,0,.276,.082,.345)
  box(p,warm,x,top-.018,0,.31,.046,.383)
  box(p,wall,s*(1.65+width/2+.219)*.5,top/2,0,1.65-width/2-.217,top,.175)
 }
 box(p,wall,0,(top+3.21)*.5,0,3.31,3.21-top,.195)
 box(p,ivory,0,top+.051,0,width+.45,.106,.311)
 box(p,warm,0,top+.113,0,width+.56,.023,.364)
 box(p,ivory,0,top+.151,0,width+.59,.055,.373)
 box(p,sage,0,top+.219,0,width+.64,.078,.402)
 box(p,warm,0,top+.27,0,width+.69,.028,.416)
}
function doorframe(p){
 box(p,voidBlack,0,1.18,.061,1.135,2.36,.124)
 frame(p,oak,0,1.118,.108,1.323,2.534,.111,.175)
 frame(p,dark,0,1.112,.195,1.347,2.558,.037,.03)
 frame(p,gold,0,1.121,.198,1.194,2.457,.019,.036)
 box(p,oak,0,2.422,.117,1.403,.082,.213)
 box(p,dark,0,2.48,.117,1.451,.044,.235)
 box(p,oak,0,.027,.173,1.14,.054,.35)
}
function door(p){
 box(p,oak,.55,1.168,0,1.09,2.265,.072)
 for(const x of [.317,.783])for(const y of [.46,1.249,2.001]){
  const h=y===2.001?.39:.665
  box(p,dark,x,y,.04,.388,h,.03)
  box(p,oak,x,y,.058,.333,h-.059,.036)
  frame(p,oak,x,y,.071,.364,h-.042,.018,.035)
 }
 box(p,gold,1.023,1.027,.058,.086,.237,.05)
 tube(p,iron,1.023,1.008,.128,.026,.146).rotation.x=Q
 oval(p,gold,1.023,1.005,.198,.057,.057,.05)
 box(p,iron,1.023,.943,.086,.012,.029,.009)
 for(const y of [.267,1.87])tube(p,gold,.029,y,.044,.018,.131)
}
function windowFrame(p){
 box(p,dark,0,1.78,.071,2.16,2.128,.125)
 plate(p,sky,0,1.78,.14,1.978,1.968)
 frame(p,ivory,0,1.78,.141,2.139,2.165,.097,.117)
 frame(p,warm,0,1.78,.17,2.028,2.044,.034,.064)
 for(const s of split){
  box(p,dark,s*.334,1.78,.186,.036,2.005,.051)
  box(p,warm,s*.334,1.78,.214,.029,2.005,.013)
  box(p,ivory,0,1.78+s*.327,.181,1.966,.034,.063)
 }
 box(p,ivory,0,.692,.141,2.33,.099,.35)
 box(p,warm,0,.757,.173,2.353,.046,.402)
 for(let i=0;i<8;i++){
  const v=box(p,sage,0,2.787-.072*i,.243,2.062,.018,.117)
  v.rotation.x=.53+sin(i*2)*.02;v.rotation.z=.011*i-.035
 }
 for(const s of split)tube(p,dark,s*.78,2.48,.271,.003,.736,fine)
 tube(p,ivory,.948,2.118,.31,.004,1.422,fine)
 oval(p,ivory,.948,1.396,.311,.016,.043,.016)
}
function painting(p){
 box(p,dark,0,0,0,.866,1.087,.074)
 plate(p,art,0,0,.048,.681,.895)
 frame(p,gold,0,0,.062,.864,1.082,.053,.072)
 frame(p,oak,0,0,.073,.796,1.021,.044,.069)
 frame(p,gold,0,0,.068,.706,.931,.023,.057)
 for(const x of split)for(const y of split)oval(p,gold,x*.394,y*.504,.101,.028,.037,.015)
}
function timepiece(p){
 for(const [r,z,d,m] of [[.293,.033,.08,dark],[.282,.094,.067,gold],[.264,.124,.02,iron]]){
  add(p,new T.CylinderGeometry(r,r,d,36),m,0,0,z).rotation.x=Q
 }
 add(p,new T.CircleGeometry(.253,48),clockFace,0,0,.14)
}
function plant(p){
 const vase=lathe([[.12,0],[.151,.035],[.149,.11],[.184,.337],[.189,.356],[.201,.392],[.179,.398],[.175,.381]])
 add(p,vase,glass,0,0,0)
 tube(p,dark,0,.361,0,.169,.056)
 for(let i=0;i<13;i++){
  const k=mount(p,0,.355,0,i*2.4)
  const x=.032*sin(34*i),a=.23+.22*cos(i*32),h=.54+.37*sin(i*23)
  const path=new T.CatmullRomCurve3([new V(x,0,0),new V(x,h*.44,.027),new V(x,h*.85,a*.27),new V(x,h,a*.54),new V(x,h-a*.29,a)])
  add(k,new T.TubeGeometry(path,7,.006,4),dark,0,0,0)
  for(let j=0;j<6;j++){
   const t=.43+j*.108,pos=path.getPointAt(t)
   const leaf=oval(k,mat(4,.049+.03*cos(i),.115+.057*sin(j),.038),pos.x+(j%2?-.031:.031),pos.y,pos.z+.076,.038,.008,.094)
   leaf.rotation.x=-.55+t*.88;leaf.rotation.y=(j%2?-.55:.55)
  }
 }
}
function bulb(p){
 tube(p,dark,0,-.032,0,.148,.064)
 tube(p,gold,0,-.083,0,.074,.051)
 tube(p,iron,0,-.219,0,.014,.31)
 add(p,lathe([[0,-.424],[.039,-.407],[.042,-.368],[.101,-.446],[.122,-.49],[.1,-.5]]),gold,0,0,0)
 add(p,lathe([[.165,-.512],[.198,-.541],[.25,-.578],[.218,-.639],[.149,-.686],[.08,-.712],[0,-.727]]),lantern,0,0,0)
 for(const [y,r] of [[-.514,.177],[-.578,.254],[-.699,.127]])tube(p,gold,0,y,0,r,.019)
 oval(p,gold,0,-.726,0,.051,.034,.051)
}
function landingLamp(p){
 box(p,iron,0,0,0,.166,.414,.132)
 oval(p,stairLamp,0,0,.112,.068,.164,.066)
 for(let j=-2;j<=2;j++)tube(p,iron,0,.057*j,.112,.075,.009)
 for(const s of split)tube(p,iron,s*.038,0,.171,.005,.297)
}
function stairs(p){
 const drop=3.2/18
 // Half-riser at the landing joins the centred steps to the level floor.
 box(p,oak,0,-.071,-9.994,3.322,.14,.064)
 box(p,gold,0,-.01,-10.032,1.327,.018,.017)
 box(p,runner,0,-.055,-10.031,1.32,.106,.009)
 for(let i=0;i<18;i++){
  const y=-drop*(i+.5),z=-10-(i+.5)/3
  box(p,dark,0,y-.133,z,3.32,.237,.334)
  box(p,oak,0,y-.021,z+.011,3.32,.042,.364)
  box(p,oak,0,y-.113,z-.158,3.32,.193,.014)
  box(p,runner,0,y+.005,z,1.32,.01,.353)
  for(const q of split){
   box(p,gold,q*.621,y+.012,z,.014,.005,.344)
   box(p,dark,q*.59,y+.012,z,.009,.005,.343)
  }
  box(p,gold,0,y-.008,z-.174,1.322,.016,.014)
  box(p,runner,0,y-drop*.5,z-.169,1.32,drop,.007)
 }
 // Continuous sloping soffit and skirting parallel to the treads.
 const soffit=box(p,ceiling,0,1.696,-13,3.31,.24,6.96);soffit.rotation.x=-Math.atan(3.2/6)
 for(const side of split){
  const wallPanel=flank(p,side,13)
  for(let j of split)plate(wallPanel,wall,j*1.5,0,0,3,6.4)
  for(const [h,r,m] of [[-.07,.38,sage],[.152,.065,ivory],[.208,.038,warm],[2.984,.085,ivory],[3.057,.102,warm]]){
   span(p,m,new V(side*1.6,h,-10),new V(side*1.6,h-3.2,-16),r)
  }
  for(const [h,w,m] of [[.945,.075,oak],[.889,.053,dark],[.994,.009,gold],[.147,.069,oak],[.105,.054,dark]]){
   span(p,m,new V(1.352*side,h,-10),new V(1.352*side,h-3.2,-16),w)
  }
  for(let i=0;i<=18;i++){
   const x=side*1.352,y=-i*drop,z=-10-i/3
   if(i%9===0){
    box(p,oak,x,y+.456,z,.118,1.102,.118)
    for(let a of [.09,.2,.87,1.021])box(p,gold,x,y+a,z,.14,.034,.14)
    oval(p,oak,x,y+1.093,z,.075,.083,.075)
   }else{
    tube(p,iron,x,y+.498,z,.019,.835,fine)
    for(let h of [.226,.74])tube(p,gold,x,y+h,z,.028,.038,fine)
    oval(p,dark,x,y+.436,z,.038,.167,.038)
   }
  }
 }
 const k=flank(p,1,13.58)
 landingLamp(mount(k,0,.201,.071))
}
const vert=`
attribute vec4 surface;
varying vec3 P,N;
varying vec2 coord;
varying vec4 m;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 P=w.xyz;
 N=normalize(mat3(modelMatrix)*normal);
 coord=uv;m=surface;
 gl_Position=projectionMatrix*viewMatrix*w;
}`
const frag=`
varying vec3 P,N;
varying vec2 coord;
varying vec4 m;
uniform sampler2D atlas,rain,prints,clockTex;
uniform vec3 aim;
uniform float T,i,torch,voltage,pulse,exitLight,stain,red;
vec3 pool(vec3 L,vec3 tint,float amount,vec3 A,vec3 n,vec3 V,float wet){
 float l=dot(L,L);L*=inversesqrt(l+.0001);
 float c=max(0.,dot(n,L)),spec=pow(max(0.,dot(normalize(V+L),n)),64.);
 float streak=0.;
 if(wet>.8){
  vec2 f=normalize(V.xz+vec2(.00001));
  streak=exp(-abs(dot(L.xz,vec2(-f.y,f.x)))*19.)*smoothstep(.08,.54,-dot(f,L.xz));
 }
 return amount*tint/(l+.63)*(A*(.11+.89*c)+(.026+.23*wet)*spec+.44*streak);
}
void main(){
 vec3 at=P+vec3(0.,i*3.2,i*16.);
 float x=at.x,y=at.y,z=-at.z;
 float h=y+clamp((z-10.)/6.,0.,1.)*3.2;
 float k=m.w;
 bool landscape=k<.5,board=k>.5&&k<1.5,mirror=k>5.5&&k<6.5;
 bool painting=k>2.5&&k<3.5,metal=k>4.5&&k<5.5;
 vec3 V=cameraPosition-P;
 float range=length(V);V/=max(.01,range);
 vec3 n=normalize(N);
 vec2 uv=coord;
 if(landscape)uv=fract((abs(n.y)>.6?vec2(x,z):abs(n.x)>.6?vec2(z,y):vec2(x,y))/3.32+vec2(.48,.018));
 if(board)uv=fract(vec2(.5+x/3.32,z/3.4));
 if(painting&&i>4.5)uv.y=1.-uv.y;
 vec2 sheet=landscape||k>12.5?vec2(0.,.5):board?vec2(.5):painting?vec2(.5,0.):vec2(0.);
 vec3 tile=texture2D(atlas,sheet+.0035+clamp(uv,0.,1.)*.493).rgb;
 float grain=dot(tile,vec3(.34,.5,.16));
 vec3 dx=dFdx(P),dy=dFdy(P),a=cross(dy,n),b=cross(n,dx);
 float det=dot(dx,a);
 vec3 slope=sign(det)*(a*dFdx(grain)+b*dFdy(grain));
 n=normalize(n-slope/max(abs(det),.000001)*(board?.015:.007));
 float wet=board?1.:metal?.77:k<.5?.01:.24;
 vec3 A=m.rgb*mix(tile,vec3(grain),landscape?.79:board?.4:.07);
 if(k>3.5&&k<5.5)A=m.rgb*(.77+grain);
 if(k>9.5&&k<10.5)A=texture2D(clockTex,coord).rgb*.78;
 float dxw=1.65-abs(x);
 float ao=(.32+.68*smoothstep(0.,.36,dxw+abs(N.x)*2.))*(.32+.68*smoothstep(0.,.4,h+abs(N.y)*2.))*(.33+.67*smoothstep(0.,.44,3.18-h+abs(N.y)*2.));
 if(board){
  ao*=1.-.94*exp(-dot((vec2(x,z)-vec2(1.44,3.15))*vec2(3.,.97),(vec2(x,z)-vec2(1.44,3.15))*vec2(3.,.97)));
  ao*=1.-.7*smoothstep(1.09,1.62,abs(x));
 }
 if(landscape&&abs(N.x)>.6){
  float side=x>0.?3.15:6.32;
  vec2 q=abs(vec2(z-side,h-1.74))-vec2(.49,.62);
  ao*=1.-.63*exp(-length(max(q,0.))*13.);
  q=abs(vec2(z-(x>0.?6.9:8.68),h-1.16))-vec2(.65,1.25);
  ao*=1.-.72*exp(-length(max(q,0.))*9.);
  q=abs(vec2(z-(x>0.?3.15:2.14),h-(x>0.?.48:1.78)))-(x>0.?vec2(.86,.49):vec2(1.07,1.09));
  ao*=1.-.74*exp(-length(max(q,0.))*9.);
 }
 float blood=0.;
 if(stain>0.&&landscape&&abs(N.x)>.6)blood=texture2D(prints,fract(vec2(z*.67,h*.62)+vec2(.07,i*.71))).r*stain;
 if(board&&stain>.0){
  float swash=abs(x-.31*sin(z*.72)-.08*sin(z*4.12));
  blood=max(0.,.91-2.72*swash+grain)*stain*smoothstep(1.1,4.7,z);
 }
 A=mix(A,vec3(.245,.003,.002)*(.38+grain*2.),blood);wet=max(wet,blood);
 vec3 col=A*vec3(.024,.046,.063);
 vec3 warm=mix(vec3(1.,.661,.354),vec3(1.,.062,.014),red);
 vec3 cool=mix(vec3(.223,.507,.766),vec3(.43,.084,.091),red*.84);
 col+=pool(vec3(.0,2.48,-4.61)-at,warm,voltage*4.97,A,n,V,wet);
 col+=pool(vec3(-1.22,1.91,-2.14)-at,cool,1.84,A,n,V,wet);
 col+=pool(vec3(1.35,.19,-13.58)-at,warm,2.59,A,n,V,wet);
 col+=pool(vec3(-1.31,-1.43,-18.15)-at,cool,1.47,A,n,V,wet);
 col+=pool(vec3(1.32,3.39,2.42)-at,warm,.92,A,n,V,wet);
 col+=pool(vec3(0.,-1.71,-19.)-at,vec3(.73,.93,1.),exitLight*24.,A,n,V,wet);
 // Project the night light through the nine glass panes across the parquet.
 if(board||landscape){
  vec2 r=vec2(z-2.14,y-1.78)+vec2(-.61,.68)*(x+1.45);
  vec2 light=1.-smoothstep(.93,1.08,abs(r));
  light*=.23+.77*smoothstep(.013,.072,abs(abs(r)-.33));
  col+=cool*light.x*light.y*max(0.,dot(n,vec3(-.77,.62,.33)))*(.97*A+.013);
 }
 float cone=max(.0,1.-dot(-V,aim));
 float pen=.17*exp(-cone*14.)+.81*(1.-smoothstep(.015,.097,cone))+.078*exp(-abs(cone-.044)*153.);
 float face=max(0.,dot(n,V));
 float lamp=(torch*pen+.006)*39./(5.1+range*range);
 col+=lamp*(A*(.17+.83*face)+pow(face,28.)*.019)*vec3(.85,.935,1.);
 col*=ao;
 if(mirror){
  vec3 sky=texture2D(rain,coord).rgb;
  vec2 p=coord-.5;
  float silhouette=(1.-smoothstep(.088,.103,length(vec2(p.x+.09,p.y*.74-.02))))+(1.-smoothstep(.105,.132,abs(p.x+.09)+.18*p.y))*step(p.y,-.083);
  if(i==2.||i==6.||i==9.)sky*=1.-.93*clamp(silhouette,0.,1.);
  col=sky*sky*cool*.74+col*.074+lamp*.021;
 }
 if(painting&&i>=3.){
  vec2 eye=vec2(abs(uv.x-.501)-.038,uv.y-.813);
  col*=1.-.95*exp(-dot(eye,eye)*1490.);
  col+=vec3(.664,.018,.007)*exp(-dot(eye,eye)*31131.);
 }
 if(k>6.5&&k<8.5)col=m.rgb*warm*(k<7.5?voltage:1.)*(1.08+.31*grain);
 if(k>10.5&&k<12.5)col=m.rgb*2.4;
 if(i>10.5)col+=2.*A*vec3(.773,.869,1.);
 vec3 haze=mix(vec3(.0024,.0067,.0098),vec3(.016,.002,.002),red*.77);
 col=mix(col,haze,1.-exp(-range*range*.0054));
 vec3 bulb=at-vec3(0.,2.57,-4.61);
 float reach=-dot(V,bulb);
 float coneDist=length(bulb+V*reach);
 col+=warm*voltage*exp(-coneDist*4.42)*.15*smoothstep(-.6,.68,reach)*(1.-smoothstep(7.,14.,range));
 // Keep the far limit consistent with the scene background as rooms stream.
 col=mix(col,vec3(.00135,.0021,.003),smoothstep(17.,26.,range));
 col*=1.-pulse*.48;
 col+=torch*pen*vec3(.005,.008,.011)*smoothstep(1.,9.,range)*(1.-smoothstep(15.,25.,range));
 #ifdef TONE_MAPPING
  col*=toneMappingExposure/1.13;
 #endif
 col=col*(1.+col*.09)/(col+.88);
 gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(.55)),1.);
}`
function room(){
 const p=mount()
 plate(p,floor,0,0,-5,3.33,10.01).rotation.x=-Q
 plate(p,ceiling,0,3.2,-5,3.33,10.01).rotation.x=Q
 for(const side of split)millwork(flank(p,side,5))
 entrance(mount(p,0,0,-9.82),2.43,2.51)
 windowFrame(flank(p,-1,2.14))
 const cabinetWall=flank(p,1,3.15),dresser=cabinet('table',15)
 dresser.scale.z=.85;cabinetWall.add(dresser)
 plant(mount(cabinetWall,.342,.944,.274))
 timepiece(mount(flank(p,1,1.24),0,1.87,.03))
 doorframe(flank(p,1,6.9))
 doorframe(flank(p,-1,8.68))
 door(mount(flank(p,-1,8.68),-.55,0,.164))
 const left=mount(flank(p,-1,4.16),0,0,.126)
 for(let i=-4;i<=4;i++){
  const x=.085*i
  box(left,sage,x,.434,0,.077,.732,.151)
  for(let y of [.131,.725])tube(left,steel,x,y,0,.044,.1,fine).rotation.z=Q
  oval(left,ivory,x,.797,0,.039,.044,.071)
 }
 for(let i of split)tube(left,steel,.318*i,.088,0,.033,.176)
 for(let [side,z]of [[1,5.66],[-1,7.81]]){
  const j=flank(p,side,z)
  box(j,warm,0,1.124,.026,.109,.166,.044)
  box(j,dark,0,1.124,.049,.057,.087,.008)
  box(j,sage,0,1.124,.061,.042,.071,.016).rotation.x=-.27
  tube(j,iron,0,.557,.014,.013,1.038,fine)
 }
 stairs(p)
 return bake(p)
}
function extra(end){
 const g=mount(),len=end?5:1.6
 const z=end?-len/2:len/2
 plate(g,floor,0,0,z,3.32,len+.01).rotation.x=-Q
 plate(g,ceiling,0,3.2,z,3.32,len+.01).rotation.x=Q
 for(let q of split)millwork(flank(g,q,-z),len)
 const p=mount(g,0,0,z*2,end?0:PI)
 millwork(p,3.31)
 if(end){
  entrance(mount(p,0,0,.233),2.18,2.54)
  plate(p,ending,0,1.255,.124,2.234,2.54)
 }else{doorframe(p);door(mount(p,-.55,0,.161))}
 return bake(g)
}
const part=fn=>{const p=mount();fn(p);return bake(p)}
export async function createCorridor(scene){
 const atlas=await new T.TextureLoader().loadAsync(atlasURL)
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
 const {rain,prints,clock,halo}=details()
 const base=room(),pic=part(painting),lamp=part(bulb),leaf=part(door)
 const common={atlas:{value:atlas},rain:{value:rain},clockTex:{value:clock},prints:{value:prints},T:{value:0},torch:{value:1},aim:{value:new V()},pulse:{value:0}}
 const groups=[]
 for(let i=0;i<=11;i++){
  const g=mount(scene,0,-3.2*i,-16*i)
  const red=[0,0,.05,.11,.16,.44,.72,.25,.89,.03,1,0][i]
  const u={...common,i:{value:i},voltage:{value:1},stain:{value:[0,0,0,.05,.16,.37,.54,.64,.76,.97,1,0][i]},red:{value:red},exitLight:{value:i===10?1:0}}
  const material=new T.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag})
  const install=(geom,x=0,y=0,z=0,ry=0)=>{
   const mesh=new T.Mesh(geom,material)
   mesh.position.set(x,y,z);mesh.rotation.y=ry;g.add(mesh);return mesh
  }
  function glow(x,y,z,color,size,opacity){
   const spr=new T.Sprite(new T.SpriteMaterial({color,map:halo,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
   spr.position.set(x,y,z);spr.scale.setScalar(size)
   g.add(spr);return spr
  }
  if(i===11){
   install(extra(true));glow(0,1.28,-4.5,0xe3f6ff,7.38,.87)
   groups.push({g});continue
  }
  install(base)
  if(i===0)install(extra(false))
  const bulb=install(lamp,0,3.2,-4.61)
  const glowColor=new T.Color(0xffbd68).lerp(new T.Color(0xff1b11),red)
  const glare=glow(0,2.56,-4.61,glowColor,2.43,.49)
  glow(1.435,.201,-13.58,glowColor,1.62,.33)
  glow(-1.389,1.74,-2.14,0x8ecbef,3.98,.16)
  const pictures=[install(pic,1.585,1.967,-3.15,-Q),install(pic,-1.593,1.78,-6.32,Q)]
  const clockHand=part(p=>{
   for(const [angle,len,w]of [[i*.26,.136,.017],[i*1.72,.187,.009]]){
    const a=mount(p);a.rotation.z=angle;box(a,black,0,len*.47,0,w,len,.009)
   }
   oval(p,iron,0,0,.007,.018,.018,.006)
  })
  install(clockHand,1.462,1.87,-1.24,-Q)
  const doorPanel=install(leaf,1.485,0,-7.45,-Q)
  groups.push({g,u,bulb,glare,pictures,doorPanel,red})
 }
 function update(s,camera,steady=false){
  const depth=s.depth??-camera.position.z,time=s.time||0,pulse=clamp(s.pulse||0)
  common.T.value=time;common.torch.value=(s.on?.96:0)+(s.flash||0)*(steady?.35:2.15)
  common.pulse.value=pulse*(steady?.39:1)
  camera.getWorldDirection(common.aim.value)
  for(let i=0;i<groups.length;i++){
   const o=groups[i],d=depth-i*16
   o.g.visible=d>-27&&d<43
   if(!o.g.visible||i===11)continue
   const disturb=i===3||i===6||i===10
   const swing=i===0?0:(.013+.0025*i*i)*(steady?.34:1)
   const t=swing*sin(2.13*time+i*.47)
   o.bulb.rotation.z=t;o.glare.position.x=sin(t)*.628
   const phase=(time+i*.71)%4.23
   const surge=i>1&&!steady?ease(0,.069,phase)*(1-ease(.351,.513,phase)):0
   const drop=i===9?.085:i===4?.54:1
   const power=drop*(1-surge*.962)*(1-.67*common.pulse.value)*(1-.037*sin(4.87*time+i))
   o.u.voltage.value=power
   o.glare.material.opacity=power*.52
   o.u.red.value=clamp(o.red+pulse*.22)
   const a=i===0?0:i===1?.068:i===7?PI:.025*i
   for(let j=0;j<2;j++)o.pictures[j].rotation.z=(j===0?-1:1)*(a+((i===5||i===8)&&!steady?.149*sin(1.52*time+j):0))
   const open=disturb?ease(3.,4.35,d)*(1-ease(6.33,6.59,d)):0
   o.doorPanel.rotation.y=-Q-open*.299
  }
 }
 return {update}
}

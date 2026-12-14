import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The flashlight is drawn through its own camera so that its perspective and
// near clipping do not change when the player runs or leans against a wall.
export function createTorch() {
  const root = new T.Group(), pose = new T.Group();
  root.add(pose);
  pose.scale.setScalar(.001); // tool and glove dimensions are in millimeters
  const vec = (x,y,z) => new T.Vector3(x,y,z);
  let seed = 132205;
  const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296);
  const pi = Math.PI, tau = pi*2;
  const batches = new Map();
  function add(g,m) {
    if (!batches.has(m)) batches.set(m,[]);

    batches.get(m).push(g);
  }
  function surface(type) {
    const n=192;
    const c=document.createElement('canvas');
    c.width=c.height=n;
    const ctx=c.getContext('2d');
    const im=ctx.createImageData(n,n);
    const leather=type==='hide', steel=type==='metal';
    const fields=[8,23,57,96].map(k=>{
      const f=Float32Array.from({length:k*k},rand);
      return (u,v)=>{
        u*=k; v*=k;
        const x=u|0,y=v|0,a=u-x,b=v-y;
        const q=(i,j)=>f[(i%k)+(j%k)*k];
        return ((1-a)*q(x,y)+a*q(x+1,y))*(1-b)+
          ((1-a)*q(x,y+1)+a*q(x+1,y+1))*b-.5;
      };
    });
    for(let j=0;j<n;j++) {
      const grain = rand()-.5;
      for(let i=0;i<n;i++) {
        const x=i/n,y=j/n, s=(j*n+i)*4;
        const v0=fields[0](x,y), v1=fields[1](x,y), v2=fields[2](x,y), v3=fields[3](x,y);
        let v=174+v0*65+v1*58+v2*40+v3*40+(rand()-.5)*30;
        if (leather) {
          const fold=1-Math.min(1,Math.abs(v2+v3*.4)*8);
          v+=v3*45-37*fold;
        } else if (steel) v+=grain*21+(rand()<.006?60:0);
        else v+=41*Math.sin((x+y)*32*tau)*Math.sin((x-y)*32*tau);
        im.data[s]=v+v1*11; im.data[s+1]=v; im.data[s+2]=v-v1*17;
        im.data[s+3]=255;
      }
    }
    ctx.putImageData(im,0,0);
    for(let i=0;i<(leather?120:450);i++){
      let x=rand()*n,y=rand()*n;
      const d=rand()**3*32+1;
      ctx.lineWidth=rand()*.95+.18;
      ctx.strokeStyle=rand()<.45?'rgba(43,30,18,.48)':'rgba(255,248,201,.57)';
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x+d,y+(rand()-.5)*d*(leather?2:.8));
      ctx.stroke();
    }
    const tex=new T.CanvasTexture(c);
    tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;
    return tex;
  }
  const hide=surface('hide'), steel=surface('metal'), tread=surface('tread');
  function mat(color,roughness,metalness,map,bumpScale) {
    return new T.MeshStandardMaterial({color,roughness,metalness,map:map||null,bumpMap:map||null,bumpScale:bumpScale||0});
  }
  const body=mat(0x54575a,.41,.42,steel,.014),
    blued=mat(0x373c43,.40,.43,steel,.011),
    edge=mat(0xbdb5a4,.36,.55,steel,.008),
    dark=mat(0x0b0a0a,.84,.15),
    gold=mat(0xffbf68,.35,.42,steel,.018),
    oldGold=mat(0xb7844e,.4,.52,steel,.01),
    checker=mat(0x343837,.48,.18,tread,.025),
    hideBase=mat(0x474443,.41,.06,hide,.028),
    hideBright=mat(0x675a50,.45,.08,hide,.034),
    hideDark=mat(0x312d2a,.53,.06,hide,.03),
    cloth=mat(0x44504c,.82,.04,tread,.025),
    thread=mat(0xa48a6b,.78,0,hide,.015);
  const led=new T.MeshBasicMaterial({color:0xffd292});
  // Lathe along the local Z axis. Each profile travels from front to back.
  function turn(coords,m,segments=36){
    const pts=coords.map(([z,r])=>new T.Vector2(r,z));
    const g=new T.LatheGeometry(pts,segments);
    g.rotateX(pi/2);
    const uv=g.attributes.uv;
    const rr=coords.reduce((s,a)=>s+a[1],0)/coords.length;
    const start=coords[0][0];
    for(let i=0;i<uv.count;i++) {
      const [z,r]=coords[i%coords.length];
      uv.setXY(i,uv.getX(i)*Math.max(1,Math.round(tau*rr/88)),(z-start+r*.56)/88);
    }
    add(g,m);
  }
  function collar(z,r,w,m,bevel=.45) {
    const b=Math.min(w*.3,bevel);
    if(w<2) turn([[z,r-1.1],[z+b,r],[z+w-b,r],[z+w,r-1.1]],m);
    else turn([[z,r-2],[z,r-b],[z+b,r],[z+w-b,r],[z+w,r-b],[z+w,r-2]],m);
  }
  function tube(path,r,m,steps=10,sides=5) {
    const curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)));
    add(new T.TubeGeometry(curve,steps,r,sides,false),m);
    return curve;
  }
  function pad(center,r,m,rotation=[0,0,0],size=20) {
    const g=new T.SphereGeometry(1,size,Math.floor(size*.62));
    g.scale(...r); g.rotateX(rotation[0]); g.rotateY(rotation[1]);g.rotateZ(rotation[2]);
    g.translate(...center);
    add(g,m);
  }
  // Bezel, brass retaining rings and the old ribbed alloy head.
  turn([[-152,0],[-152,35],[-151,38],[-149,39],[-137,39],[-135,38],[-119,38],[-115,37],[-87,24],[-80,23],[-74,22],[-71,22],[78,22],[80,20],[80,0]],blued);
  collar(-150,39.6,2.6,edge);
  collar(-147.2,40.2,6.7,checker);
  collar(-140.6,39.7,1.5,body);
  collar(-139,39.4,1.4,edge);
  collar(-137.4,39.1,2.3,dark);
  collar(-135.2,39.5,3.4,gold);
  collar(-132.1,39.6,1.2,oldGold);
  for(let i=0;i<4;i++) {
    collar(-130.5+i*3.65,39.15,.9,dark);
    collar(-129.8+i*3.65,40.25,2.4,body,.65);
  }
  collar(-116.5,39.85,1.0,edge);
  turn([[-115.5,38.1],[-114.2,38.1],[-112.4,37.5],[-86.3,25.35],[-84.8,24.2],[-83.9,23.2]],body);
  for(let i=0;i<24;i++){
    const angle=i*tau/24.0;
    const c=Math.cos(angle),s=Math.sin(angle);
    const g=new T.SphereGeometry(1,8,6);
    g.scale(1.36,3,12.5);
    g.rotateY(-.435);
    g.translate(31.02,0,-99.4);
    g.rotateZ(angle);
    add(g,body);
    if(i%3===0){
      const e=new T.SphereGeometry(1.2,8,6);
      e.translate(37.3*c,37.3*s,-111);
      add(e,edge);
    }
  }
  collar(-86.4,25.8,2.7,dark);collar(-84.4,25.6,2.9,oldGold);
  collar(-81.5,25.3,1.15,gold);collar(-80.3,24.8,3.6,blued);
  turn([[-77.7,22],[-76,24],[-49.5,24],[-47,22]],body);
  collar(-48.5,23.8,2.1,oldGold);
  collar(-46.1,23.3,1.5,dark);
  collar(-44.4,23.15,106,checker);
  for(let i=0;i<3;i++) collar(62+3*i,23.4,2.2,blued);
  collar(71,23.8,1.75,oldGold);collar(73,23.6,6,body);
  // Recessed power switch and a short warm indicator.
  const theta=.69;
  const side=(x,y,z)=>[x*Math.cos(theta)-y*Math.sin(theta),x*Math.sin(theta)+y*Math.cos(theta),z];
  function boss(z,r,h,y,m) {
    const g=new T.CylinderGeometry(r,r,h,22);
    g.translate(0,y,z).rotateZ(theta);
    add(g,m);
  }
  boss(-62,12.7,6,23,blued);
  boss(-62,11.7,1.1,26.4,oldGold);
  boss(-62,10.6,1.1,27.35,edge);
  boss(-62,9.7,1.0,28,dark);
  boss(-62,8.1,1.7,28.7,checker);
  pad(side(0,29.7,-62),[2.8,.9,1.15],led,[0,0,theta]);
  // Sweep an organic, variable elliptical cross-section around an articulated path.
  function leatherPiece(nodes,m,num=28,radial=16,pleats=0) {
    const curve=new T.CatmullRomCurve3(nodes.map(p=>vec(p[0],p[1],p[2])),false,'catmullrom',.45);
    const frames=curve.computeFrenetFrames(num,false);
    const pts=[],uv=[],idx=[];
    const step=radial+1;
    for(let j=0;j<=num;j++) {
      const f=j/num,p=curve.getPointAt(f);
      const t=curve.getUtoTmapping(f)* (nodes.length-1);
      const a=Math.min(Math.floor(t),nodes.length-2), q=t-a;
      const width=(k)=>T.MathUtils.lerp(nodes[a][k]??nodes[a][3],nodes[a+1][k]??nodes[a+1][3],q);
      const w=width(3),h=width(4);
      for(let i=0;i<=radial;i++) {
        const u=i/radial,b=tau*u,co=Math.cos(b),si=Math.sin(b);
        const envelope=Math.sin(pi*f);
        const pucker=1+envelope*pleats*(Math.sin(49*f+2*co)+.52*Math.sin(84*f+2.5*si)+.42*Math.sin(116*f+4*si));
        const pos=p.clone().addScaledVector(frames.normals[j],w*co*pucker).addScaledVector(frames.binormals[j],h*si*pucker);
        pts.push(...pos.toArray());
        uv.push(u*Math.max(1,Math.round(nodes[2][3]/14)),f*curve.getLength()/85);
        if(i&&j) {
          const v=j*step+i;
          idx.push(v-step-1,v-step,v,v-step-1,v,v-1);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx); g.computeVertexNormals();
    add(g,m);
  }
  // Distressed, padded leather glove cupping the barrel.
  leatherPiece([[24,-16,-45,.5],[30,-16,-38,13,12],[33,-15,-19,18,19],[32,-14,8,18,25],[31,-12,36,22,28],[33,-10,51,20,24],[43,-15,65,8,17],[45,-17,68,.1]],hideBase,14,10,.024);
  for(let i=0;i<4;i++){
    const z=-34+22*i, r=11.75-i*.34;
    const v=i===3?-5:0;
    leatherPiece([[34,-18,z-3,2],[28,-23,z-2,r+.6],[17,-30,z-1,r+1],[1,-34,z,r],[-14,-31,z,r+1],[-28,-21,z+1,r-.7],[-34,-8,z+2,r+.6],[-34,2+v,z+4,r-.9],[-31,12+v,z+4,r-.1],[-25,22+v,z+5,r-1],[-18,27+v,z+5,r-5],[-15,29+v,z+5,.01]],i===3?hideBase:hideBright,37,13,.065);
    tube([[-34,-27,z-5],[-41,-16,z-4],[-44.8,-5,z-2],[-44,6+v,z-1],[-41.5,14+v,z],[-37,21+v,z],[-31,28+v,z]],.9,hideDark);
    tube([[-43,-11,z+5],[-43.7,-5,z+6],[-42,1+v,z+7],[-40,8+v,z+8]],.53,hideDark);
    tube([[-41,2,z-5],[-45.3,1,z],[-44,3+v,z+5],[-40,6+v,z+9]],.54,hideDark);
    tube([[-41,-4,z-6],[-45.3,-2,z],[-45,-1+v,z+5],[-40,2+v,z+9]],.42,hideDark);
  }
  // Thumb, reinforced at the last joint, runs diagonally over the other fingers.
  leatherPiece([[57,-8,53,8],[44,1,48,23,24],[31,13,36,28,26],[17,21,24,26.5,24],[4,30,10,19.5,19.5],[-10,33,-6,15.3,16],[-17,37,-18,15.1,14.2],[-22,34,-31,14.4,13.6],[-24,29,-40,13,12],[-25,26,-46,9.8,8.5],[-25,23,-50,.1]],hideBase,46,18,.037);
  pad([-22,37.1,-33],[12.2,9.9,17.2],hideBright,[-.39,.22,.24]);
  const seam=tube([[-34,29,-44],[-36.2,35,-35],[-35.8,40.4,-26],[-31.1,44,-19],[-25,45,-12],[-19.2,45.5,-5],[-11,45,5],[-5,45,14],[3,41,21],[15,39,32]],1.23,hideDark,36,8);
  for(let i=0;i<16;i++) {
    const a=seam.getPointAt(i/16),b=seam.getPointAt((i+.54)/16);
    a.x-=.73; a.y+=.96; b.x-=.73; b.y+=.96;
    tube([a.toArray(),b.toArray()],.41,thread,2,4);
  }
  for(let i=0;i<3;i++) {
    tube([[-29+i*2,42,-17+i*3],[-24+i*2,49,-20+i*3],[-18+i*2,50.8,-23+i*3],[-12+i*2,48.8,-26+i*3]],.72,hideDark);
  }
  leatherPiece([[20,-10,11,.1],[29,-3,20,23,28],[40,-3,38,37,37],[51,-4,55,37,38],[73,-9,89,36,34],[90,-7,113,.1]],hideDark,13,12,.013);
  leatherPiece([[49,-8,37,.1],[52,-7,52,38,40],[60,-5,62,46,46],[77,-7,77,49,46],[106,-13,111,53,48],[150,-26,168,52,58],[215,-48,236,59,64],[282,-124,381,63,67],[328,-275,527,70,74]],cloth,51,14,.058);
  leatherPiece([[37,-4,34,26],[40,-4,39,39,41],[45,-4,46,40,43],[53,-4,56,43,46],[61,-4,63,43,44]],hideDark,11,18,.01);
  function bindParts(parent){
    for(const [material,parts] of batches) {
      const mesh=new T.Mesh(mergeGeometries(parts),material);
      mesh.frustumCulled=false;
      parent.add(mesh);
      for(const geo of parts)geo.dispose();
    }
    batches.clear();
  }
  bindParts(pose);

  // The support glove is animated in torch space: the palm stays planted on
  // the brass lens collar even as the holder flinches or runs down the hall.
  const palm=new T.Group();
  pose.add(palm);
  leatherPiece([[3,-3,16,17],[2,-4,51,31,39],[0,-8,76,37,42],[-4,-19,100,41,44],[-12,-47,153,47,50],
    [-21,-91,217,54,54],[-26,-172,313,65,63],[-24,-245,416,70,70]],cloth,35,18,.063);
  leatherPiece([[1,-4,32,24,35],[1,-4,47,32,39],[0,-5,58,34,41],[0,-6,70,38,43],[0,-7,78,37,43]],hideDark,15,21,.012);
  pad([1,-.3,6],[43,20,54],hideBase,[-.021,0,-.04],28);
  pad([0,4,-22],[43,14,28],hideBase,[.02,0,-.03],25);
  // Raised padded panels spanning the metacarpals, with a worn stitched cuff.
  pad([-4,16,1],[33,6,31],hideDark,[.03,-.1,-.02],23);
  pad([-5,18,1],[31,5,29],hideBase,[.03,-.1,-.02],24);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*12;
    tube([[x-5,16.3,23],[x-4,20.6,13],[x-2,22.8,-1],[x,20,-17]],.8,hideDark);
  }
  const welt=tube([[-39,8,47],[-32,19,46],[-18,26,47],[1,28,51],[21,22,54],[32,14,57],[39,1,58]],1.8,hideBase,24,7);
  for(let i=0;i<18;i++){
    const a=welt.getPointAt(i/18),b=welt.getPointAt((i+.58)/18);
    a.y+=1.7; b.y+=1.7;
    tube([a.toArray(),b.toArray()],.47,thread,2,4);
  }
  // Thumb separated from the fingers on the camera side.
  leatherPiece([[7,0,35,6],[21,-1,23,19,20],[31,-2,9,19,19],[43,-6,-5,15.8],
    [55,-12,-16,13.9],[62,-17,-28,12.7],[67,-20,-41,12],[67,-21,-49,8],[66,-22,-54,.08]],hideBase,30,15,.034);
  pad([64,-11,-35],[10,6,15],hideBright,[-.22,-.31,0],16);
  tube([[32,9,20],[43,7,6],[55,1,-9],[64,-4,-16],[72,-10,-24],[77,-14,-35],[77,-18,-44]],.9,hideDark,19,6);
  // Fingers curve down gently then flex together on impact.
  const fingers=new T.Group();
  fingers.position.set(0,1,-33);
  palm.add(fingers);
  bindParts(palm);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*20.75,r=[9.4,10.25,10.85,10.7][i];
    const l=[67,82,91,84][i],fan=[-10,-4,0,6][i],k=i===0?4:0;
    leatherPiece([[x*.8,0,24,3],[x*.93,1,13,r+3],[x,2,1,r+2],[x+fan*.28,1,-.27*l,r],
      [x+fan*.56,-4-k*.34,-.5*l,r+.4],[x+fan*.83,-11-k*.5,-.72*l,r-.6],
      [x+fan,-22-k,-.87*l,r-1.2],[x+fan,-29-k,-.93*l,r-2.7],[x+fan,-35-k,-.97*l,.14]],hideBright,26,14,.052);
    pad([x*.97,11,4],[r*.85,4,11],hideBase,[0,0,0],15);
    tube([[x,10,12],[x+fan*.19,12,-7],[x+fan*.45,8,-.36*l],
      [x+fan*.8,2-k*.55,-.61*l],[x+fan*.96,-10-k,-.83*l]],.91,hideDark,15,6);
    for(let j=0;j<3;j++){
      const z=-l*.39+3.4*j;
      tube([[x+fan*.38-r*.74,4+j*.65,z],[x+fan*.38-2,9+j*.55,z-.75],
        [x+fan*.38+4,8+j*.56,z],[x+fan*.38+r*.73,4+j*.65,z+1]],.57,hideDark,6,4);
    }
  }
  bindParts(fingers);
  const haze=document.createElement('canvas');
  haze.width=haze.height=96;
  const h=haze.getContext('2d'), grad=h.createRadialGradient(48,48,3,48,48,48);
  grad.addColorStop(0,'rgba(255,244,214,.95)');
  grad.addColorStop(.45,'rgba(255,237,215,.32)');
  grad.addColorStop(1,'rgba(244,235,232,0)');
  h.fillStyle=grad;
  h.fillRect(0,0,96,96);
  const scatter=new T.Sprite(new T.SpriteMaterial({
    map:new T.CanvasTexture(haze),transparent:true,
    depthWrite:false,depthTest:true,blending:T.AdditiveBlending
  }));
  scatter.position.set(0,0,-171);
  scatter.scale.set(224,224,1);
  pose.add(scatter);
  const fill=new T.HemisphereLight(0x9eafb4,0x5b4237,.39);
  const key=new T.DirectionalLight(0xffdebc,1.15);
  key.position.set(-1,1,.06);
  const rim=new T.DirectionalLight(0xa8e2f7,1.75);
  rim.position.set(.08,.90,-1.35);
  root.add(fill,key,rim);
  let step=0, prev=0, running=0, bob=0, right=0, down=0, glow=1;
  function animate(time=0,speed=0,sprint=false,on=true,flash=0,dx=0,dy=0,repair=0) {
    const dt=Math.min(.1,Math.max(0,time-prev));
    prev=time;
    const ease=1-Math.exp(-dt*10);
    const camera=root.parent;
    const aspect=camera?.isPerspectiveCamera?camera.aspect:16/9;
    const viewScale=Math.min(1.15,Math.max(.28,aspect/(16/9)));
    const motion=T.MathUtils.clamp(speed/2.9,0,1);
    running+=((sprint?motion:0)-running)*ease;
    bob+=(motion-bob)*ease;
    right+=(T.MathUtils.clamp(dx,-.065,.065)-right)*ease;
    down+=(T.MathUtils.clamp(dy,-.065,.065)-down)*ease;
    glow+=((on?1:0)-glow)*ease;
    step+=dt*(4.1+.9*speed);
    const sway=Math.sin(step)*bob;
    const lift=Math.sin(2*step+.3)*bob;
    const breath=Math.sin(1.62*time)*.0022;
    pose.position.set(.272*viewScale+.006*sway-right*.18,-.194+breath+.0035*lift-.018*running+down*.15,-.414-.008*sway-.01*flash);
    pose.rotation.set(.168+.014*lift-.12*running+down,.262*viewScale+.022*sway-right,-.018+.019*sway-.13*running,'YXZ');
    pose.scale.setScalar(.001*(.49+.51*Math.min(1,viewScale)));
    const smooth=(lo,hi)=>{
      const q=T.MathUtils.clamp((repair-lo)/(hi-lo),0,1);
      return q*q*(3-2*q);
    };
    const raise=smooth(.012,.184)*(1-smooth(.825,1));
    const reach=smooth(.066,.201)*(1-smooth(.824,.954));
    palm.visible=reach>.002;
    if(raise){
      let tap=0,shock=0,rattle=0,squeeze=0;
      for(const strike of [.29,.53,.77]){
        // The soft wind-up is followed by a much faster swing. Let the palm
        // ride the bezel momentarily before both wrists recover independently.
        const dt=(repair-strike)*5;
        const wind=T.MathUtils.clamp((dt+.315)/.315,0,1);
        const slam=wind*wind*wind*(1-smooth(strike+.017,strike+.114));
        tap+=slam;
        if(dt>=0){
          shock+=Math.sin(dt*23)*Math.exp(-dt*12);
          rattle+=Math.sin(dt*51)*Math.exp(-dt*12.5);
          squeeze+=Math.sin(dt*17)*Math.exp(-dt*11);
        }
      }
      const jitter=Math.sin(22*time)*.4+Math.cos(13*time)*.6;
      pose.position.x-=raise*(.158*viewScale+.005*Math.cos(6*time));
      pose.position.y+=raise*(.073-.008*Math.sin(5*time)+.0016*jitter-.041*shock);
      pose.position.z+=.03*raise;
      pose.rotation.y+=raise*(1.119-.262*viewScale+.073*Math.sin(3*time)+.041*rattle);
      pose.rotation.x+=raise*(-.06-.035*Math.cos(6*time)-.165*shock+.038*rattle);
      pose.rotation.z+=raise*(.078+.089*Math.cos(4*time)+.11*shock);
      const retreat=1-reach;
      const lift=1-tap;
      palm.position.set(-4-146*retreat-48*lift+10*jitter*lift,
        59-385*retreat+lift*(96-17*Math.cos(time*6))-.9*squeeze,
        -129-134*retreat-lift*(39+16*Math.sin(time*4)));
      palm.rotation.set(.079+.39*lift+.13*retreat+.016*jitter,-1.84+.23*lift-.32*retreat,
        -.025+-.08*lift+.095*rattle,'YXZ');
      fingers.rotation.x=-.035-.174*lift-.22*squeeze;
      palm.scale.y=1-.10*squeeze;
    }
    fill.intensity=.39+.37*raise;
    key.position.z=.06+raise*1.1;
    key.intensity=.69+raise*1.14+.95*glow+flash*3.4;
    rim.intensity=.9+raise*1.15+3.15*glow+flash*7;
    scatter.material.opacity=.17*glow+.8*flash;
    led.color.setRGB(.07+.93*glow,.045+.6*glow,.012+.19*glow);
  }
  animate();
  return {root,animate};
}

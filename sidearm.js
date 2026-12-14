import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Camera-space game prop. The two moving groups are the complete silhouette
// in the right hand and the empty glove crossing frame during the long fumble.
export function createSidearm() {
  const root = new T.Group(), pose = new T.Group(), glove = new T.Group();
  root.add(pose,glove);
  const v = (x,y,z) => new T.Vector3(x,y,z);
  const pi = Math.PI, tau = 2*pi, {clamp,lerp,smoothstep} = T.MathUtils;
  let seed = 9817;
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }

  // Soft blotches, fine brushed scoring and occasional long abrasions.
  function grain(leather) {
    const dim=256, canvas=document.createElement('canvas');
    canvas.width=canvas.height=dim;
    const ctx=canvas.getContext('2d');
    const pixels=ctx.createImageData(dim,dim);
    const fields=[6,23,61,120].map(n=>{
      const field=Float32Array.from({length:n*n},()=>random()-.5);
      return (x,y)=>{
        const u=x*n/dim,w=y*n/dim,i=u|0,j=w|0,a=u-i,b=w-j;
        const sample=(p,q)=>field[(p%n)+(q%n)*n];
        return lerp(lerp(sample(i,j),sample(i+1,j),a),lerp(sample(i,j+1),sample(i+1,j+1),a),b);
      };
    });
    for(let j=0;j<dim;j++){
      const line=(random()-.5)*22;
      for(let i=0;i<dim;i++) {
        const k=(i+j*dim)*4;
        const mottling=fields[0](i,j),spots=fields[1](i,j),fine=fields[2](i,j),dust=fields[3](i,j);
        const h=leather ? 181+63*mottling+48*spots+72*fine+65*dust-45*(1-clamp(Math.abs(fine+dust*.46)*9,0,1)) :
          209+39*mottling+34*spots+19*fine+18*dust+line;
        const tint=h+34*(random()-.5);
        pixels.data.set([tint+12*mottling,tint,tint-20*mottling,255],k);
      }
    }
    ctx.putImageData(pixels,0,0);
    for(let i=0;i<(leather?175:500);i++){
      const x=random()*dim,y=random()*dim,d=1+random()**4*49;
      ctx.strokeStyle=random()<.45?'rgba(30,22,19,.35)':'rgba(255,242,220,.77)';
      ctx.lineWidth=.12+random()**2*1.2;
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x+d,y+d*(random()-.5)*(leather?1.8:.29));
      ctx.stroke();
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=4;
    return map;
  }
  const brushed=grain(false), hide=grain(true);
  const material=(color,roughness,metalness,map=brushed,bumpScale=.009)=>
    new T.MeshStandardMaterial({color,roughness,metalness,map,bumpMap:map,bumpScale,vertexColors:true});
  const silver=material(0xd4e4eb,.38,.42),
    polish=material(0xfff8e6,.26,.52),
    steel=material(0x777d81,.39,.55),
    blue=material(0x4d535c,.37,.36),
    black=material(0x161920,.57,.14),
    amber=material(0xe3b677,.37,.3),
    hideA=material(0x60534b,.47,.06,hide,.028),
    hideB=material(0x403b38,.52,.04,hide,.038),
    hideC=material(0x756050,.43,.08,hide,.03),
    thread=material(0xb79975,.74,0,hide,.013),
    fabric=material(0x3f504c,.87,.0,hide,.045),
    led=new T.MeshBasicMaterial({color:0xb7e687,toneMapped:false});

  const batches=new Map();
  function add(geometry,mat,useUV=false) {
    const g=geometry.index ? geometry.toNonIndexed() : geometry;
    if(g!==geometry) geometry.dispose();
    const {position:p,normal:n,uv}=g.attributes;
    const tint=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
      if(!useUV) uv.setXY(i,(nz>.73?x:z)/96,(ny>nx&&ny>nz?x:y)/96);
      const light=clamp((y+90)/108,.04,1);
      const ao=.53+.47*light;
      const wear=mat===silver && nx>.1 && ny>.1 ? 1.24 : 1;
      const value=(useUV ? .93 : wear)*ao;
      tint.set([value,value,value],3*i);
    }
    g.setAttribute('color',new T.BufferAttribute(tint,3));
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g);
  }
  function finish(group) {
    for(const [mat,parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts),mat);
      mesh.frustumCulled=false;
      group.add(mesh);
      parts.forEach(g=>g.dispose());
    }
    batches.clear();
  }
  function block(m,x,y,z,w,h,d,r=0,rx=0,rz=0) {
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
    g.rotateX(rx).rotateZ(rz).translate(x,y,z);
    add(g,m);
  }
  function prism(points,depth,bevel=0) {
    const shape=new T.Shape(points.map(p=>new T.Vector2(...p)));
    return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:3});
  }
  function panel(m,points,x,width,bevel=0) {
    // Profile artwork in (z,y) coordinates, extruded across the camera axis.
    const g=prism(points,width,bevel);
    g.rotateY(-pi/2).translate(x+width/2,0,0);
    add(g,m);
  }
  function cap(m,points,start,end,bevel=0) {
    const g=prism(points,end-start,bevel);
    g.translate(0,0,start);
    add(g,m);
  }
  function dot(m,x,y,z,r,d,sides=24,angle=0){
    const g=new T.CylinderGeometry(r,r,d,sides);
    g.rotateX(pi/2).rotateY(angle).translate(x,y,z);
    add(g,m);
  }
  function cord(m,path,r,steps=12,sides=6) {
    const line=new T.CatmullRomCurve3(path.map(p=>v(...p)));
    add(new T.TubeGeometry(line,steps,r,sides),m);
    return line;
  }
  function seam(path,steps=16) {
    const line=cord(hideB,path,1.26,steps*2);
    for(let i=0;i<steps;i++) {
      const a=line.getPointAt(i/steps),b=line.getPointAt((i+.54)/steps);
      a.x-=.8;a.y+=.91;b.x-=.8;b.y+=.91;
      cord(thread,[a.toArray(),b.toArray()],.43,2,4);
    }
  }

  // The silver casing is a single sculpted shell with beveled shoulders.
  cap(silver,[[-19,-14],[-19,8],[-14,15],[-10,17],[10,17],[14,15],[19,8],[19,-14],[16,-17],[-16,-17]],-205,20,1.35);
  cap(steel,[[-19,-14],[-19,8],[-14,15],[-10,17],[10,17],[14,15],[19,8],[19,-14],[16,-17],[-16,-17]],-210,-206,.64);
  block(black,0,-18, -91,39,3,230,.7);
  panel(blue,[[-203,-20],[24,-20],[30,-23],[21,-30],[12,-33],[39,-147],[-26,-147],[-35,-122],[-46,-78],[-53,-70],[-60,-49],[-71,-42],[-77,-38],[-122,-38],[-138,-42],[-187,-42],[-203,-36]],0,38,1.5);
  block(blue,0,-41,-157,34,9,74,3);
  panel(blue,[[-144,-41],[-130,-41],[-124,-67],[-117,-70],[-71,-67],[-62,-61],[-60,-41],[-48,-41],[-54,-67],[-67,-75],[-120,-78],[-133,-72]],0,21,1.2);
  panel(steel,[[-141,-46],[-139,-46],[-130,-71],[-121,-76],[-95,-75],[-121,-77],[-131,-72]],-11.66,.71);
  for(let i=0;i<5;i++)block(black,0,-43,-185+i*10,34.8,5,4.3,.4);
  block(steel,0,-20.2,-93,40.7,1,217,.35);
  // Graphic hooked stripes wrap over the sloping casing edges.
  for(const side of [-1,1]){
    for(const z of [-177,-164,-151,-35,-22,-9,4]) {
      const points=[[z,9],[z+5.9,9],[z+10,.5],[z+6.4,-7],[z+11,-14.7],[z+5,-14.7],[z+.6,-7],[z+4.3,.5]];
      panel(black,points,side*20.33,.51,.07);
      const g=new T.BoxGeometry(.66,9.7,6.1);
      g.rotateZ(.61*side).translate(17.55*side,12.28,z+2.93);
      add(g,black);
    }
    block(polish,side*20.21,-13.9,-93,.61,.58,97,.13);
    block(steel,side*19.56,-31,-83,2.3,8,76,1.1);
    for(let i=0;i<3;i++) block(black,side*20.79,-33+i*2,-83,.33,.82,67);
    for(const z of [-129,-42]) {
      dot(black,side*20,-31,z,5,2.5,20,pi/2);
      dot(steel,side*21.25,-31,z,3.6,1,16,pi/2);
      dot(black,side*21.83,-31,z,1.93,.3,6,pi/2);
    }
    // Thin inlaid line and an abstract broken-diamond insignia.
    block(amber,side*20.44,-8.2,-87,.27,.73,65);
    for(let i=0;i<3;i++)block(blue,side*20.42,-1.8,-117+i*4.2,.32,7.2,2.2,.1,.48);
    block(blue,side*20.46,.2,-83,.27,1.3,44);
    block(steel,side*20.46,-2.9,-87,.27,.94,36);
    block(polish,side*13.91,16.69,-91,.44,.4,216,.15);
    for(let i=0;i<3;i++)block(blue,side*6,18.36,-134+i*8,6,.52,4.5,.2);
  }
  // Inlaid black panel, scuffed center band and luminous glass accents.
  block(black,0,18.01,-73,24,1.4,61,.52);
  block(steel,0,18.54,-73,21.8,1.5,57,.6);
  block(blue,0,19.11,-73,19.1,1.4,56,.38);
  block(amber,0,19.65,-48,18,1,1.23,.14);
  for(let i=0;i<7;i++)block(black,0,19.75,-97+4*i,18.6,.35,1.8);
  for(const s of [-1,1])block(steel,s*8.55,18.35,-156,.85,.49,94);
  block(blue,0,20.05,-194,10,6.5,17,1.3);
  block(black,0,23.5,-194,6.4,5.5,16,.9);
  block(led,0,25.34,-193,3.7,2.74,14.8,.65);
  dot(led,0,24.3,-185.7,1.85,1);
  cap(blue,[[-20,18],[-20,25],[-16,30],[-5.7,30],[-4.3,24],[4.3,24],[5.7,30],[16,30],[20,25],[20,18]],-8,13,1);
  block(black,0,19.6,1,40,2,25,.55);
  for(const s of [-1,1]){
    block(steel,s*12,30.92,3,8.4,.55,17,.25);
    dot(black,s*11.4,26.1,14,4.3,1.5);
    dot(amber,s*11.4,26.1,14.8,3.18,.55);
    dot(led,s*11.4,26.1,15.1,1.64,.65);
  }

  // Rear end plate carries the in-world talisman motif.
  cap(black,[[-17.3,-13.7],[-17.3,7],[-11.2,15.3],[11.2,15.3],[17.3,7],[17.3,-13.7]],21.25,22.7,.58);
  cap(blue,[[-15.8,-12.7],[-15.8,6],[-10.5,14],[10.5,14],[15.8,6],[15.8,-12.7]],22,23.8,.34);
  for(let i=0;i<8;i++) {
    block(black,0,-11.3+i*3.25,23.99,i===7?23:29,1.14,.66,.25);
    block(steel,0,-10.67+i*3.25,24.05,i===7?23:29,.26,.62,.08);
  }
  dot(black,0,-1,24,11.1,2.3,8);
  dot(steel,0,-1,25.1,9.74,1.5,8);
  dot(blue,0,-1,26.1,8.77,1.5,8);
  dot(amber,0,-1,26.95,6.95,1.02,4);
  dot(black,0,-1,27.54,5.11,.8,4);
  dot(amber,0,-1,28,2.51,.78,4);
  block(steel,0,-24.7,25,38,5.3,10,1.6);
  block(blue,0,-27.2,26,35.7,4.6,10,1.9);

  // Supple leather profiles around curved paths. Pleats diminish at the ends.
  function leather(mat,nodes,pleats=.044,steps=31,sides=14) {
    const curve=new T.CatmullRomCurve3(nodes.map(p=>v(p[0],p[1],p[2])),false,'catmullrom',.43);
    const frames=curve.computeFrenetFrames(steps,false);
    const pts=[],uv=[],indices=[];
    for(let j=0;j<=steps;j++) {
      const f=j/steps,p=curve.getPointAt(f);
      const t=curve.getUtoTmapping(f)*(nodes.length-1),a=Math.min(nodes.length-2,t|0);
      const width=k=>lerp(nodes[a][k]??nodes[a][3],nodes[a+1][k]??nodes[a+1][3],t-a);
      for(let i=0;i<=sides;i++) {
        const u=i/sides,b=tau*u,cs=Math.cos(b),sn=Math.sin(b);
        const fold=1+Math.sin(pi*f)*pleats*(Math.sin(49*f+2*cs)+.52*Math.sin(84*f+2.5*sn)+.42*Math.sin(116*f+4*sn));
        const pos=p.clone().addScaledVector(frames.normals[j],width(3)*cs*fold).addScaledVector(frames.binormals[j],width(4)*sn*fold);
        pts.push(...pos.toArray());
        uv.push(u*Math.max(1,Math.round(nodes[2][3]/14)),f*curve.getLength()/85);
        if(i&&j) {
          const id=j*(sides+1)+i;
          indices.push(id-sides-2,id-sides-1,id,id-sides-2,id,id-1);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g,mat,true);
  }
  leather(hideB,[[21,-109,-18,.05],[27,-97,-15,24,22],[27,-70,-11,32,33],[24,-45,-10,26,23],[21,-38,-16,.15]],.019,16);
  for(let i=0;i<4;i++){
    const y=-40-21.6*i,z=i*5.1-55,w=11.5-.42*i;
    leather(i?hideA:hideC,[[33,y,z+54,5],[34,y,z+39,14],[29,y,z+19,w+2],[23,y,z+3,w+.7],[12,y,z-9,w+.5],[-4,y,z-11,w+.44],[-17,y,z-7,w],[-26,y,z+4,w-.1],[-27,y+1,z+14,w-1],[-27,y+1.5,z+19,w-3],[-26,y+2,z+22,.07]],.049);
    cord(hideB,[[-20,y-7,z-11],[-30,y-7,z-4],[-34,y-7,z+7],[-34,y-7,z+13]],.77);
  }
  leather(hideA,[[21,-75,55,.05],[15,-63,42,25,24],[-5,-55,31,29,28],[-19,-43,19,24,23],[-27,-36,1,19.8,18.3],[-32,-34,-21,16,15],[-35,-30,-37,15.1,14.3],[-35,-29,-54,14,13.8],[-34,-29,-63,10.3,10],[-33,-28,-67,.03]],.032,45,18);
  leather(hideC,[[-36,-23,-31,1],[-40,-24,-39,9,9],[-39,-23,-54,10,10],[-38,-22,-61,5.1],[-38,-22,-63,.03]],.015,14);
  seam([[-44,-27,-61],[-48.3,-28,-51],[-49,-28,-40],[-46.4,-30,-27],[-46,-31,-16],[-46,-34,-1],[-45,-39,11],[-41,-44,22],[-36,-48,32],[-27,-52,42],[-18,-55,50]]);
  for(let i=0;i<3;i++)cord(hideB,[[-47,-30,-32+i*3],[-45,-22,-31+i*3],[-38,-16,-31+i*3],[-30,-16,-30+i*3]],.72);
  leather(hideB,[[27,-48,-35,.05],[20,-45,-9,27,24],[13,-52,14,35,31],[10,-60,36,38,37],[17,-68,60,43,40],[34,-82,85,40,39],[45,-92,94,.1]],.022,26,18);
  leather(fabric,[[10,-71,48,3],[15,-69,62,39],[25,-74,72,48],[42,-85,92,49],[78,-112,137,54],[131,-147,198,61],[231,-197,257,73]],.046,27,16);
  leather(hideB,[[13,-67,49,33],[16,-68,55,43],[24,-72,67,45],[30,-74,74,44]],.01,11,20);
  finish(pose);

  // A second empty, half-curled glove crosses the foreground.
  leather(fabric,[[-154,-163,117,64],[-94,-107,71,54],[-49,-71,45,46],[-22,-37,22,43],[-9,-19,19,24]],.043,23);
  leather(hideB,[[-55,-72,50,39],[-45,-62,46,46],[-30,-49,35,44],[-25,-35,28,41]],.019,13);
  leather(hideA,[[-45,-56,27,27],[-28,-34,20,38,34],[-3,-5,0,45,32],[8,10,-11,41,30],[19,21,-18,32,21],[27,30,-25,.05]],.022,20);
  for(let i=0;i<4;i++) {
    const x=-19+i*16,y=16-i*8,w=10.4+.43*i,bend=7*Math.abs(i-2);
    leather(i<2?hideA:hideC,[[x-21,y-16,3,.01],[x-11,y-4,-3,w+2],[x,y,-11,w+2],[x+12,y+14,-28,w],[x+21,y+34-bend,-48,w-.6],[x+31,y+39-bend,-68,w-.8],[x+42,y+35-bend,-75,w-1.5],[x+48,y+27-bend,-77,.03]],.047,26,12);
    cord(hideB,[[x-6,y+4,1],[x+3,y+13,-10],[x+11,y+23,-21],[x+18,y+35-bend,-35]],.91);
  }
  leather(hideA,[[1,-41,-13,.04],[14,-23,-13,22],[27,-19,-5,21],[44,-16,8,17],[61,-6,11,15],[72,13,4,14],[78,22,-3,11],[79,28,-9,.02]],.034);
  seam([[-28,-36,52],[-19,-24,45],[-3,-13,35],[8,-9,28],[30,-14,16],[44,-12,23],[58,-5,25],[70,7,17],[79,19,7]]);
  finish(glove);

  const sky=new T.HemisphereLight(0xd5e7f7,0x725a4e,.73);
  const key=new T.DirectionalLight(0xffebce,1.13);
  key.position.set(-.93,.74,.59);
  const rim=new T.DirectionalLight(0x95d9ff,2.16);
  rim.position.set(.21,.82,-1.13);
  const kicker=new T.DirectionalLight(0xffce97,.75);
  kicker.position.set(-.72,.71,-.94);
  root.add(sky,key,rim,kicker);
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const h=c.getContext('2d'),fade=h.createRadialGradient(64,64,1,64,64,64);
  fade.addColorStop(0,'#fff');fade.addColorStop(.16,'#ffefb399');fade.addColorStop(.35,'#ff9d4a52');fade.addColorStop(1,'#ee603000');
  h.fillStyle=fade;h.fillRect(0,0,128,128);
  for(let i=0;i<16;i++) {
    const a=random()*tau, r=20+random()*32;
    h.save();
    h.translate(64,64);h.rotate(a);
    const tongue=h.createLinearGradient(2,0,r,0);
    tongue.addColorStop(0,'#ffffffef');
    tongue.addColorStop(.33,'#ffe495af');
    tongue.addColorStop(1,'#ff601400');
    h.fillStyle=tongue;
    h.beginPath();h.moveTo(3,-8);h.lineTo(r*.49,-3);
    h.lineTo(r,random()*13-6.5);h.lineTo(r*.38,3);h.lineTo(3,8);
    h.closePath();h.fill();h.restore();
  }
  const spark=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  spark.position.set(0,0,-248);
  pose.add(spark);

  let previous=0,step=0,running=0,bob=0,right=0,down=0;
  function animate(time=0,speed=0,sprint=false,fire=0,reload=0,dx=0,dy=0) {
    const dt=clamp(time-previous,0,.1),ease=1-Math.exp(-dt*10);
    previous=time;
    const camera=root.parent;
    const aspect=camera?.isPerspectiveCamera?camera.aspect:16/9;
    const fit=clamp(aspect/(16/9),.27,1.13);
    const scale=.001*(.5+.5*Math.min(1,fit));
    const motion=clamp(speed/2.9,0,1);
    running+=((sprint?motion:0)-running)*ease;
    bob+=(motion-bob)*ease;
    right+=(clamp(dx,-.065,.065)-right)*ease;
    down+=(clamp(dy,-.065,.065)-down)*ease;
    step+=dt*(4.1+.9*speed);
    const sway=Math.sin(step)*bob,lift=Math.sin(2*step+.3)*bob;
    const breath=Math.sin(1.62*time)*.0022;
    const r=clamp(reload,0,1);
    const band=(a,b,c,d)=>smoothstep(r,a,b)*(1-smoothstep(r,c,d));
    const sink=band(0,.1,.13,.27)+.85*band(.43,.52,.58,.7)+.45*band(.78,.86,.88,1);
    const tilt=band(.04,.24,.75,.98);
    const shake=tilt*(.45+.55*band(.37,.48,.65,.78))*(Math.sin(time*27)+.6*Math.cos(time*39));
    const reach=band(.15,.3,.39,.51)+band(.56,.71,.77,.88);
    const recoil=fire*(1.08-.14*fire);
    pose.position.set((.187-.069*tilt+.018*sink)*fit+.006*sway-right*.15+.003*shake,
      -.118+breath+.004*lift-.019*running+down*.12+.008*recoil-.076*sink-.014*tilt+.0045*shake,
      -.371-.009*sway+.028*recoil+.024*tilt-.014*sink);
    pose.rotation.set(.093+.015*lift-.12*running+down+.39*recoil+.50*tilt-.34*sink+.021*shake,
      .27*fit+.022*sway-right+.045*recoil+.34*tilt*fit+.012*shake,
      -.088+.019*sway-.14*running-.11*recoil-.54*tilt+.10*sink+.023*shake,'YXZ');
    pose.scale.setScalar(scale);
    glove.visible=reach>.001;
    if(glove.visible) {
      glove.position.set((-.126+.139*reach)*fit+.002*shake,-.333+.149*reach+.006*shake,-.289-.002*reach);
      glove.rotation.set(.03+.20*reach,.02-.25*reach,.08-.52*reach+.04*shake,'YXZ');
      glove.scale.setScalar(scale);
    }
    const light=fire**4;
    rim.intensity=1.98+light*6;
    kicker.intensity=.61+light*13;
    key.intensity=1.07+light*.72;
    spark.visible=fire>.46;
    spark.material.opacity=light;
    spark.scale.setScalar(311*fire);
  }
  animate();
  return {root,animate};
}

// One square is a bay between two sets of columns.
export const S=3.5, H=3.65;
export const plan=[
'#############',
'#...##.##...#',
'#...##.##...#',
'#...........#',
'#.##.#.#.##.#',
'#.##.#.#.##.#',
'#...........#',
'#.##.#.#.##.#',
'#.##.#.#.##.#',
'#...........#',
'#...##.##...#',
'#...##.##...#',
'#############'
];
export const walk=(x,z)=>plan[z]?.[x]==='.';
export const cells=[];
for(let z=1;z<=11;z++)for(let x=1;x<=11;x++)if(walk(x,z))cells.push([x,z]);
export const exit={x:6*S,z:11.43*S},start={x:6*S,z:10.97*S};
export const relics=[
{x:6*S,z:7.54*S,name:'鸦印',glyph:'鸦'},
{x:1.66*S,z:1.65*S,name:'月印',glyph:'月'},
{x:10.32*S,z:10.36*S,name:'眼印',glyph:'眼'}
];
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const walls=[];
for(let z=0;z<=12;z++)for(let x=0;x<=12;x++)if(!walk(x,z))walls.push([(x-.5)*S,(z-.5)*S,(x+.5)*S,(z+.5)*S]);
export const obstacles=walls.slice();
export function line(a,b,margin=0,blocks=walls){
 let dx=b.x-a.x,dz=b.z-a.z;
 const ix=1/(dx||1e-8),iz=1/(dz||1e-8);
 for(const r of blocks){
 const x0=(r[0]-margin-a.x)*ix,x1=(r[2]+margin-a.x)*ix,z0=(r[1]-margin-a.z)*iz,z1=(r[3]+margin-a.z)*iz;
 if(Math.max(0,Math.min(x0,x1),Math.min(z0,z1))<Math.min(1,Math.max(x0,x1),Math.max(z0,z1)))return false;
 }
 return true;
}
export function slide(p,dx,dz,r){
 p.x+=dx;p.z+=dz;
 for(let i=0;i<2;i++)for(let b of obstacles){
 let ax=p.x-Math.min(b[2],Math.max(b[0],p.x)),az=p.z-Math.min(b[3],Math.max(b[1],p.z)),l=ax*ax+az*az;
 if(l>0&&l<r*r){let k=r/Math.sqrt(l)-1;p.x+=k*ax;p.z+=k*az}
 }
}
// Breadth-first routing with corner clearance and direct shortcuts.
const dirs=[1,-1,13,-13],adj=Array.from({length:169},()=>[]);
for(const [x,z]of cells){let i=x+13*z;for(let d of dirs){let k=i+d;if(walk(k%13,k/13|0))adj[i].push(k)}}
const cell=p=>Math.round(p.x/S)+13*Math.round(p.z/S);
export function route(a,b){
 if(line(a,b,.61,obstacles))return b;
 let i=cell(a),end=cell(b);
 let q=[end],seen={[end]:-1};
 for(let j=0;j<q.length;j++)for(const k of adj[q[j]]||[])if(!(k in seen)){seen[k]=q[j];q.push(k)}
 let target={x:i%13*S,z:(i/13|0)*S};
 while((i=seen[i])>=0){
 let next={x:i%13*S,z:(i/13|0)*S};
 if(!line(a,next,.459,obstacles))break;
 target=next;
 }
 return target;
}

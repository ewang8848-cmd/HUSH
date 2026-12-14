import paths from './paths.txt';
import hero from './hero.jpg';
export function paint(){
 let seed=12731;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const get=id=>document.getElementById(id);
 get('sceneArt').src=hero;
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 // Dry pigment, horizontal scratches and the irregular edges of a pressure stroke.
 const stripe=canvas(950,144),b=stripe.getContext('2d');
 for(let i=0;i<2600;i++){
  let y=rand()**.9,x=27+rand()*32+14*Math.sin(16*y)+rand()*80*(rand()>.75?1:0);
  b.fillStyle='rgba('+(88+rand()*77|0)+',15,12,'+(rand()*.23)+')';
  b.fillRect(x,y*117+14,520+rand()*236+48*Math.cos(y*30)+rand()*100,rand()*3);
 }
 b.globalCompositeOperation='destination-out';
 for(let i=0;i<4500;i++){
 b.fillStyle='rgba(0,0,0,'+(.08+rand()*.44)+')';
 b.fillRect(rand()*940,rand()*144,rand()**4*56,rand()*1.7);
 }
 let g=b.createLinearGradient(0,0,940,0);
 g.addColorStop(0,'#000');g.addColorStop(.16,'#0000');g.addColorStop(.39,'#0000');g.addColorStop(.92,'#000');b.fillStyle=g;b.fillRect(0,0,950,144);
 document.documentElement.style.setProperty('--stroke','url("'+stripe.toDataURL()+'")');
 let c=get('logo'),ctx=c.getContext('2d'),w=c.width=1260,h=c.height=680;
 function letter(i){
 ctx.save();ctx.translate(i?616:28,i?552:538);ctx.rotate(i?-.095:-.057);ctx.scale(i?.625:.64,i?-.63:-.61);
 ctx.fillStyle='#eee9da';ctx.fill(new Path2D(paths.split('\n')[i]));
 ctx.restore();
 }
 letter(0);letter(1);
 let original=ctx.getImageData(0,0,w,h),a=original.data,copy=new Uint8ClampedArray(a);
 let noise=Array.from({length:65536},()=>rand());
 const n=(x,y)=>noise[((x|0)&255)+((y|0)&255)*256];
 function f(x,y){
 let m=x%1,q=y%1;
 return (n(x,y)*(1-m)+n(x+1,y)*m)*(1-q)+(n(x,y+1)*(1-m)+n(x+1,y+1)*m)*q
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let k=(x+y*w)*4;
 let u=f(x*.09,y*.04),v=f(x*.28,y*.25),p=rand();
 let j=(Math.floor(x+5*u+3*v+6*p-7)+Math.floor(y+v*4+p*3-3)*w)*4;
 if(copy[j+3]&&p+.47*v+.19*u>.275){
  let val=215+25*(p-.5)+67*(u-.5)+37*(v-.5)-88*(p<.13?1:0)+25*(1-y/h);
  a[k]=val+4;a[k+1]=val;a[k+2]=val-12;a[k+3]=255;
 }else{a[k+3]=0}
 }
 ctx.putImageData(original,0,0);
 for(let i=0;i<3800;i++){
 const x=Math.floor(66+rand()*1100),y=Math.floor(32+rand()*590);
 if(!a[(x+y*w)*4+3])continue;
 if(rand()<.76){
 ctx.globalCompositeOperation='destination-out';
 ctx.fillStyle='rgba(0,0,0,'+rand()+')';
 ctx.fillRect(x,y,rand()*3,rand()**4*53);
 }else{
 ctx.globalCompositeOperation='source-over';
 ctx.fillStyle='rgba(200,196,179,'+rand()*.72+')';ctx.beginPath();ctx.arc(x+124*rand()-62,y+118*rand()-59,rand()**3*4+.65,0,6.29);ctx.fill();
 }
 }
 const grain=canvas(210,210),gc=grain.getContext('2d'),img=gc.createImageData(210,210);
 for(let i=0;i<img.data.length;i+=4){let r=rand()*255;img.data.set([r,r,r,26],i)}
 gc.putImageData(img,0,0);
 get('grain').style.backgroundImage='url('+grain.toDataURL()+')';
 let dust=get('dust'),d=dust.getContext('2d'),motes=Array.from({length:160},()=>[rand()*1800,rand()*1000,rand()*1.9,rand()*13,rand()*.5]);
 let last=0;
 function frame(t){
 requestAnimationFrame(frame);
 if(t-last<44||get('menu').hidden)return;
 last=t;t*=.001;d.clearRect(0,0,1800,1000);
 for(let [x,y,r,v,a] of motes){
 d.fillStyle='rgba(240,228,195,'+a*(.48+.38*Math.sin(t+v))+')';d.beginPath();d.arc(x+Math.sin(t*.35+v)*15,1000-(y+t*v*.65)%1000,r,0,6.3);d.fill()
 }
 }
 requestAnimationFrame(frame)
}

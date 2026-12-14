import {S,H,distance,line,route,slide,start} from './layout'
import {SIZE,PACE,RECOVER,chooseWall,onWall,crawlerPoint} from './return-path'
import {ease} from './circuit'
const {sin,cos,PI,atan2,hypot,max,min}=Math
const alarm=3.2, cycle=7
const patrol=(r,t)=>({x:r.x+.61*sin(t*PACE*1.18),z:max(3,min(38.9,r.z+.38+1.14*sin(t*PACE*.93)))})
function face(c,q,dt){
 const a=atan2(q.x-c.x,q.z-c.z)-c.yaw
 c.yaw+=atan2(sin(a),cos(a))*min(1,dt*9)
}
function supply(n,old=-1){
 const locations=[
  [[5.82,9.66],[6.18,9.75]],
  [[1.13,5.63],[4.32,6.08],[3.78,3.06],[2.77,8.93]],
  [[8.08,5.14],[9.76,6.13],[10.83,8.16],[7.8,9.07]]
 ][n]
 const i=(old+1+Math.floor(Math.random()*(locations.length-(old<0?0:1))))%locations.length
 return {x:locations[i][0]*S,z:locations[i][1]*S,taken:false,location:i}
}
// The HUD and hit check use the same three overlapping volumes, including mid-fall.
function target(s){
 const c=s.crawler,p=s.player
 if(c.mode==='dead'||distance(c,p)>18||!line(p,c))return false
 const ax=-sin(s.yaw)*cos(s.pitch),ay=sin(s.pitch),az=-cos(s.yaw)*cos(s.pitch)
 for(const [along,h,size] of [[.63,.57,.44],[.15,.53,.69],[-.42,.46,.54]]){
  const q=crawlerPoint(c,0,h,along)
  const x=q.x-p.x,y=q.y-1.615,z=q.z-p.z
  const d=ax*x+ay*y+az*z
  if(d>.12&&hypot(x-d*ax,y-d*ay,z-d*az)<size*SIZE+.029*d)return true
 }
 return false
}
export function hunt(s,cue,notify){
 const p=s.player,relics=s.relics
 const first=relics.reduce((j,r,i)=>distance(start,r)<distance(start,relics[j])?i:j,0)
 const c=s.crawler={...patrol(relics[first],0),y:H,roll:PI,pitch:0,yaw:0,rising:0,mode:'patrol',speed:.9*PACE,alert:0,age:0,dead:0,guard:first,pan:0}
 Object.assign(s,{gun:false,ammunition:1,reserve:0,reload:0,fire:0,swap:0,locked:false,killer:null,threat:0,supplies:[0,1,2].map(n=>supply(n))})
 let torch=true,warning=false,step=0,nextGuard=0,delay=0,fall,wall
 function alert(){
  if(c.mode!=='patrol')return
  c.mode='alert';c.age=0;c.speed=0;cue('hiss',c.pan)
  notify(s.gun?'爬行者正在扑来！':'爬行者惊醒了！快切换手枪',1.85)
 }
 function reload(manual=false){
  if(s.reload||s.ammunition||!s.gun||s.swap)return
  if(!s.reserve){
   if(manual)notify('没有备用弹药　地图上标有补给点',2.3)
   return
  }
  s.reload=.000001;cue('refill')
 }
 function equip(gun){
  if(s.swap||s.gun===gun)return
  if(s.reload)notify('换弹已中断',1.4)
  s.swap=.4;s.reload=0;cue('equip')
 }
 function fire(){
  if(!s.gun||s.swap||s.reload||s.fire)return
  if(!s.ammunition){
   cue('dry');reload(true);return
  }
  s.ammunition=0;s.fire=1;cue('blast')
  if(target(s)){
   const center=crawlerPoint(c,0,.55,0)
   c.hitY=center.y
   // Bias the landing away from cabinets and moulding, including mid-climb hits.
   slide(center,0,0,1.16)
   fall={y:c.y,x:c.x,z:c.z,tx:center.x,tz:center.z,roll:c.roll,pitch:c.pitch}
   c.mode='dead';c.age=0;c.speed=0;c.rising=0;c.alert=0;c.dead=0
   s.threat=0;s.locked=false;cue('crawlerDown',c.pan)
   notify('爬行者倒下了　'+RECOVER+' 秒后复起',2.25)
  }else{
   if(distance(p,c)<10&&line(p,c))alert()
   notify(c.mode==='dead'?'子弹对她无效　用手电强光':'没有击中爬行者',1.75)
  }
 }
 function collect(i){
  const a=s.supplies[i]
  a.taken=true;a.next=s.time+42+Math.random()*16
  s.reserve++;cue('supply');notify('获得手枪弹药 × 1',1.65)
  if(!s.fire)reload()
 }
 function gear(dt){
  for(let i=0;i<s.supplies.length;i++){
   const a=s.supplies[i]
   if(a.taken&&a.next<s.time&&s.reserve<2){
    const b=supply(i,a.location)
    if(distance(b,p)>5)s.supplies[i]=b
    else a.next=s.time+5
   }
  }
  if(s.swap){
   const prev=s.swap
   s.swap=max(0,s.swap-dt)
   if(prev>.2&&s.swap<=.2){
    if(!s.gun)torch=s.on
    s.gun=!s.gun;s.on=!s.gun&&torch&&!s.fault;s.flash=0
   }
   if(!s.swap&&!s.fire)reload()
  }
  if(s.reload){
   let r=s.reload
   s.reload+=dt/cycle
   for(const b of [.32,.73])if(r<b&&s.reload>=b)cue('refill')
   if(s.reload>=1){
    s.reload=0;s.reserve--;s.ammunition=1;cue('loaded')
   }
  }
  if(s.fire){
   s.fire=max(0,s.fire-dt/.28)
   if(!s.fire)reload()
  }
 }
 function tick(dt){
  gear(dt);c.age+=dt
  const d=distance(p,c),visible=d<20&&line(c,p)
  c.pan=((c.x-p.x)*cos(s.yaw)-(c.z-p.z)*sin(s.yaw))/max(.1,d)
  if(c.mode==='dead'){
   c.dead=ease(.07,.85,c.age)
   const f=ease(.01,.57,c.age)
   c.y=fall.y*(1-f)
   c.x=fall.x+(fall.tx-fall.x)*f
   c.z=fall.z+(fall.tz-fall.z)*f
   c.roll=fall.roll*(1-f);c.pitch=fall.pitch*(1-f)
   if(c.age+1e-8<RECOVER)return
   // Use simulation time only. The map and pause menu freeze this timer.
   c.mode='rise';c.age=max(0,c.age-RECOVER)
   wall=chooseWall(c)
   delay=0;step=0;nextGuard=0
   if(d<14)cue('revive',c.pan)
   if(d<10&&s.expiry<s.time)notify('它又站起来了……',1.4)
  }
  if(c.mode==='patrol'&&visible&&d<=alarm)alert()
  if(c.mode==='rise'){
   const f=min(1,c.age/.92)
   c.dead=1-ease(.08,.94,f)
   c.rising=sin(PI*f)
   c.alert=ease(.16,.83,f)
   if(wall&&f>.44)face(c,distance(c,wall.start)>.5?wall.start:wall.wall,dt*.76)
   if(f===1){
    c.age=0;c.rising=0
    c.mode=wall?'return':'chase'
   }
  }else if(c.mode==='return'){
   const gap=distance(c,wall.start)
   const travel=min(gap,dt*3.75*PACE)
   if(gap>.001){
    face(c,gap>.56?wall.start:wall.wall,dt)
    c.x+=travel*(wall.start.x-c.x)/gap
    c.z+=travel*(wall.start.z-c.z)/gap
   }else face(c,wall.wall,dt)
   c.speed=travel/dt
   if(gap<=.001&&cos(c.yaw-wall.yaw)>.988){
    c.mode='climb';c.age=0;c.yaw=wall.yaw
   }
  }else if(c.mode==='climb'){
   onWall(c,wall)
   c.alert=.75*(1-ease(1.5,2,c.age))*(c.mode==='climb')
  }else if(c.mode==='patrol'){
   if(!warning&&d<8.25&&visible){
    warning=true;notify('头顶有爬行声　留意印章上方',2.55)
   }
   if(s.time>nextGuard){
    nextGuard=s.time+1
    for(let i=0;i<3;i++)if(!s.taken[i]&&(s.taken[c.guard]||distance(p,relics[i])+2.7<distance(p,relics[c.guard])))c.guard=i
   }
   const q=patrol(relics[c.guard],s.time),to=route(c,q)
   const length=distance(to,c),speed=PACE*(distance(q,c)>1.9?2.7:1.32)
   c.speed=min(speed,length/dt)
   if(length>.001){
    if(visible&&d<7.5)face(c,p,dt*.55)
    else face(c,to,dt*.44)
    c.x+=(to.x-c.x)*c.speed*dt/length
    c.z+=(to.z-c.z)*c.speed*dt/length
   }
  }else if(c.mode==='alert'){
   face(c,p,dt)
   c.alert=ease(0,.25,c.age)
   c.y=H-.13*ease(.1,.72,c.age)
   if(c.age>1.18){c.mode='drop';c.age=0}
  }else if(c.mode==='drop'){
   const f=min(1,c.age/.64)
   c.roll=PI*(1-ease(.03,.92,f))
   c.y=(H-.13)*(1-ease(0,1,f)*(.5+.5*f))
   face(c,p,dt)
   if(f===1){c.mode='chase';c.age=0;cue('scuttle',c.pan);delay=.24}
  }else{
   c.alert=.73+.22*sin(s.time*4)
   const to=route(c,p),len=distance(c,to)
   face(c,to,dt)
   c.speed=delay>0?0:PACE*(3.75+.37*sin(c.age*4.4)+.25*s.count)
   delay-=dt
   const f=min(1,c.speed*dt/max(.01,len))
   slide(c,(to.x-c.x)*f,(to.z-c.z)*f,.69)
   if(d<1.56&&visible&&delay<=0){
    s.killer='crawler';s.attack=.01;s.speed=0;c.speed=0;s.sprint=false
    c.yaw=atan2(p.x-c.x,p.z-c.z);cue('crawlerCatch',c.pan)
   }
  }
  if(d<10&&(visible||d<4.6)&&s.time>=step&&c.speed>.04){
   cue('scuttle',c.pan);step=s.time+((c.mode==='chase'||c.mode==='climb'?.31:.72)+Math.random()*.2)/PACE
  }
  s.threat=max(0,1-d/12)*(visible?1:.54)*(c.mode==='patrol'?.32:1)
  s.locked=s.gun&&!!s.ammunition&&!s.swap&&target(s)
 }
 return {tick,equip,fire,collect,reload}
}

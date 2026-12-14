import {newSeals} from './seals'
import {makeLamp} from './lamp'
import {S,exit,start,distance,line,slide,route} from './layout'
import {PACE} from './return-path'
import {hunt} from './hunt'
import {circuit,ease} from './circuit'
const {sin,cos,PI,min,max,hypot}=Math
const smooth=(a,b,t)=>a+(b-a)*min(1,t)
export const clamp=(a,x,b)=>max(a,min(b,x))
export function play(cue=()=>{},relics=newSeals(),random=Math.random){
 let s={chapter:1,relics,escaped:false,player:{...start},monster:{x:6*S,z:4.53*S,yaw:0,speed:0,stun:0},stamina:1,spent:false,sprint:false,speed:0,step:0,time:0,on:true,taken:[false,false,false],count:0,yaw:0,pitch:-.07,dx:0,dy:0,flash:0,cool:0,attack:0,killTime:0,bite:0,roar:0,blackout:0,rush:0,won:false,lost:false,active:false,danger:0,pan:0,chasing:false,notice:'',expiry:0,near:-1}
 let p=s.player,e=s.monster,listen=0,recovery=0,turn=0,grace=0,mark={...p}
 let howl=-10,nextRoar=0,charge=false
 const power=circuit(s,cue);s.voltage=power.voltage
 function notify(msg,seconds=2.5){s.notice=msg;s.expiry=s.time+seconds}
 const lamp=makeLamp(s,cue,notify,random)
 const pursuit=hunt(s,cue,notify)
 function shout(first=false){
  howl=s.time;nextRoar=howl+(first?5.1:9.3)
  charge=!first
  cue('roar',s.pan)
 }
 function wake(){
  s.active=true;grace=1.35;listen=7;mark={...p}
  cue('reveal');shout(true)
  notify('她醒了。快跑！',2.3)
 }
 function nearby(){
  for(let i=0;i<3;i++)if(!s.taken[i]&&distance(p,relics[i])<2.14&&line(p,relics[i]))return i
  if(distance(p,exit)<2.39&&Math.cos(s.yaw)<.18)return 3
  for(let i=0;i<s.supplies.length;i++){
   const a=s.supplies[i]
   if(!a.taken&&distance(p,a)<2.15&&line(p,a))return i+4
  }
  return -1
 }
 function action(id){
  if(s.attack||s.lost||s.won||s.escaped)return
  if(lamp.action(id))return
  if(id==='turn')turn=PI
  if(id==='gun'||id==='light'||id==='swap')return pursuit.equip(id==='swap'?!s.gun:id==='gun')
  if(id==='reload')return pursuit.reload(true)
  if(id==='flash'&&s.gun)return pursuit.fire()
  if((id==='torch'||id==='flash')&&s.swap)return
  if(id==='torch'&&s.gun)return pursuit.equip(false)
  if(id==='torch'){s.on=!s.on;cue('torch')}
  if(id==='flash'){
   if(s.cool>.01){notify('强光恢复中　'+Math.ceil(s.cool)+' 秒',1.25);return}
   s.flash=1;s.cool=10;cue('flash')
   const d=distance(p,e)
   const facing=(-(e.x-p.x)*sin(s.yaw)-(e.z-p.z)*cos(s.yaw))/max(d,.001)
   if(d<12&&line(e,p)&&facing>.61&&s.active){
    e.stun=3.9;s.rush=0;charge=false;nextRoar=max(nextRoar,s.time+6.4)
    notify('强光逼停了她　快离开这里',2.3)
   }else notify(s.threat>.35?'强光对爬行者无效':'强光没有照到她',1.3)
  }
  if(id==='use'){
   let n=nearby()
   if(n<0)return
   if(n>=4)pursuit.collect(n-4)
   else if(n===3){
    if(s.count===3){s.escaped=true;cue('grab')}
    else{cue('locked');notify('大门紧锁　还缺 '+(3-s.count)+' 枚印章')}
   }else{
    s.taken[n]=true;s.count++;cue('grab');listen=8;mark={...p}
    if(!s.active)wake()
    else if(s.count===3)notify('封印已解除　回到南侧大门',4)
    else notify('已取得'+relics[n].name+'　还差 '+(3-s.count)+' 枚')
   }
   s.near=-1
  }
 }
 // One clock drives jaw closure, camera impact, splatter and the bite sounds.
 function feed(dt){
  const u=s.killTime,t=s.killTime+=dt
  s.attack=.01+.99*ease(0,.63,t)
  s.roar=.34+.66*ease(.015,.46,t)
  s.bite=ease(.785,.885,t)*(1-ease(1.06,1.38,t))+.91*ease(1.46,1.57,t)*(1-ease(1.71,1.92,t))+ease(2.03,2.13,t)
  s.blackout=ease(.61,1.05,t)
  if(u<.842&&t>=.842)cue('bite')
  for(const b of [1.51,2.08])if(u<b&&t>=b)cue('chew')
  if(t>2.85)s.lost=true
 }
 function tick(dt,input){
  if(s.lost||s.won||s.escaped)return
  s.time+=dt
  s.flash=max(0,s.flash-dt*3.55);s.cool=max(0,s.cool-dt)
  if(s.attack){feed(dt);return}
  if(turn>0){let delta=min(turn,dt*15.708);s.yaw+=delta;turn-=delta}
  s.yaw-=input.look*dt*2.38
  s.pitch=clamp(-1.13,s.pitch+input.tilt*dt*1.6,1.13)
  const f=input.f,r=input.r,len=hypot(f,r)
  s.sprint=!!(input.run&&len>.1&&!s.spent)
  if(s.sprint){s.stamina=max(0,s.stamina-dt*.19);recovery=.72;if(!s.stamina)s.spent=true}
  else if((recovery-=dt)<0){s.stamina=min(1,s.stamina+dt*(len>.3?.145:.224));if(s.stamina>.27)s.spent=false}
  s.speed=smooth(s.speed,min(1,len)*(s.sprint?5.44:2.64),dt*14)
  const speed=s.speed*dt/max(len,.01)
  const si=sin(s.yaw),co=cos(s.yaw)
  if(len>.01)slide(p,(co*r-si*f)*speed,(-co*f-si*r)*speed,.36)
  s.step+=dt*(s.speed*1.78+2.8)
  lamp.tick(dt)
  pursuit.tick(dt)
  if(s.attack)return
  s.near=nearby()
  let d=distance(p,e)
  s.pan=clamp(-1,((e.x-p.x)*co-(e.z-p.z)*si)/max(d,.1),1)
  if(!s.active&&(s.time>21||d<7&&line(e,p)||s.count))wake()
  if(!s.active){s.danger=s.threat;power.update();return}
  const seen=d<20&&line(e,p)
  listen-=dt;grace-=dt;e.stun=max(0,e.stun-dt)
  if(seen&&(s.on||d<8.5)||d<4.45||s.sprint&&d<22||s.speed>2&&d<8)listen=3.35
  if(listen>0)mark={...p}
  else if(distance(e,mark)<1||listen<-7){
   mark={...p}
   listen=-.3
  }
  s.chasing=listen>0&&e.stun<=0&&grace<=0
  s.danger=smooth(s.danger,max(s.threat,max(0,1-d/17)*(seen?1:.62)*(e.stun>0?.34:1)),dt*6)
  if(s.chasing&&s.time>=nextRoar&&seen&&d>3.6&&d<11.2)shout()
  const age=(s.time-howl)*.72
  s.roar=ease(0,.23,age)*(1-ease(.84,1.28,age))*(1-.038*Math.sin(age*14)**2)
  s.blackout=ease(.12,.28,age)*(1-ease(1.59,2.05,age))
  power.update()
  if(charge&&age>1.08){
   charge=false
   if(seen&&e.stun<=0)s.rush=1.32
  }
  s.rush=seen?max(0,s.rush-dt):0
  const halt=grace>0||e.stun>0
  e.speed=halt?0:PACE*(charge?.72:s.rush>0?5.77:s.chasing?(2.94+.2*s.count):1.79)
  let to=route(e,mark),x=to.x-e.x,z=to.z-e.z
  let target=Math.atan2(x,z),diff=target-e.yaw
  e.yaw+=Math.atan2(sin(diff),cos(diff))*min(1,dt*10)
  let pace=min(e.speed*dt/(hypot(x,z)||.001),1)
  slide(e,x*pace,z*pace,.665)
  if(!halt&&distance(p,e)<1.45&&seen){
   s.killer='lady';s.attack=.01;e.speed=0;s.speed=0;s.sprint=false;s.rush=0
   e.yaw=Math.atan2(p.x-e.x,p.z-e.z);cue('catch')
  }
 }
 return {s,tick,action,notify}
}

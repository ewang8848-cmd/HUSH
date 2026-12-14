import {ease} from './circuit'
const {cos,sin,PI,abs,min,max,hypot}=Math
const cap=(x,a,b)=>min(b,max(a,x))
export function heightAt(d){
 const n=Math.floor(max(0,d)/16)
 return -3.2*(n+cap((d-n*16-10)/6,0,1))
}
// Floor numbers count completed descents. Every story beat has its own
// crossing, so walking back up a flight cannot advance the counter.
const beats=[
 [16,'clock',-.71],[26.2,'whisper',.8],[35.4,'gasp',-.6],[39.3,'blink',.1],
 [48.15,'clock',-.5],[54.55,'doorSlam',.86],[60.3,'woman',0],
 [68,'whisper',-.82],[80,'horde',0],[91,'maw',-.27],
 [102.5,'doorSlam',.89],[106.5,'blink',-.8],[110,'whisper',.22],
 [118.6,'woman',.16],[129,'clock',-.53],[137.8,'inverted',.26],
 [145,'whisper',-.91],[152.5,'gasp',.38],[156.2,'blink',0],[165.4,'whisper',-.05],
 [171,'last',0]
]
export function descent(cue=()=>{},elapsed=0,checkpoint=false){
 const first=checkpoint?78:0
 const s={chapter:2,levelTime:elapsed,time:0,player:{x:0,z:-first},yaw:0,pitch:-.066,dx:0,dy:0,
   sprint:false,stamina:1,step:0,speed:0,spent:false,on:true,flash:0,cool:0,attack:0,killTime:0,roar:0,swap:0,fire:0,gun:false,
   danger:0,threat:0,pan:0,won:false,lost:false,near:-1,depth:first,floor:Math.floor(first/16),onStairs:false,furthest:first,
   pack:0,pulse:0,glance:0,reveal:0,black:0,scare:null,intro:checkpoint?0:1,
   notice:'',expiry:0,horde:[],chasing:false}
 const p=s.player
 let turn=0,rest=0,beat=beats.findIndex(b=>b[0]>first),blink=-10,attackClock=0
 function notify(msg,seconds=2.5){s.notice=msg;s.expiry=s.time+seconds}
 function action(id){
  if(s.won||s.lost||s.attack||s.glance>0)return
  if(id==='turn')turn=PI
  if(id==='torch'){s.on=!s.on;cue('torch')}
 }
 function jump(kind,pan=0){
  s.scare={kind,age:0,span:kind==='caught'?1.57:kind==='last'?1.08:kind==='woman'?.88:.76}
  cue(kind==='woman'||kind==='last'?'wail':'shriek',pan)
 }
 function event(kind,pan){
  if(['woman','maw','inverted','last'].includes(kind)){jump(kind,pan);return}
  if(kind==='horde'){
   s.reveal=.001;s.stamina=1;s.spent=false;rest=0;s.chasing=true;turn=0
   s.yaw=0;s.pitch=-.07
   const columns=[0,-.78,.76,.38,-.48,-.91,.86,-.06,-.58,.54]
   s.horde=columns.map((x,i)=>({lane:x,x,depth:71.9-i*.55,speed:3.6,phase:i*2.399}))
   s.pack=.24
  }
  if(kind==='blink'){blink=s.time;cue('gasp',pan);return}
  cue(kind,pan)
 }
 function chase(dt){
  if(!s.chasing)return
  const t=s.reveal+=dt,look=t<1.64
  s.glance=ease(0,.29,t)*(1-ease(1.34,1.64,t))
  if(t-dt<1.5&&t>=1.5)notify('跑！继续往下！',2.35)
  let gap=100,attacker
  for(const [i,m] of s.horde.entries()){
   let behind=s.depth-m.depth
   m.speed=look?2.96+.22*cos(m.phase):4.06+min(2.22,max(0,behind-5-i*.45)*.42)+.23*sin(t*3.7+m.phase)
   m.depth+=dt*m.speed
   const lane=m.lane+.14*sin(t*5+m.phase)
   const follow=1-ease(1.5,3.95,behind)
   m.x+=(lane+(p.x-lane)*follow-m.x)*min(1,dt*5.2)
   if(s.depth-m.depth<gap){attacker=m;gap=s.depth-m.depth}
  }
  s.pack=1-ease(.7,13,gap)
  s.pan=cap((attacker.x-p.x)/max(1,gap),-1,1)
  s.danger=.22+.73*s.pack
  if(gap<.88&&t>1.72){
   s.attack=.01;s.sprint=false;s.speed=0;s.killer='horde'
   jump('caught')
  }
 }
 function tick(dt,input){
  if(s.lost||s.won)return
  s.time+=dt
  s.intro=checkpoint?0:1-ease(1.9,3.15,s.time)
  if(s.attack){
   attackClock+=dt;s.attack=min(1,attackClock*4);s.scare.age=attackClock;s.killTime=attackClock
   s.black=ease(.47,.96,attackClock)
   if(attackClock>=1.57)s.lost=true
   return
  }
  if(s.scare){
   const a=s.scare
   a.age+=dt
   if(a.age>=a.span)s.scare=null
  }
  // During forced close-ups the entire chase slows together.
  const step=dt*(s.scare?.2:1)
  const looking=s.chasing&&s.reveal<1.64
  if(!looking){
   if(turn>0){const k=min(turn,step*15.708);s.yaw+=k;turn-=k}
   s.yaw-=input.look*step*2.38
   s.pitch=cap(s.pitch+input.tilt*step*1.6,-1.13,1.13)
   const f=input.f,r=input.r,len=hypot(f,r)
   s.sprint=!!(input.run&&len>.1&&!s.spent)
   if(s.sprint){
    s.stamina=max(0,s.stamina-step*(s.chasing?.105:.16));rest=.3
    if(s.stamina===0)s.spent=true
   }else if((rest-=step)<=0){
    s.stamina=min(1,s.stamina+step*(s.chasing?.36:.25))
    if(s.stamina>.36)s.spent=false
   }
   s.speed+=(min(1,len)*(s.sprint?5.5:2.62)-s.speed)*min(1,step*15)
   const dist=s.speed*step/max(.01,len)
   const lo=s.chasing?73.7:0
   p.x=cap(p.x+(cos(s.yaw)*r-sin(s.yaw)*f)*dist,-.96,.96)
   s.depth=cap(s.depth+(cos(s.yaw)*f+sin(s.yaw)*r)*dist,lo,176)
   p.z=-s.depth
   s.step+=step*(s.speed*1.78+2.8)
  }else{s.speed=0;s.sprint=false}
  s.furthest=max(s.furthest,s.depth)
  s.floor=Math.floor(s.furthest/16)
  s.onStairs=s.depth%16>=10
  while(beat<beats.length&&s.furthest>=beats[beat][0]){
   const [,kind,pan]=beats[beat++];event(kind,pan)
  }
  s.black=.92*ease(0,.076,s.time-blink)*(1-ease(.31,.55,s.time-blink))
  s.pulse=max(s.black,s.scare?1-ease(.15,.7,s.scare.age):0,s.glance*.66)
  if(!s.chasing)s.danger=s.floor*.043+s.pulse*.31
  if(s.floor===11){s.won=true;cue('stairWin');return}
  chase(step)
 }
 return {s,action,notify,tick}
}

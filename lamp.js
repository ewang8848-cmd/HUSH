// Only a lit, held torch can fail. Stowing it preserves a fault until repaired.
export function makeLamp(s,cue,notify,random=Math.random){
 Object.assign(s,{fault:false,repair:0,lightClock:0})
 let elapsed=0
 function action(id){
  if(s.gun)return false
  if(s.repair&&['flash','swap','gun','light','reload','torch'].includes(id))return true
  if(!s.fault||s.swap)return false
  if(id==='flash'){notify('手电失灵了　先拍打手电',1.5);return true}
  if(id!=='torch')return false
  elapsed=0;s.repair=1e-7;s.flash=0;s.on=false
  return true
 }
 function tick(dt){
  if(s.repair){
   const prev=elapsed
   elapsed+=dt
   for(const t of [1.45,2.65,3.85])if(prev<t&&elapsed>=t)cue('lampSmack')
   s.repair=Math.min(1,elapsed/5)
   if(elapsed+1e-8>=5){
    s.fault=false;s.repair=0;s.on=true;s.lightClock=0
    cue('lampFixed')
   }
  }else if(s.on&&!s.gun&&!s.fault){
   s.lightClock+=dt
   if(s.lightClock+1e-8>=10){
    s.lightClock=Math.max(0,s.lightClock-10)
    if(random()<.6){
     s.fault=true;s.on=false;s.flash=0
     cue('lampFail')
    }
   }
  }
 }
 return {tick,action}
}

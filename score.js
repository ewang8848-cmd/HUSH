// The compressed soundtrack is bundled once. A media source streams it without
// keeping four minutes of decoded PCM in the game's working set.
import data from './score.mp3'
export class Score {
 constructor(mix){
  this.mix=mix
  this.track=null
  this.amount=.6
  this.factor=.47
  this.target=-1
 }
 start(){
  const {ctx,dry}=this.mix
  if(!ctx||!dry)return
  if(!this.track){
   const media=new Audio(URL.createObjectURL(new Blob([data],{type:'audio/mpeg'})))
   media.loop=true
   media.preload='auto'
   this.track=media
   this.source=ctx.createMediaElementSource(media)
   this.gain=ctx.createGain()
   this.gain.gain.value=0
   this.source.connect(this.gain).connect(dry)
   this.ramp()
  }
  if(this.track.paused&&!document.hidden)this.track.play().catch(()=>{})
 }
 ramp(){
  if(!this.gain)return
  const volume=this.amount*.67*this.factor
  if(Math.abs(this.target-volume)<.002&&volume>0||this.target===volume)return
  this.target=volume
  this.gain.gain.setTargetAtTime(volume,this.mix.ctx.currentTime,volume<=.01?.035:.14)
 }
 volume(amount){
  this.amount=amount
  this.ramp()
 }
 focus(state,s){
  this.factor=state==='play'?(s.attack?.14:1-s.danger*.38-s.roar*.23):state==='loading'?.74:state==='lost'?.19:.44
  this.ramp()
 }
}

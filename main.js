import {paint} from './art'
import {Score} from './score'
import {Soundscape} from './audio'
import {createView} from './view'
import {drawMap} from './map'
import {play,clamp} from './game'
import {distance} from './layout'
import {descent} from './descent'
paint()
const $=id=>document.getElementById(id),audio=new Soundscape(),music=new Score(audio)
const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1
document.body.classList.toggle('mobile',mobile)
let options={volume:67,music:59,steady:matchMedia("(prefers-reduced-motion: reduce)").matches,sense:50,light:60,quality:0,muted:false}
try{
 const saved=JSON.parse(localStorage.getItem('hush-prefs-1')||'{}')
 if(saved.light!=null&&!saved.darkerManor)saved.light=Math.round(saved.light*.6)
 Object.assign(options,saved)
}catch{}
options.darkerManor=true
let state='home',backPage='home',view=null,game=null,keys={},joy={f:0,r:0},touchRun=false,dragging=false,frameTime=performance.now(),unlocked=false
let tap=null,lastWheel=-1000
let res=mobile?.75:1,slow=0,ok=0,notice='',prompt='',loadingView=null
const settings={brightness:1}
function apply(){
 audio.volume(options.muted?0:options.volume/100)
 $('speaker').setAttribute('href',!options.muted&&options.volume?'#volumeIcon':'#mute')
 music.volume(options.music/100)
 settings.steady=options.steady
 // Darken the final 3D image in display space, including fog and emissive props.
 // Leave prompts, the map and menus independent of the scene brightness.
 const level=options.light/100
 settings.brightness=Math.max(1,level)
 document.documentElement.style.setProperty('--dark',1-Math.min(1,level))
 document.documentElement.style.setProperty('--grain',.5*Math.min(1,level))
 try{localStorage.setItem('hush-prefs-1',JSON.stringify(options))}catch{}
}
function adjust(){
 const q=[res,.54,.8,1][options.quality]
 if(view)view.resize(q)
}
apply()
function clearInput(){
 keys={};joy.f=0;joy.r=0;touchRun=false;dragging=false;tap=null
 $('joy').firstElementChild.style.transform=''
}
function cursor(lock){
 if(lock&&!mobile){
  try{const req=document.body.requestPointerLock?.()
   req?.catch(()=>{unlocked=true})
  }catch{unlocked=true}
 }else if(!lock&&document.pointerLockElement)document.exitPointerLock?.()
}
function setState(v){
 state=v;music.focus(state,game?.s);const playing=v==='play',home=v==='home',front=home||v==='chapters'||v==='brief'||v==='loading'||v==='error'||(v==='guide'||v==='settings')&&backPage==='home'
 $('hud').hidden=!playing
 $('menu').hidden=!front
 $('home').hidden=$('footer').hidden=!home
 $('dialog').hidden=playing||home
 $('shade').hidden=front
 if(!playing){
  clearInput()
  pointers.clear()
  if(v!=='loading')cursor(false)
  $('impact').hidden=true
  $('blink').style.opacity=0;$('darken').style.opacity=0;$('chapterTitle').hidden=true
  audio.update(.016,{time:0,speed:0,sprint:false,stamina:1,danger:0,pan:0,chasing:false,playing:false})
 }
}
const button=(a,txt,i)=>'<button class="choice '+(i?'':'chosen')+'" data-action="'+a+'">'+txt+'</button>'
const nav=rows=>'<nav>'+rows.map(([a,t],i)=>button(a,t,i)).join('')+'</nav>'
const back='<button class="back" data-action="back"><svg><use href="#back"/></svg>返回</button>'
function panel(v,title,content){
 setState(v)
 $('panel').innerHTML='<h1>'+title+'</h1>'+content
 $('panel').scrollTop=0
}
function guide(){
 const rows=mobile?[['左侧摇杆 / 按住跑','移动 / 冲刺'],['滑动右侧','转动视角'],['点击提示','拾取或开门'],['切枪 / 切灯','切换装备'],['闪电 / 准星','强光 / 开火'],['手电 / 拍打','开关 / 恢复手电'],['地图图标','查看地图']]:
 [['W A S D / Shift','移动 / 冲刺'],['鼠标 / 方向键','转动视角'],['E','拾取或开门'],['1 / 2 或滚轮','手电 / 手枪'],['空格 / 鼠标左键','强光 / 开火'],['Q','快速转身'],['F','开关或拍打手电'],['M / Esc','地图 / 暂停']]
 panel('guide','操作指南','<div class="rows">'+rows.map(([a,b])=>'<div class="row"><span>'+a+'</span><span>'+b+'</span></div>').join('')+'</div><p class="hint"><b>旧宅</b>　收集三枚印章，返回南门。<br>强光能逼停她约 4 秒。爬行者被击倒 5 秒后会复起。<br>手电失灵时，拍打 5 秒恢复。换弹需要 7 秒。<br><b>无尽的走廊</b>　沿走廊下楼，听见密集脚步声就快跑。</p>'+back)
}
function chapters(){
 backPage='home'
 panel('chapters','章节选择','<nav class="chapters">'+button('new','<em>Ⅰ</em>旧宅',0)+button('second','<em>Ⅱ</em>无尽的走廊',1)+'</nav>'+back)
}
function brief(chapter=1){
 backPage=state==='chapters'?'chapters':'home'
 const hall=chapter===2
 const rules=hall?[
 ['往下走','穿过重复的走廊，走完 11 段楼梯。'],
 ['留意身后','听见急促的脚步声就跑。这里的怪物只能甩开。'],
 ['冲刺',mobile?'推住左侧摇杆，按住「跑」。松开可恢复体力。':'用 W 前进，按住 Shift 冲刺，松开可恢复体力。']
 ]:[
 ['三枚印章','每局位置都会变。'+(mobile?'点右上角地图':'按 M 查看地图')+'，集齐后回南门。'],
 ['女怪物','她咆哮后会猛冲。'+(mobile?'点闪电':'按空格')+'用强光逼停她，冷却 10 秒。'],
 ['爬行者','它守在印章上方。'+(mobile?'点「切枪」，准星变红后点瞄准键':'按 2 切枪，准星变红后点左键')+'。击倒 5 秒后它会爬起来。'],
 ['弹药','开局只有一发。拾取补给后自动换弹，耗时 7 秒。'],
 ['手电','亮灯每满 10 秒，有 60% 概率熄灭。'+(mobile?'点「拍打」':'按 F')+'，5 秒后恢复。期间不能用强光。']
 ]
 const controls=mobile?'左侧移动　右侧转向　按住「跑」冲刺':'WASD 移动　Shift 冲刺　E 互动　1 切回手电'
 panel('brief','逃生指南','<div class="brief"><div class="folio">'+(hall?'第二关　·　无尽的走廊':'第一关　·　旧宅')+'</div><dl>'+rules.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('')+'</dl>'+(hall?'':'<p class="hint">'+controls+'</p>')+'<nav>'+button(hall?'begin2':'begin',hall?'进入走廊':'进入旧宅',0)+'</nav>'+back+'</div>')
}
function prefs(){
 const offline=location.protocol==='file:'?'<div class="row"><span>游戏版本</span><span>离线版</span></div>':'<div class="row"><span>离线游玩</span><a href="./index.html" download="HUSH.html">下载离线版 ↓</a></div>'
 const range=(k,t,min,max)=>'<div class="row"><label for="'+k+'">'+t+'</label><input type="range" id="'+k+'" min="'+min+'" max="'+max+'" value="'+options[k]+'"><output>'+options[k]+'</output></div>'
 panel('settings','游戏设置','<div class="rows">'+range('volume','总音量',0,100)+range('music','音乐音量',0,100)+range('sense','视角灵敏度',10,100)+range('light','场景亮度',20,180)+'<div class="row"><span>减少闪烁</span><button data-action="steady" aria-pressed="'+options.steady+'">‹　'+(options.steady?'开':'关')+'　›</button></div><div class="row"><span>渲染精度</span><button data-action="quality">‹　'+['自动','流畅','标准','高清'][options.quality]+'　›</button></div><div class="row"><span>显示模式</span><button data-action="full" id="screenMode">'+(document.fullscreenElement?'退出全屏':'进入全屏')+'</button></div>'+offline+'</div>'+back)
 $('panel').querySelectorAll('input').forEach(el=>el.oninput=()=>{
  options[el.id]=+el.value;el.nextElementSibling.textContent=el.value
  if(el.id==='volume')options.muted=false
  apply()
 })
}
function pause(){
 if(state==='play'&&game.s.attack)return
 panel('pause','已暂停',nav([['resume','继续游戏'],...(game.s.chapter===1?[['map','宅邸地图']]:[]),['guide','操作指南'],['settings','游戏设置'],['home','返回主菜单']]))
}
function mapPage(){
 if(game.s.attack||game.s.chapter===2)return
 backPage=state
 panel('map','宅邸地图','<div id="legend"><span>◇ 印章</span><span class="sup">＋ 弹药</span><span>▲ 你</span><span style="color:#ec7468">● 追兵</span><span>◇ 大门</span></div><canvas id="plan" width="668" height="668"></canvas>'+back)
 drawMap($('plan'),game.s);audio.cue('map')
}
function end(){
 const s=game.s,hall=s.chapter===2,checkpoint=hall&&s.floor>=5
 const time=s.time+(s.levelTime||0)
 const stamp=String(Math.floor(time/60)).padStart(2,'0')+' 分 '+String(Math.floor(time%60)).padStart(2,'0')+' 秒'
 const title=s.won?'逃出生天':hall?'脚步声追上了你':s.killer==='crawler'?'爬行者抓住了你':'你被吞噬了'
 const hint=s.won?'最后一扇门在身后合上。这一次，走廊没有再出现。':hall?'听到身后的尖叫就冲刺，往下跑。':s.killer==='crawler'?'击倒爬行者后，趁它还没爬起来，赶紧拉开距离。':'听到咆哮时，用强光逼停她。手电失灵时先拍打恢复。'
 const lines=s.won?'无尽的走廊　11 / 11':hall?'走下楼梯　'+s.floor+' / 11':'印章　'+s.count+' / 3'
 const rows=s.won?[['new','再玩一次'],['chapters','章节选择']]:checkpoint?[['retry','重试追逐'],['begin2','重玩本关']]:[[hall?'begin2':'begin','重新开始']]
 panel(s.won?'won':'lost',title,'<p>'+lines+'<br>'+stamp+'</p><p class="hint">'+hint+'</p>'+nav([...rows,['home','返回主菜单']]))
}
function resume(request=true){
 setState('play')
 if(request)cursor(true)
 frameTime=performance.now()
}
async function start(chapter=1,elapsed=0,checkpoint=false,continuing=false){
 if(state==='loading')return
 const two=chapter===2
 if(two)panel('loading','无尽的走廊','<p>第二关</p><p class="hint">'+(checkpoint?'第五段楼梯':'南门通向地下。继续往下走。')+'</p>')
 else panel('loading','正在进入旧宅','<p>找到三枚印章，回到南侧大门。</p>')
 if(!continuing)cursor(true)
 try{
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  if(!view){
   loadingView??=createView($('game'))
   view=await loadingView
   if(view.software)res=.54
   adjust()
  }
  await view.prepare(chapter)
  const cue=(n,pan)=>audio.cue(n,pan)
  game=two?descent(cue,elapsed,checkpoint):play(cue)
  notice='';prompt='';$('prompt').innerHTML='';$('notice').textContent=''
  $('hud').classList.toggle('inHall',two)
  $('darken').style.opacity=0
  $('chapterTitle').hidden=!two||checkpoint
  view.render(game.s,settings)
  audio.cue(two?'stairStart':'start')
  $('note').style.color=''
  if(!two){
   if(mobile)game.notify('滑动右侧转向　地图显示印章位置',3.6)
   else if(!document.pointerLockElement)game.notify('WASD 移动　拖动鼠标或用方向键转向',3.6)
   else game.notify('M 查看印章位置　E 拾取',3.4)
  }
  resume(false);hud(game.s)
 }catch(err){
  console.error(err)
  loadingView=null
  panel('error','无法进入关卡','<p>需要支持 WebGL 2 的浏览器，请开启硬件加速后刷新重试。</p>'+nav([['home','返回主菜单']]))
 }
}
function select(el){
 if(!el||el.classList.contains('chosen'))return
 el.parentElement.querySelector('.chosen')?.classList.remove('chosen')
 el.classList.add('chosen')
}
function trigger(id){
 if(!id||state==='loading')return
 audio.start()
 music.start()
 if(state!=='play'&&id!=='mute')audio.cue('click')
 switch(id){
 case 'home':setState('home');select($('nav').firstElementChild);break
 case 'new':brief(1);break
 case 'chapters':chapters();break
 case 'second':brief(2);break
 case 'begin':start(1);break
 case 'begin2':start(2);break
 case 'retry':start(2,game.s.levelTime||0,true);break
 case 'resume':resume();break
 case 'guide':backPage=state;guide();break
 case 'settings':backPage=state;prefs();break
 case 'steady':options.steady=!options.steady;apply();prefs();break
 case 'quality':options.quality=(options.quality+1)%4;apply();adjust();prefs();break
 case 'map':mapPage();break
 case 'pause':pause();break
 case 'back':if(backPage==='chapters')chapters();else if(backPage==='pause')pause();else if(backPage==='play')resume();else setState('home');break
 case 'mute':options.muted=!options.muted;if(!options.muted&&!options.volume)options.volume=67;apply();audio.cue('click');break
 case 'full':{
  const req=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.()
  const noFull=()=>{let b=$('screenMode');if(b)b.textContent='此浏览器不支持全屏';else{let el=document.querySelector('.tools span');el.textContent='请使用浏览器全屏';setTimeout(()=>el.textContent='建议佩戴耳机',2200)}}
  if(req)req.catch(noFull);else noFull();break
 }
 default:if(state==='play')game.action(id)
 }
}
document.addEventListener('fullscreenchange',()=>{if(state==='settings')prefs()})
document.addEventListener('pointermove',e=>{if(state!=='play'&&(e.movementX||e.movementY))select(e.target.closest('.choice'))})
document.addEventListener('focusin',e=>select(e.target.closest('.choice')))
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.id!=='run')trigger(b.dataset.action)})
document.addEventListener('keydown',e=>{
 const k=e.code
 if(e.ctrlKey||e.metaKey||e.altKey||state==='loading')return
 if(state==='play'){
  if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
  if(game.s.chapter===1&&!keys[k]&&k==='KeyE'&&game.s.near===-1)game.notify('靠近印章、弹药或大门再互动',1.65)
  keys[k]=true
  const cmd={Escape:'pause',KeyP:'pause',KeyE:'use',KeyF:'torch',KeyQ:'turn',Digit1:'light',Digit2:'gun',KeyG:'swap',KeyR:'reload',Space:'flash',KeyM:'map',Tab:'map'}[k]
  if(cmd&&!e.repeat)trigger(cmd)
  return
 }
 if(e.repeat||e.target.tagName==='INPUT'&&k!=='Escape')return
 if(k==='Escape'||(state==='map'&&['KeyM','Tab'].includes(k))||(state==='pause'&&k==='KeyP')){
  e.preventDefault()
  if(state==='pause')trigger('resume')
  else if(['settings','guide','map','chapters','brief'].includes(state))trigger('back')
  return
 }
 const opts=[...(state==='home'?$('nav'):$('panel')).querySelectorAll('.choice')]
 if(!opts.length)return
 let at=opts.findIndex(n=>n.classList.contains('chosen'))
 let dir={ArrowUp:-1,ArrowDown:1,KeyW:-1,KeyS:1}[k]||0
 if(dir){e.preventDefault();document.activeElement.blur();select(opts[(at+dir+opts.length)%opts.length])}
 if(k==='Enter'||k==='Space'){
  e.preventDefault()
  if(e.target.tagName==='BUTTON'&&!e.target.classList.contains('choice')&&e.target.dataset.action)trigger(e.target.dataset.action)
  else trigger(opts[at]?.dataset.action)
 }
})
document.addEventListener('keyup',e=>{keys[e.code]=false})
function look(x,y,touch=false){
 if(state!=='play'||game.s.attack||game.s.glance>0)return
 const s=game.s,k=options.sense*.000044*(touch?2.15:1)
 s.dx=clamp(-.09,s.dx+x*k,.09);s.dy=clamp(-.09,s.dy+y*k,.09)
 s.yaw-=x*k;s.pitch=clamp(-1.13,s.pitch-y*k,1.13)
}
document.addEventListener('pointerlockchange',()=>{
 if(!document.pointerLockElement&&state==='play'&&!game.s.attack)pause()
})
document.addEventListener('mousemove',e=>{
 if(tap&&(tap.move+=Math.hypot(e.movementX,e.movementY))>6)tap=null
 if(document.pointerLockElement||dragging)look(e.movementX,e.movementY)
})
addEventListener('blur',()=>{clearInput();if(state==='play')pause()})
addEventListener('resize',adjust)
const pointers=new Map()
function stick(e){
 const b=$('joy').getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2
 const scale=Math.max(b.width*.36,Math.hypot(x,y))
 joy.r=x/scale;joy.f=-y/scale
 $('joy').firstElementChild.style.transform='translate('+(joy.r*b.width*.33)+'px,'+(-joy.f*b.width*.33)+'px)'
}
document.addEventListener('wheel',e=>{
 if(state==='play'&&e.deltaY&&performance.now()-lastWheel>460){
  lastWheel=performance.now();trigger('swap')
 }
},{passive:true})
document.addEventListener('pointerdown',e=>{
 if(state!=='play')return
 if(document.pointerLockElement){
  if(e.button===0)trigger('flash')
  return
 }
 const target=e.target.closest('button')
 if(target&&target.id!=='run')return
 if(e.pointerType==='mouse'){if(e.button===0)tap={move:0};dragging=true;if(!unlocked)cursor(true);return}
 const type=target?'run':e.target.closest('#joy')?'stick':'look'
 if(type==='stick')stick(e)
 else if(type==='run')touchRun=true
 pointers.set(e.pointerId,{type,x:e.clientX,y:e.clientY})
 e.target.setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove',e=>{
 let p=pointers.get(e.pointerId)
 if(!p||state!=='play')return
 if(p.type==='stick')stick(e)
 else if(p.type==='look'){look(e.clientX-p.x,e.clientY-p.y,true);p.x=e.clientX;p.y=e.clientY}
})
for(let ev of ['pointerup','pointercancel'])document.addEventListener(ev,e=>{
 dragging=false
 if(tap&&e.pointerType==='mouse'&&ev==='pointerup'&&state==='play')trigger('flash')
 tap=null
 const p=pointers.get(e.pointerId)
 if(p?.type==='stick'){joy.f=joy.r=0;$('joy').firstElementChild.style.transform=''}
 if(p?.type==='run')touchRun=false
 pointers.delete(e.pointerId)
})
function hud(s){
 const two=s.chapter===2
 $('hud').hidden=!!(s.attack||s.scare||s.glance>.06)
 $('darken').style.opacity=two?s.black*(options.steady?.37:1):0
 $('chapterTitle').hidden=!two||!s.intro
 if(two)$('chapterTitle').style.opacity=s.intro
 $('shade').style.setProperty('--danger',Math.max(0,s.danger-.37)*(.7+.18*Math.sin(s.time*12)))
 $('energy').firstElementChild.style.transform='scaleX('+s.stamina+')'
 $('energy').firstElementChild.style.backgroundColor=s.spent?'#aa4b38':''
 if(notice!==s.notice)$('notice').textContent=notice=s.notice
 $('notice').style.opacity=s.expiry>s.time?1:0
 $('torch').textContent='手电'
 if(two){
  $('task').textContent=s.chasing?'继续往下跑':'沿楼梯下行'
  $('count').textContent=s.floor+' / 11'
  $('note').textContent='无尽的走廊'
  $('torch').hidden=false
  $('reload').hidden=true
  $('blink').style.opacity=0
  $('reticle').className=''
  $('hud').classList.remove('armed')
  return
 }
 $('task').textContent=s.count===3?'返回南侧大门':'寻找印章'
 $('count').textContent=s.count+' / 3'
 const closest=s.relics.filter((r,i)=>!s.taken[i]).sort((a,b)=>distance(a,s.player)-distance(b,s.player))[0]
 $('note').textContent=closest?closest.place+' · '+closest.name:'找到门上的三枚菱形印记'
 const armed=s.gun,ready=armed?s.ammunition:!s.cool&&!s.fault
 $('hud').classList.toggle('armed',armed)
 $('ammo').textContent=s.ammunition+' / '+s.reserve
 $('reticle').classList.toggle('ready',s.locked)
 $('reticle').classList.toggle('busy',!!s.reload||!!s.swap||armed&&!ready)
 $('reload').hidden=!s.reload&&!s.repair
 if(s.repair){
  $('reload').firstElementChild.textContent='拍打手电　'+(5-5*s.repair).toFixed(1)+' 秒'
  $('reload').querySelector('i').style.transform='scaleX('+s.repair+')'
 }else if(s.reload){
  $('reload').firstElementChild.textContent='换弹中　'+(7-7*s.reload).toFixed(1)+' 秒'
  $('reload').querySelector('i').style.transform='scaleX('+s.reload+')'
 }
 $('power').querySelector('span').textContent=armed?(s.reload?'换弹中':s.ammunition?'开火':'空枪'):s.fault?(s.repair?'拍打中':'手电失灵　拍打'):s.cool?'强光　'+Math.ceil(s.cool)+'s':'强光'
 $('power').querySelector('use').setAttribute('href',armed?'#aim':'#bolt')
 $('power').querySelector('kbd').textContent=armed?'左键':s.fault?'F':'空格'
 $('power').querySelector('kbd').hidden=armed&&!ready
 $('power').style.opacity=ready?1:.62
 $('burst').style.opacity=ready?1:.4
 const label=armed?'gun':s.fault?'fault':String(Math.ceil(s.cool))
 $('power').classList.toggle('broken',s.fault&&!s.gun)
 $('torch').classList.toggle('broken',s.fault&&!s.gun)
 $('torch').textContent=s.fault?'拍打':'手电'
 $('torch').hidden=armed
 $('swap').style.opacity=s.repair?.35:1
 if(mobile&&label!==$('burst').dataset.cool){
  $('burst').dataset.cool=label
  $('burst').innerHTML=armed?'<svg><use href="#aim"/></svg>':s.cool?Math.ceil(s.cool):'<svg><use href="#bolt"/></svg>'
  $('burst').setAttribute('aria-label',armed?'开火':'强光')
  $('swap').textContent=armed?'切灯':'切枪'
  $('torch').hidden=armed
 }
 let text=s.near<0?'':(mobile?'':'<kbd>E</kbd>　')+(s.near<3?'拾取'+s.relics[s.near].name:s.near>3?'拾取手枪弹药 × 1':s.count===3?'推开大门':'查看大门')
 if(text!==prompt){$('prompt').innerHTML=prompt=text}
 $('blink').style.opacity=Math.max(s.flash,s.fire**5*.43)*(options.steady?.085:.65)*Math.min(1,options.light/100)
}
const down=k=>keys[k]?1:0
function loop(now){
 requestAnimationFrame(loop)
 if(state!=='play')return
 let raw=(now-frameTime)*.001,dt=clamp(.001,raw,.105)
 frameTime=now
 const s=game.s
 const input={f:joy.f+down('KeyW')-down('KeyS'),r:joy.r+down('KeyD')-down('KeyA'),run:touchRun||keys.ShiftLeft||keys.ShiftRight,look:down('ArrowRight')-down('ArrowLeft'),tilt:down('ArrowUp')-down('ArrowDown')}
 for(let left=dt;left>0;left-=.016)game.tick(Math.min(.016,left),input)
 if(s.escaped){start(2,s.time,false,true);return}
 if(s.lost||s.won){end();return}
 music.focus('play',s)
 audio.update(dt,{...s,pan:s.threat>.41&&!s.chasing?s.crawler.pan:s.pan,playing:true})
 view.render(s,settings)
 s.dx*=.35;s.dy*=.35;hud(s)
 if(!options.quality){
  slow=raw>.048?slow+1:Math.max(0,slow-1)
  ok=raw<.024?ok+1:0
  if(slow>=6&&res>.43){res=Math.max(.42,res*.75);adjust();slow=0}
  else if(ok>240&&res<1&&!view.software){res=Math.min(res+.1,1);adjust();ok=0}
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)music.track?.pause();else if(music.track)music.start()})
if(TEST)window.qa={music,audio,get game(){return game},get state(){return state},get view(){return view},trigger}
requestAnimationFrame(loop)

// A shareable download link opens the file prompt without starting a game.
if(location.protocol!=='file:'&&new URLSearchParams(location.search).get('download')==='1'){
 panel('guide','离线游玩','<div class="brief"><div class="folio">旧宅　·　无尽的走廊</div><p>两个章节、音乐和音效都在一个文件中。<br>下载后，用电脑上的 Chrome 或 Edge 打开。</p><p><a class="download" href="./index.html" download="HUSH.html">下载 HUSH.html　↓</a></p><p class="hint">约 10 MB　·　无需安装或解压</p></div>'+back.replace('返回','在线游玩'))
}

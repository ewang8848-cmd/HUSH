import {cells,walk,S,exit} from './layout'
export function drawMap(canvas,s){
 const c=canvas.getContext('2d'),unit=55
 c.translate(4,4)
 c.fillStyle='#304342';c.strokeStyle='#8b907e';c.lineWidth=2.1
 for(let [x,z] of cells)c.fillRect((x-.5)*unit,(z-.5)*unit,unit+.1,unit+.1)
 for(let [x,z] of cells){
  for(let [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(!walk(x+a,z+b)){
   c.beginPath();c.moveTo((x+a/2+b/2)*unit,(z+b/2+a/2)*unit)
   c.lineTo((x+a/2-b/2)*unit,(z+b/2-a/2)*unit);c.stroke()
  }
 }
 c.textAlign='center';c.textBaseline='middle';c.font='600 23px serif'
 function symbol(p,label,col){
  c.save();c.translate(p.x*unit/S,p.z*unit/S)
  c.fillStyle='#101616';c.strokeStyle=col;c.rotate(Math.PI/4)
  c.fillRect(-17,-17,34,34);c.strokeRect(-17,-17,34,34)
  c.rotate(-Math.PI/4);c.fillStyle=col;c.fillText(label,0,0);c.restore()
 }
 s.relics.forEach((p,i)=>{if(!s.taken[i])symbol(p,p.glyph,'#ffcf81')})
 for(const a of s.supplies)if(!a.taken){
  const x=a.x*unit/S,z=a.z*unit/S
  c.strokeStyle='#a9d3e3';c.fillStyle='#0d191b'
  c.fillRect(x-13,z-13,26,26);c.strokeRect(x-13,z-13,26,26)
  c.fillStyle=c.strokeStyle;c.fillRect(x-8,z-2,16,4);c.fillRect(x-2,z-8,4,16)
 }
 symbol(exit,'门','#a5eeed')
 c.fillStyle='#b6c5bf';c.font='19px serif'
 for(let [x,z,label] of [[2,2.48,'藏书室'],[10,2,'会客厅'],[2,10,'起居室'],[10,9.55,'琴 房']])c.fillText(label,x*unit,z*unit)
 c.textAlign='center';c.fillStyle='#b9af98';c.font='18px serif';c.fillText('北',6*unit,3)
 const e=s.monster
 if(s.active&&s.danger>.12){
  c.beginPath();c.fillStyle='#e7584a';c.arc(e.x*unit/S,e.z*unit/S,9,0,7);c.fill()
 }
 const hunter=s.crawler
 if(hunter.mode!=='dead'&&(hunter.mode!=='patrol'||s.threat>.1)){
  c.beginPath();c.fillStyle='#f66753';c.arc(hunter.x*unit/S,hunter.z*unit/S,8,0,7);c.fill()
 }
 c.translate(s.player.x*unit/S,s.player.z*unit/S);c.rotate(-s.yaw)
 c.fillStyle='#fff';c.strokeStyle='#181a18';c.lineWidth=3;c.beginPath();c.moveTo(0,-19);c.lineTo(14,14);c.lineTo(0,8);c.lineTo(-14,14);c.closePath();c.stroke();c.fill()
}

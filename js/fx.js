// Screen-space particles and event callouts. Skipped when the user prefers reduced motion.
const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const PX={list:[],cv:null,ctx:null,w:0,h:0,dpr:1,last:0};
function pxInit(){
 PX.cv=document.getElementById('fxc');PX.ctx=PX.cv.getContext('2d');
 pxResize();addEventListener('resize',pxResize)
}
function pxResize(){
 PX.dpr=Math.min(devicePixelRatio||1,2);PX.w=innerWidth;PX.h=innerHeight;
 PX.cv.width=PX.w*PX.dpr;PX.cv.height=PX.h*PX.dpr
}
function pxAdd(o){
 if(calm||PX.list.length>420)return;
 PX.list.push(Object.assign({vx:0,vy:0,g:0,drag:1,life:1,age:0,size:3,color:'#e0a93e',shape:'dot',rot:0,vr:0,alpha:1},o))
}
function burst(x,y,n,o={}){
 for(let i=0;i<n;i++){
  const a=Math.random()*Math.PI*2,s=(o.speed||260)*(.3+Math.random()*.9);
  pxAdd({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,g:o.g===undefined?500:o.g,drag:o.drag||.93,life:(o.life||.7)*(.6+Math.random()*.8),size:(o.size||3)*(.6+Math.random()),color:o.color||'#ffcf70',shape:o.shape||'dot'})
 }
}
function screenOf(v3){
 const p=v3.clone().project(cam);
 return{x:(p.x*.5+.5)*rw,y:(-p.y*.5+.5)*rh}
}
function poof(v3){const s=screenOf(v3);burst(s.x,s.y,10,{speed:150,size:2,life:.5,color:'#fff1cf',g:60})}
function confetti(){
 const cols=['#e0a93e','#ef6b5b','#2dd4bf','#a78bfa','#ece9e2'];
 for(let i=0;i<110;i++)pxAdd({x:Math.random()*PX.w,y:-20-Math.random()*PX.h*.4,vx:(Math.random()-.5)*120,vy:60+Math.random()*160,g:90,drag:.99,life:3+Math.random()*1.5,size:4+Math.random()*4,color:cols[i%cols.length],shape:'rect',rot:Math.random()*6,vr:(Math.random()-.5)*10})
}
function callout(text,kind){
 if(calm)return;
 const e=document.getElementById('callout');
 e.textContent=text;e.className='';void e.offsetWidth;e.className='pop '+kind
}
// Rising embers in the lobby, drifting dust in the game
function ambient(dt){
 const lobbyOn=!document.getElementById('lobby').classList.contains('hide');
 if(Math.random()<dt*(lobbyOn?16:5)){
  if(lobbyOn)pxAdd({x:Math.random()*PX.w,y:PX.h+8,vx:(Math.random()-.5)*20,vy:-40-Math.random()*50,life:4+Math.random()*3,size:1+Math.random()*1.6,color:'#ffb454',alpha:.55});
  else pxAdd({x:Math.random()*PX.w,y:Math.random()*PX.h*.8,vx:(Math.random()-.5)*10,vy:-2-Math.random()*8,life:5+Math.random()*3,size:1+Math.random(),color:'#fff1cf',alpha:.22})
 }
}
function pxStep(now){
 const dt=Math.min(.05,(now-PX.last)/1000||0);PX.last=now;
 const c=PX.ctx;
 c.setTransform(PX.dpr,0,0,PX.dpr,0,0);c.clearRect(0,0,PX.w,PX.h);
 if(calm)return;
 ambient(dt);
 c.globalCompositeOperation='lighter';
 PX.list=PX.list.filter(p=>{
  p.age+=dt;
  if(p.age>=p.life)return false;
  const f=Math.pow(p.drag,dt*60);
  p.vx*=f;p.vy=p.vy*f+p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;
  const k=1-p.age/p.life;
  c.globalAlpha=p.alpha*Math.min(1,k*1.6);c.fillStyle=p.color;c.strokeStyle=p.color;
  if(p.shape==='rect'){c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillRect(-p.size,-p.size/2,p.size*2,p.size);c.restore()}
  else if(p.shape==='streak'){c.lineWidth=p.size*k+.5;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*.04,p.y-p.vy*.04);c.stroke()}
  else{c.beginPath();c.arc(p.x,p.y,p.size*(.5+k*.5),0,6.283);c.fill()}
  return true
 });
 c.globalAlpha=1;c.globalCompositeOperation='source-over'
}

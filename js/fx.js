// Pixel sparks and event callouts. Skipped when the user prefers reduced motion.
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
 if(calm||PX.list.length>300)return;
 PX.list.push(Object.assign({vx:0,vy:0,g:0,drag:1,life:1,age:0,size:3,color:'#e4dcc8'},o))
}
function burst(x,y,n,o={}){
 for(let i=0;i<n;i++){
  const a=Math.random()*Math.PI*2,s=(o.speed||260)*(.3+Math.random()*.9);
  pxAdd({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,g:o.g===undefined?500:o.g,drag:o.drag||.93,life:(o.life||.7)*(.6+Math.random()*.8),size:(o.size||3)*(.7+Math.random()*.8),color:o.color||'#d8a31a'})
 }
}
function screenOf(v3){
 const p=v3.clone().project(cam);
 return{x:(p.x*.5+.5)*rw,y:(-p.y*.5+.5)*rh}
}
function poof(v3){const s=screenOf(v3);burst(s.x,s.y,6,{speed:120,size:3,life:.4,color:'#e4dcc8',g:60})}
function callout(text,kind){
 if(calm)return;
 const e=document.getElementById('callout');
 e.textContent=text;e.className='';void e.offsetWidth;e.className='pop '+kind
}
function pxStep(now){
 const dt=Math.min(.05,(now-PX.last)/1000||0);PX.last=now;
 const c=PX.ctx;
 c.setTransform(PX.dpr,0,0,PX.dpr,0,0);c.clearRect(0,0,PX.w,PX.h);
 if(calm)return;
 PX.list=PX.list.filter(p=>{
  p.age+=dt;
  if(p.age>=p.life)return false;
  const f=Math.pow(p.drag,dt*60);
  p.vx*=f;p.vy=p.vy*f+p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
  const s=Math.max(2,Math.round(p.size*(1-p.age/p.life*.5)));
  c.fillStyle=p.color;c.fillRect(Math.round(p.x),Math.round(p.y),s,s);
  return true
 })
}

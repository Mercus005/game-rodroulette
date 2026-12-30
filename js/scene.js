// Three.js scene: table, seats, cards and animation. Reads V (the latest view) from ui.js.
const CARD_W=.36,CARD_H=.5;
const cardColor={skip:'#3a2f1c',draw2:'#1f3a2c',shoot2:'#5a1c24',inspect:'#1c2f4a',addb:'#4a2a1c',respin:'#2f1c4a',nudge:'#1c3a3a',blank:'#2a2a2a',rig:'#4a1c3a',chipR:'#6a1a1a',chipG:'#1a5a2a',chipY:'#6b5a1c',life:'#4a1620',ride:'#6b5a1c'};
function slot(cfg,parent,done){
 if(!THREE.GLTFLoader)return;
 new THREE.GLTFLoader().load(cfg.url,gl=>{
  const o=gl.scene;
  o.position.set(...cfg.pos);o.rotation.set(...cfg.rot);o.scale.setScalar(cfg.scale);
  parent.add(o);if(done)done(o)
 },undefined,()=>{})
}
const texCache={};
function paint(id){
 if(texCache[id])return texCache[id];
 const cv=document.createElement('canvas');cv.width=256;cv.height=358;
 const x=cv.getContext('2d'),t=new THREE.CanvasTexture(cv);t.anisotropy=8;
 const draw=im=>{
  x.fillStyle=id==='back'?'#3a1018':cardColor[id];x.fillRect(0,0,256,358);
  if(im)x.drawImage(im,0,0,256,358);
  if(im&&ASSETS.overlay===false){t.image=im;t.needsUpdate=true;return}
  x.strokeStyle='#c9a24b';x.lineWidth=8;x.strokeRect(8,8,240,342);x.textAlign='center';
  if(id==='back'){if(!im){x.lineWidth=3;x.strokeRect(28,28,200,302);x.fillStyle='#c9a24b';x.font='italic 64px Georgia';x.fillText('R',128,205)}}
  else{x.fillStyle='#000b';x.fillRect(14,300,228,44);x.fillStyle='#e6d8b8';x.font='italic 26px Georgia';x.fillText(NAMES[id],128,331)}
  t.needsUpdate=true
 };
 draw();
 const im=new Image();im.onload=()=>draw(im);im.src=id==='back'?ASSETS.back:ASSETS.cards+id+'.png';
 texCache[id]=t;return t
}
const mat=c=>new THREE.MeshLambertMaterial({color:c});
const mk=(g,m)=>new THREE.Mesh(g,m);
const edge=new THREE.MeshBasicMaterial({color:0x1a0f12});
const faceMats={};
const faceMat=id=>faceMats[id]||(faceMats[id]=new THREE.MeshBasicMaterial({map:paint(id)}));
const cardGeo=new THREE.BoxGeometry(CARD_W,CARD_H,.02);
const makeCard=(id,wrap)=>{
 const m=new THREE.Mesh(cardGeo,[edge,edge,edge,edge,faceMat(id||'back'),faceMat('back')]);
 if(!wrap)return m;
 const g=new THREE.Group();g.add(m);g.m=m;return g
};

const R=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:false});
const S=new THREE.Scene();
S.background=new THREE.Color(0x050203);
S.fog=new THREE.Fog(0x050203,12,30);
const cam=new THREE.PerspectiveCamera(55,16/9,.1,60);
S.add(cam);
S.add(new THREE.AmbientLight(0x442230,.9));
const lamp=new THREE.PointLight(0xffd9a0,1.4,34);
lamp.position.set(0,6,0);S.add(lamp);
const tablePh=new THREE.Group();S.add(tablePh);
const tb=mk(new THREE.CylinderGeometry(5,5,.4,40),mat(0x0d3b2e));tb.position.y=-.2;tablePh.add(tb);
const rim=mk(new THREE.TorusGeometry(5,.28,8,40),mat(0x5a2a1a));rim.rotation.x=Math.PI/2;tablePh.add(rim);
const HOME=new THREE.Vector3(0,.45,0);
const gun=new THREE.Group();gun.position.copy(HOME);S.add(gun);
const gunPh=new THREE.Group();gun.add(gunPh);
gunPh.add(mk(new THREE.CylinderGeometry(.75,.75,.9,6),mat(0x888890)));
for(let i=0;i<6;i++){const a=i*Math.PI/3,h=mk(new THREE.CylinderGeometry(.14,.14,.06,8),mat(0x151518));h.position.set(Math.sin(a)*.5,.46,Math.cos(a)*.5);gunPh.add(h)}
const pin=mk(new THREE.BoxGeometry(.18,.18,1.5),mat(0xc9a24b));pin.position.set(0,.45,1.1);S.add(pin);
const armsGrp=new THREE.Group();cam.add(armsGrp);
const gloveMat=new THREE.MeshBasicMaterial({color:0xc9bf9f}),sleeveMat=new THREE.MeshBasicMaterial({color:0x2a1a20});
const sleeveGeo=new THREE.BoxGeometry(.3,.22,1);sleeveGeo.translate(0,0,.5);
const disc=(r,d,m)=>{const g=new THREE.CylinderGeometry(r,r,d,20);g.rotateX(Math.PI/2);return mk(g,m)};
const handRig=[-1,1].map(s=>{
 const g=new THREE.Group(),palm=disc(.13,.06,gloveMat),thumb=disc(.06,.05,gloveMat);
 palm.position.set(s*.08,.02,-.1);thumb.position.set(-s*.03,.08,.14);
 g.add(palm,thumb);g.rotation.set(-.3,0,0);g.position.set(s*.8,-1.1,-2.2);
 const sleeve=mk(sleeveGeo,sleeveMat);armsGrp.add(g,sleeve);
 return{s,g,sleeve,thumb,to:new THREE.Vector3()}
});
const hrZ=new THREE.Vector3(0,0,1),hrA=new THREE.Vector3(),hrD=new THREE.Vector3();
function layoutHands(now,n,hh,sp){
 const hz=1.6*Math.tan(cam.fov*Math.PI/360);
 handRig.forEach((H,k)=>{
  const idx=k?Math.max(n-1,0):0,o=n?idx-(n-1)/2:0;
  H.to.set((n?o*sp:H.s*.4)+H.s*(CARD_W/2-.06),-hh*.64-(n?Math.abs(o)*.015:0)-CARD_H*.5+.02+Math.sin(now/700+idx)*.006,-2.2);
  H.g.position.lerp(H.to,.25);H.thumb.visible=n>1;
  hrA.set(H.g.position.x+H.s*.5,-hz*1.5,-1.6);
  hrD.set(H.g.position.x,H.g.position.y-.12,H.g.position.z-.1).sub(hrA);
  const len=hrD.length();
  H.sleeve.position.copy(hrA);H.sleeve.scale.set(1,1,len);H.sleeve.quaternion.setFromUnitVectors(hrZ,hrD.divideScalar(len))
 })
}
slot(ASSETS.hands,cam,()=>{armsGrp.visible=false});
let gunSpin=null,playerModel=null;
slot(ASSETS.revolver,gun,o=>{gunPh.visible=false;S.remove(pin);if(ASSETS.revolver.spinNode)gunSpin=o.getObjectByName(ASSETS.revolver.spinNode)||null});
slot(ASSETS.player,S,o=>{S.remove(o);playerModel=o});
slot(ASSETS.table,S,()=>{tablePh.visible=false});
const GB=new THREE.CylinderGeometry(.55,.75,1.5,8),GHd=new THREE.SphereGeometry(.4,8,6),GR=new THREE.RingGeometry(.9,1.15,24);
const MT=mat(0xc9a24b),MA=mat(0x8c2433),MD=mat(0x2a2a2a),MSk=mat(0xb08a6c);
const MBk=new THREE.MeshBasicMaterial({color:0xc9a24b,side:THREE.DoubleSide});
const backGeo=new THREE.BoxGeometry(.34,.02,.48),backMats=[edge,edge,faceMat('back'),edge,edge,edge];
const PILES={up:{p:new THREE.Vector3(-2.3,.05,-.7),list:[]},down:{p:new THREE.Vector3(2.3,.05,-.7),list:[]}};

function flight(by,id,v){
 DEALER.cue('deal',600,by);
 const n=v.players.length,a=(by-v.me)/n*Math.PI*2,mine=by===v.me;
 const g=makeCard(id,true),m=g.m;
 g.scale.setScalar(1.7);
 const p0=mine?new THREE.Vector3(0,2.1,6.4):new THREE.Vector3(-Math.sin(a)*4.4,1.2,Math.cos(a)*4.4);
 const pile=id?PILES.up:PILES.down,p1=pile.p.clone();p1.y+=pile.list.length*.04;
 g.position.copy(p0);m.rotation.x=(mine&&id)?-.5:Math.PI/2;g.rotation.y=a;S.add(g);
 tweens.push({g,m,p0,p1,x0:m.rotation.x,x1:id?-Math.PI/2:Math.PI/2,y0:a,y1:0,t0:performance.now(),d:650,done:()=>poof(p1)});
 pile.list.push(g);
 if(pile.list.length>10){S.remove(pile.list.shift());pile.list.forEach(q=>{q.position.y-=.04});tweens.forEach(t=>{if(pile.list.includes(t.g))t.p1.y-=.04})}
}
function stepTweens(now){
 tweens=tweens.filter(t=>{
  const u=Math.min(1,(now-t.t0)/t.d),e=u*u*(3-2*u);
  t.g.position.lerpVectors(t.p0,t.p1,e);t.g.position.y+=Math.sin(Math.PI*e)*1.1;
  t.m.rotation.x=t.x0+(t.x1-t.x0)*e;t.g.rotation.y=t.y0+(t.y1-t.y0)*e;
  if(u>=1&&t.done)t.done();
  return u<1
 })
}
function buildHand(v){
 const key=v.hand.join(',');
 if(key===handKey)return;
 handKey=key;selected=-1;hovered=-1;
 hand3.forEach(m=>cam.remove(m));
 hand3=v.hand.map(id=>{const m=makeCard(id);m.position.set(0,-2,-2.2);cam.add(m);return m})
}
function layoutHand(now){
 const n=hand3.length,hh=2.2*Math.tan(cam.fov*Math.PI/360),vw=2*hh*cam.aspect,sp=Math.min(.3,vw*.8/Math.max(n,1));
 hand3.forEach((m,i)=>{
  const o=i-(n-1)/2,up=(i===hovered||i===selected)?1:0;
  const tx=o*sp,ty=-hh*.64-Math.abs(o)*.015+up*.3+Math.sin(now/700+i)*.006,tz=-2.2+up*.35+i*.01,rz=-o*.05*(1-up),rx=-.35*(1-up);
  m.position.x+=(tx-m.position.x)*.25;m.position.y+=(ty-m.position.y)*.25;m.position.z+=(tz-m.position.z)*.25;
  let ay=0,ax=0;
  if(up&&ptr.on){tmpV.setFromMatrixPosition(m.matrixWorld).project(cam);ay=Math.max(-.4,Math.min(.4,(ptr.x-tmpV.x)*1.2));ax=Math.max(-.3,Math.min(.3,(tmpV.y-ptr.y)*.8))}
  m.rotation.z+=(rz-m.rotation.z)*.25;m.rotation.x+=(rx+ax-m.rotation.x)*.25;m.rotation.y+=(ay-m.rotation.y)*.2;m.scale.setScalar(m.scale.x+(1+up*.45-m.scale.x)*.25)
 })
 layoutHands(now,n,hh,sp)
}
function shotAnim(s,v){
 const n=v.players.length,a=(s.who-v.me)/n*Math.PI*2;
 const to=s.who===v.me?new THREE.Vector3(0,1.9,5.7):new THREE.Vector3(-Math.sin(a)*3.4,1,Math.cos(a)*3.4);
 ganim={t0:performance.now(),to,hit:s.hit,saved:s.saved,who:s.who,done:false}
 DEALER.call(3200,s.who)
}

let selected=-1,hovered=-1,handKey='',hand3=[],tweens=[],figs=[],shakeT=0,kick=-1e9,spin=0,rw=0,rh=0,ganim=null;

// Seat angle 0 is the local player. Positive angles go clockwise.
function seatPos(i,v){
 const a=(i-v.me)/v.players.length*Math.PI*2;
 return{a,x:-Math.sin(a),z:Math.cos(a)}
}
function seats(v){
 figs.forEach(o=>S.remove(o));figs=[];
 v.players.forEach((p,i)=>{
  if(i===v.me)return;
  const{a,x:sx,z:sz}=seatPos(i,v);
  const g=new THREE.Group();g.position.set(sx*6.3,0,sz*6.3);
  const b=mk(GB,p.alive?(i===v.turn?MT:MA):MD);
  g.rotation.y=Math.PI-a;
  if(playerModel){const w=new THREE.Group();w.add(playerModel.clone(true));if(!p.alive){w.rotation.z=1.5;w.position.y=.3}g.add(w)}
  else if(p.alive){b.position.y=.75;const h=mk(GHd,MSk);h.position.y=1.8;g.add(b,h)}
  else{b.rotation.z=1.5;b.position.y=.3;g.add(b)}
  if(i===v.turn&&p.alive&&v.winner===null){const r=mk(GR,MBk);r.rotation.x=-Math.PI/2;r.position.y=.05;g.add(r)}
  S.add(g);figs.push(g);
  for(let k=0;p.alive&&k<p.n;k++){
   const o=k-(p.n-1)/2,c=new THREE.Mesh(backGeo,backMats);
   c.position.set(sx*4.4-Math.cos(a)*o*.22,.02+k*.004,sz*4.4-Math.sin(a)*o*.22);
   c.rotation.y=a;S.add(c);figs.push(c)
  }
 })
}
function resize(){
 const st=document.getElementById('stage'),W=st.clientWidth,H=st.clientHeight;
 if(!W||!H||(rw===W&&rh===H))return;
 rw=W;rh=H;
 R.setPixelRatio(ASSETS.pixel===1?Math.min(devicePixelRatio||1,2):1);
 R.setSize(Math.ceil(W/ASSETS.pixel),Math.ceil(H/ASSETS.pixel),false);
 cam.aspect=W/H;cam.fov=W<H?72:55;cam.updateProjectionMatrix()
}
addEventListener('resize',resize);

const ray=new THREE.Raycaster(),mp=new THREE.Vector2();
function cardAt(e){
 const r=R.domElement.getBoundingClientRect();
 mp.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
 ray.setFromCamera(mp,cam);
 const h=ray.intersectObjects(hand3);
 return h.length?hand3.indexOf(h[0].object):-1
}

function sceneFrame(now){
 spin+=((V?V.pulls:0)*Math.PI/3-spin)*.15;
 if(gunSpin)gunSpin.rotation[ASSETS.revolver.spinAxis]=spin;else gun.rotation.y=spin;
 if(!ganim&&shotQ.length&&V)shotAnim(shotQ.shift(),V);
 if(ganim){
  const u=(now-ganim.t0)/1500;
  if(u>=1){ganim=null;gun.position.copy(HOME);gun.rotation.x=0;pin.visible=true}
  else{
   const e=x=>x*x*(3-2*x),k=u<.3?e(u/.3):u<.6?1:1-e((u-.6)/.4);
   gun.position.lerpVectors(HOME,ganim.to,k);gun.rotation.x=-.6*k;pin.visible=false;
   if(!ganim.done&&u>.45){ganim.done=true;fx(ganim);DEALER.cue(ganim.hit&&!ganim.saved?'x':'ok',1700,ganim.who,ganim.saved)}
  }
 }else gun.position.z=Math.max(0,1-(now-kick)/220)*.18;
 stepTweens(now);layoutHand(now);DEALER.frame(now);
 lamp.intensity=1.35+Math.sin(now/310)*.06+Math.random()*.04;
 const sh=Math.max(0,(shakeT-now)/450);
 const tall=cam.aspect<1;
 ptr.sx+=(ptr.x-ptr.sx)*.05;ptr.sy+=(ptr.y-ptr.sy)*.05;
 cam.position.set((Math.random()-.5)*.3*sh+ptr.sx*.5,(tall?4.2:3.4)+Math.sin(now/900)*.04+(Math.random()-.5)*.3*sh,tall?10.2:8.4);
 cam.lookAt(ptr.sx*.3,.4+ptr.sy*.15,-1);
 R.render(S,cam)
}

// Player colors, shared with the name tags, plus pointer state for tilt and parallax
const PCOL=[0xe0a93e,0x2dd4bf,0xef6b5b,0xa78bfa,0x8fd14f,0x38bdf8,0xf472b6,0xd6c7a1];
const PCSS=PCOL.map(c=>'#'+c.toString(16).padStart(6,'0'));
const ptr={x:0,y:0,sx:0,sy:0,on:false},tmpV=new THREE.Vector3();

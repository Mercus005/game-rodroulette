// The Dealer: a grimy slab with a console screen on both sides, hung from a cable over the table.
// It turns toward the seat whose turn it is and shows X or a check after each trigger pull.
// Everything is driven by V (the synced view) and the shot queue, so every client sees the same thing.
// A dealer.glb in assets/ replaces it (position comes from ASSETS.dealer).
const DEALER=(()=>{
 const cfg=ASSETS.dealer,root=new THREE.Group();
 root.position.set(...cfg.pos);root.rotation.set(...cfg.rot);root.scale.setScalar(cfg.scale);S.add(root);

 const noiseTex=(w,h,fn)=>{
  const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;return t
 };
 const r=n=>Math.random()*n|0;
 const grime=noiseTex(64,64,x=>{
  x.fillStyle='#2b2a2d';x.fillRect(0,0,64,64);
  for(let i=0;i<260;i++){const v=18+r(28);x.fillStyle='rgb('+v+','+(v-2)+','+(v-5)+')';x.fillRect(r(64),r(64),1+r(3),1+r(3))}
  for(let i=0;i<9;i++){x.fillStyle='rgba(96,46,22,'+(.25+Math.random()*.3)+')';x.fillRect(r(64),r(30),2+r(5),6+r(30))}
  for(let i=0;i<14;i++){x.fillStyle='rgba(160,150,140,.22)';x.fillRect(r(64),r(64),1+r(9),1)}
 });
 const skin=new THREE.MeshLambertMaterial({map:grime});
 const dark=mat(0x0d0d10),rust=mat(0x3b3732),tape=mat(0x7d6f52),cable=mat(0x1e1e22);
 const led=new THREE.MeshBasicMaterial({color:0xc2321f});
 const box=(w,h,d,m,x,y,z)=>{const o=mk(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);return o};
 const hang=(len,rad,m)=>{const g=new THREE.CylinderGeometry(rad,rad,len,6);g.translate(0,-len/2,0);return mk(g,m)};

 const W=112,H=84;
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;
 const cx=cv.getContext('2d'),img=cx.createImageData(W,H);
 const tex=new THREE.CanvasTexture(cv);tex.magFilter=tex.minFilter=THREE.NearestFilter;tex.generateMipmaps=false;
 const vig=document.createElement('canvas');vig.width=W;vig.height=H;
 {const g=vig.getContext('2d'),q=g.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,W*.62);
  q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(0,0,0,.7)');g.fillStyle=q;g.fillRect(0,0,W,H)}

 const body=new THREE.Group();root.add(body);
 body.add(box(1.9,1.55,.7,skin,0,0,0),box(1.56,1.2,.05,dark,0,0,.355),box(1.56,1.2,.05,dark,0,0,-.355));
 const scr=new THREE.MeshBasicMaterial({map:tex});
 const front=mk(new THREE.PlaneGeometry(1.4,1.05),scr),back=mk(new THREE.PlaneGeometry(1.4,1.05),scr);
 front.position.z=.383;back.position.z=-.383;back.rotation.y=Math.PI;body.add(front,back);
 const strip=box(.55,.15,.74,tape,.62,.52,0);strip.rotation.z=.5;
 body.add(box(1.2,.05,.3,dark,0,.8,0),strip);
 [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>body.add(box(.09,.09,.05,rust,a*.84,b*.66,.37)));
 [[-.6,.5,.1],[-.2,.9,-.15],[.3,.65,.2],[.7,.4,-.1]].forEach(([x,l,rz])=>{
  const w=hang(l,.025,cable);w.position.set(x,-.78,(Math.random()-.5)*.3);w.rotation.z=rz;body.add(w)
 });
 const ant=mk(new THREE.CylinderGeometry(.022,.022,.55,5),rust);ant.position.set(.6,1.05,-.1);ant.rotation.z=.4;
 const tip=mk(new THREE.SphereGeometry(.065,6,4),led);tip.position.set(.6+Math.sin(.4)*.28,1.05+Math.cos(.4)*.28,-.1);
 const clamp=mk(new THREE.CylinderGeometry(.14,.2,.2,6),rust);clamp.position.y=.87;
 const wire=mk(new THREE.CylinderGeometry(.035,.035,16,5),cable);wire.position.y=8.95;
 body.add(ant,tip,clamp,wire);
 const glow=new THREE.PointLight(0xc2321f,0,10);glow.position.set(0,0,1.3);body.add(glow);

 const arm=(()=>{
  const sh=new THREE.Group(),el=new THREE.Group(),wr=new THREE.Group();
  sh.position.set(1.02,.15,0);el.position.y=-1.05;wr.position.y=-1;
  sh.add(mk(new THREE.SphereGeometry(.2,6,5),rust),hang(1.05,.1,rust));
  el.add(mk(new THREE.SphereGeometry(.15,6,5),rust),hang(1,.075,rust));
  wr.add(box(.3,.14,.22,dark,0,-.07,0));
  const fingers=[-1,1].map(k=>{
   const f=new THREE.Group(),g=new THREE.BoxGeometry(.06,.4,.06);g.translate(0,-.2,0);
   f.position.set(k*.09,-.14,0);f.add(mk(g,rust));wr.add(f);return f
  });
  sh.add(el);el.add(wr);body.add(sh);
  return{sh,el,fingers}
 })();

 const COL={x:'#c2321f',ok:'#8fd18f',saved:'#d8a31a'};
 const stroke=(x0,y0,x1,y1,w)=>{
  for(let i=0;i<=24;i++)cx.fillRect(x0+(x1-x0)*i/24-w/2,y0+(y1-y0)*i/24-w/2,w,w)
 };
 function paint(now,mood,col){
  const d=img.data,idle=mood==='idle',amp=idle?34:44;
  for(let i=0;i<d.length;i+=4){const n=Math.random()*amp;d[i]=n*1.15;d[i+1]=n*.85;d[i+2]=n*.6;d[i+3]=255}
  cx.putImageData(img,0,0);
  cx.fillStyle='rgba(216,163,26,.06)';cx.fillRect(0,(now/35)%130-24,W,16);
  if(idle){if(now%1000<520){cx.fillStyle='#b88a1a';cx.fillRect(10,64,8,12)}}
  else{
   const j=Math.random()<.25?1:0;
   [[col+'44',16],[col,8]].forEach(([c,w])=>{
    cx.fillStyle=c;
    if(mood==='x'){stroke(24+j,12,88+j,72,w);stroke(88+j,12,24+j,72,w)}
    else{stroke(26+j,44,46+j,66,w);stroke(46+j,66,88+j,16,w)}
   })
  }
  if(now%3700<110||(!idle&&Math.random()<.2)){const y=r(70),h=4+r(10);cx.drawImage(cv,0,y,W,h,r(16)-8,y,W,h)}
  cx.drawImage(vig,0,0);
  cx.fillStyle='rgba(0,0,0,.3)';for(let y=0;y<H;y+=3)cx.fillRect(0,y,W,1);
  tex.needsUpdate=true
 }

 const readable=a=>{
  const back=Math.abs(a)>Math.PI/2,s=back?a-Math.sign(a)*Math.PI:a,c=Math.max(-.7,Math.min(.7,s));
  return back?c+Math.sign(a)*Math.PI:c
 };
 let cue={k:'',t0:0,dur:1,who:null,saved:false},yaw=0,key='',last=0,callUntil=0,aim=null,rise=1,rv=0;
 const topV=new THREE.Vector3(),dirV=new THREE.Vector3();
 const topY=z=>{topV.set(0,1,.5).unproject(cam);dirV.copy(topV).sub(cam.position);return cam.position.y+dirV.y*(z-cam.position.z)/dirV.z};
 const env=now=>{const u=(now-cue.t0)/cue.dur;return u>=0&&u<1?1-u:0};

 function pose(now,k,pointing){
  const sway=calm?0:Math.sin(now/1000*1.1),kind=k>0?cue.k:'';
  let up=0,reach=pointing?.5:.12,jerk=0,open=.2;
  if(kind==='x'){up=1.6*k;open=1;jerk=calm?0:Math.sin(now/26)*.14*k}
  else if(kind==='ok'){up=(cue.saved?.8:.3)*k;reach+=.25*k;open=.7}
  else if(kind==='deal'){reach+=.55*k;open=.6}
  arm.sh.rotation.z=.4+up+sway*.04+jerk;
  arm.sh.rotation.x=-.2-reach;
  arm.el.rotation.z=-(.75-up*.3+sway*.05);
  arm.el.rotation.x=-.4-reach*.5;
  arm.fingers.forEach((f,j)=>{f.rotation.z=(j?1:-1)*(.12+open*.4)})
 }

 function frame(now){
  const k=env(now),over=!!V&&V.winner!==null,icon=k>0&&(cue.k==='x'||cue.k==='ok');
  let tgt=null;
  if(V&&!over){tgt=k>0&&cue.who!==null?cue.who:now<callUntil&&aim!==null?aim:V.turn}
  else if(V&&over&&V.winner>=0)tgt=V.winner;
  let ty=0;
  if(V&&tgt!==null&&V.players[tgt]){
   const p=seatPos(tgt,V);
   ty=Math.atan2(p.x*6.3-root.position.x,p.z*6.3-root.position.z);
   if(icon)ty=readable(ty)
  }
  yaw+=Math.atan2(Math.sin(ty-yaw),Math.cos(ty-yaw))*.07;
  body.rotation.y=yaw;

  const mood=icon?cue.k:'idle',col=mood==='ok'&&cue.saved?COL.saved:COL[mood]||COL.x;
  const nk=mood+col;
  if(nk!==key||(!calm&&now-last>80)){key=nk;last=now;paint(now,mood,col)}
  led.color.setHex(!calm&&Math.random()<.04?0x3a0f0a:0xc2321f);
  glow.color.setHex(mood==='ok'?0x8fd18f:0xc2321f);
  glow.intensity=Math.max(0,1-rise*1.2)*(mood==='x'?1.8*Math.max(k,.15):mood==='ok'?.5*k:calm?.22:.22+Math.random()*.08);

  const still=calm?0:1,shake=cue.k==='x'?Math.sin(now/28)*.06*k:0;
  const hold=now<callUntil||over||k>0,want=hold?0:1;
  if(calm){rise=want;rv=0}else{rv+=(want-rise)*.04;rv*=.82;rise=Math.max(-.08,rise+rv)}
  const baseY=cfg.pos[1]+(cam.aspect<1?(document.body.classList.contains('crowd')?1.1:2.5):0),restUp=Math.max(0,topY(root.position.z)+3.4-baseY);
  root.position.y=baseY+rise*restUp+still*Math.sin(now/1250)*.07;
  root.rotation.z=still*Math.sin(now/1400)*.02+shake;
  pose(now,calm?0:k,tgt!==null&&!over)
 }

 slot(cfg,S,()=>{root.visible=false});
 return{call:(ms,who)=>{callUntil=Math.max(callUntil,performance.now()+ms);if(who!==undefined)aim=who},cue:(k,dur,who,saved)=>{
  if(k==='deal'&&env(performance.now())>0&&(cue.k==='x'||cue.k==='ok'))return;
  cue={k,t0:performance.now(),dur:dur||900,who:who===undefined?null:who,saved:!!saved}},frame}
})();

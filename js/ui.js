// DOM rendering and input. V is the latest view from the engine.
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function mkStore(name){
 const a=()=>{try{return window[name]}catch(e){return null}};
 return{
  get:k=>{try{return a().getItem(k)}catch(e){return null}},
  set:(k,v)=>{try{a().setItem(k,v)}catch(e){}},
  del:k=>{try{a().removeItem(k)}catch(e){}}
 }
}
const store=mkStore('localStorage'),sess=mkStore('sessionStorage');
// pick is a pending choice: {k:'shoot'|'steal'|'name'|'trial', ...}
let V=null,pick=false,seen=null,lastShot=null,shotQ=[],gidSeen=null,wasMine=false,toastUntil=0,lbls=[],labelEls=[],shownN=0,prevId=null,celebrated=false,hadVote=false,prevCount=0;
let muted=store.get('rodr-muted')==='1';

const sfx=n=>{
 const u=ASSETS.sfx[n];
 if(!u||muted)return;
 const a=new Audio(u);a.volume=.7;a.play().catch(()=>{})
};
function toast(t){$('toast').textContent=t;toastUntil=performance.now()+2600}
function msg(t){if($('game').classList.contains('hide'))$('msg').textContent=t;else toast(t)}
const showGame=()=>{$('lobby').classList.add('hide');$('bg').classList.add('dim');$('game').classList.remove('hide')};
const lock=b=>{$('host').disabled=b;$('join').disabled=b};
const nameVal=()=>{const n=($('nm').value.trim()||'Player').slice(0,15);store.set('rodr-name',n);return n};

function drawRoster(names,you){
 const rows=names.map((n,i)=>{
  const li=el('li',i>=prevCount?'enter':null),tags=el('span','tags');
  if(i===0)tags.append(el('span','tag','host'));
  if(i===you)tags.append(el('span','tag you','you'));
  li.append(el('span','pname',n),tags);
  return li
 });
 for(let i=names.length;i<MAX_SEATS;i++){const li=el('li','empty');li.setAttribute('aria-hidden','true');rows.push(li)}
 $('roster').replaceChildren(...rows);
 $('seats').textContent=names.length+' of '+MAX_SEATS+' contracted'
}
function showLobby(names,you){
 $('entry').classList.add('hide');$('room').classList.remove('hide');
 $('lobby').classList.add('inroom');
 const rc=$('roomcode');
 if(rc.dataset.code!==roomCode){
  rc.dataset.code=roomCode;
  rc.replaceChildren(...[...roomCode].map((c,i)=>{const s=el('span',null,c);s.style.setProperty('--i',i);return s}))
 }
 drawRoster(names,you);
 if(prevCount>0&&names.length>prevCount){
  const r=$('cyl').getBoundingClientRect();
  burst(r.left+r.width*.5,r.top+r.height*.5,28,{speed:340,size:2.4,life:.9,g:200,shape:'streak'});sfx('click')
 }
 prevCount=names.length;
 $('hostctl').classList.toggle('hide',!isHost);
 $('waiting').classList.toggle('hide',isHost);
 $('start').disabled=names.length<2;
 $('cyl').style.setProperty('--a',names.length*60+'deg');
 drawCylinder($('cyl'),names.length);
 $('msg').textContent=''
}
const inviteUrl=()=>location.origin+location.pathname+'?room='+roomCode;
function copyText(text,btn){
 const label=btn.dataset.label||(btn.dataset.label=btn.textContent);
 const done=()=>{btn.textContent='Copied';setTimeout(()=>{btn.textContent=label},1500)};
 const fallback=()=>{
  const ta=el('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0';
  document.body.append(ta);ta.select();
  let ok=false;
  try{ok=document.execCommand('copy')}catch(e){}
  ta.remove();
  if(ok)done();else prompt('Copy this',text)
 };
 if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(text).then(done,fallback);
 else fallback()
}
function buildRules(){
 const b=$('rulebody');
 b.append(
  el('p',null,'On your turn, play any cards, then pull the trigger on yourself. If you survive, you draw a card. Skip and Shoot Shoot replace the shot.'),
  el('p',null,'The cylinder has six chambers. The bullet count rises from one to three as players die. A bang kills unless you hold a Life Card.'),
  el('p',null,'Free-for-All: the last player alive wins. Hidden Roles: Gamblers win by killing every Fixer, and Fixers win when they equal the Gamblers. At the start of your turn you can discard a card to call a Trial. Everyone votes, and the accused must pull the trigger.')
 );
 const dl=el('dl');
 Object.keys(NAMES).filter(k=>k!=='chipG'&&k!=='chipY').forEach(k=>{
  dl.append(el('dt',null,k==='chipR'?'Chips (red, green, gold)':NAMES[k]),el('dd',null,INFO[k]))
 });
 b.append(dl)
}

// Last Inspect widget: a mini cylinder built once. The marker turns to the chamber that fires next.
const peekUI={holes:[],marker:null,idx:0,ang:0};
function buildPeek(){
 const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg');
 s.setAttribute('viewBox','0 0 56 56');s.setAttribute('width','48');s.setAttribute('height','48');
 const add=(n,a)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);s.append(e);return e};
 add('circle',{cx:28,cy:28,r:26,fill:'#0a0908',stroke:'#e4dcc8','stroke-width':1.5});
 for(let i=0;i<6;i++){
  const a=(-90+i*60)*Math.PI/180;
  peekUI.holes.push(add('circle',{cx:28+Math.cos(a)*16,cy:28+Math.sin(a)*16,r:6.5,fill:'#0a0908',stroke:'#8a8372','stroke-width':1.2}))
 }
 peekUI.marker=add('path',{d:'M28 2 L24 8.5 L32 8.5Z',fill:'#d8a31a'});
 $('peek').append(s,el('span',null,'Last Inspect'))
}
function updatePeek(p){
 $('peek').classList.toggle('hide',!p);
 if(!p)return;
 p.slots.forEach((x,i)=>peekUI.holes[i].setAttribute('fill',x?'#d8a31a':'#0a0908'));
 peekUI.ang+=((p.ptr-peekUI.idx+6)%6)*60;peekUI.idx=p.ptr;
 peekUI.marker.style.transform='rotate('+peekUI.ang+'deg)'
}

function resetScene(v){
 gidSeen=v.gid;
 [PILES.up,PILES.down].forEach(q=>{q.list.forEach(m=>S.remove(m));q.list=[]});
 tweens=[];seen=null;lastShot=null;shotQ=[];ganim=null;handKey='';pick=false;
 gun.position.copy(HOME);gun.rotation.x=0;pin.visible=true;
 $('labels').replaceChildren();labelEls=[];
 $('log').replaceChildren();shownN=0;celebrated=false;hadVote=false;
 if(v.logN<=2)dealIntro()
}
function render(v){
 if(gidSeen!==v.gid)resetScene(v);
 V=v;showGame();resize();
 const me=v.players[v.me],over=v.winner!==null,mine=v.turn===v.me&&!over&&me.alive;
 if(!mine)pick=false;
 const voting=!!v.vote&&me.alive&&v.vote.votes[v.me]===undefined;
 renderHud(v,mine,over);
 renderLog(v);
 renderPrompt(v,mine,voting);
 renderLabels(v,voting);
 $('pull').disabled=!mine;
 $('trial').classList.toggle('hide',!v.canTrial);
 $('again').classList.toggle('hide',!(isHost&&over));
 buildHand(v);seats(v);
 syncEvents(v,mine)
}
function renderHud(v,mine,over){
 const cur=v.players[v.turn];
 const tt=over?'Game over':mine?'Your turn':cur.away?'Waiting for '+cur.name+' to reconnect':'Waiting for '+cur.name;
 $('turn').textContent=tt;
 $('deck').textContent='Draw pile '+v.deck;
 $('role').textContent=v.mode==='roles'?'Role: '+v.role+(v.mates.length?' with '+v.mates.join(', '):''):'';
 $('banner').textContent=over?v.winText:(v.players[v.me].alive?'':'You are out. Watch the table.');
 $('status').classList.toggle('wait',!mine);
 updatePeek(v.peek);
 document.title=(mine?'Your turn - ':'')+'Ride or Die Roulette'
}
// Append only new lines so scrolling is never reset
function renderLog(v){
 const box=$('log'),add=Math.min(v.logN-shownN,v.log.length);
 if(add<=0)return;
 const near=box.scrollHeight-box.scrollTop-box.clientHeight<60;
 v.log.slice(-add).forEach(t=>{box.append(el('div',t.startsWith('BANG')?'bang':/^It is /.test(t)?'turn':null,t));if(/Dealer/.test(t))DEALER.call(2600)});
 shownN=v.logN;
 while(box.children.length>80)box.firstChild.remove();
 if(near)box.scrollTop=box.scrollHeight
}
function promptFor(v,mine,voting){
 const cancel=['Cancel',()=>{pick=false;render(V)}];
 if(voting)return['Trial in progress. Click a player to vote.',[['Abstain',()=>send({t:'vote',to:v.me})]]];
 if(pick&&pick.k==='name'){
  const names=Object.keys(NAMES).filter(k=>!k.startsWith('chip')).map(k=>[NAMES[k],()=>{const s=pick;pick=false;send({t:'steal',idx:s.set,to:s.to,name:k})}]);
  return['Name the card you want.',[...names,cancel]]
 }
 if(pick)return[{shoot:'Choose a target.',steal:'Choose a player to steal from.',trial:'Choose a card to discard for the Trial.'}[pick.k],[cancel]];
 if(mine)return['Play cards, then pull the trigger.',[]];
 return null
}
function renderPrompt(v,mine,voting){
 const p=promptFor(v,mine,voting);
 $('prompt').classList.toggle('hide',!p);
 if(!p)return;
 $('ptext').textContent=p[0];
 $('pbtns').replaceChildren(...p[1].map(([t,f])=>{const b=el('button','ghost',t);b.onclick=f;return b}))
}
function pickTarget(v,i,voting){
 if(voting){send({t:'vote',to:i});return}
 if(pick.k==='shoot'){const c=pick.i;pick=false;send({t:'play',i:c,to:i})}
 else if(pick.set.length===3){pick={k:'name',set:pick.set,to:i};render(V)}
 else{const s=pick.set;pick=false;send({t:'steal',idx:s,to:i})}
}
// Name tags are reused between renders so they never flash or lose hover
function renderLabels(v,voting){
 const tgt=pick&&(pick.k==='shoot'||pick.k==='steal'),box=$('labels');
 document.body.classList.toggle('crowd',v.players.length>5);
 requestAnimationFrame(()=>{
  const tight=document.body.classList.contains('crowd')&&matchMedia('(max-width:640px)').matches;
  box.style.top=tight?Math.round($('hud').getBoundingClientRect().bottom+4)+'px':''
 });
 lbls=[];
 labelEls.forEach((d,i)=>{if(d&&(i>=v.players.length||i===v.me)){d.remove();labelEls[i]=null}});
 v.players.forEach((p,i)=>{
  if(i===v.me)return;
  let d=labelEls[i];
  if(!d){d=el('div','lbl');d.append(el('b'),el('small'));d.style.display='none';box.append(d);labelEls[i]=d}
  const can=p.alive&&(tgt||voting);
  const votes=v.vote?Object.values(v.vote.votes).filter(t=>t===i).length:0;
  const info=p.alive?(p.away?'reconnecting':p.n+(p.n===1?' card':' cards')):(p.role||'out');
  d.className='lbl'+(p.alive?'':' dead')+(i===v.turn&&v.winner===null?' turn':'')+(can?' pick':'');
  d.style.setProperty('--c',PCSS[i%PCSS.length]);
  d.style.order=(i-v.me+v.players.length)%v.players.length;
  d.firstChild.textContent=p.name;
  d.lastChild.textContent=[info,p.imm?'immune':'',votes?votes+(votes===1?' vote':' votes'):''].filter(Boolean).join(', ');
  d.onclick=can?()=>pickTarget(v,i,voting):null;
  d.onkeydown=can?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pickTarget(v,i,voting)}}:null;
  d.tabIndex=can?0:-1;
  if(can)d.setAttribute('role','button');else d.removeAttribute('role');
  const{x,z}=seatPos(i,v);
  lbls.push({d,v:new THREE.Vector3(x*6.3,p.alive?2.6:1,z*6.3)})
 })
}
function syncEvents(v,mine){
 const top=v.plays.length?v.plays[v.plays.length-1].k:0;
 if(seen===null)seen=top;
 const CALL={skip:'Skip',shoot2:'Shoot shoot',ride:'Let it ride',draw2:'Draw two'};
 v.plays.filter(p=>p.k>seen).forEach(p=>{flight(p.by,p.c,v);sfx('play');if(CALL[p.c])callout(CALL[p.c],p.c==='ride'?'ride':'play')});
 seen=Math.max(seen,top);
 const lk=v.shots.length?v.shots[v.shots.length-1].k:0;
 if(lastShot===null)lastShot=lk;
 else if(lk>lastShot){v.shots.filter(q=>q.k>lastShot).forEach(q=>shotQ.push(q));lastShot=lk}
 if(mine&&!wasMine)sfx('turn');
 wasMine=mine;
 if(v.vote&&!hadVote)callout('Trial','play');
 hadVote=!!v.vote
}

function playCard(i){
 const v=V;
 if(!v)return;
 const c=v.hand[i];
 if(pick&&pick.k==='trial'){
  if(c==='life'){toast('Life Cards cannot be discarded.');return}
  pick=false;selected=-1;send({t:'trial',i});return
 }
 if(!(v.turn===v.me&&v.winner===null)){toast('Wait for your turn.');return}
 if(c==='life'){toast('Life Cards trigger on their own.');return}
 selected=-1;
 if(c.startsWith('chip')){
  const same=v.hand.map((x,j)=>x===c?j:-1).filter(j=>j>=0);
  if(same.length<2){toast('Chips only work in pairs or threes.');return}
  pick={k:'steal',set:same.slice(0,same.length>=3?3:2)};render(V);return
 }
 if(c==='shoot2'){pick={k:'shoot',i};render(V);return}
 pick=false;send({t:'play',i})
}
function fx(s){
 const gp=screenOf(gun.position);
 if(s.hit){
  const f=$('flash');
  f.style.transition='none';f.style.opacity=s.saved?.35:.85;void f.offsetWidth;f.style.transition='opacity .7s';f.style.opacity=0;
  shakeT=performance.now()+(s.saved?250:450);sfx('bang');
  if(s.saved){burst(gp.x,gp.y,34,{color:'#ffd27a',speed:380,size:3,life:.9,g:300});callout('Saved','saved')}
  else{
   burst(gp.x,gp.y,46,{color:'#ff8a4d',speed:520,size:3,life:.8,g:420,shape:'streak'});
   burst(gp.x,gp.y,22,{color:'#ffe3a0',speed:260,size:2.4,life:.6,g:200});
   callout('Bang','bang');
   const st=$('stage');st.classList.remove('punch');void st.offsetWidth;st.classList.add('punch')
  }
 }else{
  kick=performance.now();sfx('click');
  burst(gp.x,gp.y,8,{color:'#cfcbc0',speed:120,size:2,life:.5,g:40});callout('Click','click')
 }
}
// Short spin-up shown when a new game is dealt
function dealIntro(){
 if(calm)return;
 const d=$('deal'),cv=$('dealcyl');
 drawCylinder(cv,1);
 d.classList.remove('hide','out');
 cv.style.animation='none';void cv.getBoundingClientRect();cv.style.animation='';
 for(let k=0;k<6;k++)setTimeout(()=>sfx('click'),200+k*190);
 setTimeout(()=>d.classList.add('out'),1500);
 setTimeout(()=>d.classList.add('hide'),1950)
}
// Pixel-art cylinder for the lobby backdrop and the deal intro. n chambers are loaded.
function drawCylinder(cv,n){
 const S=128,c=cv.getContext('2d');
 cv.width=S;cv.height=S;
 const disc=(cx,cy,r,col,dither)=>{
  c.fillStyle=col;
  for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){
   const dx=x+.5-cx,dy=y+.5-cy;
   if(dx*dx+dy*dy<=r*r&&(!dither||(x+y)%2===0))c.fillRect(x,y,1,1)
  }
 };
 disc(64,64,62,'#6b5f45');disc(64,64,60,'#2b2620');disc(46,46,44,'#3a342a',true);
 for(let k=0;k<6;k++){const a=(30+60*k)*Math.PI/180;disc(64+Math.cos(a)*62,64+Math.sin(a)*62,9,'#0a0908')}
 for(let k=0;k<6;k++){
  const a=(-90+60*k)*Math.PI/180,x=64+Math.cos(a)*38,y=64+Math.sin(a)*38;
  disc(x,y,15,'#6b5f45');disc(x,y,13,'#050404');
  if(k<n){disc(x,y,11,'#d8a31a');disc(x,y,8,'#a87a10');disc(x,y,3,'#4a3408')}
 }
 disc(64,64,14,'#6b5f45');disc(64,64,11,'#2b2620');disc(64,64,4,'#0a0908')
}
// Large preview of the hovered or selected card, shown at full art quality
function showPreview(){
 const i=hovered>=0?hovered:selected,id=V&&i>=0?V.hand[i]:null;
 if(id===prevId)return;
 prevId=id;
 const pv=$('preview');
 if(!id){pv.classList.add('hide');return}
 const im=$('pimg'),box=$('pbox');
 im.style.display='';box.classList.remove('art');box.style.background='';
 $('pname').textContent=NAMES[id];$('pdesc').textContent=INFO[id];
 pv.classList.add('hide');
 im.onload=()=>{box.classList.add('art');pv.classList.remove('hide')};
 im.onerror=()=>{im.style.display='none';box.style.background=cardColor[id];pv.classList.remove('hide')};
 im.src=ASSETS.cards+id+'.png'
}
function uiFrame(now){
 lbls.forEach(l=>{
  const q=l.v.clone().project(cam);
  // keep off-screen seats reachable by pinning their tag to the screen edge
  const half=l.d.offsetWidth/2+6,ny=Math.max(-.6,Math.min(.9,q.y));
  l.d.style.left=Math.max(half,Math.min(rw-half,(q.x*.5+.5)*rw))+'px';l.d.style.top=(-ny*.5+.5)*rh+'px';l.d.style.display=q.z<1?'block':'none'
 });
 showPreview();
 if(toastUntil&&now>toastUntil){toastUntil=0;$('toast').textContent=''}
}
function frame(now){requestAnimationFrame(frame);sceneFrame(now);uiFrame(now);pxStep(now)}

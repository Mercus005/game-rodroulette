// DOM rendering and input. V is the latest view from the engine.
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const store={
 get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},
 set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}
};
// pick is a pending choice: {k:'shoot'|'steal'|'name'|'trial', ...}
let V=null,pick=false,seen=null,lastShot=null,shotQ=[],gidSeen=null,wasMine=false,toastUntil=0,lbls=[],prevId=null;
let muted=store.get('rodr-muted')==='1';

const sfx=n=>{
 const u=ASSETS.sfx[n];
 if(!u||muted)return;
 const a=new Audio(u);a.volume=.7;a.play().catch(()=>{})
};
function toast(t){$('toast').textContent=t;toastUntil=performance.now()+2400}
function msg(t){if($('game').classList.contains('hide'))$('msg').textContent=t;else toast(t)}
const showGame=()=>{$('lobby').classList.add('hide');$('bg').classList.add('hide');$('game').classList.remove('hide')};
const lock=b=>{$('host').disabled=b;$('join').disabled=b};
const nameVal=()=>{const n=($('nm').value.trim()||'Player').slice(0,15);store.set('rodr-name',n);return n};

function showLobby(names,you){
 $('entry').classList.add('hide');$('room').classList.remove('hide');
 $('roomcode').replaceChildren(...[...roomCode].map(c=>el('span',null,c)));
 $('roster').replaceChildren(...names.map((n,i)=>{
  const li=el('li'),tags=el('span','tags');
  if(i===0)tags.append(el('span','tag','host'));
  if(i===you)tags.append(el('span','tag','you'));
  li.append(el('span','pname',n),el('span','dots'),tags);
  return li
 }));
 $('hostctl').classList.toggle('hide',!isHost);
 $('waiting').classList.toggle('hide',isHost);
 $('start').disabled=names.length<2;
 $('cyl').style.setProperty('--a',names.length*60+'deg');
 [...$('cyl').querySelectorAll('.bul')].forEach((b,k)=>b.classList.toggle('on',k<names.length));
 $('msg').textContent=''
}
const inviteUrl=()=>location.origin+location.pathname+'?room='+roomCode;
// Mini cylinder for Last Inspect. The chamber at the top fires next.
function chamberSvg(peek){
 const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg');
 s.setAttribute('viewBox','0 0 48 48');s.setAttribute('width','46');s.setAttribute('height','46');
 const add=(n,a)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);s.append(e)};
 add('circle',{cx:24,cy:24,r:23,fill:'#3b2c18',stroke:'#8a6a2c','stroke-width':2});
 peek.forEach((x,i)=>{const a=(-90+i*60)*Math.PI/180;add('circle',{cx:24+Math.cos(a)*14,cy:24+Math.sin(a)*14,r:6,fill:x?'#d2a94f':'#0b0605',stroke:'#8a6a2c','stroke-width':1.5})});
 add('path',{d:'M24 1 L20.5 6.5 L27.5 6.5Z',fill:'#d2a94f'});
 return s
}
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

function resetScene(v){
 gidSeen=v.gid;
 [PILES.up,PILES.down].forEach(q=>{q.list.forEach(m=>S.remove(m));q.list=[]});
 tweens=[];seen=null;lastShot=null;shotQ=[];ganim=null;handKey='';pick=false;
 gun.position.copy(HOME);gun.rotation.x=0;pin.visible=true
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
 $('turn').textContent=over?'Game over':mine?'Your turn':'Waiting for '+v.players[v.turn].name;
 $('deck').textContent='Draw pile '+v.deck;
 $('role').textContent=v.mode==='roles'?'You are a '+v.role+(v.mates.length?'. Fellow Fixers: '+v.mates.join(', '):'')+'.':'';
 $('banner').textContent=over?v.winText:(v.players[v.me].alive?'':'You are out. Watch the table.');
 $('peek').replaceChildren(...(v.peek?[chamberSvg(v.peek),el('span',null,'Last Inspect')]:[]));
 $('status').classList.toggle('wait',!mine);
 document.title=(mine?'Your turn - ':'')+'Ride or Die Roulette'
}
function renderLog(v){
 const box=$('log');
 box.replaceChildren(...v.log.map(t=>el('div',t.startsWith('BANG')?'bang':/^It is /.test(t)?'turn':null,t)));
 box.scrollTop=box.scrollHeight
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
function renderLabels(v,voting){
 const tgt=pick&&(pick.k==='shoot'||pick.k==='steal');
 $('labels').replaceChildren();lbls=[];
 v.players.forEach((p,i)=>{
  if(i===v.me)return;
  const can=p.alive&&(tgt||voting);
  const d=el('div','lbl'+(p.alive?'':' dead')+(i===v.turn&&v.winner===null?' turn':'')+(can?' pick':''));
  d.style.setProperty('--r',((i*37)%5-2)*.7+'deg');
  const votes=v.vote?Object.values(v.vote.votes).filter(t=>t===i).length:0;
  const info=p.alive?p.n+(p.n===1?' card':' cards'):(p.role||'out');
  d.append(el('b',null,p.name),el('small',null,[info,p.imm?'immune':'',votes?votes+(votes===1?' vote':' votes'):''].filter(Boolean).join(', ')));
  if(can){d.tabIndex=0;d.onclick=()=>pickTarget(v,i,voting)}
  $('labels').append(d);
  const{x,z}=seatPos(i,v);
  lbls.push({d,v:new THREE.Vector3(x*6.3,p.alive?2.6:1,z*6.3)})
 })
}
function syncEvents(v,mine){
 const top=v.plays.length?v.plays[v.plays.length-1].k:0;
 if(seen===null)seen=top;
 v.plays.filter(p=>p.k>seen).forEach(p=>{flight(p.by,p.c,v);sfx('play')});
 seen=Math.max(seen,top);
 const lk=v.shots.length?v.shots[v.shots.length-1].k:0;
 if(lastShot===null)lastShot=lk;
 else if(lk>lastShot){v.shots.filter(q=>q.k>lastShot).forEach(q=>shotQ.push(q));lastShot=lk}
 if(mine&&!wasMine)sfx('turn');
 wasMine=mine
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
function fx(hit){
 if(hit){
  const f=$('flash');
  f.style.transition='none';f.style.opacity=.85;void f.offsetWidth;f.style.transition='opacity .7s';f.style.opacity=0;
  shakeT=performance.now()+450;sfx('bang')
 }else{kick=performance.now();sfx('click')}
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
  // keep off-screen seats reachable by pinning their label to the screen edge
  const half=l.d.offsetWidth/2+6,ny=Math.max(-.6,Math.min(.9,q.y));
  l.d.style.left=Math.max(half,Math.min(rw-half,(q.x*.5+.5)*rw))+'px';l.d.style.top=(-ny*.5+.5)*rh+'px';l.d.style.display=q.z<1?'block':'none'
 });
 showPreview();
 if(toastUntil&&now>toastUntil){toastUntil=0;$('toast').textContent=''}
}
function frame(now){requestAnimationFrame(frame);sceneFrame(now);uiFrame(now)}

// Event wiring and startup.
const MODE_INFO={ffa:'The last player alive wins.',roles:'Gamblers hunt the Fixers, who rig the gun. Needs 3 or more players.'};
$('nm').value=store.get('rodr-name')||'';
const roomParam=new URLSearchParams(location.search).get('room');
if(roomParam)$('code').value=roomParam.toUpperCase().slice(0,4);
buildRules();buildPeek();pxInit();
const dc=$('cyl').cloneNode(true);dc.removeAttribute('id');dc.removeAttribute('style');$('dealcyl').append(dc);
const segBtns=[...document.querySelectorAll('#seg button')];
const setMode=m=>{
 $('mode').value=m;$('modeinfo').textContent=MODE_INFO[m];
 segBtns.forEach(b=>{const on=b.dataset.mode===m;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})
};
segBtns.forEach(b=>{b.onclick=()=>setMode(b.dataset.mode)});
setMode('ffa');
$('host').onclick=hostGame;
$('join').onclick=joinGame;
$('code').addEventListener('keydown',e=>{if(e.key==='Enter')joinGame()});
$('copy').onclick=()=>copyText(inviteUrl(),$('copy'));
$('copycode').onclick=()=>copyText(roomCode,$('copycode'));
$('roomcode').onclick=()=>copyText(roomCode,$('copycode'));
$('start').onclick=startGame;
$('pull').onclick=()=>{pick=false;send({t:'pull'})};
$('trial').onclick=()=>{pick={k:'trial'};render(V)};
$('again').onclick=rematch;
const syncMute=()=>{$('mute').textContent=muted?'Sound off':'Sound on'};
$('mute').onclick=()=>{muted=!muted;store.set('rodr-muted',muted?'1':'0');syncMute()};
syncMute();
$('leave').onclick=()=>{if(confirm('Leave the table?')){sess.del('rodr-room');location.reload()}};
const showRules=open=>$('rules').classList.toggle('hide',!open);
$('rulesbtn').onclick=()=>showRules(true);
$('rclose').onclick=()=>showRules(false);
$('rules').onclick=e=>{if(e.target===$('rules'))showRules(false)};
addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 if(!$('rules').classList.contains('hide'))showRules(false);
 else if(pick){pick=false;render(V)}
});
const cv=$('c');
cv.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse')return;
 hovered=cardAt(e);
 const r=cv.getBoundingClientRect();
 ptr.x=(e.clientX-r.left)/r.width*2-1;ptr.y=-((e.clientY-r.top)/r.height*2-1);ptr.on=true
});
cv.addEventListener('pointerleave',()=>{hovered=-1;ptr.x=0;ptr.y=0;ptr.on=false});
cv.addEventListener('pointerdown',e=>{
 const i=cardAt(e);
 if(i<0){selected=-1;return}
 if(e.pointerType!=='mouse'&&selected!==i){selected=i;return}
 playCard(i)
});
// Reloaded mid-game: reclaim the seat automatically
const savedRoom=sess.get('rodr-room');
if(savedRoom&&$('nm').value){$('code').value=savedRoom;joinGame()}
requestAnimationFrame(frame);

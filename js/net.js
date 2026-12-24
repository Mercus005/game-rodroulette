// PeerJS networking. The host runs the engine and sends each player a filtered view.
let peer=null,game=null,lobby=[],tokens=[],conns=[],isHost=false,conn=null,roomCode='';
let joinedOnce=false,retryT=null,retryUntil=0,lastLink=0;
const AWAY_MS=60000;
const newCode=()=>Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[rnd(24)]).join('');
const uniqueName=n=>{let r=n,k=2;while(lobby.includes(r))r=n+' '+k++;return r};
// A per-tab id that lets a player take their seat back after a dropped connection or reload
function myToken(){
 let t=sess.get('rodr-token');
 if(!t){t=Math.random().toString(36).slice(2)+Date.now().toString(36);sess.set('rodr-token',t)}
 return t
}

function sendAll(){
 conns.forEach((c,i)=>{if(c.open)c.send({t:'view',v:view(game,i+1)})});
 render(view(game,0))
}
function send(a){
 if(isHost){const e=act(game,0,a);if(e)msg(e);else sendAll()}
 else if(conn&&conn.open)conn.send({t:'act',a})
 else msg('Not connected. Reconnecting...')
}
function lobbySync(){
 conns.forEach((c,i)=>{c.pid=i+1;if(c.open)c.send({t:'lobby',names:lobby,you:i+1})});
 showLobby(lobby,0)
}
function startGame(){
 const m=$('mode').value;
 if(lobby.length<(m==='roles'?3:2)){msg('Hidden Roles needs at least 3 players.');return}
 game=newGame(lobby,m);sendAll()
}
function rematch(){
 const keep=conns.map((c,i)=>({c,i:i+1})).filter(x=>x.c.open);
 const names=[lobby[0],...keep.map(x=>lobby[x.i])],tk=[tokens[0],...keep.map(x=>tokens[x.i])];
 if(names.length<2){msg('Waiting for players.');return}
 game.players.forEach(p=>clearTimeout(p.timer));
 conns=keep.map(x=>x.c);conns.forEach((c,i)=>{c.pid=i+1});lobby=names;tokens=tk;
 const m=game.mode;
 game=newGame(lobby,m==='roles'&&lobby.length<3?'ffa':m);sendAll()
}
function rebind(c,pid){
 const old=conns[pid-1];
 if(old&&old!==c){old.pid=undefined;try{old.close()}catch(e){}}
 conns[pid-1]=c;c.pid=pid
}
function onJoin(c,m){
 const token=String(m.token||'');
 const seat=token?tokens.indexOf(token):-1;
 if(seat>0){
  rebind(c,seat);
  if(!game){lobbySync();return}
  const p=game.players[seat];
  p.away=false;clearTimeout(p.timer);
  say(game,p.name+' is back at the table.');
  sendAll();return
 }
 if(game){c.send({t:'err',e:'That game has already started.',fatal:true});return}
 if(lobby.length>=MAX_SEATS){c.send({t:'err',e:'The table is full.',fatal:true});return}
 conns.push(c);lobby.push(uniqueName(String(m.name).trim().slice(0,15)||'Player'));tokens.push(token);lobbySync()
}
function dropPlayer(pid){
 const p=game&&game.players[pid];
 if(!p||!p.away||!p.alive||game.winner!==null)return;
 say(game,p.name+' left the table.');
 kill(game,p);
 if(game.vote){delete game.vote.votes[pid];if(Object.keys(game.vote.votes).length>=aliveN(game))resolveVote(game)}
 if(game.winner===null&&!game.players[game.turn].alive)advance(game);
 sendAll()
}
function onLeave(c){
 const pid=c.pid;
 if(pid===undefined||conns[pid-1]!==c)return;
 if(!game){conns.splice(pid-1,1);lobby.splice(pid,1);tokens.splice(pid,1);lobbySync();return}
 const p=game.players[pid];
 if(!p.alive||game.winner!==null)return;
 p.away=true;
 say(game,p.name+' lost connection.');
 p.timer=setTimeout(()=>dropPlayer(pid),AWAY_MS);
 sendAll()
}
function hostGame(){
 lock(true);
 roomCode=newCode();
 peer=new Peer('rodr-'+roomCode);
 peer.on('error',e=>{lock(false);msg(e.type==='unavailable-id'?'That room code is taken. Try again.':'Connection error: '+e.type)});
 peer.on('disconnected',()=>{if(!peer.destroyed)peer.reconnect()});
 peer.on('open',()=>{isHost=true;lobby=[nameVal()];tokens=[myToken()];showLobby(lobby,0)});
 peer.on('connection',c=>{
  c.on('data',m=>{
   if(m.t==='join'&&c.pid===undefined)onJoin(c,m);
   else if(m.t==='act'&&game&&c.pid!==undefined&&conns[c.pid-1]===c){
    const e=act(game,c.pid,m.a);
    if(e)c.send({t:'err',e});else sendAll()
   }
  });
  c.on('close',()=>onLeave(c))
 })
}

function stopRetry(){clearInterval(retryT);retryT=null;retryUntil=0}
function onData(m){
 if(m.t==='err'){
  msg(m.e);
  if(m.fatal){sess.del('rodr-room');lock(false);stopRetry()}
  return
 }
 joinedOnce=true;stopRetry();sess.set('rodr-room',roomCode);
 if(m.t==='lobby')showLobby(m.names,m.you);
 else if(m.t==='view'){showGame();render(m.v)}
}
function link(){
 lastLink=Date.now();
 const c=peer.connect('rodr-'+roomCode,{reliable:true});
 conn=c;
 c.on('open',()=>c.send({t:'join',name:nameVal(),token:myToken()}));
 c.on('data',onData);
 c.on('close',()=>{if(conn===c)lost()});
 c.on('error',()=>{if(conn===c)lost()})
}
function startPeer(){
 peer=new Peer();
 peer.on('error',e=>{
  if(retryT)return;
  if(!joinedOnce)sess.del('rodr-room');
  lock(false);
  msg(e.type==='peer-unavailable'?'No table found with that code.':'Connection error: '+e.type)
 });
 peer.on('disconnected',()=>{if(!peer.destroyed)peer.reconnect()});
 peer.on('open',link)
}
// After a drop, keep trying to reclaim the seat for a minute
function lost(){
 if(!joinedOnce){lock(false);msg('Could not reach the table.');return}
 if(retryT)return;
 retryUntil=Date.now()+AWAY_MS;
 msg('Connection lost. Reconnecting...');
 retryT=setInterval(()=>{
  if(Date.now()>retryUntil){stopRetry();msg('Could not reconnect. Reload the page to try again.');return}
  if(peer.destroyed){startPeer();return}
  if(peer.disconnected){peer.reconnect();return}
  if(peer.open&&(!conn||!conn.open)&&Date.now()-lastLink>6000)link()
 },2500)
}
function joinGame(){
 const code=$('code').value.trim().toUpperCase();
 if(code.length!==4){msg('Enter the 4-letter room code.');return}
 lock(true);roomCode=code;joinedOnce=false;
 startPeer()
}

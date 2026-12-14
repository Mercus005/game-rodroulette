// PeerJS networking. The host runs the engine and sends each player a filtered view.
let peer=null,game=null,lobby=[],conns=[],isHost=false,conn=null,roomCode='';
const newCode=()=>Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[rnd(24)]).join('');
const uniqueName=n=>{let r=n,k=2;while(lobby.includes(r))r=n+' '+k++;return r};

function sendAll(){
 conns.forEach((c,i)=>{if(c.open)c.send({t:'view',v:view(game,i+1)})});
 render(view(game,0))
}
function send(a){
 if(isHost){const e=act(game,0,a);if(e)msg(e);else sendAll()}
 else conn.send({t:'act',a})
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
 const keep=conns.filter(c=>c.open),names=[lobby[0],...keep.map(c=>lobby[c.pid])];
 if(names.length<2){msg('Waiting for players.');return}
 conns=keep;keep.forEach((c,i)=>{c.pid=i+1});lobby=names;
 const m=game.mode;
 game=newGame(lobby,m==='roles'&&lobby.length<3?'ffa':m);sendAll()
}
function onJoin(c,m){
 if(game){c.send({t:'err',e:'That game has already started.'});return}
 if(lobby.length>=8){c.send({t:'err',e:'The table is full.'});return}
 conns.push(c);lobby.push(uniqueName(String(m.name).trim().slice(0,15)||'Player'));lobbySync()
}
function onLeave(c){
 if(c.pid===undefined)return;
 if(!game){conns.splice(conns.indexOf(c),1);lobby.splice(c.pid,1);lobbySync();return}
 const p=game.players[c.pid];
 if(!p.alive||game.winner!==null)return;
 say(game,p.name+' left the table.');
 kill(game,p);
 if(game.vote){delete game.vote.votes[c.pid];if(Object.keys(game.vote.votes).length>=aliveN(game))resolveVote(game)}
 if(game.winner===null&&!game.players[game.turn].alive)advance(game);
 sendAll()
}
function hostGame(){
 lock(true);
 roomCode=newCode();
 peer=new Peer('rodr-'+roomCode);
 peer.on('error',e=>{lock(false);msg(e.type==='unavailable-id'?'That room code is taken. Try again.':'Connection error: '+e.type)});
 peer.on('open',()=>{isHost=true;lobby=[nameVal()];showLobby(lobby,0)});
 peer.on('connection',c=>{
  c.on('data',m=>{
   if(m.t==='join'&&c.pid===undefined)onJoin(c,m);
   else if(m.t==='act'&&game&&c.pid!==undefined){
    const e=act(game,c.pid,m.a);
    if(e)c.send({t:'err',e});else sendAll()
   }
  });
  c.on('close',()=>onLeave(c))
 })
}
function joinGame(){
 const code=$('code').value.trim().toUpperCase();
 if(code.length!==4){msg('Enter the 4-letter room code.');return}
 lock(true);roomCode=code;
 peer=new Peer();
 peer.on('error',e=>{lock(false);msg(e.type==='peer-unavailable'?'No table found with that code.':'Connection error: '+e.type)});
 peer.on('open',()=>{
  conn=peer.connect('rodr-'+code,{reliable:true});
  conn.on('open',()=>conn.send({t:'join',name:nameVal()}));
  conn.on('data',m=>{
   if(m.t==='lobby')showLobby(m.names,m.you);
   else if(m.t==='view'){showGame();render(m.v)}
   else if(m.t==='err')msg(m.e)
  });
  conn.on('close',()=>{msg('The host closed the table.');setTimeout(()=>location.reload(),1500)})
 })
}

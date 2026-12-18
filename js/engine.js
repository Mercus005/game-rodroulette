// Game rules. Pure functions over a plain state object, so it runs anywhere.
const CH=6,MAXB=3,rnd=n=>Math.floor(Math.random()*n);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const NAMES={skip:'Skip',draw2:'Draw Two',shoot2:'Shoot Shoot',inspect:'Inspect',addb:'Add Bullet',respin:'Respin',nudge:'Nudge',blank:'Blank',rig:'Rig',chipR:'Red Chip',chipG:'Green Chip',chipY:'Gold Chip',life:'Life Card',ride:'Let it Ride'};
const INFO={
 skip:'End your turn without shooting or drawing.',
 draw2:'Draw two cards. You still take your shot.',
 shoot2:'Fire at another player instead of yourself and end your turn. If they survive, they draw two.',
 inspect:'Secretly look at the cylinder. What you saw can go stale.',
 addb:'Load a bullet into a random empty chamber. The gun never holds more than three.',
 respin:'Spin the cylinder to a random position.',
 nudge:'Secretly rotate the cylinder one or two chambers.',
 blank:'Does nothing. Play it face-down to bluff.',
 rig:'Move a bullet into the next chamber to fire. Only Fixers start with it.',
 life:'Survives one bang, then is spent. Cannot be played.',
 ride:'Your Life Cards go back in the deck, the bullets are reshuffled, and you pull the trigger three times. Survive and your side wins.'
};
['chipR','chipG','chipY'].forEach(k=>{INFO[k]='Play two matching chips to steal a random card. Play three to name a card and take it.'});
const COUNTS={skip:4,draw2:4,shoot2:4,inspect:4,addb:3,respin:3,nudge:3,blank:3,chipR:4,chipG:4,chipY:4};
const GUNCARDS=['inspect','addb','respin','nudge','blank','rig'];
const count=g=>g.slots.reduce((a,b)=>a+b,0);
const target=g=>Math.min(MAXB,1+Math.floor(3*g.dead/g.start));
const say=(g,t)=>{g.log.push(t);g.logN++;if(g.log.length>40)g.log.shift()};
const insert=(g,c)=>g.deck.splice(rnd(g.deck.length+1),0,c);
const empties=g=>g.slots.map((v,i)=>v?-1:i).filter(i=>i>=0);
const FD=['lays a card face-down by the revolver.','slides a card face-down across the felt.','sets down a hidden card beside the gun.','places a card face-down. Nobody knows what it does.'];
const CLICKS=['Click.','Click. Nothing.','Empty chamber.','Click. Lucky.'];
const addPlay=(g,by,c)=>{g.plays.push({k:++g.pk,by,c});if(g.plays.length>8)g.plays.shift()};

function draw(g,p){
 if(!g.deck.length){const keep=[];for(const c of g.discard)(c==='life'?keep:g.deck).push(c);g.discard=keep;shuffle(g.deck)}
 if(g.deck.length)p.hand.push(g.deck.pop())
}
function topUp(g){
 while(count(g)<target(g)){const e=empties(g);if(!e.length)break;g.slots[e[rnd(e.length)]]=1}
}
function newGame(names,mode){
 const deck=[];
 for(const k in COUNTS)for(let i=0;i<COUNTS[k];i++)deck.push(k);
 deck.push('ride');shuffle(deck);
 const g={mode:mode||'ffa',step:0,lastTrial:-99,fresh:true,vote:null,winText:null,players:names.map((n,i)=>({id:i,name:n,alive:true,hand:['life'],peek:null,role:null,immune:-1})),deck,discard:[],slots:Array(CH).fill(0),ptr:rnd(CH),turn:0,dead:0,start:names.length,pulls:0,pk:0,plays:[],shot:null,shots:[],gid:Math.random(),logN:0,winner:null,log:[]};
 g.slots[rnd(CH)]=1;
 if(g.mode==='roles'){const nf=Math.max(1,Math.floor(names.length/4));shuffle(g.players.slice()).slice(0,nf).forEach(q=>{q.role='Fixer';q.hand.push('rig','rig')});g.players.forEach(q=>{if(!q.role)q.role='Gambler'})}
 g.players.forEach(p=>{for(let i=0;i<3;i++)draw(g,p)});
 say(g,'The Dealer loads one bullet and spins the cylinder.');
 say(g,g.players[0].name+' goes first.');
 return g
}
function kill(g,p){
 p.alive=false;g.dead++;p.peek=null;
 for(const c of p.hand){if(c==='ride')insert(g,c);else g.discard.push(c)}
 p.hand=[];
 if(g.mode==='roles')say(g,p.name+' was a '+p.role+'.');
 check(g)
}
function fire(g,v){
 const hit=g.slots[g.ptr];
 g.slots[g.ptr]=0;g.ptr=(g.ptr+1)%CH;g.pulls++;
 g.players.forEach(q=>{if(q.peek){q.peek.slots[q.peek.ptr]=0;q.peek.ptr=(q.peek.ptr+1)%CH}});
 g.shot={k:g.pulls,who:v.id,hit:!!hit};g.shots.push(g.shot);if(g.shots.length>8)g.shots.shift();
 if(!hit){say(g,v.name+' pulls the trigger. '+CLICKS[rnd(CLICKS.length)]);return true}
 const i=v.hand.indexOf('life');
 let saved=false;
 if(i>=0){v.hand.splice(i,1);g.discard.push('life');saved=true;say(g,'BANG! '+v.name+' burns a Life Card and survives.')}
 else{say(g,'BANG! '+v.name+' is dead.');kill(g,v)}
 g.shot.saved=saved;
 topUp(g);
 return saved
}
function advance(g){
 if(g.winner!==null)return;
 g.step++;g.fresh=true;
 const n=g.players.length;
 do g.turn=(g.turn+1)%n;while(!g.players[g.turn].alive);
 say(g,"It is "+g.players[g.turn].name+"'s turn.")
}
function ride(g,p){
 const lives=p.hand.filter(c=>c==='life');
 p.hand=p.hand.filter(c=>c!=='life');
 lives.forEach(c=>insert(g,c));
 const n=count(g);
 g.slots.fill(0);
 shuffle([0,1,2,3,4,5]).slice(0,n).forEach(i=>g.slots[i]=1);
 g.ptr=rnd(CH);
 say(g,p.name+' lets it ride. Their Life Cards go back in the deck and the Dealer reshuffles the bullets.');
 for(let i=0;i<3&&p.alive;i++)fire(g,p);
 if(p.alive){if(g.mode==='roles')end(g,'The '+p.role+'s win. '+p.name+' survived Let it Ride.',-1);else end(g,p.name+' survives all three and wins the game.',p.id)}
 else insert(g,'ride')
}
const aliveN=g=>g.players.filter(p=>p.alive).length;
function end(g,text,id){g.winner=id;g.winText=text;say(g,text)}
function check(g){
 if(g.winner!==null)return;
 const al=g.players.filter(p=>p.alive);
 if(g.mode==='roles'){
  const f=al.filter(p=>p.role==='Fixer').length;
  if(!f)end(g,'The Gamblers win. Every Fixer is dead.',-1);
  else if(f>=al.length-f)end(g,'The Fixers win. They have taken the table.',-1)
 }else if(al.length===1)end(g,al[0].name+' is the last one standing.',al[0].id)
}
function resolveVote(g){
 const al=aliveN(g),tally={};
 for(const k in g.vote.votes){const t=g.vote.votes[k];if(+k!==t)tally[t]=(tally[t]||0)+1}
 g.vote=null;
 const top=Object.keys(tally).find(k=>tally[k]>al/2);
 if(top===undefined){say(g,'The vote fails. Nobody is accused.');return}
 const t=g.players[+top];
 if(t.immune>g.step){say(g,t.name+' is immune to Trials.');return}
 say(g,t.name+' is put on trial and must pull the trigger.');
 if(fire(g,t)&&t.alive){draw(g,t);draw(g,t);t.immune=g.step+al;say(g,t.name+' survives and draws two.')}
 if(g.winner===null&&!g.players[g.turn].alive)advance(g)
}
function act(g,id,a){
 if(!a||typeof a!=='object')return 'Bad action.';
 const p=g.players[id];
 if(g.winner!==null)return 'The game is over.';
 if(a.t==='vote'){
  if(!g.vote||!p||!p.alive)return 'No vote is open.';
  if(g.vote.votes[id]!==undefined)return 'You already voted.';
  const t=g.players[a.to];
  if(!t||!t.alive)return 'Pick a living player.';
  g.vote.votes[id]=a.to;
  say(g,p.name+(a.to===id?' abstains.':' votes for '+t.name+'.'));
  if(Object.keys(g.vote.votes).length>=aliveN(g))resolveVote(g);
  return null
 }
 if(g.vote)return 'A vote is in progress.';
 if(!p||!p.alive||g.turn!==id)return 'Not your turn.';
 if(a.t==='trial'){
  if(g.mode!=='roles')return 'Trials only exist in Hidden Roles.';
  if(!g.fresh)return 'Trials can only be called at the start of your turn.';
  if(g.step-g.lastTrial<aliveN(g))return 'A Trial was already called this orbit.';
  const c=p.hand[a.i];
  if(!c||c==='life')return 'Pick a card to discard.';
  p.hand.splice(a.i,1);
  if(c==='ride')insert(g,c);else g.discard.push(c);
  g.fresh=false;g.lastTrial=g.step;g.vote={by:id,votes:{}};
  say(g,p.name+' calls a Trial and discards a card.');
  return null
 }
 if(a.t==='steal'){
  if(!Array.isArray(a.idx)||!a.idx.every(Number.isInteger))return 'Bad action.';
  const idx=[...new Set(a.idx)].sort((x,y)=>y-x);
  if(idx.length<2||idx.length>3)return 'Use two or three matching chips.';
  const cs=idx.map(i=>p.hand[i]);
  if(cs.some(c=>!c||!c.startsWith('chip')||c!==cs[0]))return 'Those chips do not match.';
  const t=g.players[a.to];
  if(!t||!t.alive||t===p)return 'Pick another living player.';
  g.fresh=false;
  idx.forEach(i=>{g.discard.push(p.hand.splice(i,1)[0])});
  addPlay(g,id,cs[0]);
  if(idx.length===2){
   say(g,p.name+' plays a pair of chips against '+t.name+'.');
   if(t.hand.length){p.hand.push(t.hand.splice(rnd(t.hand.length),1)[0]);say(g,p.name+' steals a card from '+t.name+'.')}
   else say(g,t.name+' has no cards.')
  }else{
   const k=a.name,j=t.hand.indexOf(k);
   say(g,p.name+' plays three chips and names '+(Object.prototype.hasOwnProperty.call(NAMES,k)?NAMES[k]:'a card')+' against '+t.name+'.');
   if(k&&j>=0){p.hand.push(t.hand.splice(j,1)[0]);say(g,t.name+' had it. The card is stolen.')}
   else say(g,t.name+' does not have it.')
  }
  return null
 }
 if(a.t==='pull'){
  if(fire(g,p))draw(g,p);
  advance(g);
  return null
 }
 if(a.t!=='play')return 'Unknown action.';
 const c=p.hand[a.i];
 if(!c||c==='life')return 'That card cannot be played.';
 if(c.startsWith('chip'))return 'Chips only work in pairs or threes.';
 let t=null;
 if(c==='shoot2'){t=g.players[a.to];if(!t||!t.alive||t===p)return 'Pick another living player.'}
 g.fresh=false;p.hand.splice(a.i,1);
 if(c!=='ride')g.discard.push(c);
 addPlay(g,id,GUNCARDS.includes(c)?null:c);
 if(GUNCARDS.includes(c))say(g,p.name+' '+FD[rnd(FD.length)]);
 else if(c!=='ride')say(g,p.name+' plays '+NAMES[c]+'.');
 if(c==='draw2'){draw(g,p);draw(g,p)}
 else if(c==='skip')advance(g);
 else if(c==='shoot2'){say(g,p.name+' aims at '+t.name+'.');if(fire(g,t)&&t.alive){draw(g,t);draw(g,t)}advance(g)}
 else if(c==='inspect')p.peek={slots:g.slots.slice(),ptr:g.ptr};
 else if(c==='addb'){const e=empties(g);if(count(g)<MAXB&&e.length)g.slots[e[rnd(e.length)]]=1}
 else if(c==='respin')g.ptr=rnd(CH);
 else if(c==='nudge')g.ptr=(g.ptr+1+rnd(2))%CH;
 else if(c==='rig'){const b=g.slots.map((v,i)=>v?i:-1).filter(i=>i>=0);if(b.length&&!g.slots[g.ptr]){g.slots[b[rnd(b.length)]]=0;g.slots[g.ptr]=1}}
 else if(c==='ride'){ride(g,p);advance(g)}
 return null
}
// Per-player snapshot. Other hands and the bullets never leave this function.
function view(g,id){
 const p=g.players[id];
 return{me:id,turn:g.turn,winner:g.winner,winText:g.winText,mode:g.mode,role:p.role,mates:p.role==='Fixer'?g.players.filter(q=>q.role==='Fixer'&&q!==p).map(q=>q.name):[],vote:g.vote?{by:g.vote.by,votes:g.vote.votes}:null,canTrial:g.mode==='roles'&&g.fresh&&g.turn===id&&p.alive&&!g.vote&&g.winner===null&&g.step-g.lastTrial>=aliveN(g),deck:g.deck.length,pulls:g.pulls,shots:g.shots,gid:g.gid,plays:g.plays,players:g.players.map(q=>({name:q.name,alive:q.alive,n:q.hand.length,role:q.alive?null:q.role,imm:q.immune>g.step,away:!!q.away})),hand:p.hand,peek:p.peek?{slots:p.peek.slots.slice(),ptr:p.peek.ptr}:null,log:g.log,logN:g.logN}
}

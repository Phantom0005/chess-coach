import initAI from './aicoach.js';
import initMore from './more.js';
import {clocks} from './report.js';
import initAnalysis from './analysis.js';
import {teach,idea,problem} from './teach.js';
import {Chess} from 'chess.js';
import {initTheory} from './theory.js';
import {balance,walk,findGoal,trade,strengths,motifs,difficulty,mix} from './payoff.js';
const $=id=>document.getElementById(id);
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let games=store.get('games',{}), user=store.get('user','AbberantKage05'), busy=false, stop=false;
let DEPTH=store.get('depth',12);
const wanted=g=>{const k=$('kind').value;return g.kind==='import'||k==='all'||(k==='600'?String(g.tc||'').split('+')[0]==='600':g.kind===k)};
/* engine */
let worker, chain=Promise.resolve();
const SITE='https://phantom0005.github.io/chess-coach/';
const ENGINE='engine/stockfish-19-single.wasm';
const status=t=>{const e=$('eng');if(e)e.textContent=t};
// full Stockfish (99 MB) comes from the website; phones and failed downloads use the small built-in one
async function fullBytes(){
  if(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent))return null;
  const url=(location.protocol.startsWith('http')?'':SITE)+ENGINE;
  let cache; try{cache=await caches.open('engine-sf19')}catch{}
  try{
    let r=cache&&await cache.match(url);
    if(!r){
      status('Downloading the strong engine (99 MB, first time only)…');
      r=await fetch(url,{signal:AbortSignal.timeout(180000)});
      if(!r.ok)return null;
      if(cache)try{await cache.put(url,r.clone())}catch{}
    }
    const b=await r.arrayBuffer();
    return b.byteLength>5e7?b:null;
  }catch{return null}
}
// A page opened from disk can't share blob URLs with its worker, so the worker gets the engine bytes itself.
function spawn(code,bytes){
  return new Promise((res,rej)=>{
    const pre='let give;const got=new Promise(r=>give=r);addEventListener("message",e=>{if(e.data&&e.data.wasm){e.stopImmediatePropagation();give(e.data.wasm)}});self.fetch=async()=>new Response(await got,{headers:{"Content-Type":"application/wasm"}});\n';
    const w=new Worker(URL.createObjectURL(new Blob([pre,code],{type:'text/javascript'}))+'#sf.wasm');
    const fail=()=>{clearTimeout(t);w.terminate();rej(new Error('The chess engine did not start.'))};
    const t=setTimeout(fail,60000);
    w.onerror=fail;
    w.onmessage=e=>{if(String(e.data)==='readyok'){clearTimeout(t);res(w)}};
    w.postMessage({wasm:bytes},[bytes]);
    w.postMessage('uci');
    w.postMessage('setoption name MultiPV value 2');
    w.postMessage('isready');
  });
}
let starting;
function engineStart(){
  return starting||=(async()=>{
    const big=await fullBytes();
    if(big)try{status('Starting the strong engine…');worker=await spawn($('sfbig').textContent,big);status('Engine: full Stockfish 19');return}catch{}
    worker=await spawn($('sf').textContent,Uint8Array.from(atob(window.SF_WASM),c=>c.charCodeAt(0)).buffer);
    status('Engine: Stockfish 19 lite');
  })().catch(e=>{starting=null;throw e});
}
function evalFen(fen,depth=DEPTH){
  const run=()=>engineStart().then(()=>new Promise((res,rej)=>{
    const c=new Chess(fen);
    if(c.isCheckmate())return res({cp:-10000,mate:0,pv:[]});
    if(c.isDraw())return res({cp:0,pv:[]});
    let last={cp:0,pv:[]},last2;
    const t=setTimeout(()=>rej(new Error('The chess engine did not respond.')),60000);
    worker.onmessage=e=>{
      const s=String(e.data);
      const two=s.match(/ multipv 2 .*?score (cp|mate) (-?\d+)(?!.*bound)/);
      if(two){last2=two[1]==='cp'?+two[2]:+two[2]>0?10000:-10000;return}
      const m=s.match(/score (cp|mate) (-?\d+)(?!.*bound).* pv (.+)/);
      if(m){const n=+m[2];last={pv:m[3].split(' ')};
        if(m[1]==='cp')last.cp=n;else{last.mate=n;last.cp=n>0?10000-n:-10000-n}}
      if(s.startsWith('bestmove')){clearTimeout(t);res({...last,cp2:last2})}
    };
    worker.postMessage('position fen '+fen);worker.postMessage('go depth '+depth);
  }));
  const p=chain.then(run).then(r=>{if(typeof barCache!=='undefined')barCache.set(fen,r);return r});chain=p.catch(()=>{});return p;
}
const win=cp=>100/(1+Math.exp(-0.00368208*Math.max(-1500,Math.min(1500,cp))));
const uci=m=>m.from+m.to+(m.promotion||'');
function play(c,u){try{return c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}catch{return null}}
function line(fen,pv,n=5){const c=new Chess(fen),o=[];for(const u of pv.slice(0,n)){const m=play(c,u);if(!m)break;o.push(m.san)}return o}
const NAME={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'},VAL={p:1,n:3,b:3,r:5,q:9,k:0};
/* common opening lines; moves that follow one are tagged Book */
const BOOK=['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6','e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6','e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4','e4 e5 Nf3 d6 d4 exd4','e4 e5 Nc3 Nf6 f4 d5','e4 e5 Nc3 Nc6 Bc4 Nf6','e4 e5 Bc4 Nf6 d3 c6','e4 e5 f4 exf4 Nf3 g5','e4 e5 d4 exd4 Qxd4 Nc6',
'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5','e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6','e4 c5 Nc3 Nc6 g3 g6','e4 c5 c3 d5 exd5 Qxd5 d4 Nf6','e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7','e4 e6 d4 d5 e5 c5 c3 Nc6','e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5','e4 c6 d4 d5 e5 Bf5','e4 d5 exd5 Qxd5 Nc3 Qa5','e4 d6 d4 Nf6 Nc3 g6','e4 g6 d4 Bg7','e4 b6 d4 Bb7',
'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7','d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4','d4 d5 c4 dxc4 Nf3 Nf6 e3 e6','d4 d5 Bf4 Nf6 e3 c5 c3 Nc6','d4 d5 Nf3 Nf6 Bf4 e6 e3 c5','d4 Nf6 Bf4 g6 e3 Bg7','d4 Nf6 c4 g6 Nc3 Bg7 e4 d6','d4 Nf6 c4 e6 Nc3 Bb4','d4 Nf6 c4 e6 Nf3 b6','d4 f5 g3 Nf6 Bg2 e6','d4 e6 c4 f5','d4 b6 e4 Bb7',
'c4 e5 Nc3 Nf6','c4 Nf6 Nc3 g6','Nf3 d5 g3 Nf6 Bg2 c6','Nf3 Nf6 c4 g6','e4 b6 d4 e6'].map(x=>x+' ');
const TAGS={Brilliant:['!!','#27d3c3'],Book:['📖','#a98052'],Great:['!','#6fb4e8'],Best:['★','#7fc04f'],Excellent:['👍','#5c9e35'],Good:['✓','#9ab89a'],Inaccuracy:['?!','#f0c341'],Mistake:['?','#ef8f3a'],Miss:['✗','#ff7b72'],Blunder:['??','#ff4a4a']};
// a sacrifice: the move leaves a knight or better for the opponent to win, giving up clearly more than it took
function sacrifices(m){
  const c=new Chess(m.before),mv=play(c,uci(m)),took=VAL[mv.captured]||0;
  return c.moves({verbose:true}).some(r=>{
    if(!r.captured||VAL[r.captured]<3)return false;
    const d=new Chess(c.fen());d.move(r.san);
    const back=d.moves({verbose:true}).some(x=>x.to===r.to);
    return VAL[r.captured]-(back?VAL[r.piece]:0)-took>=2;
  });
}
function classify(hist,ev){
  let line='',prevLoss=0;
  return hist.map((m,i)=>{
    line+=m.san+' ';
    const b=ev[i],a=ev[i+1],isBest=b.pv[0]===uci(m);
    const loss=isBest?0:Math.max(0,win(b.cp)-(100-win(a.cp)));
    const lostMate=!isBest&&b.mate>0&&!(a.mate<=0&&a.mate!==undefined);
    let tag;
    if(BOOK.some(x=>x.startsWith(line)))tag='Book';
    else if(lostMate||(loss>=10&&prevLoss>=10&&win(b.cp)>=65&&100-win(a.cp)>=35))tag='Miss';
    else if(loss>=30)tag='Blunder';
    else if(loss>=20)tag='Mistake';
    else if(loss>=10)tag='Inaccuracy';
    else if(loss<2&&win(b.cp)<97&&100-win(a.cp)>=50&&sacrifices(m))tag='Brilliant';
    else if(isBest&&b.cp2!==undefined&&!m.captured&&win(b.cp)-win(b.cp2)>=15)tag='Great';
    else if(isBest)tag='Best';
    else tag=loss<2?'Excellent':'Good';
    prevLoss=loss;return tag;
  });
}
/* explanations: only state what the position and engine line show */
function explain(fen,playedU,before,after){
  const out=[], c=new Chess(fen), mine=play(c,playedU), afterFen=c.fen();
  const bc=new Chess(fen), best=before.pv[0]&&play(bc,before.pv[0]);
  if(before.mate>0) out.push(`You had a forced checkmate in ${before.mate}, starting with ${best?.san}.`);
  if(after.mate>0) out.push(`This lets your opponent force checkmate in ${after.mate}.`);
  const reply=after.pv[0]&&play(c,after.pv[0]);
  if(reply){
    if(reply.captured){
      const recap=c.moves({verbose:true}).some(m=>m.to===reply.to);
      if(!recap) out.push(`Your ${NAME[reply.captured]} on ${reply.to} can be taken for free with ${reply.san}.`);
      else if(VAL[reply.captured]>VAL[reply.piece]) out.push(`Your opponent can win material: ${reply.san} takes your ${NAME[reply.captured]} with a ${NAME[reply.piece]}.`);
      else out.push(`Your opponent's strongest reply is ${reply.san}, capturing your ${NAME[reply.captured]}.`);
    } else out.push(`Your opponent's strongest reply is ${reply.san}${reply.san.includes('+')?', which gives check':''}.`);
  }
  if(best){
    let why=`Better was ${best.san}`;
    if(best.san.includes('#'))why+=', which is checkmate';
    else if(best.captured)why+=`, taking the ${NAME[best.captured]} on ${best.to}`;
    else if(best.san.includes('+'))why+=', with check';
    else if(best.san.startsWith('O-'))why+=', castling your king to safety';
    out.push(why+'.');
    out.push('Best line: '+line(fen,before.pv,6).join(' '));
  }
  if(mine&&after.pv.length) out.push('After your move: '+[mine.san,...line(afterFen,after.pv,5)].join(' '));
  return out;
}
/* coach: plain-English note for one move, built only from the position and the engine lines */
const OPEN_LINE={Brilliant:'Brilliant! A real sacrifice that works.',Book:'A well-known opening move.',Great:'Great find! This was clearly the strongest choice.',Best:'Spot on, that is the engine\'s top move.',Excellent:'Excellent, nearly the best there was.',Good:'A solid move.',Inaccuracy:'Slightly off. There was something better.',Mistake:'Careful, this one gives ground.',Miss:'There was a bigger chance here and it slipped by.',Blunder:'Ouch. This one costs a lot.'};
function coachNote(m,tag,before,after){
  const c=new Chess(m.before),mv=play(c,uci(m)),side=mv.color==='w'?'White':'Black',other=mv.color==='w'?'Black':'White';
  const out=[OPEN_LINE[tag]],does=[];
  if(mv.san.startsWith('O-'))does.push('castles, which tucks the king away and brings a rook into play');
  else{
    if(mv.captured)does.push(`captures the ${NAME[mv.captured]} on ${mv.to}`);
    if('nb'.includes(mv.piece)&&'18'.includes(mv.from[1]))does.push(`develops the ${NAME[mv.piece]}`);
    if(['d4','e4','d5','e5'].includes(mv.to)&&!mv.captured)does.push('claims space in the centre');
    if(mv.promotion)does.push(`promotes to a ${NAME[mv.promotion]}`);
    const hit=c.board().flat().filter(p=>p&&p.color!==mv.color&&VAL[p.type]>VAL[mv.piece]&&c.attackers(p.square,mv.color).includes(mv.to));
    if(hit.length)does.push(`attacks the ${hit.map(p=>NAME[p.type]+' on '+p.square).join(' and the ')}${hit.length>1?' at the same time':''}`);
  }
  if(c.isCheckmate())return `${side} plays ${mv.san}. Checkmate! The king is attacked and has no way out. Game over.`;
  if(c.inCheck())does.push('gives check');
  out.push(does.length?`${side} ${does.join(', and ')}.`:`${side} moves the ${NAME[mv.piece]} from ${mv.from} to ${mv.to}.`);
  const bad=['Inaccuracy','Mistake','Miss','Blunder'].includes(tag);
  if(bad)out.push(...explain(m.before,uci(m),before,after).filter(x=>!x.startsWith('After your move')&&!x.startsWith('Best line')).map(x=>x.replace('Your opponent can',other+' can').replace('Your opponent\'s',other+'\'s').replace('Your opponent force',other+' force').replace('lets your opponent','lets '+other).replace('You had',side+' had').replace(/^Your /,side+'\'s ')));
  if(bad&&before.pv.length)out.push('The better line goes: '+line(m.before,before.pv,5).join(' ')+'.');
  const reply=line(c.fen(),after.pv,3);
  if(reply.length&&!bad)out.push(`Expect ${other} to think about ${reply[0]}${reply[1]?', and then '+reply[1]:''}.`);
  const w=(c.turn()==='w'?after.cp:-after.cp)/100,who=w>0?'White':'Black',x=Math.abs(w);
  out.push(x>90?`${who} now has a forced checkmate.`:x<.5?'The position is about even.':x<1.5?`${who} is a little better.`:x<3.5?`${who} is clearly better.`:`${who} is winning.`);
  return out.join(' ');
}
/* questions: answered from the position and the engine, matched by keywords */
const HELP='Hmm, I don\'t have a good answer for that one. I\'m a simple built-in helper, not a full AI, so I\'m best with things like "What were my mistakes?", "Why?", "What is the best move?" or "Go to move 18".';
const SMALL=[
  [/^(hi+|hey+|hello|yo+|sup|wsg|wassup|what'?s up|good (morning|afternoon|evening))\b[\s!.?]*(prof(essor)?|there|bro)?[\s!.?]*$/,['Hey there! Good to see you. What\'s on your mind?','Hello! Ready when you are.','Yo! How\'s it going?']],
  [/how (are|r) (you|u)|how'?s it going|how you doing|\bhbu\b/,['I\'m doing great, thanks for asking. How about you?']],
  [/^(i'?m |im )?(good|great|fine|ok|okay|alright|chilling|not bad)[\s!.]*$/,['Glad to hear it!','Nice.']],
  [/^(thanks|thank you|thx|ty|appreciate it)\b/,['Any time!','You\'re very welcome.']],
  [/who (are|r) (you|u)|your name|are you (real|an? ai|a bot)/,['I\'m the Professor, your chess coach. I\'m a simple program with built-in replies, not a real AI.']],
  [/joke|funny/,['Why did the chess player bring a ladder? To get to the next level.','I used to know a joke about en passant, but it passed me by.']],
  [/^(bye|goodbye|gn|good night|cya|see (ya|you))\b/,['See you next game!','Bye! Go win some.']],
  [/^(lol|lmao|haha+|bruh|wow|nice|cool)\b[\s!.?]*$/,['Ha! Right?','I know.']],
  [/i('?m| am)? ?(suck|bad|terrible|trash)/,['Everyone blunders, even grandmasters. We\'ll fix one mistake at a time.']]
];
function smallTalk(q){const hit=SMALL.find(([r])=>r.test(q.toLowerCase().trim()));return hit?hit[1][Math.floor(Math.random()*hit[1].length)]:null}
const evalText=(fen,r)=>{const w=(fen.split(' ')[1]==='w'?r.cp:-r.cp)/100,who=w>0?'White':'Black',x=Math.abs(w);return x>90?`${who} has a forced checkmate.`:x<.5?'The position is about even.':`${who} is ${x<1.5?'a little better':x<3.5?'clearly better':'winning'} (about ${x.toFixed(1)} pawns).`};
function loose(c){return c.board().flat().filter(p=>p&&p.type!=='k'&&c.isAttacked(p.square,p.color==='w'?'b':'w')&&!c.isAttacked(p.square,p.color)).map(p=>`the ${p.color==='w'?'white':'black'} ${NAME[p.type]} on ${p.square}`)}
async function answer(q,fen){
  const t=q.toLowerCase(),c=new Chess(fen),side=c.turn()==='w'?'White':'Black',other=c.turn()==='w'?'Black':'White';
  const tried=c.moves().find(san=>{const bare=san.replace(/[+#]/g,'').replace(/[.*?^$()|[\]\\]/g,'\\$&');return new RegExp('(^|[^a-z0-9])'+bare+'([^a-z0-9]|$)','i').test(q)&&(/what if|play|about|should|can i|is /.test(t)||q.trim().length<8)});
  if(tried){
    const m=c.move(tried),after=await evalFen(c.fen()),before=await evalFen(fen),loss=win(before.cp)-(100-win(after.cp)),reply=line(c.fen(),after.pv,4);
    const verdict=before.pv[0]===uci(m)?'That is the best move!':loss<5?'That is a good move.':loss<15?'It is playable, but there is better.':'I would not play that.';
    return `${m.san}: ${verdict}${reply.length?' The likely continuation is '+reply.join(' ')+'.':''} ${c.isCheckmate()?'It is checkmate.':evalText(c.fen(),after)}`;
  }
  if(c.isGameOver())return c.isCheckmate()?`This is checkmate. ${other} won.`:'This position is a draw.';
  if(/threat|opponent|their plan|they want/.test(t)){
    if(c.inCheck())return `${side} is in check right now, so that has to be dealt with first.`;
    const p=fen.split(' ');p[1]=p[1]==='w'?'b':'w';p[3]='-';const nf=p.join(' ');
    const r=await evalFen(nf),mv=r.pv[0]&&play(new Chess(nf),r.pv[0]);
    return mv?`If ${side} did nothing, ${other} would like to play ${mv.san}${mv.captured?', taking the '+NAME[mv.captured]+' on '+mv.to:''}. It is ${side} to move.`:'I do not see a clear threat.';
  }
  if(/hang|free|undefended|loose|attack/.test(t)){const l=loose(c);return l.length?`Attacked and not defended: ${l.join(', ')}.`:'No piece is both attacked and undefended right now.'}
  if(/who|winning|better\b|eval|score|advantage/.test(t)&&!/move/.test(t))return evalText(fen,await evalFen(fen));
  if(/why|best|should|move|hint|plan|idea|do i|do now|good/.test(t)){
    const r=await evalFen(fen),bc=new Chess(fen),m=play(bc,r.pv[0]),does=[];
    if(m.san.startsWith('O-'))does.push('gets the king to safety');
    if(m.captured)does.push(`wins or trades the ${NAME[m.captured]} on ${m.to}`);
    if('nb'.includes(m.piece)&&'18'.includes(m.from[1]))does.push('develops a piece');
    if(['d4','e4','d5','e5'].includes(m.to))does.push('fights for the centre');
    if(bc.isCheckmate())does.push('is checkmate');else if(bc.inCheck())does.push('gives check');
    const hit=bc.board().flat().filter(p=>p&&p.color!==m.color&&VAL[p.type]>VAL[m.piece]&&bc.attackers(p.square,m.color).includes(m.to));
    if(hit.length)does.push('attacks the '+hit.map(p=>NAME[p.type]+' on '+p.square).join(' and the '));
    addArrow(r.pv[0],boardFlip);
    return `For ${side} I like ${m.san}${does.length?', because it '+does.join(', and '):''}. The line I expect is ${line(fen,r.pv,6).join(' ')}. ${evalText(fen,r)}`;
  }
  return HELP;
}
/* questions about the whole game being reviewed */
function gameAnswer(q){
  const g=cur?.g;if(!g?.tags)return null;
  const t=q.toLowerCase(),name=k=>`${Math.floor(k/2)+1}${k%2?'...':'.'} ${g.moves[k].san}`;
  const mine=g.moves.map((m,k)=>k).filter(k=>g.moves[k].color===g.color),withTag=(...x)=>mine.filter(k=>x.includes(g.tags[k]));
  const num=t.match(/move (\d+)/);
  if(num){const k=(+num[1]-1)*2+(g.color==='w'?0:1);return g.notes[k]?`Move ${num[1]}, ${name(k)} (${g.tags[k]}). ${g.notes[k]}`:`This game has no move ${num[1]} from you.`}
  if(/opening/.test(t)){const out=g.tags.findIndex(x=>x!=='Book'),bad=withTag('Inaccuracy','Mistake','Miss','Blunder').filter(k=>k<24);
    return `${out>0?`You followed known opening moves up to ${name(out-1)}.`:'This game left the common opening lines right away.'} ${bad.length?'Your opening slips: '+bad.map(k=>`${name(k)} (${g.tags[k]})`).join(', ')+'.':'No real slips in your first 12 moves.'}`}
  if(/mistake|blunder|wrong|worst|lose|lost|why did i|improve|work on|review|summar|how did i|this game|the game/.test(t)){
    const bad=withTag('Blunder','Mistake','Miss','Inaccuracy');
    if(!bad.length)return `Clean game: I found no real mistakes from you. Result: ${g.result.toLowerCase()} against ${g.opp}.`;
    const order=['Blunder','Miss','Mistake','Inaccuracy'],top=[...bad].sort((a,b)=>order.indexOf(g.tags[a])-order.indexOf(g.tags[b])).slice(0,3);
    const tip=withTag('Blunder').length?'Before each move, check what your opponent can capture or check in reply.':withTag('Miss').length?'Look for checks, captures and threats every turn so you do not pass up chances.':'Take a moment to compare two candidate moves before choosing.';
    return `You ${g.result==='Draw'?'drew':g.result.toLowerCase()} against ${g.opp}. The moments that mattered most: ${top.map(k=>`${name(k)} (${g.tags[k]})`).join(', ')}. ${tip} Ask "move ${Math.floor(top[0]/2)+1}" and I will explain it.`;
  }
  return null;
}
/* commands: the professor moves around your games for you */
function command(q){
  const t=q.toLowerCase().trim(),go=/\b(go|jump|take me|show|open|bring|skip|find)\b/.test(t);
  const list=sorted(),g=cur?.g||list[0];
  const jump=(game,i)=>{review(game,Math.max(0,Math.min(game.moves.length,i)));return $('say').textContent};
  const at=(game,k,lead)=>{jump(game,k+1);return `${lead} ${game.notes?.[k]??''}`};
  const num=t.match(/move (\d+)/);
  const kind=/brilliant|sacrifice|\bsac\b/.test(t)?['Brilliant']:/great/.test(t)?['Great']:/blunder/.test(t)?['Blunder']:/mistake/.test(t)?['Mistake','Blunder','Miss']:/\bmiss/.test(t)?['Miss']:null;
  if(kind&&(go||/last|latest|recent|when/.test(t))){
    if(!list.length)return 'I have no analyzed games yet.';
    const pool=/this game/.test(t)&&g?[g]:list;
    for(const x of pool){const ks=x.moves.map((m,k)=>k).filter(k=>x.moves[k].color===x.color&&kind.includes(x.tags?.[k]));
      if(ks.length){const k=ks[ks.length-1];return at(x,k,`Here it is: your game against ${x.opp} on ${date(x.time)}, move ${Math.floor(k/2)+1}, ${x.moves[k].san}.`)}}
    return `I found no ${kind[0].toLowerCase()} move of yours in the ${pool.length} game${pool.length>1?'s':''} I checked. Pick "Last 25" at the top to search more.`;
  }
  if(!go&&!/^(next|previous|back|start|end|move \d+)/.test(t))return null;
  const res=/\b(win|won)\b/.test(t)?'Won':/\b(loss|lost|lose)\b/.test(t)?'Lost':/draw/.test(t)?'Draw':null;
  if(res){const x=list.find(x=>x.result===res);if(!x)return 'I found no game like that.';jump(x,num?(+num[1]-1)*2+(x.color==='w'?1:2):0);return `Here is your latest ${res==='Won'?'win':res==='Lost'?'loss':'draw'}, against ${x.opp} on ${date(x.time)}.`}
  if(!g)return 'I have no analyzed games yet.';
  if(/(last|latest|recent) game/.test(t)&&!num){jump(list[0],0);return `Here is your latest game, against ${list[0].opp} on ${date(list[0].time)}.`}
  if(num){const theirs=/black/.test(t)?1:/white/.test(t)?0:g.color==='w'?0:1,k=(+num[1]-1)*2+theirs;
    if(k>=g.moves.length||k<0)return `This game only goes to move ${Math.ceil(g.moves.length/2)}.`;return jump(g,k+1)}
  if(/start|beginning/.test(t))return jump(g,0);
  if(/\bend\b|final|last move/.test(t))return jump(g,g.moves.length);
  if(/next/.test(t))return jump(g,(cur?.i??0)+1);
  if(/back|previous/.test(t))return jump(g,(cur?.i??1)-1);
  return null;
}
let asking=0;
function moveWhy(g,k){
  const m=g.moves[k],u=g.best?.[k],c=new Chess(m.fen),b=u&&u!==m.u?play(c,u):null,bad=['Inaccuracy','Mistake','Miss','Blunder'].includes(g.tags?.[k]);
  return `${m.san} is rated ${g.tags?.[k]}. ${g.notes[k]}${b?(bad?'':` The engine slightly preferred ${b.san}.`):' It was also the engine\'s top choice.'}${bad?' Press "Show best line" to watch what was better.':''}`;
}
// the last move of the game being reviewed, if that position is the one on screen
const ai=initAI({$,store,evalFen,line,current:fen=>{if(!cur)return null;const {g,i}=cur,at=i<g.moves.length?g.moves[i].fen:g.end;return at===fen&&i>0?g.moves[i-1]:null}});
async function askProfessor(e){
  e.preventDefault();const q=$('q').value.trim();if(!q)return;
  if(/^(remove|forget|change|delete)( my| the)? key$/i.test(q)){ai.forget();$('say').textContent='Key removed from this browser.';$('q').value='';return}
  const done=(ai.on()?null:smallTalk(q))||command(q);if(done){asking++;touched=true;$('say').textContent=done;$('q').value='';return}
  const fen=boardFen,id=++asking;
  touched=true;$('say').textContent='Let me think…';
  let oops='';
  if(ai.on()){try{const a=await ai.ask(q,fen);if(id===asking&&fen===boardFen){$('say').textContent=a;$('q').value=''}return}catch(err){oops=(err instanceof TypeError?'Could not reach Gemini.':err.message)+' Here is my built-in answer: '}}
  // questions about the move on screen ("why is this move not better?") are answered from its saved review
  const about=/\b(this|that|the|my|last) move\b|^why\b.*\b(bad|better|worse|good|great|best|blunder|mistake|miss|inaccuracy|this|that|it)\b|^why[\s?]*$|what('?s| is| was) wrong|was (that|it|this)\b/i.test(q)&&!/\b[KQRBN][a-h]?x?[a-h][1-8]\b|what (is|'s) the best/i.test(q);
  const note=about&&cur&&cur.i&&cur.g.notes&&fen===(cur.g.moves[cur.i]?.fen??cur.g.end)?moveWhy(cur.g,cur.i-1):null;
  let a;try{a=note||gameAnswer(q)||await answer(q,fen)}catch(err){a=err.message}
  if(id===asking&&fen===boardFen){$('say').textContent=oops+a;$('q').value=''}
}
/* chess.com */
async function getJSON(u){let r=await fetch(u);for(let i=1;r.status===429&&i<4;i++){$('status').textContent='Chess.com asked us to slow down. Trying again in '+i*3+' seconds…';await new Promise(ok=>setTimeout(ok,i*3000));r=await fetch(u)}if(!r.ok)throw new Error(r.status===404?'Chess.com has no player with that username.':'Chess.com returned error '+r.status+'. Try again in a minute.');return r.json()}
async function fetchGames(name,count){
  const {archives}=await getJSON(`https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}/games/archives`);
  let out=[];
  for(const u of [...archives].reverse()){
    const d=await getJSON(u);
    out.push(...d.games.filter(g=>g.rules==='chess'&&g.pgn&&wanted({kind:g.time_class,tc:g.time_control})).reverse());
    if(out.length>=count)break;
  }
  return out.slice(0,count);
}
const playersOf=g=>[g.white,g.black].map(p=>`${p.username} (${p.rating})`);
// "White (rating) vs Black (rating)"
const versus=g=>{if(g.players)return g.players.join(' vs ');const p=[$('user').value.trim()||'You',`${g.opp} (${g.oppR})`];return (g.color==='w'?p:p.reverse()).join(' vs ')};
async function analyze(g,name,progress){
  const c=new Chess();c.loadPgn(g.pgn);
  const hist=c.history({verbose:true});
  const white=g.white.username.toLowerCase()===name.toLowerCase();
  const me=white?g.white:g.black, opp=white?g.black:g.white;
  const rec={id:g.url,time:g.end_time,color:white?'w':'b',opp:opp.username,oppR:opp.rating,
    result:me.result==='win'?'Won':['agreed','repetition','stalemate','insufficient','50move','timevsinsufficient'].includes(me.result)?'Draw':'Lost',
    kind:g.time_class,tc:g.time_control,players:playersOf(g),tags:[],clk:clocks(g.pgn),moves:hist.map(m=>({san:m.san,u:uci(m),fen:m.before,color:m.color})),end:c.fen(),mistakes:[]};
  const ev=[];
  for(let i=0;i<=hist.length;i++){
    if(stop)return null;
    progress(i,hist.length);
    ev.push(await evalFen(i<hist.length?hist[i].before:rec.end));
  }
  rec.v=3;rec.evals=ev.map((r,i)=>(new Chess(i<hist.length?hist[i].before:rec.end).turn()==='w'?1:-1)*r.cp);
  rec.tags=classify(hist,ev);
  rec.best=hist.map((m,i)=>ev[i].pv[0]);
  rec.notes=hist.map((m,i)=>coachNote(m,rec.tags[i],ev[i],ev[i+1]));
  hist.forEach((m,i)=>{
    if(m.color!==rec.color)return;
    const b=ev[i],a=ev[i+1];
    if(!b.pv.length||b.pv[0]===uci(m)||rec.tags[i]==='Book')return;
    const loss=win(b.cp)-(100-win(a.cp));
    const missedMate=b.mate>0&&!(a.mate<=0&&a.mate!==undefined);
    if(loss<10&&!missedMate&&rec.tags[i]!=='Miss')return;
    const num=Math.floor(i/2)+1;
    const left=m.before.split(' ')[0].replace(/[^nbrqNBRQ]/g,'').length;
    rec.mistakes.push({i,num,fen:m.before,played:uci(m),san:m.san,best:b.pv[0],loss:Math.round(loss),
      label:rec.tags[i],
      phase:num<=12?'Opening':left<=6?'Endgame':'Middlegame',
      why:explain(m.before,uci(m),b,a),bestWin:win(b.cp),solved:false});
  });
  return rec;
}
/* board */
const P=d=>`<path d="${d}"/>`,C=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}"/>`,R=(x,y,w,h,q)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}"/>`;
const FOOT=R(12,33,21,4,2)+R(9,37,27,5,2.5);
const PIECE={
p:P('M18 22C18 28 16 31 14 33H31C29 31 27 28 27 22Z')+R(15,19,15,4,2)+C(22.5,13,6.5),
n:P('M15 33C15 25 23 24 22 20L14 24C10 25 8 20 11 17L19 9L20 4L25 8C35 11 36 24 30 33Z'),
b:P('M18 26L16 33H29L27 26Z')+P('M22.5 7C32 14 31 22 27 25H18C14 22 13 14 22.5 7Z')+R(15,24,15,4,2)+C(22.5,5,2.5),
r:P('M15 17L14 33H31L30 17Z')+P('M11 7H17V11H20V7H25V11H28V7H34V17H11Z'),
q:P('M15 33L10 13L18 21L22.5 9L27 21L35 13L30 33Z')+C(10,11,2.8)+C(22.5,6,2.8)+C(35,11,2.8),
k:P('M15 33C6 23 11 14 22.5 19C34 14 39 23 30 33Z')+R(20,3,5,16,2)+R(15,7,15,5,2)};
const pieceSVG=p=>`<svg class="pc" viewBox="0 0 45 45" aria-hidden="true"><g fill="${p.color==='w'?'#fff':'#333'}" stroke="#111" stroke-width="1.6" stroke-linejoin="round">${PIECE[p.type]}${FOOT}</g></svg>`;
let down=null,tapper=null,touched=false;
let ghost=null;
// while dragging, the piece follows the mouse or finger
function lift(sq,e){
  drop();
  const from=$('board').querySelector(`[data-sq=${sq}].sel`),piece=from?.querySelector('svg');if(!piece)return;
  const size=from.getBoundingClientRect().width,el=document.createElement('div');
  el.className='ghost';el.style.width=el.style.height=size+'px';el.append(piece.cloneNode(true));
  document.body.append(el);ghost={el,piece};follow(e);
}
function follow(e){
  if(!ghost)return;const {el,piece}=ghost;
  el.style.left=e.clientX-el.offsetWidth/2+'px';el.style.top=e.clientY-el.offsetHeight/2+'px';piece.style.visibility='hidden';
}
function drop(){if(!ghost)return;ghost.el.remove();ghost.piece.style.visibility='';ghost=null}
document.addEventListener('pointermove',follow);
document.addEventListener('pointercancel',()=>{down=null;drop()});
document.addEventListener('pointerup',e=>{if(e.button)return;drop();const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('.sq')?.dataset.sq,from=down;down=null;if(from&&to&&to!==from&&tapper){dropped=true;try{tapper(to)}finally{dropped=false}}});
let dropped=false,shownBoard=null,boardFen=new Chess().fen(),boardFlip=false;
function slide(c,flip){
  const now={};for(const row of c.board())for(const p of row)if(p)now[p.square]=p.color+p.type;
  const old=shownBoard;shownBoard={now,flip};
  // a dragged piece is already where you dropped it, so don't slide it there again
  if(dropped||!old||old.flip!==flip||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const gone=Object.keys(old.now).filter(s=>old.now[s]!==now[s]),came=Object.keys(now).filter(s=>old.now[s]!==now[s]);
  if(came.length>6)return; // a jump to a very different position: don't animate
  const xy=s=>{const f=s.charCodeAt(0)-97,r=+s[1]-1;return flip?[7-f,r]:[f,7-r]};
  const dist=(a,b)=>Math.hypot(xy(a)[0]-xy(b)[0],xy(a)[1]-xy(b)[1]);
  for(const to of came){
    let from=gone.filter(s=>old.now[s]===now[to]).sort((a,b)=>dist(a,to)-dist(b,to))[0];
    if(!from)from=gone.find(s=>old.now[s][0]===now[to][0]&&(old.now[s][1]==='p'||now[to][1]==='p')&&dist(s,to)<1.5); // promotion
    if(!from)continue;gone.splice(gone.indexOf(from),1);
    const el=$('board').querySelector(`[data-sq=${to}] .pc`),[x1,y1]=xy(from),[x2,y2]=xy(to);
    el.style.position='relative';el.style.zIndex=2;
    el.animate([{transform:`translate(${(x1-x2)*100}%,${(y1-y2)*100}%)`},{transform:'none'}],{duration:220,easing:'ease-out'});
  }
}
function addArrow(u,flip){
  if(!u)return;
  if(!replaying)overlays.push(()=>addArrow(u,flip));
  flip=flip!==userFlip;
  const xy=s=>{const f=s.charCodeAt(0)-97,r=+s[1]-1;return flip?[7-f+.5,r+.5]:[f+.5,7-r+.5]};
  const [x1,y1]=xy(u.slice(0,2)),[x2,y2]=xy(u.slice(2,4)),a=Math.atan2(y2-y1,x2-x1),c=Math.cos(a),s=Math.sin(a);
  const bx=x2-c*.45,by=y2-s*.45;
  $('board').insertAdjacentHTML('beforeend',`<svg class="arrow" viewBox="0 0 8 8" aria-label="Best move: ${u.slice(0,2)} to ${u.slice(2,4)}"><g fill="#29c5ff" stroke="#29c5ff"><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke-width=".18" stroke-linecap="round"/><polygon stroke="none" points="${x2},${y2} ${bx-s*.3},${by+c*.3} ${bx+s*.3},${by-c*.3}"/></g></svg>`);
}
function addBadge(badge){
  if(!badge)return;if(!replaying)overlays.push(()=>addBadge(badge));const [sq,tag]=badge,[symbol,color]=TAGS[tag];
  const b=document.createElement('b');b.className='badge onboard';b.style.background=color;b.textContent=symbol;b.title=tag+' move';b.setAttribute('aria-label',tag+' move');
  $('board').querySelector(`[data-sq=${sq}]`).append(b);
}
let userFlip=false,lastDraw=null,overlays=[],replaying=false;
// your own calculation arrows: right-drag to draw, draw the same one again to remove it
const mineArrows=new Set(),mineSquares=new Set();let mineFen='',rightFrom=null;
function drawMine(){
  if(boardFen.split(' ')[0]!==mineFen){mineArrows.clear();mineSquares.clear();mineFen=boardFen.split(' ')[0]}
  const el=$('board');el.querySelector('.mine')?.remove();for(const d of el.querySelectorAll('.sq'))d.classList.toggle('red',mineSquares.has(d.dataset.sq));if(!mineArrows.size)return;
  const flip=boardFlip!==userFlip,xy=s=>{const f=s.charCodeAt(0)-97,r=+s[1]-1;return flip?[7-f+.5,r+.5]:[f+.5,7-r+.5]};
  const shapes=[...mineArrows].map(u=>{const [x1,y1]=xy(u.slice(0,2)),[x2,y2]=xy(u.slice(2)),a=Math.atan2(y2-y1,x2-x1),c=Math.cos(a),n=Math.sin(a),bx=x2-c*.45,by=y2-n*.45;
    return `<line data-arrow="${u}" x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke="#ff9a1f" stroke-width=".18" stroke-linecap="round"/><polygon fill="#ff9a1f" points="${x2},${y2} ${bx-n*.28},${by+c*.28} ${bx+n*.28},${by-c*.28}"/>`}).join('');
  el.insertAdjacentHTML('beforeend',`<svg class="arrow mine" viewBox="0 0 8 8" aria-label="Your arrows">${shapes}</svg>`);
}
const squareAt=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('#board .sq')?.dataset.sq;
$('board').addEventListener('contextmenu',e=>e.preventDefault());
$('board').addEventListener('pointerdown',e=>{if(e.button===2){e.preventDefault();rightFrom=squareAt(e)}else if(e.button===0){rightFrom=null;if(mineArrows.size||mineSquares.size){mineArrows.clear();mineSquares.clear();drawMine()}}},true);
document.addEventListener('pointerup',e=>{if(e.button!==2)return;const from=rightFrom,to=squareAt(e);rightFrom=null;if(!from||!to)return;
  // a click marks the square red, a drag draws an arrow; doing it again removes it
  const set=from===to?mineSquares:mineArrows,u=from===to?from:from+to;set.has(u)?set.delete(u):set.add(u);drawMine()});
function flipBoard(){
  if(!lastDraw)return;userFlip=!userFlip;replaying=true;shownBoard=null;
  drawBoard(...lastDraw);overlays.forEach(f=>f());replaying=false;
}
let muted=store.get('muted',false),audio=null;
for(const t of ['pointerdown','keydown'])addEventListener(t,()=>{try{audio||=new AudioContext();if(audio.state==='suspended')audio.resume()}catch{}},{capture:true});
// a soft click for a move, a lower knock for a capture; silent when jumping around
function moveSound(before,c){
  if(muted||!audio||audio.state!=='running'||!before)return;
  const a=new Chess(before,{skipValidation:true}).board().flat(),z=c.board().flat();
  let changed=0;for(let i=0;i<64;i++)if((a[i]?.color+a[i]?.type)!==(z[i]?.color+z[i]?.type))changed++;
  if(!changed||changed>4)return;
  const took=a.filter(Boolean).length>z.filter(Boolean).length,o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
  o.type='triangle';o.frequency.setValueAtTime(took?190:420,t);o.frequency.exponentialRampToValueAtTime(took?70:160,t+.08);
  g.gain.setValueAtTime(took?.35:.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.11);
  const loud=store.get('volume',1);if(!loud)return;g.gain.setValueAtTime((took?.35:.2)*loud,t);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.12);
}
function drawBoard(fen,flip,opts={}){
  const {sel,targets=[],last=[],onTap}=opts;
  if(!replaying){lastDraw=[fen,flip,opts];overlays=[]}
  const c=new Chess(fen,{skipValidation:true}),el=$('board');el.innerHTML='';if(!opts.editing&&$('palette'))$('palette').hidden=true;tapper=onTap;
  moveSound(boardFen,c);
  if(fen!==boardFen&&$('say'))$('say').textContent='Ask me anything about this position.';
  boardFen=fen;boardFlip=flip;
  flip=flip!==userFlip;
  const checked=!opts.editing&&c.inCheck()?c.board().flat().find(p=>p&&p.type==='k'&&p.color===c.turn()).square:null;
  for(let r=0;r<8;r++)for(let f=0;f<8;f++){
    const rank=flip?r+1:8-r,file='abcdefgh'[flip?7-f:f],sq=file+rank,p=c.get(sq);
    const d=document.createElement('button');
    d.className='sq '+(('abcdefgh'.indexOf(file)+rank)%2?'dark':'light')+(sq===sel?' sel':'')+(last.includes(sq)?' last':'')+(targets.includes(sq)?' target':'')+(sq===checked?' check':'');
    d.dataset.sq=sq;d.setAttribute('aria-label',sq+(p?' '+(p.color==='w'?'white ':'black ')+NAME[p.type]:''));
    if(p)d.innerHTML=pieceSVG(p);
    if(r===7)d.insertAdjacentHTML('beforeend',`<i class="f">${file}</i>`);
    if(f===0)d.insertAdjacentHTML('beforeend',`<i class="r">${rank}</i>`);
    if(onTap){d.onpointerdown=e=>{if(e.button)return;e.preventDefault();d.releasePointerCapture?.(e.pointerId);down=sq;onTap(sq);lift(sq,e)};d.onclick=e=>{if(!e.detail)onTap(sq)}}
    el.appendChild(d);
  }
  slide(c,flip);
  drawMine();
  more?.onDraw(fen,flip);
  if(!opts.editing)evalBar(fen,flip);else{barFen=null;$('evalbar').classList.add('off')}
}
let barFen,more;
const barCache=new Map();
function evalBar(fen,flip){
  const el=$('evalbar');barFen=fen;el.classList.remove('off');el.classList.toggle('flip',flip);
  const show=r=>{
    const s=new Chess(fen).turn()==='w'?1:-1,cp=r.cp*s,mate=r.mate!==undefined;
    const text=mate?(r.mate?'M'+Math.abs(r.mate):(s>0?'0-1':'1-0')):(cp>0?'+':cp<0?'−':'')+(Math.abs(cp)/100).toFixed(1);
    el.firstElementChild.style.height=win(cp)+'%';
    const t=el.lastElementChild;t.textContent=text;t.classList.toggle('low',cp<0);
    el.title='Evaluation '+text+' (plus is good for White)';
  };
  if(barCache.has(fen))return show(barCache.get(fen));
  el.lastElementChild.textContent='…';
  // wait a moment so quick arrow-key scrolling doesn't queue a search for every position
  setTimeout(()=>{if(barFen!==fen)return;evalFen(fen).then(r=>{if(barFen===fen)show(r)}).catch(()=>{})},150);
}
/* UI */
const save=()=>store.set('games',games);
const date=t=>new Date(t*1000).toLocaleDateString(undefined,{month:'short',day:'numeric'});
const sorted=()=>Object.values(games).filter(wanted).sort((a,b)=>b.time-a.time);
let view='games',cur=null,queue=[];
let tab='games',picked='';
function show(v){
  if(v==='play'){view='play';return}
  $('stats').hidden=v!=='stats';
  if(v==='stats'){$('theory').hidden=$('games').hidden=$('mistakes').hidden=true;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));tab=view=v;more.stats();return}
  if(v==='analysis'){$('theory').hidden=$('games').hidden=$('mistakes').hidden=true;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));tab=v;view='play';cur=null;moveList();analysis.open(boardFen);return}
  view=tab=v;$('theory').hidden=v!=='theory';if(v==='theory'){$('games').hidden=$('mistakes').hidden=true;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));theory.menu();return}$('games').hidden=v!=='games';$('mistakes').hidden=v!=='mistakes';
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));refresh()}
function refresh(){listGames();listMistakes()}
function row(title,sub,fn,tag){const b=document.createElement('button');b.className='row '+(tag||'')+(title+sub===picked?' picked':'');const a=document.createElement('b'),s=document.createElement('small');a.textContent=title;s.textContent=sub;b.append(a,s);b.onclick=()=>{touched=true;picked=title+sub;fn();refresh();if(innerWidth<760)$('play').scrollIntoView()};return b}
function listGames(){const el=$('gamelist');el.innerHTML='';
  const find=$('gsearch').value.trim().toLowerCase();
  for(const g of sorted().filter(g=>!more||more.matches(g)).filter(g=>!find||`${g.result} ${g.opp} ${g.kind} ${date(g.time)} ${theory.name(g.moves.map(m=>m.san))} ${g.color==='w'?'white':'black'}`.toLowerCase().includes(find)))el.append(row(`${g.result} vs ${g.opp}${g.oppR?` (${g.oppR})`:''}`,`${theory.name(g.moves.map(m=>m.san))||g.kind} · ${date(g.time)} · ${g.color==='w'?'White':'Black'} · ${g.mistakes.length} to review`,()=>review(g,0),g.result.toLowerCase()));
  if(!el.children.length)el.textContent=sorted().length?'No games match those filters.':'No games of this type yet. Press "Analyze my games".'}
function allMistakes(){const ph=$('phase').value;return sorted().flatMap(g=>g.mistakes.map(m=>({g,m}))).filter(x=>(ph==='All'||x.m.phase===ph)&&rightColor(x))}
const rightColor=x=>!$('pcolor').value||x.m.fen.split(' ')[1]===$('pcolor').value;
const today=()=>new Date().toDateString();
function countSolved(fen){const d=store.get('daily',{}),list=d.day===today()?d.list:[];if(!list.includes(fen)){list.push(fen);store.set('daily',{day:today(),list})}}
function goalText(){const goal=store.get('goal',5),d=store.get('daily',{}),n=d.day===today()?d.list.length:0;return goal?` · today ${n}/${goal}${n>=goal?' 🎯':''}`:''}
// first press: which piece; second: where; third: the arrow
function hinter(flip){let n=0;return best=>{n=Math.min(3,n+1);const sq=u=>$('board').querySelector(`[data-sq=${u}]`);if(n>=1)sq(best.slice(0,2)).classList.add('hint');if(n===2)sq(best.slice(2,4)).classList.add('hint');if(n===3)addArrow(best,flip);return ['Look at the piece on '+best.slice(0,2)+'.','It wants to go to '+best.slice(2,4)+'.','The arrow shows the move. Play it.'][n-1]}}
function listMistakes(){const el=$('mistakelist');el.innerHTML='';const all=allMistakes();
  dueLabel();
  $('score').textContent=all.length?`Solved ${all.filter(x=>x.m.solved).length} of ${all.length} · streak ${store.get('streak',0)} (best ${store.get('best',0)})`+goalText():'';
  all.forEach((x,i)=>el.append(row(`${x.m.solved?'✓ ':''}${x.m.label}: move ${x.m.num}, you played ${x.m.san}`,`${date(x.g.time)} vs ${x.g.opp} · ${x.m.phase}`,()=>{queue=all;practice(i)},x.m.solved?'won':'lost')));
  if(!all.length)el.textContent='Nothing here yet.'}
function info(title,lines,buttons){$('ptitle').textContent=title;const t=$('ptext');t.innerHTML='';for(const l of lines){const p=document.createElement('p');p.textContent=l;t.append(p)}
  const b=$('pbtns');b.innerHTML='';for(const [n,f] of buttons){const e=document.createElement('button');e.textContent=n;e.onclick=f;b.append(e)}}
let token=0;
function explore(fen,flip,title,lines,buttons,last=[],history=[],arrow,badge){
  const id=++token;let sel=null;
  let best=null;
  const hints=()=>store.get('bestArrow',false);
  const paint=(extra={})=>{drawBoard(fen,flip,{last,onTap:tap,...extra});addArrow(history.length&&hints()?best:arrow,flip);addBadge(badge)};
  // after trying your own moves, Back undoes one of them instead of jumping to the game
  const undo=history[history.length-1];
  const side=undo?[['◀ Back one move',undo],[cur?'⮐ Back to game':'⮐ Start over',cur?()=>review(cur.g,cur.i):history[0]]]:null;
  function tap(sq){
    const c=new Chess(fen),p=c.get(sq);
    if(p&&p.color===c.turn()){touched=true;sel=sq;return paint({sel,targets:c.moves({square:sq,verbose:true}).map(x=>x.to)})}
    if(!sel)return;const legal=c.moves({square:sel,verbose:true}).filter(x=>x.to===sq);if(!legal.length)return;
    let mv=legal[0];if(mv.promotion){const w=(prompt('Promote to q, r, b or n','q')||'q').toLowerCase();mv=legal.find(x=>x.promotion===w)||mv}
    const san=play(c,uci(mv)).san,next=c.fen();
    const back=()=>explore(fen,flip,title,lines,buttons,last,history,arrow,badge);
    explore(next,flip,'You tried '+san,['Checking with the engine…'],buttons,[mv.from,mv.to],[...history,back]);
    const mine=token;
    evalFen(fen).then(r=>{if(mine===token&&!hints()&&r.pv[0]&&r.pv[0]!==uci(mv))addArrow(r.pv[0],flip)}).catch(()=>{});
    evalFen(next).then(r=>{if(mine!==token)return;
      const white=(next.split(' ')[1]==='w'?r.cp:-r.cp)/100;
      const score=c.isCheckmate()?'Checkmate!':c.isDraw()?'This is a draw.':Math.abs(white)>90?`${white>0?'White':'Black'} has a forced checkmate.`:Math.abs(white)<.5?'The position is about equal.':`${white>0?'White':'Black'} is better by about ${Math.abs(white).toFixed(1)} pawns.`;
      const reply=line(next,r.pv,5);
      $('ptext').innerHTML='';for(const t of [score,reply.length?'Best continuation: '+reply.join(' '):'']){const e=document.createElement('p');e.textContent=t;$('ptext').append(e)}
    }).catch(e=>{if(mine===token)$('ptext').textContent=e.message});
  }
  // on your own side line the best-move switch stays, for whoever is to move here
  const showBest=async()=>{if(!hints())return;try{const r=await evalFen(fen);if(id!==token||!hints())return;best=r.pv[0];paint(sel?{sel,targets:new Chess(fen).moves({square:sel,verbose:true}).map(x=>x.to)}:{})}catch{}};
  const toggle=()=>[hints()?'💡 Best move: ON':'💡 Best move: OFF',()=>{store.set('bestArrow',!hints());const b=[...$('pbtns').children].find(x=>/best move/i.test(x.textContent));if(b)b.textContent=toggle()[0];paint();showBest()}];
  paint();info(title,lines,side?[toggle(),...side]:buttons);showBest();
  if(undo)lineNav={step:d=>{if(d<0)undo()},token:id};
}
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  if(lineNav&&lineNav.token===token){const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();lineNav.step(d)}return}
  if(!cur)return;
  const n=cur.g.moves.length,to={ArrowLeft:cur.i-1,ArrowRight:cur.i+1,ArrowUp:0,ArrowDown:n}[e.key];
  if(to===undefined)return;
  e.preventDefault();touched=true;review(cur.g,Math.max(0,Math.min(n,to)));
});
// game-long evaluation graph; click or drag on it to jump to that position
const BADS=['Inaccuracy','Mistake','Miss','Blunder'];
function timeline(g,i){
  const box=$('graph');box.innerHTML='';box.hidden=!g;if(!g)return;
  if(!g.evals){box.textContent='Press "Analyze my games" to see the evaluation graph.';return}
  const n=g.evals.length-1||1,flip=g.color==='b',H=100,W=1000;
  const x=k=>k/n*W,y=k=>{const w=win(g.evals[k]);return flip?w:H-w};
  const base=flip?0:H,pts=g.evals.map((v,k)=>`${x(k).toFixed(1)},${y(k).toFixed(1)}`).join(' ');
  box.innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evaluation over the game"><polygon points="0,${base} ${pts} ${W},${base}" fill="#f4f1e8"/><line x1="0" x2="${W}" y1="50" y2="50" stroke="#8a8a8a" stroke-width="1" vector-effect="non-scaling-stroke"/><line x1="${x(i)}" x2="${x(i)}" y1="0" y2="${H}" stroke="#d9a93a" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  // dots mark your own slips and best finds, placed on the position right after the move
  const dots=g.moves.map((m,k)=>k).filter(k=>g.moves[k].color===g.color&&[...BADS,'Great','Brilliant'].includes(g.tags[k]));
  for(const k of dots){const d=document.createElement('i');d.style.left=k<n?(k+1)/n*100+'%':'100%';d.style.top=y(k+1)+'%';d.style.background=TAGS[g.tags[k]][1];d.title=`${Math.floor(k/2)+1}. ${g.moves[k].san} (${g.tags[k]})`;box.append(d)}
  const pick=e=>{
    const r=box.getBoundingClientRect(),at=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*n;
    const near=dots.map(k=>k+1).find(k=>Math.abs(k-at)*r.width/n<9);
    const k=near??Math.round(at);touched=true;if(!cur||cur.g!==g||cur.i!==k||lineNav)review(g,k);
  };
  box.onpointerdown=e=>{e.preventDefault();scrub=pick;pick(e)};
}
let scrub=null;
document.addEventListener('pointermove',e=>{if(scrub)scrub(e)});
for(const t of ['pointerup','pointercancel'])document.addEventListener(t,()=>{scrub=null});
function moveList(g,i){
  const el=$('moves');el.innerHTML='';timeline(g,i);theory.forGame(g);if(!g)return;
  $('say').textContent=!g.notes?'Press "Analyze my games" and I will walk you through this one.':i?g.notes[i-1]:'Hi, I\'m the Professor! Press the right arrow key and I\'ll explain each move as we go.';
  if(!g.tags){el.textContent='Press "Analyze my games" to rate this game\'s moves.';return}
  const sum=document.createElement('div');sum.className='sum';
  const count=(t,c)=>g.tags.filter((x,k)=>x===t&&g.moves[k].color===c).length,opp=g.color==='w'?'b':'w';
  sum.innerHTML='<span></span><b>You</b><b>Them</b>'+Object.entries(TAGS).map(([t,[s,col]])=>`<span style="color:${col}"><b class="badge" style="background:${col}">${s}</b> ${t}</span><span>${count(t,g.color)}</span><span>${count(t,opp)}</span>`).join('');
  const list=document.createElement('div');list.className='movelist';
  g.moves.forEach((m,k)=>{
    if(k%2===0){const n=document.createElement('small');n.textContent=k/2+1+'.';list.append(n)}
    const [s,col]=TAGS[g.tags[k]],b=document.createElement('button');b.textContent=m.san+' ';b.title=g.tags[k];
    const mark=document.createElement('b');mark.className='badge';mark.style.background=col;mark.textContent=s;b.append(mark);if(g.clk?.[k]!==undefined){const t=document.createElement('small');t.className='clk';t.textContent=more.clock(g,k);b.append(t)}
    if(k===i-1)b.className='on';b.onclick=()=>{touched=true;review(g,k+1);if(innerWidth<760)$('board').scrollIntoView()};list.append(b)});
  el.append(list,sum,more.summary(g,i));
  const on=list.querySelector('.on');if(on)list.scrollTop=on.offsetTop-list.offsetTop-60;
}
let lineNav=null;
// plays the engine's line from the position before a bad move, one move at a time
async function bestLine(g,i){
  const fen=g.moves[i-1].fen,flip=g.color==='b',side=g.moves[i-1].color,mine=++token;
  info('Best line',['Working it out…'],[['Back to game',()=>review(g,i)]]);
  let r; try{r=await evalFen(fen,DEPTH+2)}catch(e){return info('Best line',[e.message],[['Back to game',()=>review(g,i)]])}
  if(mine!==token)return;
  const c=new Chess(fen),steps=[{fen,last:[]}];
  for(const u of r.pv.slice(0,8)){const m=play(c,u);if(!m)break;steps.push({fen:c.fen(),last:[m.from,m.to],san:m.san,u})}
  const material=f=>new Chess(f).board().flat().reduce((n,p)=>p?n+(p.color===side?1:-1)*VAL[p.type]:n,0);
  const gain=material(steps[steps.length-1].fen)-material(fen);
  const who=side==='w'?'White':'Black',cp=r.cp/100;
  const why=r.mate>0?`${who} has a forced checkmate.`:gain>0?`${who} comes out ${gain} point${gain>1?'s':''} of material ahead.`:cp>=.5?`${who} ends up better (+${cp.toFixed(1)}).`:cp>-.5?`This keeps the game about even.`:`${who} is still worse, but this limits the damage.`;
  let k=0,playing=true;
  const go=n=>{
    k=Math.max(0,Math.min(steps.length-1,n));
    const x=steps[k],moves=steps.slice(1).map((t,j)=>j+1===k?'['+t.san+']':t.san).join(' ');
    explore(x.fen,flip,`Best line (${k} of ${steps.length-1})`,[moves,why],
      [['◀ Back',()=>{playing=false;go(k-1)}],['Next ▶',()=>{playing=false;go(k+1)}],['↻ Replay',()=>bestLine(g,i)],['Back to game',()=>review(g,i)]],x.last,[],steps[k+1]?.u);
    lineNav={step:d=>{playing=false;go(k+d)},token};
    const at=token;
    if(playing&&k<steps.length-1)setTimeout(()=>{if(playing&&at===token&&view==='play')go(k+1)},1200);
  };
  go(0);
}
function review(g,i){show('play');cur={g,i};lineNav=null;
  const fen=i<g.moves.length?g.moves[i].fen:g.end,prev=g.moves[i-1],mis=g.mistakes.find(m=>m.i===i-1);
  const hints=store.get('bestArrow',false),nextBest=g.best?.[i];
  explore(fen,g.color==='b',`vs ${g.opp}, ${date(g.time)}`,[prev?`${Math.ceil(i/2)}${prev.color==='w'?'.':'...'} ${prev.san}${g.tags?' ('+g.tags[i-1]+')':''}`:'Start of the game',],
    [[hints?'💡 Best move: ON':'💡 Best move: OFF',()=>{store.set('bestArrow',!hints);review(g,i)}],['◀ Back',()=>review(g,Math.max(0,i-1))],['Next ▶',()=>review(g,Math.min(g.moves.length,i+1))],
     ['Next mistake',()=>{const n=g.mistakes.find(m=>m.i+1>i);if(n)review(g,n.i+1)}],
     ...(prev&&g.tags&&['Inaccuracy','Mistake','Miss','Blunder'].includes(g.tags[i-1])?[['Show best line',()=>bestLine(g,i)]]:[]),
     ['🔍 Analysis board',()=>{show('analysis');analysis.analyze(fen,g.color==='b',()=>{show('games');review(g,i)})}],['🤖 Play from here',()=>theory.spar(fen,fen.split(' ')[1],prev?[prev.u.slice(0,2),prev.u.slice(2,4)]:[])],
     ...(mis?[['Retry this',()=>{queue=g.mistakes.map(m=>({g,m}));practice(g.mistakes.indexOf(mis))}]]:[])],prev?[prev.u.slice(0,2),prev.u.slice(2,4)]:[],[],hints?nextBest||null:prev&&g.best&&g.best[i-1]!==prev.u?g.best[i-1]:null,prev&&g.tags?[prev.u.slice(2,4),g.tags[i-1]]:null);
  moveList(g,i); // after the board is drawn, so the professor's note is not overwritten
  // the played move was fine, so the best-move arrow is only a faint suggestion
  if(!hints&&prev&&g.tags&&!['Inaccuracy','Mistake','Miss','Blunder'].includes(g.tags[i-1]))$('board').querySelector('.arrow:not(.mine)')?.classList.add('faint');
}
function practice(i){show('play');cur=null;lineNav=null;moveList();token++;touched=true;const {g,m}=queue[i];{const log=store.get('seenPos',{});log[m.fen]=Date.now();store.set('seenPos',log)}const flip=g.color==='b';let sel=null,done=false;
  const next=['Next puzzle ▶',()=>practice((i+1)%queue.length)];
  const prev=m.i>0?g.moves[m.i-1]:null;
  const title=`Move ${m.num}: find a better move (${g.color==='w'?'White':'Black'})`;
  const base=[`${date(g.time)} vs ${g.opp}. In the game you played ${m.san} (${m.label.toLowerCase()}).`];
  const hint=hinter(flip);
  const buttons=()=>[['Hint',()=>{const t=hint(m.best);$('say').textContent=t}],['Show answer',()=>reveal('Answer')],['Try again',()=>practice(i)],['🔍 Analysis board',()=>toAnalysis(m.fen,flip,()=>practice(i))],next];
  const paint=(fen,extra={})=>drawBoard(fen,flip,{last:prev?[prev.u.slice(0,2),prev.u.slice(2,4)]:[],onTap:tap,...extra});
  function reveal(head){done=true;m.missed=true;schedule(g,m,false);const c=new Chess(m.fen);play(c,m.best);drawBoard(c.fen(),flip,{last:[m.best.slice(0,2),m.best.slice(2,4)]});
    const buttons=[['Try again',()=>practice(i)],['🔍 Analysis board',()=>toAnalysis(m.fen,flip,()=>practice(i))],next];info(head,['Working out why…'],buttons);const at=token;
    (async()=>{const b=await evalFen(m.fen,DEPTH+2),d=new Chess(m.fen);play(d,m.played);const a=d.isGameOver()?null:await evalFen(d.fen(),DEPTH+2);if(at!==token)return;
      const t=teach(m.fen,b,m.played,a);info(head,t,buttons);$('say').textContent=t.join(' ')})().catch(()=>at===token&&info(head,m.why,buttons))}
  async function tap(sq){if(done)return;const c=new Chess(m.fen),p=c.get(sq);
    if(p&&p.color===c.turn()){sel=sq;return paint(m.fen,{sel,targets:c.moves({square:sq,verbose:true}).map(x=>x.to)})}
    if(!sel)return;const legal=c.moves({square:sel,verbose:true}).filter(x=>x.to===sq);if(!legal.length)return;
    let mv=legal[0];if(mv.promotion){const w=(prompt('Promote to q, r, b or n','q')||'q').toLowerCase();mv=legal.find(x=>x.promotion===w)||mv}
    done=true;const u=uci(mv),san=play(c,u).san;paint(c.fen(),{last:[mv.from,mv.to]});info('Checking '+san+'…',[],[]);
    const here=()=>view==='play'&&$('ptitle').textContent==='Checking '+san+'…';
    let good=u===m.best||c.isCheckmate(),a;
    try{if(!good){a=await evalFen(c.fen(),DEPTH+2);good=m.bestWin-(100-win(a.cp))<5}}catch(e){return info('Error',[e.message],[next])}
    if(!here())return;
    if(good){m.solved=true;countSolved(m.fen);save();listMistakes();schedule(g,m,!m.missed);
      const head=u===m.best?`✓ ${san} is the best move!`:`✓ ${san} works too!`,why=idea(m.fen,u===m.best?await evalFen(m.fen,DEPTH+2):{pv:[u,...(a?.pv||[])],cp:-(a?.cp??0),mate:0}).join(' ');
      if(!here())return;
      solved({title:head,lines:[why],flip,next:['Next puzzle ▶',next[1]],extra:[['Try again',()=>practice(i)]],
        trail:[{fen:m.fen,last:prev?[prev.u.slice(0,2),prev.u.slice(2,4)]:[]},{fen:c.fen(),last:[mv.from,mv.to],san}]});
      $('say').textContent=why;
    }
    else{m.missed=true;schedule(g,m,false);paint(m.fen);addArrow(m.best,flip);info(`✗ ${san} isn't strong enough`,[problem(m.fen,u,a),'The arrow shows the better move. Press Show answer to hear why.'],buttons());$('say').textContent=problem(m.fen,u,a);lineNav={step:d=>{if(d<0)practice(i)},token}}}
  paint(m.fen);info(title,base,buttons())}
// send a puzzle position to the analysis board, with a way back
function toAnalysis(fen,flip,back){show('analysis');analysis.analyze(fen,flip,()=>{show('mistakes');back()})}
// after a solved puzzle: step through it with the arrows (never back past its start), or watch the best continuation
function solved({title,lines,trail,flip,next,extra=[],decorate=()=>{}}){
  const at=++token,side=flip?'b':'w',list=trail.slice();
  let k=list.length-1,extended=false,loading=false,playing=0,now=null;
  const render=()=>{
    const x=list[k];drawBoard(x.fen,flip,{last:x.last});
    const said=list.slice(1).map((y,i)=>i+1===k?'['+y.san+']':y.san).join(' ');
    info(title,[...lines,(extended?'Best moves: ':'Your line: ')+said,...(now===null?[]:[standing(now)]),'Use ← → to step through the moves.'],
      [next,['★ Show best moves',best],['◀',()=>step(-1)],['▶',()=>step(1)],['🔍 Analysis board',()=>toAnalysis(list[k].fen,flip,()=>{token=at;show('play');render()})],...extra]);
    decorate();lineNav={step,token};
  };
  const step=d=>{playing++;k=Math.max(0,Math.min(list.length-1,k+d));render()};
  const wait=()=>new Promise(ok=>setTimeout(ok,1100));
  async function best(){
    const run=++playing,live=()=>at===token&&run===playing;
    try{
      if(!extended){
        if(loading)return;loading=true;$('say').textContent='Working out the best moves…';
        const c=new Chess(list[list.length-1].fen),more=[];
        for(let i=0;i<4&&!c.isGameOver();i++){const r=await evalFen(c.fen(),DEPTH+2);const m=play(c,r.pv[0]);if(!m)break;more.push({fen:c.fen(),last:[m.from,m.to],san:m.san})}
        if(c.isGameOver())now=c.isCheckmate()?(c.turn()===side?-10000:10000):0;
        else{const r=await evalFen(c.fen(),DEPTH+2);now=c.turn()===side?r.cp:-r.cp}
        loading=false;if(at!==token)return;
        k=list.length-1;list.push(...more);extended=true;
        if(run!==playing)return render();
        $('say').textContent='Here is how it goes with the best moves. '+standing(now);
      }else k=0;
      render();
      while(k<list.length-1){await wait();if(!live())return;k++;render()}
    }catch(e){loading=false;if(at===token)$('say').textContent=e.message}
  }
  render();
  if(store.get('autonext',false))setTimeout(()=>{if(at===token&&!extended&&!playing)next[1]()},1500);
}
const standing=cp=>cp>=9000?'You have a forced checkmate.':cp<=-9000?'They have a forced checkmate.':`Position now: ${cp>=0?'+':'−'}${Math.abs(cp/100).toFixed(1)} for you, ${cp>=300?'you are winning':cp>=150?'you are clearly better':cp>=50?'you are a bit better':cp>-50?'about even':cp>-150?'they are a bit better':'they are clearly better'}.`;
// free practice: a random spot where you missed something worth having, played out until you get it
let reviewing=false,fetching=null;
const MAXMOVES=5;
// does the engine line win material that stays won, within your next two moves?
function pending(fen,pv,side,start){const b=walk(fen,pv,5).map(x=>balance(x.fen,side)-start);return[1,3].some(i=>b[i]>=1&&(b[i+1]??b[i])>=1)}
// spaced repetition: a solved position comes back after 1, 3, 7, 21 then 60 days; a missed one tomorrow
const GAPS=[1,3,7,21,60];
const dayStart=days=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+days);return d.getTime()};
const posKey=(g,m)=>g.id+'|'+m.i;
function schedule(g,m,clean){
  const all=store.get('reviews',{}),k=posKey(g,m),old=all[k],today=dayStart(0);
  // solving it twice on the same day doesn't push it further away
  const step=!clean?0:old?.day===today?old.step:Math.min(GAPS.length,(old?.step||0)+1);
  all[k]={step,day:today,due:dayStart(clean?GAPS[Math.max(0,step-1)]:1)};
  store.set('reviews',all);dueLabel();
}
// puzzles from your opponents' slips: players rated about like you
const theirs=g=>!g.tags||!g.evals?[]:g.moves.flatMap((mv,i)=>mv.color!==g.color&&['Mistake','Miss','Blunder'].includes(g.tags[i])&&g.best[i]&&g.best[i]!==mv.u?
  [{i,num:Math.floor(i/2)+1,fen:mv.fen,san:mv.san,played:mv.u,best:g.best[i],bestWin:win(mv.color==='w'?g.evals[i]:-g.evals[i]),theirs:true,solved:false}]:[]);
// puzzles from strangers near your rating, found through your opponents' recent games
let strangers=store.get('strangers',[]).filter(x=>x.players);
const strangerPool=()=>strangers.map(x=>({g:{id:x.id,time:x.time,oppR:x.rating,players:x.players,color:x.color,moves:[],stranger:true},m:{...x.m,theirs:true,solved:false}}));
async function findStrangers(){
  const note=t=>{$('status').textContent=t};
  if(busy)return note('Still analyzing your games. Try again when that finishes.');
  const elo=store.get('elo'),names=[...new Set(Object.values(games).map(g=>g.opp))].sort(()=>Math.random()-.5),me=user.toLowerCase();
  if(!elo||!names.length)return note('Analyze your own games first, so I know your rating and where to look.');
  busy=true;stop=false;$('go').textContent='Stop';
  const used=new Set(strangers.map(x=>x.id));let done=0,found=0;
  try{
    for(const name of names.slice(0,12)){
      if(done>=5||stop)break;
      note('Looking for players near '+elo+'…');
      let list;try{const {archives}=await getJSON(`https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}/games/archives`);list=(await getJSON(archives[archives.length-1])).games}catch{continue}
      const fits=[];
      for(const g of list)if(g.rules==='chess'&&g.time_class==='rapid'&&g.pgn&&!used.has(g.url)&&![g.white.username,g.black.username].some(u=>u.toLowerCase()===me))
        for(const p of [g.white,g.black])if(Math.abs(p.rating-elo)<=100)fits.push({g,p});
      if(!fits.length)continue;
      const {g,p}=fits[Math.floor(Math.random()*fits.length)];used.add(g.url);
      let rec;try{rec=await analyze(g,p.username,(i,t)=>{$('progress').hidden=false;$('progress').value=(done+i/t)/5;note(`Checking a ${p.rating}-rated player's game, ${done+1} of 5…`)})}catch{continue}
      if(!rec)break;done++;
      for(const m of rec.mistakes){strangers.push({id:rec.id,time:rec.time,rating:p.rating,players:rec.players,color:rec.color,m});found++}
      strangers=strangers.slice(-150);store.set('strangers',strangers);
    }
    note(found?`${found} new puzzles from players near your rating are ready.`:'I could not find any new ones this time. Try again later.');
  }catch(e){note(e.message)}
  busy=false;stop=false;$('progress').hidden=true;$('go').textContent='Analyze my games';listMistakes();
}
const positions=()=>[...strangerPool(),...Object.values(games).flatMap(g=>[...g.mistakes,...theirs(g)].map(m=>({g,m})))];
function due(){const all=store.get('reviews',{}),now=Date.now();return positions().filter(x=>all[posKey(x.g,x.m)]?.due<=now)}
function dueLabel(){
  const all=store.get('reviews',{}),n=due().length,later=Object.values(all).filter(r=>r.due>Date.now()).length;
  $('due').textContent=n?`📅 Review ${n} due today`:later?`📅 Nothing due yet (${later} coming up)`:'📅 Reviews appear after you solve some';
  $('due').disabled=!n;
}
const nextPuzzle=()=>reviewing&&due().length?freePractice(true):freePractice();
async function freePractice(review){
  reviewing=review===true;
  const src=$('src').value;
  // every position you've been shown is remembered, so new ones come first
  const seen=store.get('seenPos',{}),done=store.get('reviews',{}),when=x=>seen[x.m.fen]||(done[posKey(x.g,x.m)]?1:0);
  const collect=()=>{const mineList=sorted().flatMap(g=>g.mistakes.map(m=>({g,m}))),others=[...sorted().flatMap(g=>theirs(g).map(m=>({g,m}))),...strangerPool()];
    return (src==='mine'?mineList:src==='others'?others:[...mineList,...others]).filter(rightColor)};
  let all=reviewing?due():collect();
  if(!reviewing&&src!=='mine'&&Object.keys(games).length){
    const left=all.filter(x=>x.m.theirs&&!when(x)).length;
    // running low: look up more players near your rating in the background
    if(left<4&&!busy&&!fetching)fetching=findStrangers().finally(()=>{fetching=null});
    if(!left&&fetching&&(src==='others'||all.every(when))){
      show('play');cur=null;lineNav=null;const wait=++token;
      info('Free practice',['Finding new positions from players near your rating. This can take a minute…'],[]);
      await fetching;if(wait!==token)return;all=collect();
    }
  }
  // free practice never gives the same position twice; Review is the place for old ones
  if(!reviewing)all=all.filter(x=>!when(x));
  if(!all.length){const why=!Object.keys(games).length?'Press "Analyze my games" first, so I have positions to give you.':'You have done every position in this filter. Play more games and press "Analyze my games", or pick another filter. Old ones come back under Review.';$('say').textContent=why;show('play');return info('Free practice',[why],[])}
  show('play');cur=null;lineNav=null;touched=true;moveList();
  const mine=++token;
  info('Free practice',['Finding you a position with something to win…'],[]);
  // random order, positions with a real chance for you first
  const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
  const pool=shuffle(all).sort((x,y)=>(y.m.bestWin>=58)-(x.m.bestWin>=58));
  let pick,goal,r,level;
  // choose which difficulty to aim for, based on your rating
  const elo=store.get('elo',1200),odds=mix(elo);
  let roll=Math.random();const want=Object.keys(odds).find(k=>(roll-=odds[k])<0)||'moderate';
  const rank={easy:0,moderate:1,hard:2};
  try{
    let close=9;
    for(const x of pool.slice(0,12)){
      const e=await evalFen(x.m.fen,DEPTH+2);if(mine!==token)return;
      const g=findGoal(x.m.fen,e);if(!g)continue;
      const l=difficulty(x.m.fen,e.pv[0],g,elo),off=Math.abs(rank[l]-rank[want]);
      if(off<close){close=off;pick=x;goal=g;r=e;level=l}
      if(!off)break;
    }
    if(!pick){pick=pool[0];r=await evalFen(pick.m.fen,DEPTH+2);if(mine!==token)return;goal={type:'defend',moves:2,text:'Stay out of trouble. There is nothing to win here, only a better move than yours.'};level='hard'}
  }catch(e){return info('Free practice',[e.message],[['Try another',freePractice]])}
  goal.level=level;goal.dirty=goal.counted=false;
  const log=store.get('seenPos',{});log[pick.m.fen]=Date.now();store.set('seenPos',log);
  solve(pick.g,pick.m,goal,r);
}
const seeGame=(g,m)=>['See the game',()=>g.stranger?window.open(g.id,'_blank','noopener'):review(g,m.i+1)];
function solve(g,m,goal,first){
  const side=m.fen.split(' ')[1],flip=side==='b',startBal=balance(m.fen,side);
  const prev=m.i>0?g.moves[m.i-1]:null,who=side==='w'?'White':'Black';
  const note=t=>{$('say').textContent=t};
  const draw=(fen,extra)=>{drawBoard(fen,flip,extra)};
  const label=()=>{const d=document.createElement('p');d.className='level '+goal.level;d.textContent={easy:'Easy',moderate:'Moderate',hard:'Hard'}[goal.level];$('ptext').prepend(d)};
  const edge=cp=>cp>=9000?'a forced checkmate':`${cp>=0?'+':'−'}${Math.abs(cp/100).toFixed(1)} for you`;
  // what you have to show for it, in words
  const reward=(fen,cp)=>{
    const c=new Chess(fen);if(c.isCheckmate())return 'Checkmate! That is the best reward there is.';
    const net=balance(fen,side)-startBal,why=strengths(fen,side);
    return `${trade(m.fen,fen,side)}${net>0?` That is ${net} point${net>1?'s':''} of material gained.`:''}${why.length?' Also, '+why.join(', and ')+'.':''} The engine now says ${edge(cp)}${cp>=300?', which is winning':cp>=150?', clearly better':cp>=50?', a bit better':cp>-50?', about even':', still worse, but better than what happened in the game'}.`;
  };
  const over=(trail,history,cp,head)=>{
    countSolved(m.fen);
    schedule(g,m,!goal.dirty);
    if(!goal.dirty&&!goal.counted){goal.counted=true;const n=store.get('streak',0)+1;store.set('streak',n);store.set('best',Math.max(n,store.get('best',0)));listMistakes()}
    const fen=trail[trail.length-1].fen,t=reward(fen,cp);
    solved({title:head,lines:['Goal: '+goal.text,...history,t],trail,flip,decorate:label,next:['Next puzzle ▶',nextPuzzle],
      extra:[['↻ Do it again',()=>solve(g,m,goal,first)],['Keep playing vs computer',()=>theory.spar(fen,side,trail[trail.length-1].last)],seeGame(g,m)]});
    note(t);
  };
  const mark=(fen,mv,ok)=>{
    draw(fen,{last:[mv.from,mv.to]});
    const sq=$('board').querySelector(`[data-sq=${mv.to}]`),b=document.createElement('b');
    sq.classList.add(ok?'yes':'no');b.className='badge onboard';b.style.background=ok?'#3fa34d':'#e23b3b';b.textContent=ok?'✓':'✗';b.setAttribute('aria-label',ok?'Correct move':'Wrong move');sq.append(b);
  };
  const verdict=c=>{$('ptext').firstElementChild.className='verdict '+c};
  const spoil=()=>{goal.dirty=true;schedule(g,m,false);store.set('streak',0);listMistakes()};
  // watch the whole idea, then see what it was worth
  const demo=async()=>{
    spoil();
    const at=++token,steps=walk(m.fen,first.pv,Math.min(16,goal.moves*2));
    const stop=[['Now you try',()=>solve(g,m,goal,first)],['Next position',nextPuzzle]];
    const said=[];
    for(let k=0;k<steps.length;k++){
      const x=steps[k];said.push(x.m.san);draw(x.fen,{last:[x.m.from,x.m.to]});
      info('Watch the idea',['Goal: '+goal.text,said.join(' ')],stop);note(k%2?'They answer '+x.m.san+'.':'You play '+x.m.san+'.');
      await new Promise(ok=>setTimeout(ok,1300));if(at!==token)return;
    }
    const x=steps[steps.length-1],c=new Chess(x.fen);
    const t=reward(x.fen,c.isCheckmate()?10000:first.cp);info('Watch the idea',['Goal: '+goal.text,said.join(' '),t],stop);note(t);
  };
  const step=(fen,found,last,history,best,trail=[{fen,last}])=>{
    ++token;const c=new Chess(fen);let sel=null,tries=0;
    const title=`Free practice: your move ${found+1}`;
    // a stranger's puzzle is from the analyzed player's side; an opponent's slip is from the other side of your game
    const head=found?'Keep going. You have not collected the reward yet.':`${versus(g)} · ${date(g.time)}. You are ${who}. ${g.stranger||m.theirs?'They':'In the game you'} played ${m.san}${g.stranger||m.theirs?' here':''}.`;
    const paint=(extra={})=>draw(fen,{last,onTap:tap,...extra});
    const mineAt=token,look=()=>best||evalFen(fen,DEPTH+2);
    const hint=hinter(flip);
    const buttons=[['Hint',async()=>{const r=await look();if(mineAt===token)note(hint(r.pv[0]))}],
      ['Show me this move',async()=>{spoil();const r=await look();if(mineAt!==token)return;addArrow(r.pv[0],flip);note(idea(fen,r).join(' ')+' Play it to continue.')}],
      ['Watch the whole idea',demo],['🔍 Analysis board',()=>toAnalysis(fen,flip,()=>step(fen,found,last,history,best,trail))],['Next position',nextPuzzle],seeGame(g,m)];
    const open=()=>{lineNav=null;paint();info(title,['Goal: '+goal.text,head,...history],buttons);label()};
    async function tap(sq){
      const p=c.get(sq);
      if(p&&p.color===c.turn()){sel=sq;return paint({sel,targets:c.moves({square:sq,verbose:true}).map(x=>x.to)})}
      if(!sel)return;const mv=c.moves({square:sel,verbose:true}).find(x=>x.to===sq);if(!mv)return;sel=null;
      const after=new Chess(fen);play(after,uci(mv));
      draw(after.fen(),{last:[mv.from,mv.to]});info(title,['Checking '+mv.san+'…'],[['Next position',nextPuzzle]]);
      const at=token;
      try{
        const r=await look();if(at!==token)return;
        const mate=after.isCheckmate();
        const a=after.isGameOver()?{cp:mate?-10000:0,pv:[]}:await evalFen(after.fen(),DEPTH+2);
        if(at!==token)return;
        const cp=-a.cp;
        const good=mate||uci(mv)===r.pv[0]||(win(r.cp)-win(cp)<5&&r.cp-cp<120&&(goal.type!=='mate'||a.mate<0));
        if(!good){
          // show the move, what punishes it and why, without giving the answer away
          const why=[problem(fen,uci(mv),a)];
          if(goal.type==='material')why.push('And it lets your chance to win material slip.');
          why.push(`The score goes from ${edge(r.cp)} to ${edge(cp)}.`);
          mark(after.fen(),mv,false);spoil();
          if(a.pv[0])addArrow(a.pv[0],flip);
          info(title,['✗ Wrong move: '+mv.san,...why,'Goal: '+goal.text],[['↻ Try again',open],...buttons]);
          verdict('no');label();lineNav={step:d=>{if(d<0)open()},token};note(`Not ${mv.san}. ${why.join(' ')}`);return;
        }
        const because=idea(fen,{pv:[uci(mv),...a.pv],cp,mate:a.mate<0?-a.mate:0}).join(' '),plan='';
        mark(after.fen(),mv,true);
        const why=['✓ Correct: '+mv.san,because+plan,'Goal: '+goal.text];
        const show=buttons=>{info(title,why,buttons);verdict('yes');label();note('Correct! '+because+plan)};
        show([]);
        // a short beat to see the tick, then the computer replies (the reason stays in the list)
        await new Promise(ok=>setTimeout(ok,1200));if(at!==token)return;
        const done=found+1,hist=[...history,`✓ ${done}. ${because}`];
        if(!found){m.solved=true;save();listMistakes()}
        const mineTrail=[...trail,{fen:after.fen(),last:[mv.from,mv.to],san:mv.san}];
        const end=(t,v,h)=>over(t,h,v,'Free practice: you got it');
        if(after.isGameOver())return end(mineTrail,cp,hist);
        const next=walk(after.fen(),a.pv,2),net=balance(after.fen(),side)-startBal;
        // collected: the gain is on the board and their best reply is not another capture
        // keep going only while you are clearly ahead (+1) and there is still material to collect; mates play to the end
        const collected=net>=1&&!next[0]?.loud,got=goal.type!=='mate'&&(collected||cp<100||!pending(after.fen(),a.pv,side,startBal));
        if(got)return end(mineTrail,cp,hist);
        note('Correct! Watch my reply…');
        const om=next[0].m,f2=next[0].fen,l2=[om.from,om.to],h2=[...hist,`They played ${om.san}`];
        const full=[...mineTrail,{fen:f2,last:l2,san:om.san}];
        if(new Chess(f2).isGameOver())return end(full,cp,h2);
        const now=balance(f2,side)-startBal;
        if((goal.type==='material'&&now>=goal.points&&!next[1]?.loud)||done>=MAXMOVES)return end(full,cp,h2);
        step(f2,done,l2,h2,null,full);
      }catch(e){if(at===token){open();note(e.message)}}
    }
    open();note(found?'Your move again.':'Find the move that starts it. Goal: '+goal.text);
  };
  step(m.fen,0,prev?[prev.u.slice(0,2),prev.u.slice(2,4)]:[],[],first);
}
$('free').onclick=()=>freePractice();$('src').value=store.get('src','mix');$('src').onchange=()=>store.set('src',$('src').value);$('due').onclick=()=>freePractice(true);dueLabel();
// buttons under the board
const jumpTo=i=>{if(lineNav?.token===token&&lineNav.jump)return lineNav.jump(i===0);if(cur){touched=true;review(cur.g,Math.max(0,Math.min(cur.g.moves.length,i)))}};
$('tfirst').onclick=()=>jumpTo(0);$('tlast').onclick=()=>jumpTo(1e4);
const arrowKey=key=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
$('tprev').onclick=()=>arrowKey('ArrowLeft');$('tnext').onclick=()=>arrowKey('ArrowRight');
$('tflip').onclick=flipBoard;
const soundLabel=()=>{$('tsound').textContent=muted?'🔇':'🔊'};
$('tsound').onclick=()=>{muted=!muted;store.set('muted',muted);soundLabel()};soundLabel();
const flash=(b,t)=>{const was=b.textContent;b.textContent=t;setTimeout(()=>b.textContent=was,1200)};
$('tfen').onclick=e=>navigator.clipboard?.writeText(boardFen).then(()=>flash(e.target,'Copied ✓'),()=>flash(e.target,'Could not copy'));
$('tsite').onclick=()=>{const id=cur?.g.id;if(id?.startsWith('https://www.chess.com/'))window.open(id,'_blank','noopener');else flash($('tsite'),'Open a game first')};
$('gsearch').oninput=listGames;
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName))return;
  if(e.key==='f')return flipBoard();
  if(e.key==='b')return [...$('pbtns').children].find(b=>/best move/i.test(b.textContent))?.click();
  const press=re=>[...$('pbtns').children].find(b=>re.test(b.textContent))?.click();
  if(e.key==='n')return press(/Next puzzle|Next position/);
  if(e.key==='r')return press(/Try again|Do it again|Retry/);
  if(e.key==='h')return press(/^Hint$/);
  if(e.key===' '||e.key==='Enter'){const b=[...$('pbtns').children].find(b=>/Next puzzle|Next position|Continue|Next ▶/.test(b.textContent));if(b){e.preventDefault();b.click()}}
});
// so Space works right after clicking a button
document.addEventListener('click',e=>e.target.closest?.('#pbtns button,#tools button,.sq')?.blur());
// replace the misspelled name saved by earlier versions, and drop that account's games
if(user.toLowerCase()==='aberrantkage05'){user='AbberantKage05';games={};store.set('user',user);store.set('games',games)}
$('user').value=user;
$('kind').value=store.get('kind','600');
$('kind').onchange=()=>{store.set('kind',$('kind').value);picked='';refresh();welcome();showRating();auto()};
$('go').onclick=async()=>{
  if(busy){stop=true;again=false;return}
  busy=true;stop=false;$('go').textContent='Stop';
  try{
    const name=$('user').value.trim();if(!name)throw new Error('Type your chess.com username.');
    if(name.toLowerCase()!==user.toLowerCase()){games=Object.fromEntries(Object.entries(games).filter(([,g])=>g.kind==='import'));save()}
    user=name;store.set('user',name);
    $('status').textContent='Getting your games from chess.com…';
    const list=await fetchGames(name,+$('count').value);
    if(!list.length)throw new Error('No games of that type found.');
    let n=0;
    for(const g of list){n++;if(games[g.url]?.v===3){games[g.url].tc=g.time_control;games[g.url].players=playersOf(g);games[g.url].clk=clocks(g.pgn);save();continue}
      const r=await analyze(g,name,(i,t)=>($('progress').hidden=false,$('progress').value=(n-1+i/t)/list.length,$('status').textContent=`Analyzing game ${n} of ${list.length} (move ${Math.ceil(i/2)} of ${Math.ceil(t/2)})…`));
      if(!r)break;for(const x of r.mistakes)x.solved=!!games[g.url]?.mistakes.find(o=>o.i===x.i)?.solved;games[g.url]=r;save();refresh();if(!touched&&sorted()[0])review(sorted()[0],0)}
    $('status').textContent=stop?'Stopped. Finished games are saved.':'Done. Open "Practice" to retry your mistakes.';
  }catch(e){$('status').textContent=e instanceof TypeError&&/fetch/i.test(e.message)?'Could not reach chess.com. Check your internet connection.':e.message}
  busy=false;$('progress').hidden=true;$('go').textContent='Analyze my games';refresh();if(!touched&&sorted()[0])review(sorted()[0],0);
  if(again){again=false;$('go').onclick()}
};
let tokenHook;
const theory=initTheory({$,store,explore,info,evalFen,line,play,uci,
  index:()=>cur&&(()=>{const {g,i}=cur;return ()=>review(g,i)})(),
  token:{bump:()=>++token,now:()=>token},
  // leaving a game review: clear its move list and graph
  clearSide:()=>{if(cur){$('side').dataset.flip=cur.g.color==='b'?'1':'0'}cur=null;lineNav=null;$('moves').innerHTML='';$('graph').hidden=true},
  arrows:(fn,jump)=>{lineNav={step:fn,jump,token}},
  arrow:(u,flip)=>addArrow(u,flip),
  board:(fen,flip,title,lines,buttons,last,tap,arrow,editing)=>{
    drawBoard(fen,flip,{last,onTap:tap,editing});addArrow(arrow,flip);info(title,lines,buttons);
    return{targets:(sel,targets)=>{drawBoard(fen,flip,{last,onTap:tap,sel,targets,editing})}};
  }
});
const analysis=initAnalysis({$,info,evalFen,line,play,uci,pieceSVG,token:{bump:()=>++token,now:()=>token},arrows:(fn,jump)=>{lineNav={step:fn,jump,token}},flipped:()=>false,
  board:(fen,flip,title,lines,buttons,last,tap,arrow,editing)=>{show('play');cur=null;drawBoard(fen,flip,{last,onTap:tap,editing});addArrow(arrow,flip);info(title,lines,buttons);
    return{targets:(sel,targets)=>drawBoard(fen,flip,{last,onTap:tap,sel,targets,editing})}}});
async function history(name,months,progress){
  const {archives}=await getJSON(`https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}/games/archives`);
  const list=archives.slice(-months),out=[];
  for(let k=0;k<list.length;k++){progress(`Getting month ${k+1} of ${list.length}…`);const d=await getJSON(list[k]);out.push(...d.games.filter(g=>g.rules==='chess'))}
  if(!out.length)throw new Error('No games found in that period.');
  return out;
}
// games pasted or loaded from a file are analyzed like the others and kept in the list
async function importGames(texts,side){
  const status=t=>$('status').textContent=t;
  if(busy)return status('Still analyzing. Try again when that finishes.');
  busy=true;stop=false;$('go').textContent='Stop';
  let done=0,bad=0,first=null;
  for(let n=0;n<texts.length&&!stop;n++){
    const text=texts[n],head=k=>text.match(new RegExp(`\\[${k} "([^"]*)"`))?.[1]||'';
    const white=head('White')||'White',black=head('Black')||'Black',res=head('Result');
    const mine=side==='auto'?(black.toLowerCase()===user.toLowerCase()?'b':'w'):side;
    const result=c=>res==='1/2-1/2'?'agreed':res===(c==='w'?'1-0':'0-1')?'win':'lost';
    let hash=0;for(const ch of text)hash=(hash*31+ch.charCodeAt(0))|0;
    const date=Date.parse(head('Date').replace(/\./g,'-'));
    const g={url:'pgn:'+hash,pgn:text,rules:'chess',time_class:'import',time_control:head('TimeControl'),end_time:Math.floor((date||Date.now())/1000),
      white:{username:white,rating:+head('WhiteElo')||0,result:result('w')},black:{username:black,rating:+head('BlackElo')||0,result:result('b')}};
    try{
      if(!games[g.url]||games[g.url].color!==mine){
        const rec=await analyze(g,mine==='w'?white:black,(i,t)=>{$('progress').hidden=false;$('progress').value=(n+i/t)/texts.length;status(`Analyzing import ${n+1} of ${texts.length}…`)});
        if(!rec)break;if(!rec.moves.length)throw 0;games[g.url]=rec;save();
      }
      done++;first||=games[g.url];
    }catch{bad++}
  }
  busy=false;stop=false;$('progress').hidden=true;$('go').textContent='Analyze my games';
  status(`Imported ${done} game${done===1?'':'s'}.${bad?` ${bad} could not be read.`:''}`);
  show('games');if(first){touched=true;review(first,0)}
}
more=initMore({$,store,sorted,refresh,review,show,flash:(b,t)=>flash(b,t),history,importGames,cur:()=>cur,sideLine:()=>!!lineNav&&lineNav.token===token,setDepth:d=>{DEPTH=d;barCache.clear()}});
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.v));
$('pcolor').onchange=listMistakes;
$('phase').onchange=listMistakes;
let ratingId=0,ratingTimer;
async function showRating(){
  const id=++ratingId,name=$('user').value.trim(),el=$('rating'),k=$('kind').value;
  if(!name){el.textContent='';return}
  try{
    const base='https://api.chess.com/pub/player/'+encodeURIComponent(name.toLowerCase());
    const [who,stats]=await Promise.all([getJSON(base),getJSON(base+'/stats')]);
    if(id!==ratingId)return;
    const shown=who.url?.split('/').pop()||name;
    const r=stats.chess_rapid?.last?.rating;if(r)store.set('elo',r);remember(shown,r?'Rapid '+r:'');
    const types=k==='all'?['rapid','blitz','bullet','daily']:[k==='600'?'rapid':k];
    el.textContent='';const head=document.createElement('b');head.textContent=shown;el.append(head);
    for(const t of types){const s=stats['chess_'+t],line=document.createElement('div');
      line.textContent=t[0].toUpperCase()+t.slice(1)+': '+(s?.best?`highest ${s.best.rating}`:'no highest rating yet')+(s?.last?` · now ${s.last.rating}`:'');el.append(line)}
  }catch(e){if(id===ratingId)el.textContent=e instanceof TypeError?'Could not reach chess.com.':'No player found with that username.'}
}
$('user').onblur=()=>$('suggest').hidden=true;$('user').onfocus=()=>suggest();
$('user').oninput=()=>{suggest();clearTimeout(ratingTimer);ratingTimer=setTimeout(showRating,600)};
let again=false;
function known(){
  const m=new Map(),add=(n,note)=>m.set(n.toLowerCase(),{name:n,note});
  for(const g of Object.values(games).sort((a,b)=>a.time-b.time))add(g.opp,g.kind+' '+g.oppR+' when you played');
  for(const x of store.get('seen',[{name:'AbberantKage05',note:''}]))add(x.name,x.note);
  return [...m.values()];
}
function remember(name,note){store.set('seen',[...store.get('seen',[]).filter(x=>x.name.toLowerCase()!==name.toLowerCase()),{name,note}])}
function suggest(){
  const q=$('user').value.trim().toLowerCase(),box=$('suggest');box.innerHTML='';
  const hits=q?known().filter(x=>x.name.toLowerCase().includes(q)&&x.name.toLowerCase()!==q).slice(0,6):[];
  for(const x of hits){const b=document.createElement('button'),n=document.createElement('b'),s=document.createElement('small');n.textContent=x.name;s.textContent=x.note;b.append(n,s);
    b.onpointerdown=e=>e.preventDefault();
    b.onclick=()=>{$('user').value=x.name;box.hidden=true;showRating();auto()};box.append(b)}
  box.hidden=!hits.length;
}
function auto(){if(!$('user').value.trim())return;touched=false;if(busy){stop=true;again=true}else $('go').onclick()}
$('user').onchange=()=>{clearTimeout(ratingTimer);showRating();auto()};$('count').value=store.get('count','10');$('count').onchange=()=>{store.set('count',$('count').value);auto()};
function welcome(){view=tab;cur=null;moveList();explore(new Chess().fen(),false,'Try any move',['Tap or drag a piece. Your games load in the list by themselves.'],[])}
$('ask').onsubmit=askProfessor;
show('games');welcome();showRating();auto();

// progress lives in this browser only, so let it be saved to a file and brought back
const KEEP=['games','user','kind','count','seen','elo','theory','muted','streak','best','reviews','seenPos','strangers','src','bestArrow','theme','coords','evalbar','depth','volume','goal','autonext','marks','notes','daily'];
$('bhelp').onclick=()=>{$('help').hidden=!$('help').hidden;if(!$('help').hidden)$('help').scrollIntoView({block:'nearest'})};
$('bsave').onclick=()=>{const data={};for(const k of KEEP){const v=store.get(k,null);if(v!==null)data[k]=v}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'chess-coach',data})],{type:'application/json'}));a.download='chess-coach-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('bload').onclick=()=>$('bfile').click();
$('bfile').onchange=async()=>{const f=$('bfile').files[0];$('bfile').value='';if(!f)return;
  try{const j=JSON.parse(await f.text());if(j.app!=='chess-coach'||!j.data)throw 0;
    if(!confirm('Replace the progress in this browser with the backup?'))return;
    for(const k of KEEP)if(k in j.data)store.set(k,j.data[k]);location.reload()}
  catch{$('status').textContent='That file is not a Chess Coach backup.'}};
navigator.storage?.persist?.().catch(()=>{});

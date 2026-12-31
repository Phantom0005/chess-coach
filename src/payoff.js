import {Chess} from 'chess.js';
const VAL={p:1,n:3,b:3,r:5,q:9,k:0},NAME={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen'};
export const balance=(fen,side)=>new Chess(fen).board().flat().reduce((n,p)=>p?n+(p.color===side?1:-1)*VAL[p.type]:n,0);
// positions along an engine line, each with the move that led there
export function walk(fen,pv,max=14){
  const c=new Chess(fen),o=[];
  for(const u of pv.slice(0,max)){let m;try{m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}catch{break}o.push({fen:c.fen(),m,loud:!!(m.captured||m.promotion)})}
  return o;
}
// what there is to get from this position, or null if the best move only keeps you out of trouble
export function findGoal(fen,r){
  const side=fen.split(' ')[1];
  if(r.mate>0)return{type:'mate',moves:r.mate,text:`Force checkmate (in ${r.mate} move${r.mate>1?'s':''}).`};
  const start=balance(fen,side),steps=walk(fen,r.pv),bal=steps.map(s=>balance(s.fen,side)-start);
  // the first of your moves after which a gain holds: nothing in the next few moves takes it back
  for(let i=0;i<steps.length&&i<=10;i+=2){
    const next=steps[i+1];
    const rest=bal.slice(i,i+5),keep=Math.min(...rest);
    const settled=next?(!next.loud||(bal[i+2]!==undefined&&bal[i+2]>=1)):true;
    if(bal[i]>=1&&keep>=1&&settled&&r.cp>=100&&(rest.length>=3||!next))
      return{type:'material',points:keep,moves:i/2+1,text:`Win material: end up at least ${keep} point${keep>1?'s':''} ahead of where you are now.`};
  }
  if(r.cp>=100)return{type:'position',moves:1,text:`Get a clearly better position (about +${(r.cp/100).toFixed(1)}).`};
  return null;
}
// "you won a knight, you gave up a pawn"
export function trade(from,to,side){
  const count=fen=>{const o={w:{},b:{}};for(const p of new Chess(fen).board().flat())if(p&&p.type!=='k')o[p.color][p.type]=(o[p.color][p.type]||0)+1;return o};
  const a=count(from),z=count(to),them=side==='w'?'b':'w';
  const lost=c=>['q','r','b','n','p'].flatMap(t=>{const n=(a[c][t]||0)-(z[c][t]||0);return n>0?[n>1?`${n} ${NAME[t]}s`:`a ${NAME[t]}`]:[]}).join(' and ');
  const won=lost(them),gave=lost(side);
  return won?`You won ${won}${gave?' and gave up '+gave:''}.`:gave?`You gave up ${gave}.`:'No pieces were traded.';
}
// plain reasons a position is good even without extra material
export function strengths(fen,side){
  const c=new Chess(fen),them=side==='w'?'b':'w',out=[],board=c.board().flat().filter(Boolean);
  const moves=color=>{const p=fen.split(' ');p[1]=color;p[3]='-';try{return new Chess(p.join(' ')).moves().length}catch{return null}};
  const mine=moves(side),theirs=moves(them);
  if(mine&&theirs&&mine>=theirs+8)out.push(`your pieces have far more room (${mine} possible moves against ${theirs})`);
  const king=board.find(p=>p.type==='k'&&p.color===them);
  if(king&&'de'.includes(king.square[0])&&board.some(p=>p.type==='q'&&p.color===side))out.push('their king is still stuck in the middle');
  const home=board.filter(p=>p.color===them&&'nb'.includes(p.type)&&p.square[1]===(them==='w'?'1':'8')).length;
  const homeMine=board.filter(p=>p.color===side&&'nb'.includes(p.type)&&p.square[1]===(side==='w'?'1':'8')).length;
  if(home>homeMine)out.push('you are ahead in development');
  const hit=board.filter(p=>p.color===them&&p.type!=='k'&&c.attackers(p.square,side).length&&!c.attackers(p.square,them).length);
  if(hit.length)out.push(`their ${NAME[hit[0].type]} on ${hit[0].square} is undefended and under attack`);
  return out;
}

const WORTH={...VAL,k:100};
// pins and skewers made by the piece now standing on sq
function lineTactic(c,sq,color){
  const p=c.get(sq),dirs={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};
  const rays=p.type==='q'?[...dirs.b,...dirs.r]:dirs[p.type];if(!rays)return null;
  for(const [df,dr] of rays){
    const seen=[];let f=sq.charCodeAt(0)-97,r=+sq[1]-1;
    while(seen.length<2){f+=df;r+=dr;if(f<0||f>7||r<0||r>7)break;const s='abcdefgh'[f]+(r+1),q=c.get(s);if(q){if(q.color===color)break;seen.push({...q,square:s})}}
    if(seen.length<2)continue;const [a,b]=seen;
    if(WORTH[b.type]>WORTH[a.type]&&a.type!=='p'&&(b.type==='k'||WORTH[b.type]>WORTH[p.type]))return{kind:'pin',text:`pins the ${a.type==='p'?'pawn':NAME[a.type]} on ${a.square} to the ${b.type==='k'?'king':NAME[b.type]} behind it`};
    if(WORTH[a.type]>WORTH[b.type]&&b.type!=='p'&&WORTH[a.type]>WORTH[p.type])return{kind:'skewer',text:`skewers the ${a.type==='k'?'king':NAME[a.type]}, so the ${NAME[b.type]} behind it falls`};
  }
  return null;
}
// what a move does: used both to explain it and to judge how hard it is to see
export function motifs(fen,u){
  const c=new Chess(fen),m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}),them=m.color==='w'?'b':'w',out=[];
  if(c.isCheckmate())return[{kind:'mate',text:'is checkmate'}];
  if(m.captured){
    const back=c.attackers(m.to,them).length>0;
    if(!back)out.push({kind:'free',text:`takes the ${NAME[m.captured]} on ${m.to} for free`});
    else if(VAL[m.captured]>VAL[m.piece])out.push({kind:'free',text:`wins material: it takes a ${NAME[m.captured]} with a ${NAME[m.piece]||'king'}`});
    else out.push({kind:'trade',text:`takes the ${NAME[m.captured]} on ${m.to}`});
  }
  const board=c.board().flat().filter(p=>p&&p.color===them);
  const hit=board.filter(p=>c.attackers(p.square,m.color).includes(m.to)&&(p.type==='k'||VAL[p.type]>VAL[m.piece]||!c.attackers(p.square,them).length&&p.type!=='p'));
  if(hit.length>1)out.push({kind:'fork',text:`forks the ${hit.map(p=>(p.type==='k'?'king':NAME[p.type])+' on '+p.square).join(' and the ')}, and only one can be saved`});
  else if(hit.length&&hit[0].type!=='k')out.push({kind:'threat',text:`attacks the ${NAME[hit[0].type]} on ${hit[0].square}`});
  const line=lineTactic(c,m.to,m.color);if(line)out.push(line);
  if(c.inCheck())out.push({kind:'check',text:'gives check, so they must answer it'});
  else{ // would you have mate next move if they did nothing?
    const p=c.fen().split(' ');p[1]=m.color;p[3]='-';
    try{const n=new Chess(p.join(' '));if(n.moves().some(x=>x.endsWith('#')))out.push({kind:'matethreat',text:'threatens checkmate next move'})}catch{}
  }
  if(!out.length){
    if(m.san.startsWith('O-'))out.push({kind:'quiet',text:'gets your king safe and brings a rook into play'});
    else if('nb'.includes(m.piece)&&'18'.includes(m.from[1]))out.push({kind:'quiet',text:`develops your ${NAME[m.piece]} to a more active square`});
    else if(m.piece==='p')out.push({kind:'quiet',text:'is a pawn move that takes space and takes squares away from their pieces'});
    else out.push({kind:'quiet',text:'improves the piece and keeps your position together'});
  }
  return out;
}
// how hard the idea is to spot at this rating
export function difficulty(fen,u,goal,elo){
  const kinds=motifs(fen,u).map(x=>x.kind),has=(...k)=>k.some(x=>kinds.includes(x));
  if(goal.type==='mate')return goal.moves===1?'easy':goal.moves===2||(goal.moves===3&&elo>=1600)?'moderate':'hard';
  if(goal.type!=='material')return'hard';
  if(has('free')&&goal.moves===1)return'easy';
  const forcing=has('fork','pin','skewer','check','matethreat','free','trade','threat');
  return forcing&&goal.moves<=(elo>=1000?3:2)?'moderate':'hard';
}
// how often each kind of puzzle should come up
export const mix=elo=>elo<1000?{easy:.5,moderate:.45,hard:.05}:elo<1600?{easy:.35,moderate:.55,hard:.1}:{easy:.2,moderate:.5,hard:.3};

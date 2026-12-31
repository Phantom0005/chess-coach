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
    if(bal[i]>=1&&keep>=1&&settled&&r.cp>=50&&(rest.length>=3||!next))
      return{type:'material',points:keep,moves:i/2+1,text:`Win material: end up at least ${keep} point${keep>1?'s':''} ahead of where you are now.`};
  }
  if(r.cp>=150)return{type:'position',moves:3,text:`Get a clearly better position (about +${(r.cp/100).toFixed(1)}).`};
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

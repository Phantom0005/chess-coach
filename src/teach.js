// talks through a move the way a coach would: the problem, the idea, the follow-up, the payoff.
// Everything said here is read off the board and the engine's line.
import {Chess} from 'chess.js';
import {walk,balance,trade,motifs} from './payoff.js';
const NAME={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'},VAL={p:1,n:3,b:3,r:5,q:9,k:100};
const COLOR={w:'White',b:'Black'};
const join=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
const move=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
const pieces=(c,color)=>c.board().flat().filter(p=>p&&p.color===color);
// what one move changes, said from the point of view of whoever plays it
function ideas(fen,u){
  const before=new Chess(fen),c=new Chess(fen),m=c.move(move(u)),me=m.color,them=me==='w'?'b':'w',out=[];
  if(c.isCheckmate())return['it is checkmate, game over'];
  const hanging=(b,sq,by,own)=>b.attackers(sq,by).length&&(!b.attackers(sq,own).length||Math.min(...b.attackers(sq,by).map(a=>VAL[b.get(a).type]))<VAL[b.get(sq).type]);
  if(m.captured)out.push(c.attackers(m.to,them).length?`it takes the ${NAME[m.captured]} on ${m.to}`:`it grabs the ${NAME[m.captured]} on ${m.to}, and nothing can take you back`);
  if(m.san.startsWith('O-'))out.push('it gets your king out of the middle and wakes up the rook');
  if(m.piece!=='k'&&hanging(before,m.from,them,me)&&!hanging(c,m.to,them,me))out.push(`it gets your ${NAME[m.piece]} out of trouble`);
  const hit=pieces(c,them).filter(p=>c.attackers(p.square,me).includes(m.to)&&(p.type==='k'||VAL[p.type]>VAL[m.piece]||hanging(c,p.square,me,them)));
  const named=hit.filter(p=>p.type!=='k');
  if(hit.length>1)out.push(`it hits two things at once, the ${join(hit.map(p=>NAME[p.type]+' on '+p.square))}, and they can only save one`);
  else if(named.length)out.push(`it goes after the ${NAME[named[0].type]} on ${named[0].square}, so they have to react instead of doing their own thing`);
  else{const poke=pieces(c,them).find(p=>p.type!=='k'&&c.attackers(p.square,me).includes(m.to));
    if(poke&&!m.captured)out.push(`it puts pressure on the ${NAME[poke.type]} on ${poke.square}`)}
  const saved=pieces(c,me).filter(p=>p.type!=='k'&&p.square!==m.to&&before.get(p.square)?.type===p.type&&hanging(before,p.square,them,me)&&!hanging(c,p.square,them,me));
  if(saved.length)out.push(`it covers your ${join(saved.map(p=>NAME[p.type]+' on '+p.square))}, which was loose`);
  // what would you do next if they ignored it?
  if(!c.inCheck()){
    const p=c.fen().split(' ');p[1]=me;p[3]='-';
    try{const n=new Chess(p.join(' ')),had=new Set(before.moves());
      for(const x of n.moves({verbose:true}).sort((a,b)=>VAL[a.piece]-VAL[b.piece])){
        if(x.from!==m.to&&had.has(x.san))continue;
        const d=new Chess(n.fen());d.move(x.san);if(hanging(d,x.to,them,me))continue;
        const big=pieces(d,them).filter(q=>d.attackers(q.square,me).includes(x.to)&&(q.type==='k'||VAL[q.type]>VAL[x.piece]));
        if(big.length>1){out.push(`it threatens ${x.san} next, forking the ${join(big.map(q=>NAME[q.type]+' on '+q.square))}`);break}
      }
    }catch{}
  }
  for(const x of motifs(fen,u))if(['pin','skewer','matethreat'].includes(x.kind))out.push('it '+x.text);
  if(c.inCheck())out.push('it comes with check, so they get no time to breathe');
  if(!out.length){
    if('nb'.includes(m.piece)&&'18'.includes(m.from[1]))out.push(`it brings your ${NAME[m.piece]} into the game`);
    else if(['d4','e4','d5','e5','c4','c5'].includes(m.to))out.push('it fights for the centre, and whoever owns the centre gets the easier pieces');
    else if(m.piece==='p')out.push('it gains space and takes squares away from their pieces');
    else if(m.piece==='r')out.push('it puts the rook somewhere it has more say');
    else if(m.piece==='k')out.push('it tucks the king somewhere safer before anything starts');
    else out.push(`it moves the ${NAME[m.piece]} to a better square and keeps everything defended`);
  }
  return out;
}
// the line in words: "if they try Bf5+, you step aside with Kb8"
function story(steps){
  const out=[];
  for(let i=1;i<steps.length&&out.length<3;i+=2){
    const t=steps[i].m,y=steps[i+1]?.m;if(!y&&!t.captured&&!t.san.includes('+')&&!t.san.includes('#'))break;
    const theirs=t.san.includes('#')?`${t.san}, checkmate`:t.captured?`${t.san}, taking your ${NAME[t.captured]}`:t.san.includes('+')?`the check ${t.san}`:t.san;
    let s=(i===1?'If they try ':'Then if ')+theirs;
    if(y){
      const how=y.san.includes('#')?`you finish it with ${y.san}. Checkmate`:y.captured?`you hit back with ${y.san}, taking their ${NAME[y.captured]}`:t.san.includes('+')?`you simply step out with ${y.san}`:y.san.includes('+')?`you come in with check, ${y.san}`:`you carry on with ${y.san}`;
      s+=', '+how;
    }
    out.push(s+'.');
  }
  return out.join(' ');
}
// follow the line until the trading stops
function settled(fen,pv){const s=walk(fen,pv,12);let n=Math.min(5,s.length);while(n<s.length&&(s[n-1]?.loud||s[n]?.loud))n++;return s.slice(0,n)}
const feel=cp=>cp>9000?'you have a forced mate':cp>350?'you are just winning':cp>150?'you are clearly better':cp>50?'you are a bit better':cp>-50?'it is about even':cp>-150?'you are a bit worse':cp>-350?'you are clearly worse':'you are in deep trouble';
// what is wrong with a move, without giving the answer away
export function problem(fen,u,after){
  const c=new Chess(fen),m=c.move(move(u)),them=c.turn();
  if(!after.pv.length)return`${m.san} lets the advantage go.`;
  const mid=c.fen(),steps=settled(mid,after.pv),r=steps[0]?.m;
  if(!r)return`${m.san} lets the advantage go.`;
  if(after.mate>0)return`The problem with ${m.san}: ${COLOR[them]} has a forced checkmate, starting with ${r.san}.`;
  const mine=ideas(mid,after.pv[0]).map(x=>x.replace(/your /g,'MY ').replace(/their |the (?=(pawn|knight|bishop|rook|queen) on)/g,'their ').replace(/MY /g,'their ').replace(/^it /,''));
  let s=`The problem with ${m.san} is that ${COLOR[them]} gets ${r.san}`;
  const bits=[];
  if(r.captured)bits.push(`takes your ${NAME[r.captured]} on ${r.to}`);
  const b=new Chess(steps[0].fen),hit=pieces(b,m.color).filter(p=>b.attackers(p.square,them).includes(r.to)&&(p.type==='k'||VAL[p.type]>VAL[r.piece]||!b.attackers(p.square,m.color).length));
  if(hit.length)bits.push(hit.length>1?`hits your ${join(hit.map(p=>NAME[p.type]+' on '+p.square))} at once`:hit[0].type==='k'?'checks your king':`attacks your ${NAME[hit[0].type]} on ${hit[0].square}`);
  else if(r.san.includes('+'))bits.push('comes with check');
  s+=bits.length?', which '+join(bits)+'.':mine.length?' and takes over the initiative.':'.';
  const lost=balance(mid,m.color)-balance(steps[steps.length-1].fen,m.color);
  if(lost>0)s+=` Play it out (${steps.map(x=>x.m.san).join(' ')}) and ${trade(mid,steps[steps.length-1].fen,m.color).replace(/^Y/,'y').replace(/\.$/,'')}.`;
  return s;
}
// why the good move is good: the idea, the follow-up, where you end up
export function idea(fen,best){
  const steps=settled(fen,best.pv);if(!steps.length)return[];
  const m=steps[0].m,side=m.color,out=[];
  const why=ideas(fen,best.pv[0]);
  out.push(`${m.san} is the move. Why? Because ${join(why.sort((a,b)=>/threatens|two things|checkmate/.test(b)-/threatens|two things|checkmate/.test(a)).slice(0,3))}.`);
  const s=story(steps);if(s)out.push(s);
  const end=steps[steps.length-1].fen,gain=balance(end,side)-balance(fen,side);
  out.push(best.mate>0?'And it ends in checkmate.':gain>0?`When the dust settles: ${trade(fen,end,side).replace(/^Y/,'y').replace(/\.$/,'')}, and ${feel(best.cp)}.`:gain<0&&best.cp>50?`Yes, you give up some material, but ${feel(best.cp)} for it.`:`Bottom line: ${feel(best.cp)}.`);
  return out;
}
export function teach(fen,best,played,after){
  const same=!played||played===best.pv[0];
  return[...(same||!after?[]:[problem(fen,played,after)]),...idea(fen,best)];
}

// numbers worked out from an analyzed game: accuracy, turning points, clocks, captured pieces, PGN
import {Chess} from 'chess.js';
const win=cp=>100/(1+Math.exp(-0.00368208*Math.max(-1500,Math.min(1500,cp))));
const BAD=['Inaccuracy','Mistake','Miss','Blunder'];
export const clocks=pgn=>[...String(pgn||'').matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map(m=>+m[1]*3600+ +m[2]*60+ +m[3]);
export const openingFromPgn=pgn=>{const m=String(pgn||'').match(/\[ECOUrl "[^"]*\/openings\/([^"]+)"\]/);if(!m)return'';
  const words=m[1].split('-'),end=words.findIndex(w=>/^\d/.test(w));return words.slice(0,end<0?words.length:end).join(' ')};
export const clockText=s=>s===undefined?'':s<20?s.toFixed(1)+'s':`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
// seconds spent on ply k, from the same player's previous clock
export function spent(g,k){
  if(g.clk?.[k]===undefined)return;
  const [base,inc=0]=String(g.tc||'').split('+').map(Number),before=k>1?g.clk[k-2]:base;
  return before===undefined||!isFinite(before)?undefined:Math.max(0,before-g.clk[k]+inc);
}
export function timeFlag(g,k){
  if(!BAD.includes(g.tags?.[k])||g.clk?.[k]===undefined)return'';
  const used=spent(g,k);
  if(g.clk[k]<20)return'time trouble';
  return used!==undefined&&used<3&&g.clk[k]>120?'played too fast':'';
}
export const forced=m=>new Chess(m.fen).moves().length===1;
const pieces=fen=>fen.split(' ')[0].replace(/[^nbrqNBRQ]/g,'').length;
export const phaseOf=(g,k)=>k<24?'Opening':pieces(g.moves[k].fen)<=6?'Endgame':'Middlegame';
// same shape as the accuracy score popular sites use: each move's lost winning chance, then averaged
function accuracy(list){
  if(!list.length)return null;
  const a=list.map(x=>Math.max(1,Math.min(100,103.1668*Math.exp(-.04354*x))-3.1669));
  const mean=a.reduce((n,x)=>n+x,0)/a.length,harm=a.length/a.reduce((n,x)=>n+1/x,0);
  return Math.round((mean+harm)/2*10)/10;
}
export function report(g){
  if(!g.evals||!g.tags)return null;
  const side={w:{loss:[],cp:0,n:0,phase:{Opening:[],Middlegame:[],Endgame:[]}},b:{loss:[],cp:0,n:0,phase:{Opening:[],Middlegame:[],Endgame:[]}}},swings=[];
  g.moves.forEach((m,k)=>{
    const s=m.color==='w'?1:-1,before=s*g.evals[k],after=s*g.evals[k+1],drop=Math.max(0,win(before)-win(after));
    if(forced(m))return;
    const x=side[m.color],loss=g.best?.[k]===m.u?0:drop;
    x.loss.push(loss);x.phase[phaseOf(g,k)].push(loss);
    x.cp+=Math.max(0,Math.min(1000,before)-Math.max(-1000,Math.min(1000,after)));x.n++;
    if(loss>=15)swings.push({k,swing:Math.round(loss)});
  });
  const out={turning:swings.sort((a,b)=>b.swing-a.swing).slice(0,3)};
  for(const c of 'wb'){const x=side[c];out[c]={accuracy:accuracy(x.loss),acpl:x.n?Math.round(x.cp/x.n):0,phase:Object.fromEntries(Object.entries(x.phase).map(([p,l])=>[p,accuracy(l)]))}}
  return out;
}
export function takeaway(g){
  const mine=g.moves.map((m,k)=>k).filter(k=>g.moves[k].color===g.color),n=(...t)=>mine.filter(k=>t.includes(g.tags[k])).length;
  if(mine.some(k=>timeFlag(g,k)==='played too fast'))return'A slip was played in under 3 seconds with plenty of time. Slow down on sharp moves.';
  if(mine.some(k=>timeFlag(g,k)==='time trouble'))return'Time ran short and a slip followed. Save more clock for the end.';
  if(n('Blunder'))return'Before each move, check what they can capture or check in reply.';
  if(n('Miss'))return'Look at checks, captures and threats every turn so chances do not slip by.';
  if(n('Mistake','Inaccuracy')>2)return'Compare two candidate moves before choosing.';
  if(n('Mistake','Inaccuracy'))return'Only small slips. Look again at the turning points above.';
  return'A clean game. Keep doing what you did here.';
}
// pieces each side has lost, and who is ahead
const START={p:8,n:2,b:2,r:2,q:1},VAL={p:1,n:3,b:3,r:5,q:9};
export function captured(fen){
  const left={w:{},b:{}};for(const ch of fen.split(' ')[0]){const t=ch.toLowerCase();if(t in VAL){const c=ch===t?'b':'w';left[c][t]=(left[c][t]||0)+1}}
  const out={w:'',b:'',diff:0};
  for(const c of 'wb')for(const t of 'qrbnp'){const have=left[c][t]||0;out[c]+=({w:{p:'♙',n:'♘',b:'♗',r:'♖',q:'♕'},b:{p:'♟',n:'♞',b:'♝',r:'♜',q:'♛'}})[c][t].repeat(Math.max(0,START[t]-have));out.diff+=(c==='w'?1:-1)*have*VAL[t]}
  return out;
}
export function pgnOf(g,notes={},rich=true){
  const [a,b]=(g.players||['White','Black']).map(x=>x.replace(/ \(\d+\)$/,''));
  const res=g.result==='Draw'?'1/2-1/2':(g.result==='Won')===(g.color==='w')?'1-0':'0-1';
  let out=`[White "${a}"]\n[Black "${b}"]\n[Result "${res}"]\n\n`;
  g.moves.forEach((m,k)=>{
    if(k%2===0)out+=`${k/2+1}. `;else if(rich)out+=`${(k+1)/2}... `;
    const mark={Brilliant:'!!',Great:'!',Inaccuracy:'?!',Mistake:'?',Blunder:'??'}[g.tags?.[k]]||'';
    out+=m.san+(rich?mark:'')+' ';
    if(rich){const bits=[];if(g.evals)bits.push(`[%eval ${(g.evals[k+1]/100).toFixed(2)}]`);if(g.clk?.[k]!==undefined){const s=g.clk[k];bits.push(`[%clk ${Math.floor(s/3600)}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}]`)}
      if(notes[k])bits.push(notes[k].replace(/[{}]/g,''));if(bits.length)out+=`{${bits.join(' ')}} `}
  });
  return out+res+'\n';
}

// results over the last few months, straight from chess.com (no engine), for you or anyone you look up
import {openingFromPgn} from './report.js';
const DRAWS=['agreed','repetition','stalemate','insufficient','50move','timevsinsufficient'];
export function rows(list,name){
  const me=name.toLowerCase();
  return list.map(g=>{const white=g.white.username.toLowerCase()===me,p=white?g.white:g.black,o=white?g.black:g.white;
    const res=p.result==='win'?'W':DRAWS.includes(p.result)?'D':'L';
    const end=res==='W'?o.result:p.result;
    return{t:g.end_time,c:white?'White':'Black',res,opp:o.username,or:o.rating,r:p.rating,url:g.url,kind:g.time_class,
      opening:openingFromPgn(g.pgn)||'Unknown',how:{checkmated:'Checkmate',resigned:'Resignation',timeout:'Timeout',abandoned:'Abandoned',stalemate:'Stalemate',repetition:'Repetition',insufficient:'Not enough pieces',timevsinsufficient:'Not enough pieces',agreed:'Agreement','50move':'50-move rule'}[end]||'Other'};
  }).sort((a,b)=>a.t-b.t);
}
const tally=list=>{const n=list.length,w=list.filter(x=>x.res==='W').length,d=list.filter(x=>x.res==='D').length;return{n,w,d,l:n-w-d,pct:n?Math.round((w+d/2)/n*100):0}};
const line=t=>`${t.n} games · ${t.w}W ${t.d}D ${t.l}L · ${t.pct}%`;
const group=(list,key)=>{const m=new Map();for(const x of list){const k=key(x);if(k===null)continue;m.has(k)?m.get(k).push(x):m.set(k,[x])}return[...m].map(([k,v])=>[k,tally(v),v])};
export function sections(list){
  const out=[],add=(title,lines)=>lines.length&&out.push({title,lines});
  add('Overall',[line(tally(list)),...group(list,x=>x.c).map(([k,t])=>`${k}: ${line(t)}`)]);
  add('How games end',group(list,x=>x.how).sort((a,b)=>b[1].n-a[1].n).map(([k,t])=>`${k}: ${t.n} (you won ${t.w}, lost ${t.l})`));
  for(const c of ['White','Black'])add(`Openings as ${c}`,group(list.filter(x=>x.c===c),x=>x.opening).sort((a,b)=>b[1].n-a[1].n).slice(0,8).map(([k,t])=>`${k}: ${line(t)}`));
  const enough=group(list,x=>`${x.opening} (${x.c})`).filter(x=>x[1].n>=5).sort((a,b)=>b[1].pct-a[1].pct);
  add('Best openings (5+ games)',enough.slice(0,3).map(([k,t])=>`${k}: ${t.pct}%`));
  add('Worst openings (5+ games)',enough.slice(-3).reverse().map(([k,t])=>`${k}: ${t.pct}%`));
  add('Most played opponents',group(list,x=>x.opp).filter(x=>x[1].n>1).sort((a,b)=>b[1].n-a[1].n).slice(0,8).map(([k,t])=>`${k}: ${t.w}W ${t.d}D ${t.l}L`));
  // the next game after 1, 2 or 3+ losses in a row, and after a win
  let streak=0;const after={'After a win':[],'After 1 loss':[],'After 2 losses':[],'After 3+ losses':[]};
  let prev=null;for(const x of list){if(prev&&x.t-prev.t<3*3600){if(prev.res==='W')after['After a win'].push(x);else if(streak)after[streak>=3?'After 3+ losses':streak===2?'After 2 losses':'After 1 loss'].push(x)}streak=x.res==='L'?streak+1:0;prev=x}
  add('Tilt check',Object.entries(after).filter(([,v])=>v.length).map(([k,v])=>`${k}: ${tally(v).pct}% over ${v.length}`));
  let n=0,last=0;const nth=list.map(x=>{n=x.t-last<3600?n+1:1;last=x.t;return n});
  add('Long sessions',[['Games 1-3',i=>i<=3],['Games 4-6',i=>i>3&&i<7],['Game 7 and on',i=>i>=7]].map(([k,f])=>[k,list.filter((x,i)=>f(nth[i]))]).filter(x=>x[1].length).map(([k,v])=>`${k}: ${tally(v).pct}% over ${v.length}`));
  const hour=x=>{const h=new Date(x.t*1000).getHours();return h<6?'Night (12-6am)':h<12?'Morning':h<18?'Afternoon':'Evening'};
  add('Time of day',group(list,hour).map(([k,t])=>`${k}: ${t.pct}% over ${t.n}`));
  const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  add('Day of week',group(list,x=>new Date(x.t*1000).getDay()).sort((a,b)=>a[0]-b[0]).map(([k,t])=>`${days[k]}: ${t.pct}% over ${t.n}`));
  const wins=list.filter(x=>x.res==='W').sort((a,b)=>(b.or-b.r)-(a.or-a.r));
  if(wins[0]&&wins[0].or>wins[0].r)add('Biggest upset',[`Beat ${wins[0].opp} (${wins[0].or}) while rated ${wins[0].r}`]);
  return out;
}
export function chart(list){
  const by=group(list,x=>x.kind).sort((a,b)=>b[1].n-a[1].n)[0];if(!by||by[2].length<2)return'';
  const v=by[2].map(x=>x.r),lo=Math.min(...v),hi=Math.max(...v),W=260,H=80;
  const pts=v.map((r,i)=>`${(i/(v.length-1)*W).toFixed(1)},${(H-4-(r-lo)/(hi-lo||1)*(H-8)).toFixed(1)}`).join(' ');
  // 20-game moving average
  const avg=v.map((r,i)=>{const s=v.slice(Math.max(0,i-19),i+1);const m=s.reduce((a,b)=>a+b,0)/s.length;return`${(i/(v.length-1)*W).toFixed(1)},${(H-4-(m-lo)/(hi-lo||1)*(H-8)).toFixed(1)}`}).join(' ');
  return`<small>${by[0]} rating: ${lo} to ${hi}, now ${v[v.length-1]} (gold line: 20-game average)</small><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating over time" width="100%"><polyline points="${pts}" fill="none" stroke="#63b3ff" stroke-width="1.5"/><polyline points="${avg}" fill="none" stroke="#d9a93a" stroke-width="1.5"/></svg>`;
}

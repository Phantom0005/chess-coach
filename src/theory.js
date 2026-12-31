import {Chess} from 'chess.js';
import {FAMILIES,NOTES} from './openings.js';
export function initTheory(app){
  const {$,store,explore,info,evalFen,line,play,uci,clearSide,review,token,arrows}=app;
  const known=new Set(store.get('theory',[]));
  const key=(f,l)=>f.name+'/'+l.name;
  const text=moves=>moves.map((m,i)=>(i%2?'':i/2+1+'. ')+m).join(' ');
  const common=(a,b)=>{let n=0;while(n<a.length&&a[n]===b[n])n++;return n};
  const fenAfter=moves=>{const c=new Chess();let last=[];for(const m of moves){const r=c.move(m);last=[r.from,r.to]}return{c,last}};
  function detect(sans){
    const f=FAMILIES.filter(f=>common(sans,f.root.split(' '))===f.root.split(' ').length).sort((a,b)=>b.root.length-a.root.length)[0];
    if(!f)return null;
    const n=Math.max(...f.lines.map(l=>common(sans,l.moves))),best=f.lines.filter(l=>common(sans,l.moves)===n);
    return{f,line:best.length===1&&n>f.root.split(' ').length?best[0]:null,n};
  }
  function describe(moves,k){
    const note=NOTES[moves.slice(0,k).join(' ')];if(note)return note;
    const {c}=fenAfter(moves.slice(0,k-1)),m=c.move(moves[k-1]),N={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'},does=[];
    if(m.san.startsWith('O-'))does.push('castles to get the king safe and bring a rook out');
    else{
      if(m.captured)does.push(`takes the ${N[m.captured]} on ${m.to}`);
      if('nb'.includes(m.piece)&&'18'.includes(m.from[1]))does.push(`develops a ${N[m.piece]} to ${m.to}`);
      else if(m.piece==='p'&&!m.captured)does.push(/[de]/.test(m.to[0])?`stakes a claim in the centre with ${m.san}`:`advances the ${m.to[0]}-pawn to gain space or support the centre`);
      if(c.inCheck())does.push('gives check');
    }
    return `${m.color==='w'?'White':'Black'} ${does.join(' and ')||`moves the ${N[m.piece]} to ${m.to}`}.`;
  }
  // the row of opening buttons under the board
  function bar(f,played,chosen,back){
    const el=$('openings');el.innerHTML='';el.hidden=!f;if(!f)return;
    const h=document.createElement('b');h.textContent='Opening: '+f.name;if(back)h.className='played';el.append(h);
    for(const l of f.lines){const b=document.createElement('button');b.textContent=l.name+(l===played?' (played)':'');
      b.className=(l===played?'played ':'')+(l===chosen?'chosen':'');b.onclick=()=>{bar(f,played,l,back);study(f,l,0,back)};el.append(b)}
  }
  function forGame(g){
    const d=g&&detect(g.moves.map(m=>m.san));
    bar(d?.f,d?.line,null,g&&app.index());
  }
  // step through one line with an explanation for every move
  function study(f,l,k,back){
    token.bump();clearSide();
    k=Math.max(0,Math.min(l.moves.length,k));
    const {c,last}=fenAfter(l.moves.slice(0,k)),next=l.moves[k];
    let arrow;if(next){const m=new Chess(c.fen()).move(next);arrow=m.from+m.to}
    const flip=$('side').dataset.flip==='1';
    const buttons=[['◀ Back',()=>study(f,l,k-1,back)],['Next ▶',()=>study(f,l,k+1,back)],['Practise as White',()=>practise(f,[l],'w')],['Practise as Black',()=>practise(f,[l],'b')]];
    if(back)buttons.push(['⮐ Back to game',back]);
    explore(c.fen(),flip,`${f.name}: ${l.name}`,[text(l.moves.map((m,i)=>i===k-1?'['+m+']':m)),k?describe(l.moves,k):l.idea],buttons,last,[],arrow);
    $('say').textContent=k?describe(l.moves,k)+(k===l.moves.length?' That is the end of the line. '+l.idea:''):l.idea+' Press Next to walk through it.';
    arrows(d=>study(f,l,k+d,back));
  }
  // you play your side from memory, the computer answers with the book moves
  function practise(f,lines,side,hist=[]){
    token.bump();clearSide();bar(null);
    const flip=side==='b',{c,last}=fenAfter(hist),live=lines.filter(l=>common(hist,l.moves)===hist.length),more=live.filter(l=>l.moves.length>hist.length);
    const title=lines.length>1?`${f.name}: all variations`:`${f.name}: ${lines[0].name}`,again=['↻ Start again',()=>practise(f,lines,side)],leave=['Theory list',()=>menu()];
    const show=(msg,buttons,tap,fen=c.fen(),lm=last,arrow)=>app.board(fen,flip,title,msg,buttons,lm,tap,arrow);
    if(!more.length){
      for(const l of live)known.add(key(f,l));store.set('theory',[...known]);list();
      show([text(hist),'You reached the end of the theory.'],[['Play on vs computer',()=>spar(c.fen(),side,last)],again,leave]);
      return void($('say').textContent=`Well done, you know the ${live.map(l=>l.name).join(' / ')} line.`);
    }
    const mine=c.turn()===side;
    if(!mine){
      show([text(hist)],[again,leave]);$('say').textContent='My turn…';
      const at=token.now(),pick=more[Math.floor(Math.random()*more.length)];
      return void setTimeout(()=>{if(at===token.now())practise(f,lines,side,[...hist,pick.moves[hist.length]])},600);
    }
    let sel=null,missed=false;
    const good=[...new Set(more.map(l=>l.moves[hist.length]))];
    const hint=()=>{$('say').textContent='The book move here is '+good.join(' or ')+'.';const m=new Chess(c.fen()).move(good[0]);app.arrow(m.from+m.to,flip)};
    const buttons=[['Show me',hint],again,leave],msg=[text(hist)||'Make the first move.'];
    const tap=sq=>{
      const p=c.get(sq);
      if(p&&p.color===side){sel=sq;return show(msg,buttons,tap,c.fen(),last).targets(sel,c.moves({square:sq,verbose:true}).map(x=>x.to))}
      if(!sel)return;const m=c.moves({square:sel,verbose:true}).find(x=>x.to===sq);if(!m)return;
      if(good.includes(m.san))return practise(f,lines,side,[...hist,m.san]);
      sel=null;show(msg,buttons,tap);$('say').textContent=`${m.san} is not the book move. Try again, or press "Show me".`;
    };
    show(msg,buttons,tap);$('say').textContent='Your move. Play the theory.';
  }
  // past the book: a real game against Stockfish
  function spar(fen,side,last){
    token.bump();const mine=token.now(),flip=side==='b',c=new Chess(fen);
    const title='Playing the computer',buttons=[['Theory list',()=>menu()]];
    const over=()=>c.isCheckmate()?'Checkmate!':c.isDraw()?'Draw.':null;
    let sel=null,at=0,turnId=0;
    // every position so far, so the arrow keys can go back (never before where you started)
    const hist=[{fen,last}];
    const show=(msg,tap)=>app.board(c.fen(),flip,title,[msg],buttons,hist[at].last,tap);
    const tap=sq=>{
      if(c.turn()!==side)return;const p=c.get(sq);
      if(p&&p.color===side){sel=sq;return show('Your move.',tap).targets(sel,c.moves({square:sq,verbose:true}).map(x=>x.to))}
      if(!sel)return;const m=c.moves({square:sel,verbose:true}).find(x=>x.to===sq);if(!m)return;
      play(c,uci(m));push(m);turn();
    };
    // a new move from an earlier position replaces what came after it
    const push=m=>{hist.length=at+1;hist.push({fen:c.fen(),last:[m.from,m.to]});at++;sel=null};
    async function turn(){
      const id=++turnId;
      if(over())return show(over());
      if(c.turn()===side){show('Your move.',tap);return void($('say').textContent='Your move.')}
      show('The computer is thinking…');
      let r;try{r=await evalFen(c.fen(),8)}catch(e){return show(e.message)}
      if(id!==turnId||mine!==token.now())return;
      push(play(c,r.pv[0]));turn();
    }
    const go=k=>{
      k=Math.max(0,Math.min(hist.length-1,k));if(k===at)return;
      at=k;sel=null;c.load(hist[at].fen);
      if(at===hist.length-1)return turn();
      turnId++;
      const yours=c.turn()===side;
      show(`${yours?'Taken back. Play a different move, or press → to return.':'This is where you started. Press → to go forward.'}`,yours?tap:undefined);
    };
    const mineAt=k=>hist[k].fen.split(' ')[1]===side;
    const hop=d=>{let k=at+d;while(k>0&&k<hist.length-1&&!mineAt(k))k+=d;go(k)};
    buttons.unshift(['↶ Take back move',()=>{if(at)hop(-1)}]);
    app.arrows(hop,first=>go(first?0:hist.length-1));
    turn();
  }
  // the Theory tab
  function list(){
    const el=$('theorylist');el.innerHTML='';
    const total=FAMILIES.reduce((n,f)=>n+f.lines.length,0),h=document.createElement('small');
    h.textContent=`${known.size} of ${total} lines learned (✓)`;el.append(h);
    const q=$('tsearch').value.trim().toLowerCase().replace(/defense/g,'defence');
    if(q){
      // match opening names, variation names or the first moves ("e4 c5")
      const hits=FAMILIES.flatMap(f=>f.lines.map(l=>({f,l}))).filter(({f,l})=>q.split(/\s+/).every(w=>`${f.name} ${l.name}`.toLowerCase().includes(w))||l.moves.join(' ').toLowerCase().startsWith(q.replace(/\d+\.\s*/g,'')));
      h.textContent=hits.length?`${hits.length} match${hits.length>1?'es':''}`:'No opening matches that.';
      for(const {f,l} of hits){const b=document.createElement('button');b.className='row';const a=document.createElement('b'),s=document.createElement('small');
        a.textContent=l.name+(known.has(key(f,l))?' ✓':'');s.textContent=f.name;b.append(a,s);b.onclick=()=>{open(f);bar(f,null,l);study(f,l,0);extras(f)};el.append(b)}
      return;
    }
    for(const f of FAMILIES){const b=document.createElement('button');b.className='row';
      const done=f.lines.filter(l=>known.has(key(f,l))).length,a=document.createElement('b'),s=document.createElement('small');
      a.textContent=f.name+(done===f.lines.length?' ✓':'');s.textContent=`${done}/${f.lines.length} variations`;b.append(a,s);b.onclick=()=>open(f);el.append(b)}
  }
  function open(f){
    $('side').dataset.flip='0';
    bar(f,null,f.lines[0]);study(f,f.lines[0],0);
    extras(f);
  }
  function extras(f){
    const extra=document.createElement('div');extra.className='all';
    for(const [label,side] of [['Practise all as White','w'],['Practise all as Black','b']]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>practise(f,f.lines,side);extra.append(b)}
    $('openings').append(extra);
  }
  $('tsearch').oninput=list;
  function menu(){list();open(FAMILIES[0]);$('say').textContent='Pick an opening on the left, then a variation under the board.'}
  return{name:sans=>detect(sans)?.f.name||'',forGame,list,menu,spar:(fen,side,last)=>{bar(null);spar(fen,side,last)}};
}

// analysis board: set up any position, then play both sides with the engine watching
import {Chess} from 'chess.js';
export default function initAnalysis({$,board,info,evalFen,line,play,uci,arrows,pieceSVG,token,flipped}){
  const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  let cells={},turn='w',tool='move',sel=null,hist=[],at=0,best=true,flip=false,back=null,rights=null,ep='-';
  const load=fen=>{const [b,t]=fen.split(' ');cells={};turn=t||'w';rights=fen.split(' ')[2]||null;ep=fen.split(' ')[3]||'-';
    b.split('/').forEach((row,r)=>{let f=0;for(const ch of row){if(+ch){f+=+ch;continue}cells['abcdefgh'[f++]+(8-r)]={type:ch.toLowerCase(),color:ch===ch.toLowerCase()?'b':'w'}}})};
  const fenNow=()=>{const rows=[];for(let r=8;r;r--){let s='',n=0;for(const f of 'abcdefgh'){const p=cells[f+r];if(!p){n++;continue}s+=(n||'')+(p.color==='w'?p.type.toUpperCase():p.type);n=0}rows.push(s+(n||''))}
    const is=(sq,c,t)=>cells[sq]?.color===c&&cells[sq].type===t;
    // castling is allowed when the king and rook still stand on their home squares
    const castle=[['K','e1','h1','w'],['Q','e1','a1','w'],['k','e8','h8','b'],['q','e8','a8','b']].filter(([,k,r,c])=>is(k,c,'k')&&is(r,c,'r')).map(x=>x[0]).join('');
    // only keep the rights you ticked that the pieces still allow
    const kept=(rights===null?castle:[...castle].filter(k=>rights.includes(k)).join(''))||'-';
    const epOk=ep!=='-'&&new RegExp(turn==='w'?'^[a-h]6$':'^[a-h]3$').test(ep)?ep:'-';
    return `${rows.join('/')} ${turn} ${kept} ${epOk} 0 1`};
  function problem(fen){
    const all=Object.entries(cells);
    for(const [c,n] of [['w','White'],['b','Black']])if(all.filter(([,p])=>p.color===c&&p.type==='k').length!==1)return n+' needs exactly one king.';
    if(all.some(([sq,p])=>p.type==='p'&&(sq[1]==='1'||sq[1]==='8')))return 'Pawns cannot stand on the first or last row.';
    try{const p=fen.split(' ');p[1]=turn==='w'?'b':'w';if(new Chess(p.join(' '),{skipValidation:true}).inCheck())return `${turn==='w'?'Black':'White'} is in check, so it has to be their turn.`;new Chess(fen)}catch(e){return 'That position is not legal.'}
  }
  const palette=()=>{const el=$('palette');el.hidden=false;el.innerHTML='';
    const add=(id,label,html)=>{const b=document.createElement('button');b.innerHTML=html;b.title=label;b.setAttribute('aria-label',label);b.dataset.tool=id;b.classList.toggle('on',tool===id);b.onclick=()=>{tool=id;sel=null;edit()};el.append(b)};
    for(const [color,extra] of [['w',['move','Move pieces','✋']],['b',['erase','Erase','🗑']]]){
      for(const type of 'kqrbnp')add(color+type,(color==='w'?'White ':'Black ')+{k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'}[type],pieceSVG({type,color}));add(...extra)}
    const row=document.createElement('div');row.className='fenrow';const now=fenNow().split(' ')[2];
    for(const [k,t] of [['K','White O-O'],['Q','White O-O-O'],['k','Black O-O'],['q','Black O-O-O']]){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=now.includes(k);
      c.onchange=()=>{const set=new Set(now.replace('-',''));c.checked?set.add(k):set.delete(k);rights=[...set].join('')||'-';edit()};l.append(c,' '+t);row.append(l)}
    const e=document.createElement('input');e.value=ep==='-'?'':ep;e.placeholder='En passant square';e.setAttribute('aria-label','En passant square');e.maxLength=2;e.onchange=()=>{ep=e.value.trim().toLowerCase()||'-';edit()};row.append(e);el.append(row)};
  function edit(note){
    token.bump();palette();
    const tap=sq=>{
      if(tool==='erase')delete cells[sq];
      else if(tool!=='move')cells[sq]={color:tool[0],type:tool[1]};
      else if(sel&&sel!==sq){cells[sq]=cells[sel];delete cells[sel];sel=null}
      else sel=sel?null:cells[sq]?sq:null;
      edit();
    };
    const b=board(fenNow(),flip,'Analysis board: set up',[note||'Pick a piece below, then tap squares. ✋ moves pieces around, 🗑 removes them.',`${turn==='w'?'White':'Black'} moves first.`],
      [['▶ Analyze',start],[turn==='w'?'Turn: White':'Turn: Black',()=>{turn=turn==='w'?'b':'w';edit()}],['Start position',()=>{load(START);rights=null;sel=null;edit()}],['Clear board',()=>{cells={};rights=null;ep='-';sel=null;edit()}],
       ['Paste FEN',()=>{const f=prompt('Paste a FEN',fenNow());if(!f)return;try{new Chess(f.trim());load(f.trim());sel=null;edit()}catch{edit('That FEN is not valid.')}}]],[],tap,null,true);
    if(sel)b.targets(sel,[]);
    $('say').textContent='Set up a position, then press Analyze.';
  }
  function start(){const fen=fenNow(),bad=problem(fen);if(bad)return edit(bad);hist=[{fen,last:[]}];at=0;sel=null;view()}
  async function view(){
    token.bump();const mine=token.now(),{fen,last}=hist[at];$('palette').hidden=true;
    const c=new Chess(fen);let shownBest=null,lines=['…'];
    const go=k=>{k=Math.max(0,Math.min(hist.length-1,k));if(k!==at){at=k;sel=null;view()}};
    const buttons=()=>[...(back?[['◀ Back to puzzle',back]]:[]),['✏ Edit position',()=>{load(fen);edit()}],[best?'💡 Best move: ON':'💡 Best move: OFF',()=>{best=!best;view()}],['⚠ Show threat',threat],['↶ Back',()=>go(at-1)],['Forward ↷',()=>go(at+1)]];
    const tap=sq=>{const p=c.get(sq);
      if(p&&p.color===c.turn()){sel=sq;return draw().targets(sq,c.moves({square:sq,verbose:true}).map(x=>x.to))}
      const m=sel&&c.moves({square:sel,verbose:true}).find(x=>x.to===sq);if(!m)return;
      const d=new Chess(fen);play(d,uci(m));hist.length=at+1;hist.push({fen:d.fen(),last:[m.from,m.to],san:m.san});at++;sel=null;view()};
    const draw=()=>board(fen,flip,'Analysis board',[...lines,hist.slice(1,at+1).map(h=>h.san).join(' ')||'Move either side.'],buttons(),last,tap,best?shownBest:null);
    async function threat(){
      if(c.isGameOver())return;if(c.inCheck())return void($('say').textContent='You are in check, so dealing with that comes first.');
      const p=fen.split(' ');p[1]=p[1]==='w'?'b':'w';p[3]='-';const other=p.join(' ');
      $('say').textContent='Looking for their threat…';
      try{const r=await evalFen(other,14);if(mine!==token.now())return;const m=new Chess(other).moves({verbose:true}).find(x=>uci(x)===r.pv[0]);
        if(!m)return void($('say').textContent='I do not see a clear threat.');
        board(fen,flip,'Analysis board',[`If it were their turn, they would play ${m.san}.`,...lines.slice(0,1)],buttons(),last,tap,r.pv[0]);$('say').textContent=`Watch out for ${m.san}.`;
      }catch(e){$('say').textContent=e.message}
    }
    draw();arrows(d=>go(at+d),first=>go(first?0:hist.length-1));
    $('say').textContent='Play moves for both sides and I will show you what the engine thinks.';
    if(c.isGameOver()){lines=[c.isCheckmate()?'Checkmate.':'Draw.'];return draw()}
    try{const r=await evalFen(fen,14);if(mine!==token.now())return;
      shownBest=r.pv[0];const cp=r.cp*(c.turn()==='w'?1:-1);
      const score=r.mate!==undefined&&r.mate!==0?'Mate in '+Math.abs(r.mate):(cp>0?'+':'')+(cp/100).toFixed(1);
      lines=[`Evaluation: ${score}`,best?'Best line: '+line(fen,r.pv,6).join(' '):'Best move hidden. Try to find it.'];draw();
    }catch(e){lines=[e.message];draw()}
  }
  // a position sent over from a puzzle: straight to the engine board, answer hidden until asked
  return{analyze(fen,flipIt,goBack){flip=flipIt;back=goBack;best=false;load(fen);hist=[{fen,last:[]}];at=0;sel=null;view()},
    open(fen){flip=false;back=null;load(fen||START);tool='move';sel=null;edit()}};
}

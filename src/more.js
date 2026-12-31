// settings, game filters, review summary, PGN import/export, stats tab and shortcuts
import {Chess} from 'chess.js';
import {report,takeaway,captured,pgnOf,forced,timeFlag,clockText,phaseOf} from './report.js';
import {rows,sections,chart} from './stats.js';
const el=(tag,text,props={})=>{const e=document.createElement(tag);if(text!==undefined&&text!=='')e.textContent=text;Object.assign(e,props);return e};
const button=(text,onclick,props={})=>el('button',text,{type:'button',onclick,...props});
const select=(label,options,value,onchange)=>{const s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of options)s.append(el('option',t,{value:v}));s.value=value;s.onchange=()=>onchange(s.value);return s};

export default function initMore(app){
  const {$,store}=app;
  /* settings */
  const set=(k,v)=>{store.set(k,v);apply()};
  function apply(){
    document.body.dataset.theme=store.get('theme','wood');
    document.body.classList.toggle('nocoords',!store.get('coords',true));
    document.body.classList.toggle('noeval',!store.get('evalbar',true));
  }
  const check=(label,key,def)=>{const l=el('label'),c=el('input','',{type:'checkbox',checked:store.get(key,def),onchange:()=>set(key,c.checked)});l.append(c,' '+label);return l};
  function settings(){
    const box=$('settings');box.innerHTML='';
    const row=(label,control)=>{const l=el('label',label+' ');l.append(control);box.append(l)};
    box.append(el('h3','Settings'));
    row('Board',select('Board colours',[['wood','Classic wood'],['green','Green'],['blue','Blue'],['gray','Slate'],['contrast','High contrast']],store.get('theme','wood'),v=>set('theme',v)));
    row('Engine',select('Engine depth',[['10','Fast'],['12','Balanced'],['16','Deep (slow)']],String(store.get('depth',12)),v=>{store.set('depth',+v);app.setDepth(+v)}));
    const vol=el('input','',{type:'range',min:0,max:1,step:.1,value:store.get('volume',1),onchange:()=>store.set('volume',+vol.value)});row('Sound volume',vol);
    row('Daily puzzle goal',select('Daily puzzle goal',[['0','Off'],['5','5'],['10','10'],['20','20']],String(store.get('goal',5)),v=>{store.set('goal',+v);app.refresh()}));
    box.append(check('Board coordinates','coords',true),check('Evaluation bar (E)','evalbar',true),check('Go to the next puzzle by itself','autonext',false));
    box.append(button('🗑 Erase everything saved in this browser',()=>{if(confirm('Erase your games, puzzle progress, notes and settings from this browser? Use "Back up progress" first if you want to keep them.')){localStorage.clear();location.reload()}}));
  }
  $('bset').onclick=()=>{const box=$('settings');box.hidden=!box.hidden;if(!box.hidden){settings();box.scrollIntoView({block:'nearest'})}};
  apply();

  /* captured pieces under the board */
  function onDraw(fen,flip){
    const c=captured(fen),who=flip?['w','b']:['b','w'],box=$('captured');box.innerHTML='';
    // each row shows what that player has taken
    for(const side of who){const taken=c[side==='w'?'b':'w'],ahead=side==='w'?c.diff:-c.diff;if(!taken&&ahead<=0)continue;
      box.append(el('span',`${side==='w'?'White':'Black'} took ${taken||'–'}${ahead>0?' +'+ahead:''}`))}
  }

  /* which games the list shows */
  const filters={color:'',result:'',opp:'',days:'',mark:''};
  {const box=$('gfilters');
    const add=(label,key,options)=>box.append(select(label,options,'',v=>{filters[key]=v;app.refresh()}));
    add('Colour','color',[['','Any colour'],['w','White'],['b','Black']]);
    add('Result','result',[['','Any result'],['Won','Wins'],['Lost','Losses'],['Draw','Draws']]);
    add('Opponent','opp',[['','Any opponent'],['lower','Lower rated'],['similar','Similar (±50)'],['higher','Higher rated']]);
    add('Date','days',[['','Any date'],['1','Today'],['7','Last 7 days'],['30','Last 30 days'],['365','Last year']]);
    add('Saved','mark',[['','All games'],['1','⭐ Saved only']]);
    box.append(button('🎲 Random game',()=>{const l=app.sorted().filter(matches);if(l.length)app.review(l[Math.floor(Math.random()*l.length)],0)}),button('📋 Import PGN',openImport));
  }
  function matches(g){
    const mine=Number((g.players?.[g.color==='w'?0:1]||'').match(/\((\d+)\)$/)?.[1])||store.get('elo',0),diff=g.oppR-mine;
    return(!filters.color||g.color===filters.color)&&(!filters.result||g.result===filters.result)
      &&(!filters.opp||(filters.opp==='lower'?diff<-50:filters.opp==='higher'?diff>50:Math.abs(diff)<=50))
      &&(!filters.days||Date.now()/1000-g.time<filters.days*86400)&&(!filters.mark||store.get('marks',[]).includes(g.id));
  }

  /* paste a PGN or load a .pgn file */
  function openImport(){
    const box=$('importer');box.hidden=false;box.innerHTML='';
    const text=el('textarea','',{rows:7,placeholder:'Paste one or more PGNs here'});text.setAttribute('aria-label','PGN text');
    const file=el('input','',{type:'file',accept:'.pgn,text/plain',multiple:true,onchange:async()=>{text.value=(await Promise.all([...file.files].map(f=>f.text()))).join('\n\n')}});
    let side='auto';
    box.append(el('h3','Import PGN'),text,file,select('I played',[['auto','Find my side by username'],['w','I played White'],['b','I played Black']],side,v=>side=v),
      button('Analyze',()=>{const list=text.value.replace(/\r/g,'').split(/\n\n(?=\[Event |\[White )/).map(s=>s.trim()).filter(Boolean).slice(0,50);
        if(!list.length)return;box.hidden=true;app.importGames(list,side)}),
      button('Cancel',()=>box.hidden=true));
    text.focus();
  }

  /* under the move list: accuracy, turning points, jump buttons, notes, PGN */
  const copy=(b,text)=>navigator.clipboard?.writeText(text).then(()=>app.flash(b,'Copied ✓'),()=>app.flash(b,'Could not copy'));
  function summary(g,i){
    const box=el('div','',{className:'card'}),r=report(g),notes=store.get('notes',{})[g.id]||{},go=k=>app.review(g,k);
    const mine=g.moves.map((m,k)=>k).filter(k=>g.moves[k].color===g.color),opp=g.color==='w'?'b':'w';
    const nextOf=test=>{const hits=g.moves.map((m,k)=>k).filter(k=>g.moves[k].color===g.color&&test(k));return hits.find(k=>k+1>i)??hits[0]};
    const jumps=el('div','',{className:'btnrow'});
    const jump=(label,k)=>jumps.append(button(label,()=>go(k+1),{disabled:k===undefined}));
    jump('Next blunder',nextOf(k=>g.tags[k]==='Blunder'));
    const turns=r?.turning.map(t=>t.k).sort((a,b)=>a-b)||[];jump('Turning point',turns.find(k=>k+1>i)??turns[0]);
    const out=g.tags.findIndex(t=>t!=='Book');jumps.append(button('Past the opening',()=>go(Math.max(0,out)),{disabled:out<1}));
    const marks=store.get('marks',[]),saved=marks.includes(g.id);
    jumps.append(button(saved?'⭐ Saved':'☆ Save game',()=>{store.set('marks',saved?marks.filter(x=>x!==g.id):[...marks,g.id]);app.refresh();go(i)}));
    box.append(jumps);
    if(i){const note=el('textarea','',{rows:2,value:notes[i-1]||'',placeholder:'Your note on this move'});note.setAttribute('aria-label','Your note on this move');
      note.onchange=()=>{const all=store.get('notes',{}),n=all[g.id]||{};note.value.trim()?n[i-1]=note.value.trim():delete n[i-1];all[g.id]=n;store.set('notes',all)};
      const k=i-1,flag=timeFlag(g,k),bits=[forced(g.moves[k])?'Forced: it was the only legal move.':'',flag?'Clock: '+flag+'.':''].filter(Boolean);
      if(bits.length)box.append(el('p',bits.join(' ')));box.append(note)}
    if(r){
      const t=el('table'),head=el('tr');for(const h of ['','You','Them'])head.append(el('th',h));t.append(head);
      const line=(label,f)=>{const tr=el('tr');tr.append(el('td',label),el('td',f(r[g.color])??'–'),el('td',f(r[opp])??'–'));t.append(tr)};
      line('Accuracy',x=>x.accuracy===null?null:x.accuracy+'%');line('Avg. centipawn loss',x=>x.acpl);
      for(const p of ['Opening','Middlegame','Endgame'])line(p,x=>x.phase[p]===null?null:x.phase[p]+'%');
      box.append(t);
      if(r.turning.length){const d=el('div','',{className:'btnrow'});d.append(el('b','Turning points'));
        for(const {k,swing} of r.turning)d.append(button(`${Math.floor(k/2)+1}${k%2?'…':'.'} ${g.moves[k].san} (−${swing}%)`,()=>go(k+1)));box.append(d)}
      box.append(el('p','Takeaway: '+takeaway(g)));
    }
    if(g.clk?.length>1)box.append(timeChart(g,mine,go));
    const out2=el('div','',{className:'btnrow'});
    out2.append(button('Copy PGN',e=>copy(e.target,pgnOf(g,notes,false))),button('Download PGN with notes',()=>{
      const a=el('a','',{href:URL.createObjectURL(new Blob([pgnOf(g,notes,true)],{type:'application/x-chess-pgn'})),download:`chess-coach-vs-${g.opp}.pgn`});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}));
    box.append(out2);return box;
  }
  // seconds used on each of your moves, slips in red
  function timeChart(g,mine,go){
    const used=mine.map(k=>{const [base,inc=0]=String(g.tc||'').split('+').map(Number),before=k>1?g.clk[k-2]:base;return{k,s:Math.max(0,(before-g.clk[k]+inc)||0)}});
    const max=Math.max(1,...used.map(x=>x.s)),wrap=el('div'),bars=el('div','',{className:'bars'});
    for(const {k,s} of used){const b=button('',()=>go(k+1),{title:`${Math.floor(k/2)+1}. ${g.moves[k].san}: ${s.toFixed(0)}s`});b.setAttribute('aria-label',b.title);
      b.style.height=Math.max(4,s/max*100)+'%';if(['Mistake','Miss','Blunder'].includes(g.tags[k]))b.className='bad';bars.append(b)}
    wrap.append(el('small',`Your time per move (longest ${max.toFixed(0)}s, red = slip)`),bars);return wrap;
  }

  /* stats tab */
  let cache=null,run=0;
  function stats(){
    const box=$('stats');box.innerHTML='';
    const name=el('input','',{value:cache?.name||$('user').value.trim(),placeholder:'chess.com username'});name.setAttribute('aria-label','Username to look up');
    const months=select('How far back',[['1','1 month'],['3','3 months'],['12','12 months']],String(cache?.months||3),()=>{});
    const status=el('p','');
    const load=async()=>{const who=name.value.trim();if(!who)return;const mine=++run;status.textContent='Getting games…';
      try{const list=await app.history(who,+months.value,n=>status.textContent=n);if(mine!==run)return;cache={name:who,months:+months.value,list:rows(list,who)};stats()}
      catch(e){if(mine===run)status.textContent=e instanceof TypeError?'Could not reach chess.com.':e.message}};
    box.append(name,months,button('Show stats',load),status);
    box.append(el('small','Look up yourself, or an opponent before a match. This does not replace your saved games.'));
    if(!cache)return;
    const kind=$('kind').value,list=cache.list.filter(x=>kind==='all'||x.kind===(kind==='600'?'rapid':kind));
    if(!list.length)return void box.append(el('p','No games of the type picked at the top in that period.'));
    box.append(el('h3',cache.name));const c=el('div');c.innerHTML=chart(list);box.append(c);
    if(cache.name.toLowerCase()===$('user').value.trim().toLowerCase()){const own=analyzed();if(own.length){box.append(el('h4',`From your ${own.games} analyzed games`));for(const t of own)box.append(el('div',t))}}
    for(const s of sections(list)){box.append(el('h4',s.title));for(const l of s.lines)box.append(el('div',l))}
  }
  function analyzed(){
    const list=app.sorted().filter(g=>g.evals&&g.kind!=='import');if(!list.length)return[];
    let acc={w:[],b:[]},won=0,winning=0,saved=0,lost=0,resigned=0,miss={Opening:0,Middlegame:0,Endgame:0};
    for(const g of list){const s=g.color==='w'?1:-1,r=report(g);if(r?.[g.color].accuracy!=null)acc[g.color].push(r[g.color].accuracy);
      const v=g.evals.map(x=>x*s);
      if(v.some(x=>x>=300)){winning++;if(g.result==='Won')won++}
      if(v.some(x=>x<=-300)){lost++;if(g.result!=='Lost')saved++}
      // a lost game that ended level or better for you, not on mate
      if(g.result==='Lost'&&v[v.length-1]>-50&&!g.moves[g.moves.length-1]?.san.includes('#'))resigned++;
      for(const m of g.mistakes)miss[m.phase]++}
    const avg=a=>a.length?Math.round(a.reduce((n,x)=>n+x,0)/a.length)+'%':'–';
    const worst=Object.entries(miss).sort((a,b)=>b[1]-a[1])[0];
    const out=[`Accuracy as White: ${avg(acc.w)} · as Black: ${avg(acc.b)}`,`Converted winning positions: ${won} of ${winning}`,`Saved lost positions: ${saved} of ${lost}`,
      `Lost while level or better (time or resigning): ${resigned}`,worst[1]?`Most slips happen in the ${worst[0].toLowerCase()} (${worst[1]})`:''].filter(Boolean);
    out.games=list.length;return out;
  }

  /* play the game through by itself */
  let timer=0;
  function stop(){clearInterval(timer);timer=0;$('tplay').textContent='⏯'}
  function toggle(){
    if(timer)return stop();
    const c=app.cur();if(!c)return app.flash($('tplay'),'Open a game');
    if(c.i>=c.g.moves.length)app.review(c.g,0);
    const g=c.g;let expect=app.cur().i;$('tplay').textContent='⏸';
    timer=setInterval(()=>{const now=app.cur();if(!now||now.g!==g||now.i!==expect||expect>=g.moves.length||app.sideLine())return stop();app.review(g,++expect)},+$('tspeed').value);
  }
  $('tplay').onclick=toggle;$('tspeed').onchange=()=>{if(timer){stop();toggle()}};

  /* keys and mouse wheel */
  const step=key=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
  document.addEventListener('keydown',e=>{
    if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();return step('ArrowLeft')}
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==='?'){$('help').hidden=!$('help').hidden;if(!$('help').hidden)$('help').scrollIntoView({block:'nearest'})}
    else if(e.key==='e')set('evalbar',!store.get('evalbar',true));
    else if(e.key==='a')app.show('analysis');
    else if(e.key===' '&&app.cur()&&!app.sideLine()&&e.target.tagName!=='BUTTON'){e.preventDefault();e.stopImmediatePropagation();toggle()}
  },true);
  let wheel=0;
  $('board').addEventListener('wheel',e=>{e.preventDefault();if(Date.now()-wheel<120)return;wheel=Date.now();step(e.deltaY>0?'ArrowRight':'ArrowLeft')},{passive:false});
  return{matches,summary,stats,onDraw,stop,clock:(g,k)=>clockText(g.clk?.[k]),forced,phaseOf};
}

// optional AI answers from Gemini, using a key the player pastes in. The key stays in this browser:
// it is never written into the site, the repository or the backup file.
import {Chess} from 'chess.js';
const URL_='https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';
const RULES=`You are a friendly chess coach talking to a player rated about 1300-1700. Answer their question in plain English without markdown. Length depends on the position. In the opening (about the first 10 moves) answer in 1 or 2 short sentences, 35 words at most, giving only the main reason, and do not mention the engine or compare other moves unless asked. In the middlegame or endgame, or whenever the point only shows a couple of moves ahead (a tactic, trap or plan), use up to 100 words and walk through the key moves of the line. If they ask for more detail, you may go longer in any phase.
Use the Stockfish lines and scores given to you as the truth. Do not invent tactics, threats or moves that are not on the board or in those lines.
Explain the purpose: threats, hanging pieces, king safety, piece activity, pawn structure. If a move is quiet, say what it improves or prevents. If the facts given are not enough, say so.`;
// the address of your Cloudflare Worker (see worker/worker.js). When set, visitors to the website need no key.
const PROXY='https://chess-coach.extinction776.workers.dev';
export default function initAI({$,store,evalFen,line,current}){
  const key=()=>store.get('aikey','');
  const shared=()=>location.hostname.endsWith('github.io')?PROXY:'';
  const score=(r,fen)=>{const s=fen.split(' ')[1]==='w'?1:-1;return r.mate!==undefined&&r.mate!==0?'forced mate':((r.cp*s)/100).toFixed(1)};
  async function facts(fen){
    const c=new Chess(fen),r=await evalFen(fen,14),out=[`Position (FEN): ${fen}`,`To move: ${c.turn()==='w'?'White':'Black'}`,
      `Stockfish score now (plus is good for White): ${score(r,fen)}`,`Stockfish best line from here: ${line(fen,r.pv,8).join(' ')||'none'}`];
    const last=current(fen);
    if(last){const b=await evalFen(last.fen,14);
      out.push(`The move just played was ${last.san}. Before it, the score was ${score(b,last.fen)} and Stockfish preferred this line: ${line(last.fen,b.pv,8).join(' ')}. The "best line from here" above shows how ${last.san} gets answered.`)}
    return out.join('\n');
  }
  async function ask(q,fen){
    const res=await fetch(key()?URL_:shared(),{method:'POST',headers:{'content-type':'application/json',...(key()&&{'x-goog-api-key':key()})},
      body:JSON.stringify({systemInstruction:{parts:[{text:RULES}]},contents:[{role:'user',parts:[{text:`${await facts(fen)}\n\nQuestion: ${q}`}]}]})});
    if([400,401,403].includes(res.status))$('aipanel').hidden=false;
    if(!res.ok)throw new Error(res.status===429?'The free limit is used up for now.':[400,401,403].includes(res.status)?'Google did not accept that key.':'Gemini returned error '+res.status+'.');
    const text=(await res.json()).candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('').replace(/\*/g,'').trim();
    if(!text)throw new Error('Gemini sent no answer.');
    return text;
  }
  // the key box only shows until a key is saved; after that the Professor is always the AI coach
  const label=()=>{$('aipanel').hidden=!!(key()||shared())};
  $('aisave').onclick=()=>{const v=$('aikey').value.trim();if(!v)return;store.set('aikey',v);$('aikey').value='';label();$('say').textContent='I am ready. Ask me about any position.'};
  $('aikey').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('aisave').click()}};
  label();
  return{on:()=>!!(key()||shared()),ask,forget:()=>{store.set('aikey','');label()}};
}

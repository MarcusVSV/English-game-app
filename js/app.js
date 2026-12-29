"use strict";
// ================= Estado =================
const KEY="metodo-cenas-pwa-v1";
const APP_VERSION="5";
const BLANK={v:2,xp:0,days:[],done:{},fr:{},settings:{key:"",model:"",rate:1}};
let S=JSON.parse(JSON.stringify(BLANK));
try{const raw=localStorage.getItem(KEY);if(raw){const o=JSON.parse(raw);S=Object.assign(S,o);S.settings=Object.assign({},BLANK.settings,o.settings||{})}}catch(e){}
if(S.v===1){const d={};for(const k in S.done){if(k.endsWith("-0"))d[k]=S.done[k]}S.done=d;S.v=2}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}

// ================= Utilidades =================
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=t=>esc(t).replace(/\*\*(.+?)\*\*/g,"<mark>$1</mark>").replace(/\(([^)]+)\)/g,'<span class="dir">($1)</span>');
const plain=t=>t.replace(/\*\*/g,"").replace(/\([^)]*\)/g,"").replace(/\s+/g," ").trim();
const initials=t=>plain(t).split(" ").map(w=>{const m=w.match(/^([^A-Za-z]*)([A-Za-z])[A-Za-z'’]*(.*)$/);return m?m[1]+m[2]+m[3]:w}).join(" ");
const today=()=>new Date().toLocaleDateString("en-CA");
const dayShift=(d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return x.toLocaleDateString("en-CA")};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=(a,n)=>shuffle(a).slice(0,n);
const words=t=>plain(t).split(" ").length;
const ICON={
  play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  slow:'<svg viewBox="0 0 24 24"><path d="M3 10v4h4l5 4V6L7 10z"/></svg>',
  mic:'<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  check:'<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  lock:'<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  crown:'<svg viewBox="0 0 24 24"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/></svg>',
  spk:'<svg viewBox="0 0 24 24"><path d="M3 10v4h4l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>'
};

// ================= Comparação de fala =================
const NUMW={"0":"zero","1":"one","2":"two","3":"three","4":"four","5":"five","6":"six","7":"seven","8":"eight","9":"nine","10":"ten","20":"twenty","30":"thirty"};
const CONTR=[[/\bcan't\b/g,"can not"],[/\bcannot\b/g,"can not"],[/\bwon't\b/g,"will not"],[/n't\b/g," not"],[/'m\b/g," am"],[/'re\b/g," are"],[/'s\b/g," is"],[/'d\b/g," would"],[/'ll\b/g," will"],[/'ve\b/g," have"],[/\bgonna\b/g,"going to"],[/\bwanna\b/g,"want to"],[/\bok\b/g,"okay"]];
function norm(s){
  s=plain(String(s)).toLowerCase().replace(/[’‘`´]/g,"'");
  for(const [r,v] of CONTR)s=s.replace(r,v);
  s=s.replace(/[^a-z0-9' ]+/g," ").replace(/'/g,"");
  return s.split(/\s+/).filter(Boolean).map(w=>NUMW[w]||w);
}
// Quantas palavras da frase esperada apareceram, na ordem (LCS).
function compare(expected,said){
  const a=norm(expected),b=norm(said);
  const m=a.length,n=b.length,dp=Array.from({length:m+1},()=>new Array(n+1).fill(0));
  for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const hit=new Set();let i=0,j=0;
  while(i<m&&j<n){if(a[i]===b[j]){hit.add(i);i++;j++}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++}
  const extra=Math.max(0,n-m);
  const score=m?Math.max(0,(hit.size-extra*0.5))/m:0;
  return {score,hit,a};
}
// Mostra a frase esperada com as palavras que faltaram sublinhadas.
function diffHtml(expected,res){
  const toks=plain(expected).split(" ");let k=0;
  return toks.map(t=>{
    const n=norm(t);if(!n.length)return esc(t);
    let missed=false;for(let x=0;x<n.length;x++){if(!res.hit.has(k))missed=true;k++}
    return missed?`<span class="miss">${esc(t)}</span>`:esc(t);
  }).join(" ");
}

// ================= Progresso =================
function addDay(){const d=today();if(!S.days.includes(d))S.days.push(d)}
function streak(){
  const set=new Set(S.days);let d=today();if(!set.has(d))d=dayShift(d,-1);
  let n=0;while(set.has(d)){n++;d=dayShift(d,-1)}return n;
}
const doneToday=()=>Object.values(S.done).filter(d=>d===today()).length+(S.practiceDay===today()?1:0);
const frs=id=>S.fr[id]||{lvl:0,ok:0,miss:0};
function frameHit(id,ok){
  if(!id)return;const f=Object.assign({},frs(id));
  if(ok){f.ok++;f.lvl=Math.min(5,f.lvl+1)}else{f.miss++;f.lvl=Math.max(0,f.lvl-1)}
  f.seen=today();S.fr[id]=f;
}
const BLOCKS=["Ler e ouvir","Frase a frase: papel A","Frase a frase: papel B","Ler a cena inteira","Memória: algumas palavras","Memória: só iniciais","Memória: sem texto","Sem o texto do outro","Desafio: a cena sozinho"];
const LAST=BLOCKS.length-1;
function current(){
  for(const s of SCENES)for(let b=0;b<BLOCKS.length;b++)if(!S.done[s.w+"-"+b])return {w:s.w,b};
  return null;
}

// ================= Construção das lições =================
const sceneOf=w=>SCENES.find(s=>s.w===w);
const marks=t=>[...t.matchAll(/\*\*(.+?)\*\*/g)].map(m=>m[1]);
const framesOfWeek=w=>FRAMES.filter(f=>f.w.includes(w));
const weakFirst=list=>shuffle(list).sort((a,b)=>frs(a.id).lvl-frs(b.id).lvl);
const roleFor=(w,b)=>((w+b)%2?"SAM":"ALEX");

function mkListen(s,n){
  const c=s.lines.map((l,i)=>({l,i})).filter(({l})=>l[0]&&words(l[1])>=4&&words(l[1])<=20);
  const withF=c.filter(({l})=>l[1].includes("**"));
  return pick(withF.length>=n?withF:c,n).map(({l})=>({t:"listen",who:l[0],raw:l[1]}));
}
function mkGap(s,n){
  const all=SCENES.flatMap(x=>x.lines.flatMap(l=>marks(l[1])));
  const c=s.lines.filter(l=>l[0]&&l[1].includes("**"));
  return pick(c,n).map(l=>{
    const ms=marks(l[1]);const ans=ms[0];
    const others=pick([...new Set(all.filter(x=>/^[A-Z]/.test(x)&&x.toLowerCase()!==ans.toLowerCase()))],3);
    const shown=esc(l[1].replace("**"+ans+"**","\u0000")).replace(/\*\*(.+?)\*\*/g,"$1").replace(/\(([^)]+)\)/g,'<span class="dir">($1)</span>').replace("\u0000",'<span class="gap"></span>');
    return {t:"gap",who:l[0],raw:l[1],shown,ans,opts:shuffle([ans,...others])};
  });
}
function mkWhich(pool,n){
  return weakFirst(pool).slice(0,n).map(f=>{
    const ex=pick(f.ex,1)[0];
    const shown=esc(ex).replace(/\*\*(.+?)\*\*/g,'<span class="gap"></span>');
    const others=pick(FRAMES.filter(x=>x.id!==f.id),3).map(x=>x.m);
    return {t:"which",fid:f.id,shown,full:ex,ans:f.m,opts:shuffle([f.m,...others])};
  });
}
function mkBuild(s,pool,n){
  const c=[...s.lines.filter(l=>l[0]&&words(l[1])>=4&&words(l[1])<=11).map(l=>l[1]),...pool.flatMap(f=>f.ex).filter(e=>words(e)<=11)];
  return pick(c,n).map(raw=>{const toks=plain(raw).split(" ");return {t:"build",raw,toks,bank:shuffle(toks.map((w,i)=>({w,i})))}});
}
function mkTurn(s,role,n,hint){
  const L=s.lines;const c=[];
  for(let i=1;i<L.length;i++){
    if(L[i][0]!==role)continue;
    let j=i-1;while(j>=0&&!L[j][0])j--;
    if(j>=0&&L[j][0]!==role&&words(L[i][1])>=2)c.push({prev:L[j],me:L[i],i});
  }
  const chosen=n>=c.length?c:pick(c,n).sort((a,b)=>a.i-b.i);
  return chosen.map(x=>({t:"turn",prev:x.prev,me:x.me,role,hint}));
}
function mkFix(n){return pick(MISTAKES,n).map(([wrong,right,rule])=>({t:"fix",wrong,right,rule}))}
function mkIdea(pool,n){return weakFirst(pool).slice(0,n).map(f=>({t:"idea",fid:f.id,frame:f.m,pt:f.pt,model:plain(f.ex[0])}))}
function mkOwn(pool,n){return weakFirst(pool).slice(0,n).map(f=>({t:"own",fid:f.id,frame:f.m,pattern:f.p,exs:f.ex.map(plain)}))}

function mkExplore(pool,n){return weakFirst(pool).slice(0,n).map(f=>({t:"own",show:true,fid:f.id,frame:f.m,pattern:f.p,exs:f.ex.map(plain)}))}
const mkRun=(role,own,other,extra)=>Object.assign({t:"run",role,own,other},extra||{});
// Cada bloco: etapas da cena em ordem, com mini exercícios depois de cada etapa.
function buildBlock(w,b){
  const s=sceneOf(w),pool=framesOfWeek(w),A="ALEX",B="SAM";
  const plan=[
    [[{t:"read"}],()=>[...mkGap(s,2),...mkWhich(pool,2),...mkExplore(pool,1)]],
    [[mkRun(A,"full","full")],()=>[...mkBuild(s,pool,1),...mkExplore(pool,1),...mkGap(s,1)]],
    [[mkRun(B,"full","full")],()=>[...mkFix(1),...mkExplore(pool,1),...mkWhich(pool,1)]],
    [[mkRun(null,"full","full")],()=>[...mkWhich(pool,1),...mkOwn(pool,1),...mkFix(1)]],
    [[mkRun(A,"some","full"),mkRun(B,"some","full")],()=>[...mkIdea(pool,1),...mkFix(1),...mkExplore(pool,1)]],
    [[mkRun(A,"initials","full"),mkRun(B,"initials","full")],()=>[...mkIdea(pool,2),...mkExplore(pool,1)]],
    [[mkRun(A,"none","full"),mkRun(B,"none","full")],()=>[...mkOwn(pool,1),...mkFix(1),...mkIdea(pool,1)]],
    [[mkRun(A,"none","none"),mkRun(B,"none","none")],()=>[...mkIdea(pool,1),...mkExplore(pool,1),...mkFix(1)]],
    [[mkRun(null,"none","none",{noRetry:true})],()=>[]]
  ][b];
  const [main,minis]=plan;const m=shuffle(minis());
  const per=Math.ceil(m.length/main.length);const out=[];
  main.forEach((x,i)=>{out.push(x,...m.slice(i*per,(i+1)*per))});
  return out;
}
// Mantém a ordem das falas na cena; mistura o resto.
function arrange(items){
  const turns=items.filter(x=>x.t==="turn"),rest=shuffle(items.filter(x=>x.t!=="turn"));
  if(!turns.length)return rest;
  const out=[];const step=Math.max(1,Math.round(rest.length/turns.length));
  let ti=0;rest.forEach((x,i)=>{if(i%step===0&&ti<turns.length)out.push(turns[ti++]);out.push(x)});
  while(ti<turns.length)out.push(turns[ti++]);
  return out;
}

// ================= Lição =================
let L=null;
const KIND={read:"Ler e ouvir",run:"Cena",listen:"Ouça e repita",gap:"Complete a fala",which:"Qual molde completa?",build:"Monte a frase",turn:"Sua vez na cena",fix:"Corrija a frase",idea:"Diga em inglês",own:"Crie uma frase sua"};
const SPOKEN=new Set(["listen","turn","fix","idea","own"]);

function startBlock(w,b){
  const items=buildBlock(w,b);
  openLesson({kind:"block",w,b,title:`Semana ${w} · ${BLOCKS[b]}`,items});
}
async function startPractice(){
  const seen=FRAMES.filter(f=>S.fr[f.id]);
  const pool=(seen.length>=6?seen:FRAMES.filter(f=>f.w.includes((current()||{w:1}).w)))
    .slice().sort((a,b)=>(frs(a.id).lvl-frs(b.id).lvl)||(frs(b.id).miss-frs(a.id).miss)).slice(0,8);
  let ideas=mkIdea(pool,3);
  if(AI.on){
    showLesson();$("l-body").innerHTML=`<p class="l-q" style="margin-top:40px"><span class="spin"></span>Preparando exercícios novos…</p>`;$("l-foot").innerHTML="";
    try{
      const r=await AI.generate(pool.slice(0,5),4);
      const got=(r.items||[]).filter(x=>x&&x.pt&&x.en).map(x=>{const f=FRAMES.find(f=>f.id===x.id)||pool[0];return {t:"idea",fid:f.id,frame:f.m,pt:String(x.pt),model:String(x.en)}});
      if(got.length)ideas=got;
    }catch(e){}
  }
  openLesson({kind:"practice",title:"Pontos fracos",items:arrange([...ideas,...mkOwn(pool,2),...mkWhich(pool,2),...mkFix(2)])});
}
function showLesson(){$("lesson").hidden=false;document.body.style.overflow="hidden"}
function openLesson(o){
  L=Object.assign(o,{i:0,total:o.items.length,correct:0,xp:0,firstWrong:new Set(),noSpeak:false,answer:"",state:"ask"});
  o.items.forEach((x,i)=>x.key=i);
  showLesson();renderItem();
}
function closeLesson(){Speech.stop();Speech.stopListen();L=null;$("lesson").hidden=true;document.body.style.overflow="";renderAll()}
function setBar(){$("l-bar").style.width=(100*L.correct/L.total)+"%";$("l-xp").textContent=L.xp+" XP"}

function renderItem(){
  setBar();
  if(L.i>=L.items.length)return finishLesson();
  let it=L.items[L.i];
  if(L.noSpeak&&SPOKEN.has(it.t)&&!["idea","own","fix"].includes(it.t)){L.items.splice(L.i,1);L.total--;return renderItem()}
  L.answer="";L.state="ask";L.sel=null;L.built=[];
  if(it.t==="read")return renderRead(it);
  if(it.t==="run")return renderRun(it);
  const B=$("l-body");let h=`<div class="l-kind">${KIND[it.t]}</div>`;
  if(it.t==="listen"){
    h+=`<p class="l-q">Repita a fala em voz alta</p><div class="bubble"><button class="play" data-say="raw">${ICON.play}</button><button class="play slow" data-say="slow" aria-label="Ouvir devagar">lento</button><div><span class="who">${esc(it.who)}</span>${fmt(it.raw)}</div></div>`+speakUI();
  }else if(it.t==="gap"){
    h+=`<p class="l-q">Qual trecho completa a fala?</p><div class="bubble"><div><span class="who">${esc(it.who)}</span>${it.shown}</div></div><div class="opts">${it.opts.map((o,i)=>`<button class="opt" data-o="${i}" aria-pressed="false">${esc(o)}</button>`).join("")}</div>`;
  }else if(it.t==="which"){
    h+=`<p class="l-q">Qual molde completa a frase?</p><div class="bubble"><div>${it.shown}</div></div><div class="opts">${it.opts.map((o,i)=>`<button class="opt" data-o="${i}" aria-pressed="false">${esc(o)}</button>`).join("")}</div>`;
  }else if(it.t==="build"){
    h+=`<p class="l-q">Toque nas palavras na ordem certa</p><div class="slots" id="slots"></div><div class="bank" id="bank">${it.bank.map((x,k)=>`<button class="word" data-k="${k}">${esc(x.w)}</button>`).join("")}</div>`;
  }else if(it.t==="turn"){
    h+=`<p class="l-q">Responda como ${esc(it.role)}, de memória</p><div class="bubble"><button class="play" data-say="prev">${ICON.play}</button><div><span class="who">${esc(it.prev[0])}</span>${fmt(it.prev[1])}</div></div><div class="bubble me"><div><span class="who">${esc(it.role)} (você)</span><span class="hint" id="hint">${it.hint?esc(initials(it.me[1])):'<button class="linkish" id="showhint">Ver dica (iniciais)</button>'}</span></div></div>`+speakUI();
  }else if(it.t==="fix"){
    h+=`<p class="l-q">Esta frase tem um erro. Diga a versão correta.</p><div class="bubble"><div class="wrong" style="text-decoration:none">${esc(it.wrong)}</div></div>`+speakUI();
  }else if(it.t==="idea"){
    h+=`<p class="l-q">Diga em inglês</p><div class="bubble"><div>${esc(it.pt)}</div></div><p class="muted small">Tente usar: <b>${esc(it.frame)}</b></p>`+speakUI();
  }else if(it.t==="own"){
    h+=`<p class="l-q">${it.show?"Explore o molde":"Crie uma frase sua com o molde"}</p><div class="bubble"><div><b>${esc(it.frame)}</b><div class="muted small">${esc(it.pattern)}</div></div></div>${it.show?`<p class="small"><b>Outros exemplos</b></p><ul class="exl">${it.exs.map(e=>`<li><button class="say" data-t="${esc(e)}" aria-label="Ouvir">${ICON.spk}</button> ${esc(e)}</li>`).join("")}</ul><p class="muted small">Agora escreva ou diga a sua versão, sobre outro assunto.</p>`:`<p class="muted small">Fale de qualquer assunto, menos do seu dia a dia.</p>`}`+speakUI();
  }
  B.innerHTML=h;B.scrollTop=0;
  footAsk();
  if(it.t==="listen")Speech.speak(plain(it.raw),it.who);
  if(it.t==="turn")Speech.speak(plain(it.prev[1]),it.prev[0]);
}
function speakUI(){
  const can=Speech.canListen;
  return `<div class="ans">${can?`<div class="microw"><button class="micb" id="micb" aria-label="Falar">${ICON.mic}</button><div class="mtext"><small id="micmsg">Toque e fale em inglês</small><div class="heard" id="heard"></div></div><button class="btn ghost clr" id="clr" aria-label="Apagar o que foi dito">Apagar</button></div>`:`<p class="muted small">Este navegador não reconhece fala. Use o microfone do teclado no campo abaixo.</p>`}
  <textarea class="typed" id="typed" rows="2" placeholder="${can?"Ou digite aqui (ou use o microfone do teclado)":"Toque aqui e use o microfone do teclado"}" aria-label="Sua resposta"></textarea></div>`;
}
function footAsk(){
  const it=L.items[L.i];
  $("l-foot").className="l-foot";
  $("l-foot").innerHTML=`<button class="btn big" id="l-check" disabled>Verificar</button>${(it.t==="listen"||it.t==="turn")&&!it.noRetry&&!L.noSpeak?`<div style="text-align:center"><button class="linkish" id="l-nospeak">Não posso falar agora</button></div>`:""}`;
}
function setAnswer(v){L.answer=v;const b=$("l-check");if(b)b.disabled=!String(v).trim()}

async function check(){
  const it=L.items[L.i];if(L.state!=="ask")return;
  Speech.stopListen();
  const a=L.answer;
  if(it.t==="gap"||it.t==="which"){const ok=it.opts[L.sel]===it.ans;return result(ok,{answer:it.t==="which"?fmt(it.full):fmt(it.raw)})}
  if(it.t==="build"){const ok=L.built.map(k=>it.bank[k].w).join(" ")===it.toks.join(" ");return result(ok,{answer:esc(plain(it.raw)),say:plain(it.raw)})}
  if(it.t==="listen"||it.t==="turn"||it.t==="fix"){
    const exp=it.t==="listen"?it.raw:it.t==="turn"?it.me[1]:it.right;
    const r=compare(exp,a);const th=it.t==="turn"?0.75:0.8;
    let ok=r.score>=th,notes=null,aiErr=null;
    // Corrigir a frase: precisa ficar mais perto da versão certa do que da errada.
    if(it.t==="fix")ok=r.score>=0.85&&r.score>compare(it.wrong,a).score;
    if(AI.on&&r.score<0.999&&a.trim()){
      L.state="wait";$("l-foot").innerHTML=`<p><span class="spin"></span>Corrigindo…</p>`;
      try{
        const task=it.t==="fix"?"Say the corrected version of a sentence that had a mistake.":it.t==="turn"?"Say this line of a dialogue from memory.":"Repeat this sentence.";
        const x=await AI.explain({task,expected:plain(exp),said:a});
        if(!L||L.items[L.i]!==it)return;
        notes=Array.isArray(x.notes)?x.notes:null;
        if(it.t==="fix")ok=!!(x.ok||x.alternativeOk);
      }catch(e){if(!L||L.items[L.i]!==it)return;aiErr=e.message}
      L.state="ask";
    }
    return result(ok,{answer:diffHtml(exp,r),score:r.score,said:a,override:true,rule:it.rule,say:plain(exp),who:it.t==="turn"?it.role:"ALEX",notes,aiErr});
  }
  if(it.t==="idea"||it.t==="own"){
    if(AI.on){
      L.state="wait";$("l-foot").innerHTML=`<p><span class="spin"></span>Corrigindo…</p>`;
      try{
        const task=it.t==="idea"?`Say this idea in English: "${it.pt}"`:`Make an original sentence using the frame.`;
        const r=await AI.correct({task,frame:it.frame,answer:a,model:it.model});
        if(!L||L.items[L.i]!==it)return;
        L.state="ask";
        return result(!!r.ok,{ai:r,said:a,model:it.model});
      }catch(e){
        if(!L||L.items[L.i]!==it)return;
        L.state="ask";return selfCheck(it,a,e.message);
      }
    }
    return selfCheck(it,a);
  }
}
function selfCheck(it,a,err){
  L.state="self";
  const ref=it.t==="idea"?`<p>Modelo: <b>${esc(it.model)}</b></p>`:`<p>Exemplos:</p><ul>${it.exs.map(e=>`<li>${esc(e)}</li>`).join("")}</ul>`;
  $("l-foot").className="l-foot";
  $("l-foot").innerHTML=`<div class="fb">${err?`<p class="small" style="color:var(--bad)">${esc(err)}</p>`:""}<h3>Compare</h3><p>Você disse: ${esc(a)}</p>${ref}<p class="small muted">A sua frase está correta e usa o molde?</p></div><div class="row"><button class="btn ghost" id="self-no" style="flex:1">Errei</button><button class="btn" id="self-yes" style="flex:1">Acertei</button></div>`;
}
function result(ok,o){
  const it=L.items[L.i];L.state="res";L.lastOk=ok;L.lastO=o;
  frameHit(it.fid,ok);
  if(ok){L.correct++;const first=!L.firstWrong.has(it.key);L.xp+=first?10:5}
  else if(!it.noRetry){L.firstWrong.add(it.key);L.items.push(it)}
  else L.correct++;
  setBar();
  let h=`<div class="fb"><h3>${ok?(o.score&&o.score<0.95?"Muito bem! Quase perfeito.":"Muito bem!"):it.noRetry?"Vamos em frente":"Ainda não"}</h3>`;
  if(o.ai){
    const r=o.ai;
    if(r.corrected&&norm(r.corrected).join(" ")!==norm(o.said).join(" "))h+=`<p>Correção: <b>${esc(r.corrected)}</b></p>`;
    if(r.natural)h+=`<p>Como um nativo diria: <b>${esc(r.natural)}</b></p>`;
    if(Array.isArray(r.tips)&&r.tips.length)h+=`<ul>${r.tips.slice(0,2).map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`;
  }else{
    if(o.said!==undefined&&!ok)h+=`<p class="small">Você disse: ${esc(o.said||"(nada)")}</p>`;
    if(!ok||o.score<0.95)h+=`<p>${ok?"":"Resposta: "}${o.answer}</p>`;
    if(o.rule)h+=`<p class="small muted">${esc(o.rule)}</p>`;
    if(o.notes&&o.notes.length)h+=`<ul>${o.notes.slice(0,2).map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`;
    if(o.aiErr)h+=`<p class="small muted">IA: ${esc(o.aiErr)}</p>`;
  }
  h+=`</div>`;
  const ovr=!ok&&o.override?`<button class="linkish" id="l-override">O reconhecimento errou, eu acertei</button>`:"";
  $("l-foot").className="l-foot "+(ok?"ok":"bad");
  $("l-foot").innerHTML=h+`<div class="row">${o.say?`<button class="btn ghost" id="l-hear" aria-label="Ouvir">${ICON.spk}</button>`:""}<button class="btn big" id="l-next" style="flex:1">Continuar</button></div>${ovr}`;
  save();
}
function override(){
  // O reconhecimento errou: tira a repetição que foi para o fim e conta como acerto de primeira.
  const it=L.items[L.i];
  const k=L.items.lastIndexOf(it);if(k>L.i)L.items.splice(k,1);
  L.firstWrong.delete(it.key);
  if(it.fid){const f=Object.assign({},frs(it.fid));f.miss=Math.max(0,f.miss-1);f.ok++;f.lvl=Math.min(5,f.lvl+2);S.fr[it.fid]=f}
  L.correct++;L.xp+=10;save();
  next();
}
function next(){Speech.stop();L.i++;renderItem()}
function finishLesson(){
  Speech.stop();
  const acc=Math.round(100*(L.total-L.firstWrong.size)/Math.max(1,L.total));
  if(L.kind==="block")S.done[L.w+"-"+L.b]=today();else S.practiceDay=today();
  addDay();S.xp+=L.xp;save();
  $("l-bar").style.width="100%";
  $("l-body").innerHTML=`<div class="done-screen"><div class="big">${ICON.star.replace("<svg",'<svg style="width:72px;height:72px;fill:var(--mark);stroke:var(--brand)"')}</div><h1>${L.kind==="block"&&L.b===LAST?"Cena dominada!":"Bloco completo!"}</h1><p class="muted">${esc(L.title)}</p><div class="done-grid"><div><b>+${L.xp}</b><small>XP</small></div><div><b>${acc}%</b><small>de primeira</small></div><div><b>${streak()}</b><small>${streak()===1?"dia seguido":"dias seguidos"}</small></div></div></div>`;
  $("l-foot").className="l-foot";
  $("l-foot").innerHTML=`<button class="btn big" id="l-end">Continuar</button>`;
  L.state="end";
}

// Eventos da lição
$("lesson").addEventListener("click",e=>{
  if(!L)return;
  const t=e.target.closest("button");if(!t)return;
  const it=L.items[L.i];
  if(t.id==="l-close"){if(L.state==="end")return closeLesson();return ask("Sair da lição? O progresso deste bloco será perdido.",closeLesson)}
  if(t.id==="l-end")return closeLesson();
  if(t.id==="l-check")return check();
  if(t.id==="l-next")return next();
  if(t.id==="l-override")return override();
  if(t.id==="l-hear")return Speech.speak(L.lastO.say,L.lastO.who||"ALEX");
  if(t.id==="self-yes")return result(true,{said:L.answer,answer:""});
  if(t.id==="self-no")return result(false,{said:L.answer,answer:it.t==="idea"?esc(it.model):esc(it.exs[0])});
  if(t.id==="l-nospeak"){L.noSpeak=true;Speech.stopListen();return renderItem()}
  if(t.id==="showhint"){$("hint").textContent=initials(it.me[1]);return}
  if(t.dataset.say){
    if(t.dataset.say==="prev")return Speech.speak(plain(it.prev[1]),it.prev[0]);
    const r=Speech.rate;if(t.dataset.say==="slow")Speech.rate=Math.max(0.6,r-0.3);
    Speech.speak(plain(it.raw),it.who).then(()=>{});Speech.rate=r;return;
  }
  if(L.state!=="ask")return;
  if(t.classList.contains("opt")){
    document.querySelectorAll(".opt").forEach(o=>o.setAttribute("aria-pressed",o===t));
    L.sel=+t.dataset.o;setAnswer("x");return;
  }
  if(t.classList.contains("word")){
    const k=+t.dataset.k;
    if(t.parentElement.id==="bank"){L.built.push(k);t.classList.add("used")}
    else{L.built.splice(L.built.indexOf(k),1);document.querySelector(`#bank .word[data-k="${k}"]`).classList.remove("used")}
    $("slots").innerHTML=L.built.map(k=>`<button class="word" data-k="${k}">${esc(it.bank[k].w)}</button>`).join("");
    setAnswer(L.built.length===it.toks.length?"x":"");return;
  }
  if(t.id==="clr"){
    const was=!!Speech.rec;Speech.abortListen();
    $("heard").textContent="";const ty=$("typed");if(ty)ty.value="";setAnswer("");
    const mb=$("micb");if(mb)mb.classList.remove("rec");
    if(was&&mb)return micListen(mb,it);
    if($("micmsg"))$("micmsg").textContent="Apagado. Toque e fale de novo.";return;
  }
  if(t.id==="micb"){
    if(Speech.rec){Speech.stopListen();return}
    return micListen(t,it);
  }
});
function micListen(t,it){
    t.classList.add("rec");$("micmsg").textContent=Speech.manual?"Gravando… fale com calma e toque para terminar":"Ouvindo… toque para parar";$("heard").textContent="";
    Speech.listen(p=>{$("heard").textContent=p},Speech.manual).then(txt=>{
      if(txt===null||!L||L.items[L.i]!==it)return;
      t.classList.remove("rec");$("micmsg").textContent=txt?"Toque para falar de novo":"Não ouvi nada. Toque e fale de novo.";
      $("typed").value=txt;setAnswer(txt);
    }).catch(err=>{
      t.classList.remove("rec");
      $("micmsg").textContent=err.code==="not-allowed"||err.code==="service-not-allowed"?"Microfone bloqueado. Permita nas configurações do Chrome ou use o teclado.":err.code==="network"?"Sem conexão para reconhecer a fala. Use o teclado.":"Não deu para ouvir. Tente de novo ou digite.";
    });
}
$("lesson").addEventListener("input",e=>{if(e.target.id==="typed"&&L)setAnswer(e.target.value)});
$("lesson").addEventListener("keydown",e=>{if(e.target.id==="typed"&&e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(L.state==="ask"&&L.answer.trim())check();else if(L.state==="res")next()}});

// ================= Diálogo =================
let dlgFn=null;
function ask(text,fn){$("dlg-text").textContent=text;dlgFn=fn;$("dlg").hidden=false}
$("dlg-yes").onclick=()=>{$("dlg").hidden=true;const f=dlgFn;dlgFn=null;f&&f()};
$("dlg-no").onclick=()=>{$("dlg").hidden=true;dlgFn=null};

// ================= Trilha =================
function renderTop(){$("st-streak").querySelector("b").textContent=streak();$("st-xp").querySelector("b").textContent=S.xp}
function renderTrail(){
  const cur=current();const dt=doneToday();
  const pct=Math.min(1,dt);const C=2*Math.PI*19;
  $("goal").innerHTML=`<svg class="ring" viewBox="0 0 46 46"><circle cx="23" cy="23" r="19" stroke="var(--line)" stroke-width="6"/><circle cx="23" cy="23" r="19" stroke="var(--ok)" stroke-width="6" stroke-dasharray="${C*pct} ${C}" transform="rotate(-90 23 23)"/></svg><div><b>${dt?"Meta de hoje cumprida":"Meta de hoje: 1 bloco"}</b><span class="muted small">${dt?`${dt} bloco${dt>1?"s":""} hoje · ${streak()} dia${streak()===1?"":"s"} seguido${streak()===1?"":"s"}`:"Produzir todo dia é o que importa."}</span></div>`;
  $("trail").innerHTML=SCENES.map(s=>{
    const offs=BLOCKS.map((_,i)=>Math.round(80*Math.sin(i*Math.PI/3)));
    return `<div class="unit"><div class="unit-h"><small>Semana ${s.w}</small><b>${esc(s.title)}</b></div><div class="nodes">${BLOCKS.map((name,b)=>{
      const done=!!S.done[s.w+"-"+b],isCur=cur&&cur.w===s.w&&cur.b===b;
      const locked=!done&&!isCur;
      const icon=b===LAST?ICON.crown:done?ICON.check:locked?ICON.lock:ICON.star;
      return `<button class="node ${done?"done":isCur?"cur":"lock"}" data-w="${s.w}" data-b="${b}" style="transform:translateX(${offs[b]}px)" ${locked?'aria-disabled="true"':""}>${isCur?'<em class="go">COMEÇAR</em>':""}<div class="c">${icon}</div><span>${name}</span></button>`;
    }).join("")}</div></div>`;
  }).join("")+(cur?"":`<div class="box"><h2>Você completou todas as cenas!</h2><p class="muted">Novas cenas chegam nas próximas atualizações. Enquanto isso, use "Praticar pontos fracos".</p></div>`);
  const any=Object.keys(S.done).length>0;
  $("pr-start").disabled=!any;
  $("pr-desc").textContent=any?(AI.on?"Exercícios novos, criados pelo Gemini, com os moldes em que você mais trava.":"Um bloco extra com os moldes em que você mais trava."):"Libera depois do seu primeiro bloco.";
}
$("trail").addEventListener("click",e=>{const n=e.target.closest(".node");if(!n||n.classList.contains("lock"))return;startBlock(+n.dataset.w,+n.dataset.b)});
$("pr-start").addEventListener("click",startPractice);

// ================= Cenas =================
let SV={w:1,mode:"ler",role:"ALEX",rev:{}};
function renderScenes(){
  const s=sceneOf(SV.w);
  $("sc-weeks").innerHTML=SCENES.map(x=>`<button data-w="${x.w}" aria-pressed="${x.w===SV.w}">Semana ${x.w} · ${esc(x.title)}</button>`).join("");
  $("sc-title").textContent=s.title;$("sc-set").textContent=s.set;
  const mem=SV.mode==="mem";
  const roles=[...new Set(s.lines.map(l=>l[0]).filter(Boolean))];
  if(!roles.includes(SV.role))SV.role="ALEX";
  $("sc-roles").classList.toggle("hidden",!mem);
  $("sc-roles").innerHTML=`<span class="muted small">Seu papel:</span>`+roles.map(r=>`<button class="chip" data-r="${r}" aria-pressed="${r===SV.role}">${r}</button>`).join("");
  document.querySelectorAll("#sc-mode button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===SV.mode));
  $("sc-note").textContent=mem?"Suas falas aparecem só com as iniciais. Diga em voz alta e toque para conferir.":"Toque numa fala para ouvir só ela. Os moldes estão destacados.";
  $("sc-lines").innerHTML=s.lines.map((l,i)=>{
    if(!l[0])return `<div class="ln stage">${esc(l[1])}</div>`;
    const mine=mem&&l[0]===SV.role,cover=mine&&!SV.rev[i];
    return `<button class="ln${mine?" mine":""}${cover?" cover":""}" data-i="${i}"><span class="who">${esc(l[0])}</span><span class="tx">${cover?esc(initials(l[1])):fmt(l[1])}</span></button>`;
  }).join("");
  $("sc-traps").innerHTML=s.traps.map(t=>`<li><span class="wrong">${esc(t[0])}</span> → <span class="right">${esc(t[1])}</span>: ${esc(t[2])}</li>`).join("");
  $("sc-play").hidden=!Speech.canSpeak;
}
let playing=false;
$("sc-play").addEventListener("click",()=>{
  if(playing){Speech.stop();playing=false;$("sc-play").textContent="▶ Ouvir cena";return}
  const s=sceneOf(SV.w);playing=true;$("sc-play").textContent="■ Parar";
  const items=s.lines.map((l,i)=>({i,who:l[0],text:plain(l[1])})).filter(x=>x.who&&x.text);
  Speech.speakSeq(items,x=>{
    document.querySelectorAll("#sc-lines .ln.on").forEach(n=>n.classList.remove("on"));
    if(!x){playing=false;$("sc-play").textContent="▶ Ouvir cena";return}
    const el=document.querySelector(`#sc-lines .ln[data-i="${x.i}"]`);if(el){el.classList.add("on");el.scrollIntoView({block:"center",behavior:"smooth"})}
  });
});
$("sc-weeks").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;Speech.stop();SV.w=+b.dataset.w;SV.rev={};renderScenes()});
$("sc-mode").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;SV.mode=b.dataset.m;SV.rev={};renderScenes()});
$("sc-roles").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;SV.role=b.dataset.r;SV.rev={};renderScenes()});
$("sc-lines").addEventListener("click",e=>{const b=e.target.closest(".ln");if(!b||!b.dataset.i)return;const i=+b.dataset.i,l=sceneOf(SV.w).lines[i];
  if(b.classList.contains("cover")){SV.rev[i]=1;renderScenes();return}
  Speech.stop();Speech.speak(plain(l[1]),l[0])});

// ================= Moldes =================
let FW=0;
function renderFrames(){
  const seen=FRAMES.filter(f=>S.fr[f.id]).length;
  $("fr-sum").textContent=`${FRAMES.length} moldes das semanas 1 a 3. Você já praticou ${seen}.`;
  $("fr-weeks").innerHTML=[0,...SCENES.map(s=>s.w)].map(w=>`<button data-w="${w}" aria-pressed="${w===FW}">${w?"Semana "+w:"Todas"}</button>`).join("");
  const q=$("fr-q").value.trim().toLowerCase();
  const list=FRAMES.filter(f=>(!FW||f.w.includes(FW))&&(!q||(f.m+" "+f.ex.join(" ")+" "+f.pt).toLowerCase().includes(q)));
  $("fr-list").innerHTML=list.map(f=>{const s=S.fr[f.id];return `<li><div class="m">${esc(f.m)} ${f.w.map(w=>`<span class="tag">S${w}</span>`).join(" ")}<span class="lvl">${s?"nível "+s.lvl+" de 5":"novo"}</span></div><div class="p">${esc(f.p)}</div>${f.ex.map(e=>`<div class="ex">${fmt(e)} ${Speech.canSpeak?`<button class="say" data-t="${esc(plain(e))}" aria-label="Ouvir">${ICON.spk}</button>`:""}</div>`).join("")}</li>`}).join("")||"<li>Nenhum molde encontrado.</li>";
}
$("fr-weeks").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;FW=+b.dataset.w;renderFrames()});
$("fr-q").addEventListener("input",renderFrames);
$("fr-list").addEventListener("click",e=>{const b=e.target.closest(".say");if(b){Speech.stop();Speech.speak(b.dataset.t,"ALEX")}});

// ================= Ajustes =================
function renderSettings(){
  $("app-ver").textContent="Versão "+APP_VERSION;
  $("set-key").value=S.settings.key||"";$("set-model").value=S.settings.model||"";
  $("set-rate").value=S.settings.rate||1;$("set-auto").checked=S.settings.autoListen!==false;$("set-micauto").checked=S.settings.micMode==="auto";$("set-rate-v").textContent=(+S.settings.rate||1).toFixed(1);
}
$("set-save").onclick=()=>{S.settings.key=$("set-key").value.trim();S.settings.model=$("set-model").value.trim();save();$("set-msg").textContent=S.settings.key?"Salvo. A correção com IA está ligada.":"Salvo. Sem chave, os exercícios livres são autoavaliados.";renderTrail()};
$("set-test").onclick=async()=>{
  S.settings.key=$("set-key").value.trim();S.settings.model=$("set-model").value.trim();save();
  if(!AI.on){$("set-msg").textContent="Cole a chave primeiro.";return}
  $("set-msg").innerHTML='<span class="spin"></span>Testando…';
  try{const r=await AI.correct({task:"Make an original sentence using the frame.",frame:"I'd rather X than Y",answer:"I'd rather to walk than take the bus"});$("set-msg").textContent="Funcionou! Exemplo de correção: "+(r.corrected||"(sem texto)")}
  catch(e){$("set-msg").textContent=e.message}
};
$("set-rate").oninput=e=>{S.settings.rate=+e.target.value;Speech.rate=S.settings.rate;$("set-rate-v").textContent=S.settings.rate.toFixed(1);save()};
$("set-auto").onchange=e=>{S.settings.autoListen=e.target.checked;save()};
$("set-voice").onclick=()=>Speech.speakSeq([{who:"ALEX",text:"Hi, I'm Alex. Fourth floor, accounting."},{who:"SAM",text:"Sam. Seventh floor. I just started last week."},{who:"CARLOS",text:"Let me guess. The machine?"}]);
$("set-micauto").onchange=e=>{S.settings.micMode=e.target.checked?"auto":"manual";save()};
$("set-mic").onclick=()=>{
  if(Speech.rec){Speech.stopListen();return}
  if(!Speech.canListen){$("set-mic-msg").textContent="Este navegador não tem reconhecimento de fala. Use o Chrome no Android, ou o microfone do teclado.";return}
  $("set-mic-msg").textContent=Speech.manual?"Gravando… diga uma frase e toque em Testar microfone de novo para terminar.":"Ouvindo… diga uma frase em inglês.";
  Speech.listen(p=>$("set-mic-msg").textContent="Ouvindo: "+p,Speech.manual).then(t=>$("set-mic-msg").textContent=t?"Entendi: "+t:"Não ouvi nada.").catch(e=>$("set-mic-msg").textContent=e.code==="not-allowed"?"Microfone bloqueado. Permita nas configurações do site no Chrome.":"Erro: "+e.code);
};
$("set-export").onclick=()=>{const o=JSON.parse(JSON.stringify(S));o.settings.key="";$("set-backup").value=btoa(unescape(encodeURIComponent(JSON.stringify(o))));$("set-backup").select();$("set-bk-msg").textContent="Código gerado. Copie e guarde (ele não inclui a chave do Gemini).";try{navigator.clipboard.writeText($("set-backup").value).then(()=>$("set-bk-msg").textContent="Código copiado. Guarde em um lugar seguro.")}catch(e){}};
$("set-import").onclick=()=>{
  try{const o=JSON.parse(decodeURIComponent(escape(atob($("set-backup").value.trim()))));if(!o||!o.v)throw 0;
    ask("Importar este backup? O progresso atual deste aparelho será substituído.",()=>{const key=S.settings.key;S=Object.assign(JSON.parse(JSON.stringify(BLANK)),o);S.settings=Object.assign({},BLANK.settings,o.settings||{},{key});save();renderAll();$("set-bk-msg").textContent="Backup importado."})}
  catch(e){$("set-bk-msg").textContent="Código inválido."}
};
$("set-reset").onclick=()=>ask("Apagar todo o progresso? Isso não pode ser desfeito.",()=>{const st=S.settings;S=JSON.parse(JSON.stringify(BLANK));S.settings=st;save();renderAll()});

// ================= Navegação =================
const VIEWS=["trilha","cenas","moldes","ajustes"];
function route(){
  const v=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):"trilha";
  VIEWS.forEach(x=>$("v-"+x).hidden=x!==v);
  document.querySelectorAll(".tabs a").forEach(a=>a.setAttribute("aria-current",a.dataset.v===v?"page":"false"));
  if(v!=="cenas"){Speech.stop();playing=false;$("sc-play").textContent="▶ Ouvir cena"}
  window.scrollTo(0,0);
}
function renderAll(){renderTop();renderTrail();renderScenes();renderFrames();renderSettings()}
addEventListener("hashchange",route);
Speech.init();Speech.rate=+S.settings.rate||1;
renderAll();route();

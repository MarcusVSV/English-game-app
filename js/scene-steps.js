"use strict";
// Etapas centradas na cena: leitura com áudio (cena, frase ou palavra) e passagem fala a fala.
const VIEW_NAME={full:"com o texto completo",some:"vendo só algumas palavras",initials:"vendo só as iniciais",none:"sem ver a sua fala"};
const TH={full:0.8,some:0.75,initials:0.7,none:0.65};

// Palavras tocáveis, mantendo moldes destacados e rubricas.
function tapHtml(raw){
  const wrap=t=>t.split(/(\s+)/).map(x=>/\S/.test(x)?`<span class="w">${esc(x)}</span>`:x).join("");
  return raw.replace(/\*\*(.+?)\*\*|\(([^)]*)\)|([^*()]+)/g,(m,mk,dir,txt)=>
    mk!==undefined?`<mark>${wrap(mk)}</mark>`:dir!==undefined?`<span class="dir">(${esc(dir)})</span>`:wrap(txt));
}
// Só os moldes aparecem; o resto vira lacuna. Sem molde: uma palavra sim, outra não.
function someHtml(raw){
  const r=raw.replace(/\([^)]*\)/g,"").trim();
  const blank=t=>t.split(/(\s+)/).map(x=>/\S/.test(x)?`<span class="blank">${"_".repeat(Math.min(8,Math.max(3,x.replace(/[^A-Za-z']/g,"").length)))}</span>`:x).join("");
  if(r.includes("**"))return r.replace(/\*\*(.+?)\*\*|([^*]+)/g,(m,mk,txt)=>mk!==undefined?`<mark>${esc(mk)}</mark>`:blank(txt));
  let k=0;return plain(r).split(" ").map(x=>(k++%2===0)?esc(x):blank(x)).join(" ");
}
function viewHtml(raw,v){
  if(v==="full")return fmt(raw);
  if(v==="some")return someHtml(raw);
  if(v==="initials")return `<span class="hint">${esc(initials(raw))}</span>`;
  return `<span class="muted">(sua fala)</span>`;
}

// ---------- Ler e ouvir ----------
function renderRead(it){
  const s=sceneOf(L.w);
  $("l-body").innerHTML=`<div class="l-kind">Ler e ouvir</div><p class="l-q">${esc(s.title)}</p><p class="muted small">${esc(s.set)}</p>
  <div class="row"><button class="btn" id="r-all">${ICON.play} Ouvir a conversa inteira</button></div>
  <p class="muted small">Toque no ▶ de uma fala para ouvir só a frase, ou numa palavra para ouvir só ela.</p>
  <div class="feed">${s.lines.map((l,i)=>l[0]?`<div class="rl" id="rl-${i}"><button class="play sm" data-li="${i}" aria-label="Ouvir a frase">${ICON.play}</button><div><span class="who">${esc(l[0])}</span><span class="tx">${tapHtml(l[1])}</span></div></div>`:`<div class="rl stage">${esc(l[1])}</div>`).join("")}</div>`;
  $("l-body").scrollTop=0;
  $("l-foot").className="l-foot";
  $("l-foot").innerHTML=`<button class="btn big" id="r-done">Já li e ouvi · continuar</button>`;
}
let readPlaying=false;
function readAll(){
  if(readPlaying){Speech.stop();readPlaying=false;$("r-all").innerHTML=`${ICON.play} Ouvir a conversa inteira`;return}
  const s=sceneOf(L.w);readPlaying=true;$("r-all").textContent="■ Parar";
  Speech.speakSeq(s.lines.map((l,i)=>({i,who:l[0],text:plain(l[1])})).filter(x=>x.who&&x.text),x=>{
    document.querySelectorAll(".rl.on").forEach(n=>n.classList.remove("on"));
    if(!x){readPlaying=false;const b=$("r-all");if(b)b.innerHTML=`${ICON.play} Ouvir a conversa inteira`;return}
    const el=$("rl-"+x.i);if(el){el.classList.add("on");el.scrollIntoView({block:"center",behavior:"smooth"})}
  });
}

// ---------- Cena fala a fala ----------
const mineIn=(it,l)=>!!l[0]&&(it.role?l[0]===it.role:true);
function renderRun(it){
  const s=sceneOf(L.w);
  it.lines=s.lines;it._r={i:-1,ok:0,tot:0,tok:0,log:{}};
  const who=it.role?`Você é ${it.role}, ${VIEW_NAME[it.own]}.`:it.own==="none"?"Recite a cena inteira sozinho, sem texto.":"Leia a cena inteira em voz alta, todos os papéis.";
  const other=it.role?(it.other==="full"?" A voz lê o outro personagem.":" A fala do outro só aparece em áudio."):"";
  $("l-body").innerHTML=`<div class="l-kind">${esc(s.title)} · cena</div><p class="l-q">${who}</p><p class="muted small">${other} Fale cada fala depois do sinal.</p><div class="feed" id="r-feed"></div>`;
  $("l-body").scrollTop=0;
  runNext(it);
}
function feedAdd(html,id){
  const f=$("r-feed");if(!f)return null;
  document.querySelectorAll("#r-feed .rl.cur").forEach(n=>n.classList.remove("cur"));
  f.insertAdjacentHTML("beforeend",html);
  const el=id?$(id):f.lastElementChild;
  el&&el.scrollIntoView({block:"end",behavior:"smooth"});
  return el;
}
const alive=(it,tok)=>L&&L.items[L.i]===it&&it._r.tok===tok;
async function runNext(it){
  const R=it._r;R.tok++;const tok=R.tok;
  R.i++;
  if(R.i>=it.lines.length)return runEnd(it);
  const l=it.lines[R.i];
  if(!l[0]){if(!it.role||it.other==="full")feedAdd(`<div class="rl stage">${esc(l[1])}</div>`);return runNext(it)}
  if(mineIn(it,l)){
    R.tot++;
    feedAdd(`<div class="rl me cur" id="rl-${R.i}"><span class="who">${esc(l[0])}${it.role?" (você)":""}</span><span class="tx">${viewHtml(l[1],it.own)}</span><span class="res"></span></div>`,"rl-"+R.i);
    runFoot(it,"ask");keepInView(it);
    if(S.settings.autoListen!==false&&Speech.canListen&&R.started)runListen(it);
    return;
  }
  feedAdd(`<div class="rl cur" id="rl-${R.i}"><span class="who">${esc(l[0])}</span><span class="tx">${it.other==="full"?fmt(l[1]):'<span class="muted">🔊 ouça…</span>'}</span></div>`,"rl-"+R.i);
  runFoot(it,"other");
  await Speech.speak(plain(l[1]),l[0]);
  if(!alive(it,tok))return;
  if(it.other!=="full"){const tx=document.querySelector(`#rl-${R.i} .tx`);if(tx)tx.innerHTML='<span class="muted">(ouvida)</span>'}
  R.started=true;
  runNext(it);
}
function runFoot(it,st){
  const F=$("l-foot");F.className="l-foot";
  const R=it._r,n=`<span class="muted small">Fala ${R.tot} · ${R.ok} certa${R.ok===1?"":"s"}</span>`;
  if(st==="other"){
    const who=it.lines[R.i][0];
    F.innerHTML=`<div class="row" style="justify-content:space-between">${n}<span class="muted small">${esc(who)} está falando…</span></div><div class="row"><button class="btn ghost" id="r-replay" style="flex:1">Repetir áudio</button><button class="btn ghost" id="r-skipo" style="flex:1">Pular</button></div>`;
  }else if(st==="ask"){
    F.innerHTML=`<div class="row" style="justify-content:space-between">${n}${it.own!=="full"?'<button class="linkish" id="r-peek">Espiar a fala</button>':""}</div>
    ${Speech.canListen?`<div class="microw"><button class="micb" id="r-mic" aria-label="Falar">${ICON.mic}</button><div class="mtext"><small id="r-msg">Toque e diga a sua fala</small><div class="heard" id="r-heard"></div></div><button class="btn ghost clr" id="r-clear" aria-label="Apagar o que foi dito">Apagar</button></div>`:""}
    <div class="row"><input id="r-typed" type="text" placeholder="${Speech.canListen?"Ou digite / use o microfone do teclado":"Use o microfone do teclado"}" aria-label="Sua fala" style="flex:1"><button class="btn" id="r-send">OK</button></div>
    <div style="text-align:center"><button class="linkish" id="r-skip">Pular esta fala</button></div>`;
  }else if(st==="bad"){
    F.className="l-foot bad";
    F.innerHTML=`<div class="fb"><h3>Quase</h3><p class="small">As palavras sublinhadas faltaram ou saíram diferentes.</p></div><div class="row"><button class="btn ghost" id="r-retry" style="flex:1">Tentar de novo</button><button class="btn" id="r-go" style="flex:1">Seguir</button></div><div style="text-align:center"><button class="linkish" id="r-ovr">O reconhecimento errou, eu acertei</button></div>`;
  }else if(st==="end"){
    const pct=R.tot?Math.round(100*R.ok/R.tot):100;
    F.className="l-foot "+(pct>=70?"ok":"bad");
    F.innerHTML=`<div class="fb"><h3>${pct>=80?"Cena feita!":pct>=50?"Bom treino!":"Vale repetir esta etapa"}</h3><p>Você acertou ${R.ok} de ${R.tot} falas (${pct}%).</p></div><button class="btn big" id="r-end">Continuar</button>`;
  }
}
function keepInView(it){const c=$("rl-"+it._r.i);c&&requestAnimationFrame(()=>c.scrollIntoView({block:"nearest",behavior:"smooth"}))}
function runListen(it){
  const R=it._r,tok=R.tok,b=$("r-mic");if(!b)return;
  if(Speech.rec){Speech.stopListen();return}
  b.classList.add("rec");$("r-msg").textContent=Speech.manual?"Gravando… fale com calma e toque para terminar":"Ouvindo… toque para parar";
  Speech.listen(p=>{const h=$("r-heard");if(h)h.textContent=p;keepInView(it)},Speech.manual).then(txt=>{
    if(txt===null||!alive(it,tok))return;
    const bb=$("r-mic");bb&&bb.classList.remove("rec");
    if(!txt){$("r-msg").textContent="Não ouvi nada. Toque e fale de novo.";return}
    runGrade(it,txt);
  }).catch(err=>{
    if(!alive(it,tok))return;
    const bb=$("r-mic");bb&&bb.classList.remove("rec");
    $("r-msg").textContent=err.code==="not-allowed"||err.code==="service-not-allowed"?"Microfone bloqueado. Permita no Chrome ou digite.":"Não deu para ouvir. Toque de novo ou digite.";
  });
}
function runGrade(it,said){
  const R=it._r,l=it.lines[R.i];
  const th=TH[it.own]||0.7;const r=compare(l[1],said);
  R.log[R.i]={expected:plain(l[1]),said,score:r.score};
  const el=$("rl-"+R.i);if(!el)return;
  if(r.score>=th){
    el.classList.add("ok");el.querySelector(".tx").innerHTML=fmt(l[1]);el.querySelector(".res").textContent="✓";
    R.ok++;L.xp+=2;setBar();R.started=true;
    const tok=R.tok;setTimeout(()=>{if(alive(it,tok))runNext(it)},650);
  }else{
    el.classList.add("bad");el.querySelector(".tx").innerHTML=diffHtml(l[1],r)+`<div class="said">Você: ${esc(said)}</div>`;
    runFoot(it,"bad");keepInView(it);
  }
}
function runEnd(it){
  it._r.tok++;
  runFoot(it,"end");
  runReview(it);
}

// Revisão da IA de todas as falas com diferença, numa chamada só.
async function runReview(it){
  const R=it._r,items=Object.values(R.log).filter(x=>x.score<0.999).slice(0,15);
  if(!items.length)return;
  const box=feedAdd(`<div class="box" id="r-review"><h2>Revisão das suas falas</h2><div id="r-rev-body"></div></div>`,"r-review");
  const body=$("r-rev-body");
  const show=notes=>{body.innerHTML=items.map((x,i)=>{const n=notes&&notes[i+1];return `<div class="rv"><div class="said">Você: ${esc(x.said||"(pulou)")}</div><div><b>${esc(x.expected)}</b></div>${n?`<div class="small">${esc(n)}</div>`:""}</div>`}).join("")};
  if(!AI.on){show(null);body.insertAdjacentHTML("beforeend",`<p class="muted small">Com a chave do Gemini em Ajustes, a IA explica cada diferença.</p>`);return}
  body.innerHTML=`<p><span class="spin"></span>A IA está revisando as suas falas…</p>`;
  try{
    const r=await AI.reviewRun(items);
    if(!L||L.items[L.i]!==it)return;
    const notes={};(r.lines||[]).forEach(x=>{if(x&&x.n)notes[x.n]=String(x.note||"")});
    show(notes);
    if(r.tip)body.insertAdjacentHTML("beforeend",`<p class="small"><b>Dica:</b> ${esc(String(r.tip))}</p>`);
  }catch(e){if(!L||L.items[L.i]!==it)return;show(null);body.insertAdjacentHTML("beforeend",`<p class="muted small">IA: ${esc(e.message)}</p>`)}
}

// ---------- Eventos ----------
$("lesson").addEventListener("click",e=>{
  if(!L)return;const it=L.items[L.i];if(!it)return;
  const say=e.target.closest(".say[data-t]");if(say){Speech.stop();Speech.speak(say.dataset.t,"ALEX");return}
  const w=e.target.closest(".w");if(w){Speech.stop();Speech.speak(w.textContent.replace(/[^A-Za-z0-9'’-]/g,""),"ALEX");return}
  const b=e.target.closest("button");if(!b)return;
  if(it.t==="read"){
    if(b.id==="r-all")return readAll();
    if(b.dataset.li){readPlaying=false;Speech.stop();const l=sceneOf(L.w).lines[+b.dataset.li];return Speech.speak(plain(l[1]),l[0])}
    if(b.id==="r-done"){Speech.stop();readPlaying=false;L.correct++;L.xp+=5;return next()}
  }
  if(it.t!=="run")return;
  const R=it._r;
  if(b.id==="r-mic"){R.started=true;return runListen(it)}
  if(b.id==="r-clear"){
    const was=!!Speech.rec;Speech.abortListen();
    const h=$("r-heard");if(h)h.textContent="";const ty=$("r-typed");if(ty)ty.value="";
    const mb=$("r-mic");if(mb)mb.classList.remove("rec");
    if(was)return runListen(it);
    const m=$("r-msg");if(m)m.textContent="Apagado. Toque e fale de novo.";return;
  }
  if(b.id==="r-send"){const v=$("r-typed").value.trim();if(v){Speech.stopListen();runGrade(it,v)}return}
  if(b.id==="r-peek"){const el=document.querySelector(`#rl-${R.i} .tx`);if(el)el.innerHTML=fmt(it.lines[R.i][1]);return}
  if(b.id==="r-skip"){Speech.stopListen();R.log[R.i]={expected:plain(it.lines[R.i][1]),said:"",score:0};const el=$("rl-"+R.i);if(el){el.classList.add("skip");el.querySelector(".tx").innerHTML=fmt(it.lines[R.i][1])}R.started=true;return runNext(it)}
  if(b.id==="r-replay"){const l=it.lines[R.i];Speech.stop();const tok=R.tok;Speech.speak(plain(l[1]),l[0]).then(()=>{if(alive(it,tok)){R.started=true;runNext(it)}});return}
  if(b.id==="r-skipo"){Speech.stop();R.started=true;return runNext(it)}
  if(b.id==="r-retry"){const el=$("rl-"+R.i);el.classList.remove("bad");el.querySelector(".tx").innerHTML=viewHtml(it.lines[R.i][1],it.own);runFoot(it,"ask");if(Speech.canListen)runListen(it);return}
  if(b.id==="r-go")return runNext(it);
  if(b.id==="r-ovr"){const el=$("rl-"+R.i);el.classList.remove("bad");el.classList.add("ok");el.querySelector(".tx").innerHTML=fmt(it.lines[R.i][1]);R.ok++;L.xp+=2;setBar();return runNext(it)}
  if(b.id==="r-end"){const R2=it._r;if(R2.tot&&R2.ok/R2.tot>=0.8)L.xp+=10;L.correct++;return next()}
});
$("lesson").addEventListener("keydown",e=>{if(e.target.id==="r-typed"&&e.key==="Enter"){e.preventDefault();$("r-send").click()}});

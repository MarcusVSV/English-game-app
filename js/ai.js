"use strict";
// Correção e geração de exercícios com a API do Gemini (chave salva só no aparelho).
const AI={
  get on(){return !!(S.settings.key||"").trim()},
  async ask(prompt){
    const model=(S.settings.model||"gemini-flash-latest").trim();
    const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),25000);
    try{
      const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{
        method:"POST",signal:ctl.signal,
        headers:{"Content-Type":"application/json","x-goog-api-key":S.settings.key.trim()},
        body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{responseMimeType:"application/json",temperature:0.4}})
      });
      if(!r.ok){
        const msg=r.status===429?"Limite do plano gratuito atingido. Tente de novo em alguns minutos.":r.status===400||r.status===403?"Chave ou modelo inválido. Confira em Ajustes.":"Erro "+r.status+" do Gemini.";
        throw new Error(msg);
      }
      const j=await r.json();
      const txt=j?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"";
      return JSON.parse(txt.replace(/^```(json)?|```$/g,"").trim());
    }catch(e){
      if(e.name==="AbortError")throw new Error("O Gemini demorou demais. Verifique a conexão.");
      if(e instanceof SyntaxError)throw new Error("Resposta inesperada do Gemini.");
      throw e;
    }finally{clearTimeout(t)}
  },
  // Corrige uma resposta livre do aluno.
  correct({task,frame,answer,model}){
    const p=`You are a friendly English teacher for a Brazilian adult learner (advanced listening, slower speaking). The learner SPOKE this answer; it was transcribed by speech recognition, so ignore capitalization and punctuation, and ignore obvious transcription glitches.
Task: ${task}
${frame?`Target sentence frame: "${frame}"`:""}
${model?`One possible model answer: "${model}"`:""}
Learner's answer: "${answer}"

Judge it. "ok" is true if the sentence is grammatical, natural enough and does what the task asks (uses the frame correctly when a frame is given). Small style issues still count as ok.
Reply ONLY with JSON:
{"ok":true|false,"corrected":"the learner's sentence with only the necessary fixes","natural":"how a native speaker would casually say the same idea","tips":["max 2 very short tips in simple English, each naming the mistake and the rule"],"usedFrame":true|false}`;
    return this.ask(p);
  },
  // Gera exercícios novos para os moldes mais fracos.
  generate(frames,n=6){
    const list=frames.map(f=>`- id ${f.id}: "${f.m}" (${f.p})`).join("\n");
    const p=`Create ${n} short practice items for a Brazilian adult learning English sentence frames. Spread them across these frames:
${list}
Each item: a natural everyday idea written in Brazilian Portuguese (pt), that is naturally expressed in English with the frame, and a casual native model answer in English (en) that uses the frame. Avoid topics about the learner's own daily routine. Vary topics (food, travel, work, friends, movies, money, weather, technology).
Reply ONLY with JSON: {"items":[{"id":"frame id","pt":"...","en":"..."}]}`;
    return this.ask(p);
  }
};

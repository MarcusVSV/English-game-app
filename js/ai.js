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
  // Explica a diferença entre o que a pessoa disse e a frase esperada.
  explain({task,expected,said}){
    const p=`You are a friendly English teacher for a Brazilian adult learner. The learner SPOKE an answer that was transcribed by speech recognition: ignore capitalization, punctuation and obvious transcription glitches (homophones, numbers written as digits).
Task: ${task}
Expected sentence: "${expected}"
Learner said: "${said}"

Point out only real differences that matter for grammar, meaning or naturalness (missing or wrong words, wrong verb forms, wrong word order). If the learner's version is a correct and natural alternative, say so.
Reply ONLY with JSON: {"ok":true|false,"notes":["max 2 very short notes in simple English, each naming what changed and why it matters"],"alternativeOk":true|false}`;
    return this.ask(p);
  },
  // Revisa de uma vez as falas de uma etapa da cena.
  reviewRun(items){
    const list=items.map((x,i)=>`${i+1}. expected: "${x.expected}" | said: "${x.said||"(skipped)"}"`).join("\n");
    const p=`You are a friendly English teacher for a Brazilian adult learner practicing a dialogue from memory. Each line below shows the original line and what the learner SAID (speech recognition transcript: ignore capitalization, punctuation and obvious transcription glitches).
${list}

For each line with a real difference (grammar, missing or wrong words, word order, wrong form), write one short note in simple English naming what changed and the rule. Skip lines that are correct or only differ by transcription noise. Then write one short overall tip.
Reply ONLY with JSON: {"lines":[{"n":line number,"note":"..."}],"tip":"..."}`;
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

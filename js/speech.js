"use strict";
// Voz (leitura) e reconhecimento de fala do próprio navegador.
const Speech={
  voices:[],
  rate:1,
  init(){
    if(!("speechSynthesis" in window))return;
    const load=()=>{this.voices=speechSynthesis.getVoices().filter(v=>/^en[-_]/i.test(v.lang)||v.lang==="en")};
    load();
    speechSynthesis.addEventListener?.("voiceschanged",load);
  },
  get canSpeak(){return "speechSynthesis" in window},
  get canListen(){return !!(window.SpeechRecognition||window.webkitSpeechRecognition)},
  // Uma voz diferente para cada personagem, quando o aparelho tiver várias.
  voiceFor(who){
    const vs=this.voices;if(!vs.length)return null;
    const pref={ALEX:["en-US"],SAM:["en-GB","en-AU","en-US"],CARLOS:["en-AU","en-IN","en-GB","en-US"],WAITER:["en-GB","en-US"]}[who]||["en-US"];
    const norm=l=>l.replace("_","-");
    for(const p of pref){
      const list=vs.filter(v=>norm(v.lang).startsWith(p));
      if(list.length){const i=Math.abs(this.hash(who))%list.length;return list[i]}
    }
    return vs[Math.abs(this.hash(who))%vs.length];
  },
  hash(s){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return h},
  pitch:{ALEX:0.95,SAM:1.15,CARLOS:0.85,WAITER:1.05},
  speak(text,who="ALEX"){
    return new Promise(res=>{
      if(!this.canSpeak||!text)return res();
      const u=new SpeechSynthesisUtterance(text);
      const v=this.voiceFor(who);
      if(v){u.voice=v;u.lang=v.lang}else u.lang="en-US";
      u.pitch=this.pitch[who]||1;u.rate=this.rate;
      let done=false;const fin=()=>{if(!done){done=true;clearTimeout(t);res()}};
      // Alguns aparelhos não avisam o fim da fala: limite de segurança pelo tamanho do texto.
      const t=setTimeout(fin,(1500+text.length*95)/this.rate);
      u.onend=u.onerror=fin;
      speechSynthesis.speak(u);
    });
  },
  async speakSeq(items,onLine){
    this.stop();this._seq=(this._seq||0)+1;const id=this._seq;
    for(const it of items){
      if(id!==this._seq)return;
      onLine&&onLine(it);
      await this.speak(it.text,it.who);
    }
    onLine&&onLine(null);
  },
  stop(){this._seq=(this._seq||0)+1;if(this.canSpeak)speechSynthesis.cancel()},
  // Ouve uma resposta em inglês. Resolve com o texto final.
  listen(onPartial){
    return new Promise((res,rej)=>{
      const R=window.SpeechRecognition||window.webkitSpeechRecognition;
      if(!R)return rej({code:"unsupported"});
      this.stop();
      const r=new R();
      r.lang="en-US";r.interimResults=true;r.maxAlternatives=1;r.continuous=false;
      let final="",last="";
      r.onresult=e=>{
        let interim="";
        for(let i=e.resultIndex;i<e.results.length;i++){
          const t=e.results[i][0].transcript;
          if(e.results[i].isFinal)final+=t;else interim+=t;
        }
        last=(final+" "+interim).trim();
        onPartial&&onPartial(last);
      };
      r.onerror=e=>{this.rec=null;if(e.error==="no-speech"||e.error==="aborted")res(last);else rej({code:e.error})};
      r.onend=()=>{this.rec=null;res((final||last).trim())};
      this.rec=r;
      try{r.start()}catch(e){rej({code:"start"})}
    });
  },
  stopListen(){try{this.rec&&this.rec.stop()}catch(e){}}
};

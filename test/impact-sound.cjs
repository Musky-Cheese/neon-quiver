// node test/impact-sound.cjs [out-dir]
// Exercise actual HRTF, recorded takes and their synth fallbacks in Chrome.
// No game clock, obstacle geometry, ambience or music in this isolated reel.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const out=process.argv[2];
const sounds=Object.fromEntries(['flesh','thunk'].map(k=>[k,fs.readFileSync('sounds/'+k+'_1.ogg').toString('base64')]));
const reel=Object.fromEntries(['ogg','mp3'].map(ext=>[ext,{foley:fs.readFileSync('sounds/foley_1.'+ext).toString('base64')}]));
const code='const FOLEY_TAKES='+fs.readFileSync('sounds/foley.json','utf8')+';\nconst WORLD_INDEX={ready:false};\n'+['acoustics','audio'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
function wav(base64,rate){
  const pcm=Buffer.from(base64,'base64'),h=Buffer.alloc(44);
  h.write('RIFF');h.writeUInt32LE(pcm.length+36,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);
  h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(rate,24);h.writeUInt32LE(4*rate,28);
  h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);
  return Buffer.concat([h,pcm]);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const mode of ['samples','synth','ogg','mp3']){
      const p=await browser.newPage();
      await p.addScriptTag({content:code});
      const {rows,peak,encoded,rate}=await p.evaluate(async({files,save})=>{
        let seed=8131;
        Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
        window.rand=(a,b)=>a+(b-a)*Math.random();
        window.clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
        const a=AUD,rate=48000,step=.98;
        const cues={
          flesh:p=>a.hit(false,p), cloth:p=>a.hit(false,p,false,true), plate:p=>a.hit(false,p,true),
          clasp:p=>a.unseat(p),lid:p=>a.helmet(p),glass:p=>a.thunk(p,'glass'),wet:p=>a.thunk(p,'wet'),
          basin:p=>a.thunk(p,'basin'),water:p=>a.thunk(p,'water'),dry:p=>a.thunk(p,'asphalt'),wood:p=>a.thunk(p,'wood'),metal:p=>a.thunk(p,'metal'),
          shatter:p=>{a.hit(true,p,true);a.unseat(p)},
          grab:p=>a.hurt(p,'snare'),rake:p=>a.hurt(p,'rake'),
          charge:p=>a.hurt(p,'drive'),maul:p=>a.hurt(p,'maul')
        };
        const c=new OfflineAudioContext(2,Math.ceil(rate*(1+step*2*Object.keys(cues).length)),rate);
        window.AudioContext=function(){return c};
        a.startMusic=a.startAmbient=a.loadSamples=()=>{};
        a.init();a.listen(0,1.6,0,0);
        for(const [name,bytes] of Object.entries(files)){
          const data=Uint8Array.from(atob(bytes),x=>x.charCodeAt(0));
          a.smp[name]={b:[await c.decodeAudioData(data.buffer)],last:-1,live:0};
        }
        const rows=[];
        for(const [name,play] of Object.entries(cues)){
          for(const sign of [-1,1]){
            // Identical take, gain, pitch and random noise offsets on both sides.
            seed=soundSeed=7531;
            if(a.smp.foley)delete a.smp.foley.voices;
            const t=.18+rows.length*step;
            a.now=()=>t;
            play({x:sign*4.1,y:1.25,z:-2.35});
            rows.push({name,t,sign});
          }
        }
        const mix=await c.startRendering(),lr=[mix.getChannelData(0),mix.getChannelData(1)];
        let peak=0;
        for(const row of rows){
          let energy=0,air=0,tail=0;
          const start=Math.round(rate*row.t),stop=start+rate*.24;
          const channels=lr.map(data=>{
            let power=0;
            for(let i=start;i<stop;i++){
              const x=data[i],sq=x*x;
              power+=sq;energy+=sq;air+=(x-data[i-1])**2;
              if(i>start+rate*.05)tail+=sq;
            }
            return power;
          });
          row.nearDb=10*Math.log10((row.sign===1?channels[1]/channels[0]:channels[0]/channels[1]));
          row.rmsDb=10*Math.log10(energy/(2*(stop-start)));
          row.treble=air/energy;
          row.tail=tail/energy;
        }
        const pcm=save&&new Int16Array(mix.length*2);
        for(let channel=0;channel<2;channel++)for(let i=0;i<mix.length;i++){
          const x=lr[channel][i];peak=Math.max(peak,Math.abs(x));
          if(save)pcm[i*2+channel]=Math.round(clamp(x,-1,1)*32767);
        }
        let encoded='';
        if(save){
          const raw=new Uint8Array(pcm.buffer);
          for(let i=0;i<raw.length;i+=16384)encoded+=String.fromCharCode(...raw.subarray(i,i+16384));
          encoded=btoa(encoded);
        }
        return {rows,peak,encoded,rate};
      },{files:mode==='samples'?sounds:reel[mode]||{},save:!!out});
      await p.close();
      if(out){
        fs.mkdirSync(out,{recursive:true});
        fs.writeFileSync(path.join(out,mode+'.wav'),wav(encoded,rate));
        fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify({rows,peak,rate},null,2)+'\n');
      }
      console.log(mode,{voices:rows.length,peak,minNearDb:Math.min(...rows.map(r=>r.nearDb))});
      assert(peak>0&&peak<1,'clipped or empty mix');
      for(const r of rows){
        assert(Number.isFinite(r.rmsDb)&&r.rmsDb>-65,r.name+' missing');
        assert(r.nearDb>1,r.name+' reversed or centred');
      }
      // Compare fast changes and energy after 50ms at matched gain.
      // Check relative shapes so small HRTF changes can vary the levels.
      for(const sign of [-1,1]){
        const s=Object.fromEntries(rows.filter(r=>r.sign===sign).map(r=>[r.name,r]));
        assert(s.maul.rmsDb>s.rake.rmsDb+1&&s.maul.tail>s.rake.tail*1.3,'maul lacks weight');
        if(mode==='ogg'||mode==='mp3')assert(s.grab.tail>s.rake.tail*1.35,'missing collar drag');
        assert(s.cloth.treble>2*s.flesh.treble,'missing cloth tear');
        assert(s.plate.treble>1.4*s.flesh.treble,'missing plate transient');
        assert(s.shatter.tail>s.plate.tail*2,'missing clasp');
        assert(s.glass.tail>s.metal.tail*1.3,'glass resonance too short');
        assert(s.metal.treble>2*s.wood.treble,'no metal ring');
        assert(s.basin.tail>s.wet.tail&&s.basin.treble<s.wet.treble,'missing damped steel under the basin');
        assert(s.water.tail>s.basin.tail,'missing spray in open water');
        assert(s.wet.treble>3*s.dry.treble&&s.wet.tail>s.dry.tail,'missing spray');
      }
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

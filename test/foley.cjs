// node test/foley.cjs
// Measure the decoded takes and their actual playback in an OfflineAudioContext.
// No music, spatial filters or room tail on this direct bus (see impact-sound).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const game=fs.readFileSync('game.js','utf8');
const sets=JSON.parse(/const SND_SETS = (.*?);/.exec(game)[1]);
assert.equal(sets.thunk,8,'mixed flight and impact recording in wood pool');
assert.equal(sets.foley,1);
const offsets=JSON.parse(/const FOLEY_TAKES = (.*?);/.exec(game)[1]);
assert.deepEqual(offsets,JSON.parse(fs.readFileSync('sounds/foley.json','utf8')));

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const ext of ['ogg','mp3'])for(const rate of [44100,48000]){
      const p=await browser.newPage();
      await p.addScriptTag({content:fs.readFileSync('src/audio.js','utf8')});
      const data=fs.readFileSync('sounds/foley_1.'+ext).toString('base64');
      const result=await p.evaluate(async({rate,data,offsets})=>{
        Math.random=()=>{throw Error('sound advanced game randomness')};
        window.FOLEY_TAKES=offsets;
        const c=new OfflineAudioContext(1,Math.ceil(rate*54),rate);
        const raw=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0));
        const b=await c.decodeAudioData(raw.buffer),samples=b.getChannelData(0);
        const a=Object.create(AUD);
        const reel={b:[b]};
        Object.assign(a,{ctx:c,sfx:c.destination,smp:{foley:reel}});
        a.out=()=>a.sfx;
        let t=.1;
        a.now=()=>t;
        function peak(x,t0,t1){
          let hi=0;
          for(let i=Math.floor(rate*t0);i<Math.ceil(rate*t1);i++)hi=Math.max(hi,Math.abs(x[i]));
          return hi;
        }
        const played=[],seen=new Set(),durations=[];
        let last=-1,quiet=0;
        for(const [key,takes] of Object.entries(offsets)){
          // Slow motion, native speed and a fast upgraded stroke.
          for(const [seed,speed] of [[0,.639],[500,1],[1500,2.216]]){
            soundSeed=seed;
            const v=a.foley(key,.7,c.destination,speed);
            const chosen=reel.voices[key].last,id=key+'/'+chosen;
            if(seen.has(id))throw Error('repeated take '+id);
            seen.add(id);
            played.push({t,end:v.end});
            t=v.end+.089;
          }
          for(const [start,len] of takes){
            if(start<last||start+len>b.duration)throw Error('cue boundary '+key);
            if(peak(samples,start,start+len)<.1)throw Error('empty take '+key);
            if(!['long','short'].includes(key)&&peak(samples,start,start+.026)<.055)throw Error('late onset '+key);
            if(['wood','compound','field'].includes(key)){
              // The old 250ms ghost impacts are almost full level.
              quiet=Math.max(quiet,peak(samples,start+.244,start+len));
            }
            last=start+len;
          }
        }
        // Start a separate voice budget. Offline scheduling queues all
        // takes before a single source gets its ended event.
        delete reel.voices;
        for(const recurve of [false,true])for(const amount of [.081,.59,1,1.43]){
          const duration=recurve?.518:.81;
          const start=t;
          a.drawStart(duration,recurve);
          const clip=a.drawNode.clip;
          const expected=start+duration;
          if(Math.abs(clip.end-expected)>.021)throw Error('draw does not match progression');
          t+=amount*duration;
          a.drawStop();
          if(a.drawNode!==null)throw Error('draw still active');
          durations.push({start,end:Math.min(t+.027,clip.end)});
          t+=.213;
        }
        if(t>c.length/rate)throw Error('insufficient timeline '+t);
        const output=(await c.startRendering()).getChannelData(0);
        let bleed=0,min=1;
        for(const {t,end} of played){
          min=Math.min(min,peak(output,t,end));
          bleed=Math.max(bleed,peak(output,end+.002,end+.086));
        }
        for(const {start,end} of durations){
          if(peak(output,start,end)<.003)throw Error('silent stroke');
          bleed=Math.max(bleed,peak(output,end+.002,end+.178));
        }
        return {takes:Object.values(offsets).flat().length,played:played.length,quiet,min,bleed};
      },{rate,data,offsets});
      await p.close();
      console.log(ext,rate,result);
      assert.equal(result.takes,81);
      assert.equal(result.played,result.takes);
      assert(result.min>.05&&result.bleed<1e-5,'empty or bleeding voice');
      assert(result.quiet<.14,'delayed contact in wood or release');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// Compare live audio implementations with one deterministic sequence. Offline Web Audio only.
// node test/overcharge-sound.cjs ../review 15549f3
const {chromium} = require('playwright');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const folder = path.resolve(process.argv[2] || 'test/out/audio'), base = process.argv[3] || '15549f3';
if (!/^[a-f0-9]{7,40}$/i.test(base)) throw Error('Specify a commit hash for the comparison');
fs.mkdirSync(folder,{recursive:true});
const samples = Object.fromEntries(['thunk','flesh'].map(k => [k,fs.readFileSync('sounds/'+k+'_1.ogg').toString('base64')]));
// This isolated reel has no streets or geometry. Use the open path for
// both revisions. Live cover changes are tested in acoustics.cjs.
function mixer(ref){
  const read=name=>ref?execFileSync('git',['show',ref+':src/'+name],{encoding:'utf8'}):fs.readFileSync('src/'+name,'utf8');
  const code=read('audio.js');
  return code.includes('buildReturns(')?'const WORLD_INDEX={ready:false};\n'+read('acoustics.js')+'\n'+code:code;
}
const versions={Production:mixer(base),Overcharge:mixer()};
(async()=>{
  const b = await chromium.launch({channel:'chrome'});
  try {
    for (const [name, code] of Object.entries(versions)) {
      const p = await b.newPage();
      await p.addScriptTag({content:code});
      const result = await p.evaluate(async samples => {
        let seed = 155;
        Math.random = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
        window.rand = (a,b) => a+(b-a)*Math.random();
        window.clamp = (x,a,b) => Math.min(b,Math.max(a,x));
        const a = AUD, sr = 48000, duration = 15;
        const offline = new OfflineAudioContext(2,sr*duration,sr);
        window.AudioContext = function(){return offline;};
        a.loadSamples = a.startAmbient = a.startMusic = () => {};
        a.init(); a.listen(0,1.6,0,0);
        for (const [k,data] of Object.entries(samples)) {
          const raw = Uint8Array.from(atob(data),c=>c.charCodeAt(0));
          a.smp[k] = {b:[await offline.decodeAudioData(raw.buffer)],live:0,last:-1};
        }
        const sequence = [];
        const cue = (time, label, play) => {
          a.now = () => time; sequence.push([time,label]); play();
        };
        const near = {x:-.35,y:1.6,z:-4}, far = {x:1,y:1,z:-6};
        cue(.2,'Armory',()=>a.armory()); cue(.73,'Select',()=>a.click()); cue(1,'Purchase',()=>a.buy());
        cue(1.65,'Health',()=>a.heal()); cue(2.23,'Ammunition',()=>a.pickup(0)); cue(2.8,'Cache',()=>a.pickup('cache'));
        cue(3.45,'Draw',()=>a.drawStart(.85)); cue(4.4,'Release',()=>a.release(1,0));
        ['wood','metal','glass','asphalt','concrete','water','ice'].forEach((s,i)=>cue(4.7+.55*i,s,()=>a.thunk(near,s)));
        cue(8.62,'Body',()=>a.hit(false,near)); cue(9.12,'Armor',()=>a.hit(false,near,true));
        cue(9.68,'Piercer',()=>{a.hit(false,near);a.pierce?.(near)});
        cue(10.3,'Splitter',()=>{a.release(.8,6);a.split?.(near)});
        cue(11.05,'Shock',()=>a.zap(near,3)); cue(11.82,'Cryo',()=>a.frost(near));
        cue(12.52,'Tracer',()=>a.tag(near)); cue(13.2,'Blast',()=>a.explode(far,.6));
        const audio = await offline.startRendering();
        const bytes = new Uint8Array(44+4*audio.length), view = new DataView(bytes.buffer);
        const ascii = (i,s)=>bytes.set(new TextEncoder().encode(s),i);
        const u32 = (i,v)=>view.setUint32(i,v,true), u16=(i,v)=>view.setUint16(i,v,true);
        ascii(0,'RIFF');u32(4,bytes.length-8);ascii(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,2);
        u32(24,sr);u32(28,4*sr);u16(32,4);u16(34,16);ascii(36,'data');u32(40,bytes.length-44);
        let peak = 0;
        for (let ch=0;ch<2;ch++) {
          const wav = audio.getChannelData(ch);
          for (let i=0;i<wav.length;i++) {
            peak = Math.max(peak,Math.abs(wav[i]));
            view.setInt16(44+4*i+2*ch,Math.round(clamp(wav[i],-1,1)*32767),true);
          }
        }
        if (!(peak>0 && peak<=1)) throw Error('Unexpected peak '+peak);
        let bin = '';
        for(let i=0;i<bytes.length;i+=16384) bin += String.fromCharCode(...bytes.subarray(i,i+16384));
        return {encoded:btoa(bin),peak,sequence};
      },samples);
      fs.writeFileSync(path.join(folder,name+'.wav'),Buffer.from(result.encoded,'base64'));
      fs.writeFileSync(path.join(folder,'sequence.json'),JSON.stringify(result.sequence,null,2)+'\n');
      console.log(name,'peak',result.peak);
      await p.close();
    }
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});

// node test/rebirth.cjs build/hunt webgpu test test/hunt.cjs
// Chrome simulation checks. Offline audio runs on the same clock as each step.
module.exports = async (page, save) => {
  const data = await page.evaluate(async () => {
    const N = NQ, P = N.PLAYER, A = N.AUD, G = N.GAME;
    const checks = {}, traces = {}, cuts = [], clock = 1/60;
    const check = (k, v) => { checks[k] = !!v; };
    let seed = 90811;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const reset = () => {
      resetScene([0,30,0,-.09]);
      Object.assign(P, {hp:100, dead:false, captor:null, lastHurt:-99});
      G.playT = 10;
    };
    const place = (type, style, d, x=0) => {
      const z = N.spawnZombie(type,x,30-d,3);
      Object.assign(z, {yaw:0, losT:0, side:1, flank:0, scale:1, speed:type==='runner'?5.5:type==='brute'?1.5:2});
      Object.assign(z.hunt,{style,range:type==='runner'?10:7,hold:type==='runner'?.65:1.14});
      return z;
    };
    reset();
    const natural = new Set();
    for (let i=0;i<180;++i) natural.add(N.spawnZombie(i%3?'walker':'runner',0,16,5).hunt.style);
    check('all ordinary styles spawn',natural.size===6);
    for (const style of ['watch','press','drag','veer','cut','coil','heave','look away']) {
      reset();
      const fast = style==='cut'||style==='coil';
      const z = place(fast?'runner':style==='heave'?'brute':'walker',style==='look away'?'watch':style,fast?12:8);
      const trace = traces[style] = [];
      let low=100,high=0,bank=0,released=0,held=0,finite=true,step=0,previous=z.z;
      for (let i=0; i<470 && !z.moveName; i++) {
        if (style==='look away' && z.hunt.time>.57) P.yaw=Math.PI;
        N.step(clock);
        const h = z.hunt;
        if (h.load>.8) { held++; low=Math.min(low,z.mv); }
        if (!released && h.released) released=h.time;
        high=Math.max(high,z.mv);
        bank=Math.max(bank,Math.abs(h.bank));
        step=Math.max(step,Math.abs(z.z-previous)); previous=z.z;
        finite &&= Number.isFinite(z.x+z.z+z.yaw+z.head[0]+z.head[1]+z.head[2]);
        if (i%6===0) trace.push([i,z.x,z.z,z.mv,h.load,h.push,h.bank,z.head[1]]);
      }
      check(style+' closes and commits',z.moveName && finite && step<.15);
      cuts.push({style,low,high,bank,released,held});
    }
    const measure = Object.fromEntries(cuts.map(x=>[x.style,x]));
    check('stare then accelerate',measure.watch.low<.25 && measure.watch.high>2.65);
    check('turning away releases earlier',measure['look away'].released>0 &&
      traces['look away'].length+2<traces.watch.length);
    check('uneven shamble',measure.drag.low<1.75 && measure.drag.high>2.05);
    check('runner deceleration', measure.coil.low<4 && measure.coil.high>5);
    check('lateral lean and travel', ['veer','cut'].every(k=>measure[k].bank>.32 && Math.max(...traces[k].map(x=>Math.abs(x[1])))>.42));
    check('brute loads and drives',measure.heave.low<.52 && measure.heave.high>1.7);
    for(const state of ['stun','chill','crawl','los','down','flinch']) {
      reset();
      const z = place('walker','watch',6);
      N.run(23);
      if (state==='los') { z.los=false; z.losT=1; }
      else if (state==='chill') { z.chill=1; z.chillK=0; }
      else z[state]=1;
      N.run(9);
      check('cancel on '+state,!z.hunt.time && z.hunt.push===0 && (state!=='stun' && state!=='chill' || z.mv===0));
    }

    reset();
    const singed=place('walker','watch',6.8);
    singed.burn=.021;
    N.run(42);
    check('resumes after fire',singed.burn<=0 && singed.hunt.load>.8);

    // Render the production sound chain. Avoid music timers, system output and
    // additional downloads by decoding just the two formats of the new reel.
    reset();
    const ctx = new OfflineAudioContext(2,48000*13,48000);
    window.AudioContext = function(){return ctx;};
    A.startMusic=A.startAmbient=A.loadSamples=()=>{};
    let time=0;
    A.now=()=>time;
    A.init();
    const decode=async ext=>ctx.decodeAudioData(await (await fetch('sounds/infected_1.'+ext)).arrayBuffer());
    const ogg=await decode('ogg'), mp3=await decode('mp3');
    check('ogg and mp3 cover complete reel',ogg.duration>=27.49 && Math.abs(ogg.duration-mp3.duration)<.06);
    A.smp.infected={b:[ogg],live:0,last:-1};
    const active = new Set(), events=[];
    const at=A.at;
    A.at=function(p,ref,bus,v){
      const result=at.call(this,p,ref,bus,v);
      if(v) active.add(v);
      return result;
    };
    const frame = () => {
      N.step(clock);
      for(const v of active) if(v.src) {
        events.push([time,v.z.type,v.z.moveName,v.priority,v.src.playbackRate.value,v.end-v.start,v.pool.size]);
        active.delete(v);
      }
      time+=clock;
    };
    const walker=place('walker','watch',6.6,-1.25);
    walker.sleep=2;walker.nerve=.6;
    for(let i=0;i<24;i++)frame();
    check('no sleeper vocal or contact',events.length===0);
    walker.sleep=0;
    for(let i=0;i<305;i++)frame();
    check('foot contacts',events.some(e=>e[3]===0));
    check('breath and launch cues',events.filter(e=>e[3]===2).length>=2);
    check('wind-up cue',events.some(e=>e[3]===3 && e[2]));
    walker.stun=5;
    for(let i=0;i<20;i++)frame();
    const mark=events.length;
    for(let i=0;i<25;i++)frame();
    check('stunned goes quiet',events.length===mark);
    const behind=place('walker','press',-4.34);
    behind.yaw=Math.PI;
    behind.alertCd=5; behind.groan=10;
    for(let i=0;i<72;i++) frame();
    check('single warning from behind',behind.hunt.warned && events.length===mark+1+events.slice(mark).filter(e=>!e[3]).length);
    for(let i=0;i<38;i++) {
      const a=i*2.4, r=4+Math.sqrt(i);
      const z=place(i%4?'walker':'runner',i%4?'watch':'cut',Math.cos(a)*r,Math.sin(a)*r);
      z.yaw=-a; z.groan=0;
    }
    for(let i=0;i<240;i++) { P.hp=100; frame(); }
    check('bounded concurrent voices and feet',events.length>20 && events.every(e=>e[6]<=4));
    const end=events.length;
    A.setVolume('sfx',0);
    for(let i=0;i<36;i++)frame();
    check('SFX slider stops new emitters',events.length===end);
    const mix=await ctx.startRendering();
    const rms=(ch,a,b)=> {
      const samples=mix.getChannelData(ch).subarray(Math.round(a*48000),Math.round(b*48000));
      return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);
    };
    const left=rms(0,.5,2),right=rms(1,.5,2);
    check('3D voice is audible on the correct side',left>right && left>.001);
    const peak = Math.max(...[0,1].map(c=>mix.getChannelData(c).reduce((m,x)=>Math.max(m,Math.abs(x)),0)));
    check('finite mix with headroom',Number.isFinite(peak) && peak<.99);
    return {checks, cuts, events, traces, left, right, peak};
  });
  save('hunt',data);
  console.log(data.cuts,data.checks,data.left,data.right,data.peak);
  if (Object.values(data.checks).some(v=>!v)) throw Error('Hunt check failed');
};

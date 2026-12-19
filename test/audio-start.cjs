// Exercise the real browser gesture policy without a 3D scene or samples.
// From the repository root run node test/audio-start.cjs
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const read=n=>fs.readFileSync('src/'+n+'.js','utf8');
const rng=read('engine').split('\n').find(s=>s.startsWith('function mulberry('));
const source=[rng,'const WORLD_INDEX={ready:false};',read('acoustics'),read('audio')].join('\n');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=user-gesture-required']});
  try{
    for(const mode of ['normal','closed','blocked','unavailable']){
      const p=await browser.newPage(),errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
        <button id="start">Play</button><script>
        ${source}
        window.rand=(a,b)=>a+(b-a)*Math.random();
        window.clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
        const Constructor=AudioContext,mode=${JSON.stringify(mode)};
        if(mode==='blocked'||mode==='unavailable')window.AudioContext=class{
          constructor(){throw Error('device unavailable')}
        };
        let randomCalls=0,buses=0;
        const random=Math.random;
        Math.random=()=>{randomCalls++;return random()};
        const original=AudioNode.prototype.connect;
        AudioNode.prototype.connect=function(...args){buses++;return original.apply(this,args)};
        AUD.loadSamples=AUD.startMusic=()=>{};
        AUD.standby();
        const pending=AUD.pending,activatedAtStandby=navigator.userActivation.hasBeenActive;
        AUD.standby();
        const same=pending===AUD.pending;
        Math.random=random;
        if(mode==='blocked')window.AudioContext=Constructor;
        if(mode==='closed')pending.c.close();
        document.querySelector('#start').onclick=()=>{
          AUD.init();AUD.setMusic(false);AUD.click();
          window.called=true;
        };
        </script>`}));
      await p.goto('http://localhost/');
      const before=await p.evaluate(()=>[randomCalls,buses,!!AUD.ctx,same,pending?.c.state||'-',activatedAtStandby]);
      assert.deepEqual(before,[0,0,false,true,mode==='normal'?'suspended':mode==='closed'?'closed':'-',false]);
      await p.click('#start');
      await p.waitForFunction(()=>window.called,null,{timeout:3000});
      if(mode==='unavailable')assert.equal(await p.evaluate(()=>!!AUD.ctx),false);
      else{
        await p.waitForFunction(()=>AUD.ctx.state==='running'&&AUD.ctx.currentTime>.04,null,{timeout:4000});
        const result=await p.evaluate(()=>{
          const c=AUD.ctx;
          AUD.init();
          return [AUD.ctx===c,c===pending?.c,AUD.noise===pending?.noise,AUD.rainBuf===pending?.rain.buf,
            !AUD.pending,!!AUD.master,!!buses,AUD.rainBuf.length/c.sampleRate,AUD.pink.length/c.sampleRate];
        });
        const reuse=mode==='normal';
        assert.deepEqual(result,[true,reuse,reuse,reuse,true,true,true,12,2]);
      }
      assert.deepEqual(errors,[]);
      console.log(mode,'OK');
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

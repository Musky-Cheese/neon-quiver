// VFX are deterministic and never consume a slot from a simulated blast.
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=n=>fs.readFileSync('src/'+n+'.js','utf8');
const prefix=(n,until)=>src(n).split(until)[0];
const test=new Function('assert',`
  ${prefix('engine','/* ---------------- renderer')}
  ${src('weather')}
  ${prefix('fx','function fxDetonate')}
  ${src('forecourt')}
  ${src('civic')}
  const THEME={pr:false,rainCol:[.59,.68,.74]},WORLD={},PERF={pressure:0},SETTINGS={quality:3};
  Math.random=()=>assert.fail('Ambient visual changed gameplay randomness');
  const cam=[16,1.65,95],d=PART.data;
  const count=(t=4,start=MAXP)=>fuelRunoff(cam,t,start);
  let beams=0,rings=0,spray=0,top=0,checks=0;
  d.fill(177,0,MAXP*FX_STRIDE);
  for(const [state,S] of Object.entries(WX_STATES)){
    WX.wind=S.w;WX.precip=S.p;WX.snow=S.s;
    for(const quality of [1,2,3]){
      SETTINGS.quality=quality;
      for(let j=0;j<240;j++){
        const t=j*.0892+34;
        WX.gust=S.w*Math.pow(Math.sin(t*.39),2);wxAir(t);
        assert.ok(Math.abs(Math.hypot(WX.flowX,WX.flowZ)-WX.wind-WX.gust)<1e-6);
        const n=count(t);top=Math.max(top,n-MAXP);
        assert.ok(n>=MAXP&&n<=MAXP+FX_RESERVE);
        assert.equal(n===MAXP,!S.p||!!S.s);
        for(let i=MAXP*FX_STRIDE;i<n*FX_STRIDE;i+=FX_STRIDE){
          const x=d[i],y=d[i+1],z=d[i+2],mode=d[i+8];
          assert.ok(y>.05&&y<=4.1&&Number.isFinite(x+z));
          assert.ok(Math.min(...FUEL_HEADS.map(h=>Math.hypot(h.x-x,h.z-z)))<.87);
          if(mode===FX_WAVE){rings++;assert.ok(y<.06)}
          else if(mode===FX_DROP){
            beams++;assert.ok(d[i+10]<0&&y+d[i+10]>.05);
          }else{spray++;assert.equal(mode,FX_BEAM);assert.ok(y<.19)}
        }
        checks++;
      }
    }
  }
  Object.assign(WX,{precip:1,snow:0,wind:.63});wxAir(32);
  assert.ok(d.subarray(0,MAXP*FX_STRIDE).every(x=>x===177));
  assert.equal(count(3,MAXP+FX_RESERVE-1),MAXP+FX_RESERVE);
  assert.equal(PART.alive,0);
  assert.equal(fuelRunoff([0,1,12],1,4),4);
  THEME.pr=true;assert.equal(count(),MAXP);
  THEME.pr=false;WORLD.labGround=()=>0;assert.equal(count(),MAXP);
  assert.ok(beams>5000&&rings>400&&spray>200);
  WORLD.labGround=false;THEME.rain=.7;
  let downspouts=0,edges=0,splashes=0,peak=0;
  for(const side of [-1,1]){
    const camera=[0,1.65,14*side];
    for(const quality of [1,2,3]){
      SETTINGS.quality=quality;
      for(let j=0;j<180;j++){
        const n=shelterRunoff(camera,37+j*.015,MAXP);
        assert.ok(n>=MAXP&&n<=MAXP+FX_RESERVE);
        peak=Math.max(peak,n-MAXP);
        for(let i=MAXP*FX_STRIDE;i<n*FX_STRIDE;i+=FX_STRIDE){
          const x=d[i],y=d[i+1],z=d[i+2],mode=d[i+8];
          assert.ok(y>.024&&y<3.021&&Math.abs(Math.abs(z)-13)<1.56);
          assert.ok(Math.abs(x)<5.81&&Math.abs(x)>1.31);
          if(mode===FX_DROP){
            assert.ok(d[i+10]<0&&y+d[i+10]>.024);
            if(y>.144)edges++;
            else if(Math.abs(Math.abs(x)-2.459)<.09)downspouts++;
          }else if(mode===FX_WAVE){
            assert.ok(y<.032);splashes++;
          }else assert.equal(mode,FX_BEAM);
        }
      }
    }
    THEME.pr=true;assert.equal(shelterRunoff(camera,45,MAXP),MAXP);
    THEME.pr=false;WX.snow=1;assert.equal(shelterRunoff(camera,45,MAXP),MAXP);
    WX.snow=0;assert.equal(shelterRunoff(camera,1,MAXP+FX_RESERVE),MAXP+FX_RESERVE);
  }
  assert.ok(d.subarray(0,MAXP*FX_STRIDE).every(x=>x===177));
  assert.equal(PART.alive,0);assert.ok(edges>200&&downspouts>600&&splashes>100);
  return {checks,beams,rings,spray,top,downspouts,edges,splashes,peak};
`);
console.log('Analytic runoff checked',test(assert));

// Compare every uploaded byte and all calibrated layer means. Uses the
// production packer on real JPEG and WebP strips, independent of a GPU.
// From the repository root run node test/surface-bytes.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage(),hits={};
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.hostname!=='localhost')return r.abort();
      if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(!/^\/textures\/[a-z-]+\.(jpg|webp)$/.test(u.pathname))return r.abort();
      hits[u.pathname]=(hits[u.pathname]||0)+1;
      return r.fulfill({path:path.resolve('.'+u.pathname)});
    });
    await page.goto('http://localhost/');
    const src=fs.readFileSync('src/surface-pack.js','utf8');
    await page.addScriptTag({content:'const TEX_VER="test",TEX_LAYERS=Array(18);\n'+src});
    const result=await page.evaluate(async()=>{
      const describe=async data=>{
        const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),
          n=>n.toString(16).padStart(2,'0')).join('');
        const {depth,w,wear,tracks,windows,means}=data;
        return {a:await digest(data.a),n:await digest(data.n),depth,w,wear,tracks,windows,means};
      };
      const root=await fetchSurfaceStrips(),out=[];
      for(const w of [512,1024]){
        const fast=await describe(await prepareSurfaces(w));
        const worker=ULTRA.worker;
        const Native=window.Worker;
        window.Worker=function(){throw Error('Workers unavailable')};
        try{out.push({fast,worker,fallback:await describe(await prepareSurfaces(w)),fallbackWorker:ULTRA.worker})}
        finally{window.Worker=Native}
      }
      // Missing optional sets shorten the array at the last full group.
      const optional=[];
      for(const missing of [3,7,9,10,11]){
        const strips=root.slice();strips[missing]=null;
        const {depth,wear,windows,tracks}=await packSurfaces(strips,128,18);
        optional.push([depth,wear,windows,tracks]);
      }
      const empty=root.slice();empty[1]=null;
      let failed=false;
      try{await packSurfaces(empty,128,18)}catch{failed=true}
      return {out,optional,failed};
    });
    assert.equal(Object.keys(hits).length,12);
    assert.ok(Object.values(hits).every(n=>n===1),'Redundant network requests');
    for(const {fast,worker,fallback,fallbackWorker} of result.out){
      assert.ok(worker&&!fallbackWorker);
      assert.ok(fast.tracks&&fast.wear&&fast.windows&&fast.depth===18);
      assert.deepEqual(fast,fallback);
      console.log(fast.w,'px',fast.depth,'layers, pixel buffers and means agree');
    }
    assert.ok(result.failed);
    assert.deepEqual(result.optional,[
      [8,true,true,false],[16,true,true,true],[18,false,true,true],
      [18,true,false,true],[18,true,true,false]
    ]);
    console.log('12 requests, 6 missing-strip scenarios passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

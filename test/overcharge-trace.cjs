// Test-only source insertion before boot. No changes to material or pass graphs.
// All CPU spans include blocking driver calls. Parallel loader spans overlap.
module.exports.instrument=src=>{
  const marker='else boot();';
  if(!src.includes(marker))throw Error('Missing boot entry');
  return src.replace(marker,`else {
    const trace=window.nqTrace={spans:[],passes:[],programs:[],parallel:!!renderer.backend.parallel};
    const before=performance.now.bind(performance), pipelines=renderer._pipelines, ids=new Map(),used=new Set();
    const id=key=>{if(!ids.has(key)){ids.set(key,ids.size);trace.programs.push(key)}return ids.get(key)};
    const raw=pipelines.getForRender, seen=new WeakMap();
    trace.parse=[];
    const parse=GLTFLoader.prototype.parse;
    GLTFLoader.prototype.parse=function(data,path,ok,err){
      const start=before();
      return parse.call(this,data,path,function(...args){
        trace.parse.push([data.byteLength||0,start,before()-start]);
        return ok.apply(this,args);
      },err);
    };
    trace.uploads={};
    for (const key of ['createTexture','updateTexture','createIndexAttribute','createAttribute','updateAttribute']){
      const original=renderer.backend[key];
      if(!original)continue;
      const meter=trace.uploads[key]={n:0,ms:0};
      renderer.backend[key]=function(...args){
        if(window.NQ_READY)return original.apply(this,args);
        const start=before(),v=original.apply(this,args);
        meter.n++;meter.ms+=before()-start;return v;
      };
    }
    pipelines.getForRender=function(ro,...args) {
      const a=before(),v=raw.call(this,ro,...args),cam=ro.camera, pipe=ro.pipeline;
      if(pipe&&seen.get(ro)===pipe)return v;
      if(pipe)seen.set(ro,pipe);
      const pass=cam===faceCam?'cube':cam===reflCam?'mirror':cam===vmCamera?'bow':cam===sun.shadow.camera?'sun':
        SPOTS.some(s=>s.caster.shadow.camera===cam)?'spot':cam===camera?
        (GPOST.pre && renderer.getRenderTarget()===GPOST.pre.renderTarget?'ao':'world'):'post';
      if(pipe && pipe.vertexProgram && pipe.fragmentProgram){
        const vi=id(pipe.vertexProgram.code),fi=id(pipe.fragmentProgram.code), k=pass+'/'+vi+'/'+fi;
        if(!used.has(k)){used.add(k);trace.passes.push([pass,vi,fi,ro.material.nqKind||ro.material.type,Math.round(before()-a),Math.round(a),ro.object.name])}
      }
      return v;
    };
    const timed=(name,fn)=>function(...args){
      const s=before(),c=renderer.info.memory.programs, done=()=>trace.spans.push({name,start:s,ms:before()-s,from:c,to:renderer.info.memory.programs});
      const val=fn.apply(this,args);
      if(val?.then)return val.finally(done);
      done();return val;
    };
    ${['loadModels','loadStreetAssets','loadZombieRig','loadMeshyCars','loadMeshyTrees','loadMeshyProps','loadMeshyZombies','buildCity','buildWorld3','prepareSkyline','buildOcclusion','addWorldChunks','buildSigns','buildCommerceBatches','buildNeonLights','installDressing','buildBlossoms','buildLakeFoliage','buildStreetDetail','buildStreetAssets','buildNav','warmShaders','warmMeshyZombies','toTitle'].map(n=>n+'=timed("'+n+'",'+n+');').join('\n')}
    ${process.env.REFRESH_MIRROR ? "const warmAll=warmShaders;warmShaders=function(){REFL_CACHE.valid=false;return warmAll()};" : ""}
    let renders=0;
    const draw=render, wrapped=timed('render',draw);
    render=function(...args){return ++renders<7?wrapped(...args):draw(...args)};
    const f=frame;frame=timed('firstFrame',function(...args){frame=f;return f(...args)});
    if(typeof prepareTitle==='function')prepareTitle=timed('prepareTitle',prepareTitle);
    timed('boot',boot)();
  }`);
};
module.exports.run=async(p,save)=>{
 const data=await p.evaluate(extended=>{
    const r=NQ.renderer,read=()=>r.info.memory.programs;
    const events=[['play',read()]];
    const test=name=>{NQ.renderOnce();events.push([name,read()])};
    resetScene([0,30,0,-.047]);test('plaza');
    for(const [k,t] of ['walker','brute','runner','spitter','screamer','climber'].entries())NQ.spawnZombie(t,k-2.4,19,8);
    NQ.run(2);test('breeds');
    for(const [i,id] of ['standard',null,'blast','piercer','cryo',null,'splitter','shock','tracer'].entries()){
      if(!id)continue;
      NQ.LOADOUT.levels[id]=3;NQ.PLAYER.ammo[i]=10;
      NQ.bow('drawing',.92,i);test(id+' draw');NQ.fire(i);NQ.run(8);test(id+' hit');
    }
    NQ.explode(0,1,22,6);NQ.run(2);test('blast');
    for(const a of [[-86,-5,0],[0,189,0],[168,116,-1.57],[16,44,Math.PI]]){resetScene(a);NQ.run(4);test('district '+a[0])}
    if(extended)for(const coords of [[-61,163,0],[60,164,0],[-12,210,0],[-11,180,Math.PI]]){
      resetScene(coords);NQ.run(3);test('pond '+coords[0]);
    }
    const keys=()=>Object.fromEntries(['vertex','fragment'].map(k=>[k,[...r._pipelines.programs[k].keys()]]));
    const after=keys();
    return {after,events,trace:window.nqTrace};
 },!!process.env.POND);
 save('trace',data);console.log('program counts',data.events);
};

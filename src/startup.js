// Three r186 identifies generated instance-matrix buffer blocks by node ID.
// A mesh still owns its data. Only the name in the shader and its matching
// binding are shared. Different array sizes remain different programs.
function nameInstanceBlocks(backend) {
  const create = backend.createNodeBuilder;
  if (typeof create !== 'function') return;
  backend.createNodeBuilder = function(object, r) {
    const b = create.call(this, object, r);
    if (!(object?.isInstancedMesh || object?.isSkinnedMesh) || !b.getUniformFromNode) return b;
    const get = b.getUniformFromNode;
    const slots = new Map();
    b.getUniformFromNode = function(node, type, stage, name) {
      const matrix = type === 'buffer' && object.isInstancedMesh && node.value === object.instanceMatrix.array;
      const u = get.call(this, node, type, stage, matrix ? 'nqInstances' : name);
      // Unlike WGSL the GLSL builder also discards the explicit skeleton
      // and part-array names. Assign one block per distinct per-body node.
      const skin = object.isSkinnedMesh && type==='buffer' && (node.bufferType==='mat4' || node.bufferCount===ZPARTS || node.arrayCount===ZPARTS);
      if ((matrix || skin) && backend.isWebGLBackend) {
        // GLSLNodeBuilder overrides the optional name in both declarations.
        const binding = this.getDataFromNode(node, stage, this.globalCache).uniformGPU;
        if (!slots.has(node)) slots.set(node,slots.size);
        const key = matrix ? 'Instances' : 'Body'+slots.get(node);
        node.name = binding.name = 'nq'+key;
        u.name = matrix ? 'nqMatrices' : 'nqValues'+slots.get(node);
      }
      return u;
    };
    return b;
  };
}
nameInstanceBlocks(renderer.backend);

// A dry traversal of the actual passes includes their real camera, shadow,
// attachment and material variants. Three's stand-alone compileAsync(scene,
// camera) doesn't cover reflection targets, post, or all shadow overrides.
// Defer its blocking LINK_STATUS and bindings until the GPU reports done.
// No draw uses an incomplete pipeline. Keep the normal path on other backends.
async function preparePrograms(draw, stage, lo, hi, progress=bootStep) {
  const b=renderer.backend, gl=b.gl, ext=b.parallel;
  if (!gl || !b._completeCompile) return;
  const finish=b._completeCompile, submit=b.draw, pending=[];
  try {
    b.draw=()=>{};
    b._completeCompile=function(ro,pipe){
      pending.push({ro,pipe,program:this.get(pipe).programGPU});
    };
    await draw();
  } finally {
    b.draw=submit;
    b._completeCompile=finish;
  }
  const total=pending.length, start=performance.now();
  gl.flush();
  let done=0;
  while(pending.length) {
    const slice=performance.now();
    for(let i=pending.length-1;i>=0;i--) {
      const {ro,pipe,program}=pending[i];
      if(b.has(pipe) && b.get(pipe).programGPU===program){
        if(ext && !gl.getProgramParameter(program,ext.COMPLETION_STATUS_KHR)) continue;
        finish.call(b,ro,pipe);
      }
      pending.splice(i,1);done++;
      if(performance.now()-slice>12) break;
    }
    if(gl.isContextLost())throw Error('Graphics context lost while preparing '+stage);
    if (pending.length) {
      await progress(stage+' · '+done+' / '+total+' · '+Math.floor((performance.now()-start)/1000)+' s',lo+(hi-lo)*done/total,.16);
      if (document.hidden) await new Promise(resolve=>setTimeout(resolve,32));
    }
  }
  REFL_CACHE.valid=false; warmShadows();
  await progress(stage+' · '+total+' / '+total,hi,.12);
}
async function prepareWebGPU(draw, progress=bootStep) {
  const b=renderer.backend;
  const submit=b.draw, create=b.createRenderPipeline, pending=[];
  try {
    b.draw=()=>{};
    b.createRenderPipeline=function(ro){create.call(this,ro,pending);};
    await draw();
  } finally {
    b.draw=submit; b.createRenderPipeline=create;
  }
  let done=0;
  await Promise.all(pending.map(async p=>{
    await p;
    ++done;
    if(done%4===0 || done===pending.length)
      await progress('City and effects · '+done+' / '+pending.length,.73+.14*done/pending.length,.16);
  }));
  REFL_CACHE.valid=false; warmShadows();
}
// The city's biggest pipelines can compile on the GPU while JS walks
// the cube map. During High's normal dry run, also prepare Ultra's motion
// output on capable desktops. No history, 4K targets or quality changes.
// In pinned r186 render contexts include nesting depth as well as layout.
// World and temporal resolve are two and three levels below the screen.
// A different renderer can always follow the ordinary cold path.
function canPrimeWorld(){
  return R3.prime==='cube'&&NQ_BACKEND==='webgpu'&&SETTINGS.quality===2&&
    THREE.REVISION==='186'&&renderer._callDepth===-1;
}
function primeWorld(temporal){
  const frame={renderer},depth=renderer._callDepth,previous=renderer.getRenderObjectFunction();
  const preview=pass(scene,camera,{samples:temporal?0:4});
  const stand=temporal?warmGarden():[],batches=[];
  try{
    if(temporal){
      preview.setMRT(motionTargets());
      preview.getTexture('reactive').type=THREE.UnsignedByteType;
      preview.getTexture('velocity');
      for(const b of WORLD_MESHES)if(b.isBatchedMesh){
        batches.push([b,b.visible,b.frustumCulled,b.perObjectFrustumCulled]);
        b.visible=true;b.frustumCulled=b.perObjectFrustumCulled=false;
      }
    }else{
      // Leave the rest of High to the usual full-scene pass.
      renderer.setRenderObjectFunction(function(...args){
        if(args[4]===MAT.static||args[4]===MAT.pavers||args[4]===MAT.wall)this.renderObject(...args);
      });
    }
    preview.setResolutionScale(1/128);
    preview.setup(frame);
    renderer._callDepth=temporal?2:1;
    preview.updateBefore(frame);
    if(temporal)R3.primedMotion=true;
  }finally{
    renderer._callDepth=depth;renderer.setRenderObjectFunction(previous);
    for(const [b,shown,cull,individual] of batches){
      b.visible=shown;b.frustumCulled=cull;b.perObjectFrustumCulled=individual;
    }
    releaseGarden(stand);
    preview.dispose();
  }
}
async function prepareTitle(breeds){
  const b=renderer.backend;
  if(!b._completeCompile && !b.device?.createRenderPipelineAsync)return;
  // Generate both sets before the surface arrays stream in, exactly as in
  // production. Three groups textures by identity when it builds a graph.
  const draw=()=>{render(GAME.time);warmShaders();};
  const stages=async ()=>{
    // Keep the original placeholder bindings through all dry runs. r186
    // groups texture references by UUID while building the shader graph.
    try {
      R3.prime='cube'; render(GAME.time);
      if(canPrimeWorld()&&temporalAA(3)&&navigator.hardwareConcurrency>=8&&
          (navigator.deviceMemory??8)>=8&&!GPU.soft){
        await bootStep('Preparing motion',.535,.52);
        primeWorld(true);
      }
      if (SETTINGS.quality>=3) {
        await bootStep('Building Ultra reflections',.54,.2);
        R3.prime='mirror'; render(GAME.time);
      }
      await bootStep('Building plaza materials',.57,.2);
      R3.prime='main'; render(GAME.time);
      await bootStep('Building reflections',.63,.2);
      R3.prime='mirror'; warmShaders();
      await bootStep('Building characters and bow',.69,.2);
      R3.prime='main'; warmShaders();
      if(b.isWebGLBackend){
        // Link the second skeleton layout while the plaza shaders
        // are still in flight. The first real draw would block on it.
        await breeds;
        warmMeshyZombies();
      }
    } finally {R3.prime=null;}
    loadUltraTextures(); loadClouds();
    if(SETTINGS.quality>1)loadSteam();
  };
  if (b.isWebGLBackend) await preparePrograms(stages,'Linking programs',.73,.87);
  else {
    await prepareWebGPU(stages);
  }
  for(const m of Object.values(MZ)) m.warmed=false;
  if (ENV.live) {
    // Keep the environment texture bound to avoid changing the render key.
    // Explicitly refresh all six faces instead of streaming a stale cube.
    const d=DISTRICTS.find(d=>d.id===ENV.cur) || districtAt(PLAYER.x,PLAYER.z);
    cubeCam.position.set(...d.env);
    for (let face=0;face<6;face++) {
      await bootStep('Plaza reflections · '+(face+1)+' / 6',.87+face*.006,.1);
      envFace(face);
    }
    envFinish(d.id); ENV.cur=null;envShow(d.id);ENV_DIRTY=false;
  }
  if (b.isWebGLBackend && temporalAA(SETTINGS.quality)) {
    // Ultra's temporal resolve rotates its attachments between frames.
    // Prime the additional pipeline configurations with the live PMREM.
    await preparePrograms(draw,'Ultra history',.91,.96);
    for(const m of Object.values(MZ)) m.warmed=false;
  }
}

// On ANGLE, the first real Ultra draws can trigger extra driver work after
// LINK_STATUS. Never advertise ready with that command stream outstanding.
async function waitForPlazaGL(progress=bootStep) {
  const gl=renderer.backend.gl;
  if (!gl?.fenceSync) return;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if (!fence) throw Error('Could not submit plaza frame');
  const start=performance.now();
  gl.flush();
  try {
    for (;;) {
      const status=gl.clientWaitSync(fence,0,0);
      if (status===gl.ALREADY_SIGNALED || status===gl.CONDITION_SATISFIED) return;
      if (status===gl.WAIT_FAILED || gl.isContextLost()) throw Error('Graphics context lost on the plaza frame');
      const elapsed=Math.floor((performance.now()-start)/1000);
      await progress('Rendering the plaza · '+elapsed+' s',.99,.16);
      // Sync status may only change after returning to the event loop.
      if (document.hidden) await new Promise(resolve=>setTimeout(resolve,32));
    }
  } finally { gl.deleteSync(fence); }
}

// A cold quality change can rebuild all scene shaders. The title or pause
// menu stays behind the modal, and gameplay cannot resume mid-traversal.
let changingQuality = false;
async function changeQuality(value) {
  const q = [1, 2, 3].includes(value) ? value : 2;
  if (changingQuality || q === SETTINGS.quality || GPU.lost) return;
  const old = SETTINGS.quality, backend = renderer.backend;
  const dialog = $('graphicsChange'), stage = $('graphicsStage');
  const progress = label => { stage.textContent = label; return paintProgress(); };
  const still = document.createElement('canvas');
  changingQuality = true;
  try {
    // The dry run clears the back buffer. Keep a small copy of the last
    // view behind the menu until a complete frame has reached the screen.
    render(GAME.time);
    still.className = 'graphics-still';
    still.setAttribute('aria-hidden', 'true');
    still.width = Math.min(canvas.width, 1280);
    still.height = Math.max(1, Math.round(canvas.height * still.width / canvas.width));
    const ctx = still.getContext('2d');
    if (ctx) {
      ctx.drawImage(canvas, 0, 0, still.width, still.height);
      canvas.after(still);
    }
    SETTINGS.quality = q;
    syncQualityUI();
    $('graphicsTitle').textContent = 'Applying ' + $('quality').selectedOptions[0].textContent;
    dialog.showModal();
    if((q===1?512:1024)!==ULTRA.size){
      await progress('Loading surface detail');
      await changeSurfaceDetail(q);
    }
    await progress('Preparing lighting');
    const draw = () => { render(GAME.time); warmShaders(); };
    if (backend.isWebGLBackend) {
      await preparePrograms(draw, 'City and effects', 0, 1, progress);
    } else if (backend.device?.createRenderPipelineAsync) {
      await prepareWebGPU(draw, progress);
    }
    await progress('Rendering the scene');
    render(GAME.time);
    if (backend.isWebGLBackend) await waitForPlazaGL(paintProgress);
    else await backend.device.queue.onSubmittedWorkDone();
    if (!GPU.lost) saveLS('nq_settings', SETTINGS);
  } catch (error) {
    SETTINGS.quality = old;
    syncQualityUI();
    throw error;
  } finally {
    still.remove();
    changingQuality = false;
    dialog.close();
  }
}

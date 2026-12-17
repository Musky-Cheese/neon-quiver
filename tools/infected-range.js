// Standalone review scene. Loaded in the game module's scope by infected-range.py.
async function startInfectedRange(){
  const ui=id=>document.getElementById('range-'+id);
  const selector=ui('type'),light=ui('light'),zoom=ui('zoom'),readout=ui('readout');
  document.body.replaceChildren(canvas,ui('bar'));
  canvas.style.cssText='display:block;position:fixed;inset:0;width:100%;height:100%;cursor:grab;touch-action:none';
  readout.textContent='Loading models…';
  const assets=window.rangeAssets;
  const resolve=url=>assets[url.split('?')[0]]||url;
  THREE.DefaultLoadingManager.setURLModifier(resolve);
  const originalFetch=window.fetch.bind(window);
  window.fetch=(input,...args)=>originalFetch(typeof input==='string'?resolve(input):input,...args);
  await loadZombieRig();await loadMeshyZombies();
  if(Object.keys(MZ).length!==10)throw Error('Character data unavailable');
  SETTINGS.quality=3;applyThemeUniforms();
  const stage=new THREE.Scene(),key=new THREE.DirectionalLight(),rim=new THREE.DirectionalLight();
  const sky=new THREE.HemisphereLight(0xe0eeff,0x998877,1.35);
  const beam=new THREE.SpotLight(0xffefda,0,12,.57,.4,2);
  key.position.set(-3,4,4);rim.position.set(3,2,-2);stage.add(key,rim,sky,beam,beam.target);
  renderer.autoClear=true;renderer.outputColorSpace=THREE.SRGBColorSpace;
  camera.near=.01;camera.matrixAutoUpdate=camera.matrixWorldAutoUpdate=true;
  const resize=()=>{
    renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;
    camera.fov=34;camera.updateProjectionMatrix();
  };
  resize();window.addEventListener('resize',resize);
  const names=['walker','runner','screamer','spitter','climber','brute','walker_dock','walker_vendor','alpha','boss'];
  for(const n of names)selector.add(new Option(n.replace('_',' ').replace(/\b\w/g,c=>c.toUpperCase()),n));
  let actor,angle=.06,from=null,start=0,t=1,last=0,paused=false,attack=-1,variant=720;
  function reset(){
    if(actor){stage.remove(actor.rig.mesh);releaseRig(actor);ZOMBIES.length=0}
    const n=selector.value,original=Math.random;
    let seed=variant;Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    try{
      actor=spawnZombie(n.startsWith('walker')||n==='alpha'?'walker':n,0,0,4);
      Object.assign(actor,{yaw:0,scale:1,speed:0,mzAlpha:n==='alpha',outfit:n,y:0,floor:0,state:'walk',los:true});
      attack=-1;poseZombieRig(actor,1/60,t);stage.add(actor.rig.mesh);
    }finally{Math.random=original}
  }
  const target=new THREE.Vector3(),p=new THREE.Vector3(),dir=new THREE.Vector3();
  ui('bite').onclick=()=>{attack=t;paused=false;ui('freeze').textContent='Pause'};
  ui('hit').onclick=()=>{
    const aimed=Number(zoom.value)<1.2?actor.head:actor.b;
    dir.fromArray(aimed).sub(camera.position).normalize();
    arrowContact(actor,aimed===actor.head?'head':'body',Array.from(aimed),dir.toArray(),{type:0},94);
  };
  ui('reset').onclick=()=>{variant++;reset()};
  ui('freeze').onclick=e=>{paused=!paused;e.target.textContent=paused?'Resume':'Pause'};
  selector.onchange=()=>{variant=720;reset()};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);from=e.clientX;start=angle};
  canvas.onpointermove=e=>{if(from!==null)angle=start+(e.clientX-from)*.009};
  canvas.onlostpointercapture=()=>{from=null};
  canvas.addEventListener('wheel',e=>{zoom.value=clamp(+zoom.value*Math.exp(e.deltaY*.001),.44,6)},{passive:true});
  function frame(ms){
    const dt=paused?0:clamp((ms-last)/1000,0,.045);last=ms;t+=dt;
    const d=+zoom.value,z=actor,r=z.rig,m=r.mz,n=m.name;
    const mode=light.value,wet=mode==='Rain',neon=mode==='Neon'||wet,flash=mode==='Flashlight',dark=mode==='Dark';
    z.damp=wet?1:.06;GAME.time=t;NQU.uTime.value=t;NQU.uRain.value=wet?1:0;
    NQU.uZRim.value=dark?.06:neon?.34:.063;NQU.uZFill.value=dark?.014:.063;
    key.color.set(neon?0xff4568:0xffedde);key.intensity=dark?.055:flash?.12:neon?1.45:2.45;
    rim.color.set(neon?0x35bdff:0xaed3ff);rim.intensity=dark?.23:flash?.24:neon?3.7:1.15;
    sky.intensity=dark?.05:flash?.15:neon?.46:1.35;
    stage.background??=new THREE.Color();stage.background.set(dark?0x080a0e:flash?0x10141a:neon?0x1a1727:0x343c46);
    Object.assign(PLAYER,{x:0,y:0,z:d,eyeH:1.61});
    const biting=attack>=0&&t-attack<1;
    z.state=biting?'attack':'walk';z.moveName=biting?(n==='brute'?'maul':n==='runner'?'drive':'rake'):null;
    z.atkT=biting?t-attack:0;z.jaw=Math.sin(Math.PI*z.atkT);z.handSide=1;
    WORLD_ITEMS.n=mpi=0;
    if(dt>0){STEPN.n++;poseZombieRig(z,dt,t)}
    const [x,,y,l,h]=LANDMARKS[n];
    target.set(.001*x,.001*y-.022,.0005*(l+h)-.045).applyMatrix4(r.B.neck.matrixWorld);
    target.lerp(p.set(0,.96,0),zEase(d,1.05,3.35));
    camera.position.set(Math.sin(angle)*d,0,Math.cos(angle)*d).add(target);
    camera.lookAt(target);camera.updateMatrixWorld(true);camera.getWorldDirection(dir);
    beam.position.copy(camera.position);beam.position.y-=.06;beam.position.x+=.04;
    beam.target.position.copy(camera.position).add(dir);beam.intensity=flash?2.95:0;
    DREAD.beam.value.set(dir.x,dir.y,dir.z,flash?1:0);
    bodyLOD(z,[0,1.6,d]);drawZombieRig(z,t);flushList(WORLD_ITEMS,false);
    for(const b of BATCHES[0].values())if(b.im&&b.im.parent!==stage)stage.add(b.im);
    renderer._nodes.nodeFrame.update();renderer.info.frame=renderer._nodes.nodeFrame.frameId;
    renderer.render(stage,camera);
    readout.textContent=NQ_BACKEND.toUpperCase()+'   /   '+d.toFixed(2)+' m   /   '+(r.mesh.geometry.index.count/3).toLocaleString()+' triangles';
    requestAnimationFrame(frame);
  }
  reset();requestAnimationFrame(frame);
}
startInfectedRange().catch(e=>{console.error(e);document.getElementById('range-readout').textContent=e.message});

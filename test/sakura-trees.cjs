// Matched tree and waterline views. Optional TRACE_LAKE=1 includes the motion checks.
const fs=require('node:fs'),path=require('node:path');
const angles={
  outlook:[-16,233.3,-2.70,.04], frame:[-16,235,-2.76,.02], pine:[-13,234,1.99,.34],
  cove:[-46.5,258,.47,.25], forest:[-48,253,1.51,.37], cedar:[-49,273,1.69,.33],
  penumbra:[-39,293,.18,.24], trail:[-33,302,-1.85,.08], inn:[-25,298,3.055,.155],
  fromDeck:[10,298,.27,.075,.264], farShore:[35,242,2.47,.12],
  east:[49,253,2.18,.33], pavilion:[13,308,.05,.08], bank:[34,295,-.4,.24],
  panorama:[-20,233,-2.69,-.28,18], city:[0,151,Math.PI,-.05], west:[-46,264,-2.08,.03]
};
module.exports=async(p,save)=>{
  const meta=[],out=path.resolve(process.argv[2]);
  for(const [look,weather,keys] of [
    ['neon','dry',Object.keys(angles)],['dawn','dry',['outlook','frame','pine','cedar','forest','trail','inn','east','panorama']],
    ['noir','rain',['outlook','pine','cedar','west','east']],['neon','snow',['pine','west','forest']],
    ['smog','dry',['outlook']],['blackout','dry',['outlook']],['amber','dry',['outlook','pine']]]){
    for(const k of keys){
      const id=(weather==='snow'?'snow':look)+'-'+k;
      if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(id))continue;
      const {image,programs}=await p.evaluate(({cam,look,weather})=>{
        const N=NQ;N.setTheme(look);resetScene(cam);
        Object.assign(N.WX,{forced:weather,state:weather,precip:weather==='dry'?0:.68,
          wet:weather==='dry'?.1:.92,wind:.32,snow:weather==='snow'?1:0,cover:weather==='snow'?.93:0});
        N.run(5);N.pose(home);for(let i=0;i<10;i++)N.renderOnce();
        return {image:snap(),programs:N.renderer.info.memory.programs};
      },{cam:angles[k],look,weather});
      fs.writeFileSync(path.join(out,id+'.jpg'),Buffer.from(image,'base64'));
      meta.push({id,programs,cam:angles[k]});
    }
  }
  save('trees',meta);
  console.log(meta.length,'views, programs',Array.from(new Set(meta.map(m=>m.programs))));
  if(process.env.TRACE_LAKE){
    const inventory=await p.evaluate(()=>{
      const {scene,WORLD,THREE}=NQ,spots=WORLD.treeSpots;
      const batch=scene.getObjectByName('meshy-trees'),m=new THREE.Matrix4();
      const shared=spots.filter(s=>!s.lakeMaple),maples=spots.filter(s=>s.lakeMaple);
      if(maples.length!==12||batch.instanceCount!==shared.length)throw Error('Tree count mismatch');
      for(const [i,s] of shared.entries()){
        batch.getMatrixAt(i,m);
        if(Math.hypot(m.elements[12]-s.x,m.elements[14]-s.z)>.0001)throw Error('Misplaced tree '+i);
      }
      for(const s of maples){
        if(!WORLD.circles.some(c=>c.x===s.x&&c.z===s.z&&c.r===s.h*.065))throw Error('Missing maple collision');
      }
      const groups=scene.children.filter(m=>['garden-boughs','forest-needles'].includes(m.name));
      if(!groups.length||new Set(groups.map(m=>m.material)).size!==1)throw Error('Missing or split canopy material');
      return {maples:maples.length,shared:shared.length,groups:groups.length,programs:NQ.renderer.info.memory.programs};
    });
    save('inventory',inventory);
    process.env.ROUTES='lake';
    await require('./sakura-walk.cjs')(p,save);
    const loops=[await walkLoop(p,1),await walkLoop(p,-1)];save('loops',loops);console.log(loops);
    await require('./sakura-checks.cjs')(p,save);
  }
};

// Complete the short link between the approach paths as well as the long
// lakeside arc. Use normal movement and collision for every step.
async function walkLoop(p,sign) {
  return p.evaluate(sign=>{
    const N=NQ,P=N.PLAYER,S=N.sakura;
    const path=[...S.trail];
    if(sign<0)path.reverse();
    path.push(path[0]);
    const angle=(a,b)=>Math.atan2(a[0]-b[0],a[1]-b[1]);
    const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
    resetScene([...path[0],angle(path[0],path[1]),.08]);
    Object.assign(N.GAME,{intermission:true,interT:1e6,toSpawn:0});
    let distance=0,frames=0,maxStep=0,clearance=Infinity;
    const trunks=N.WORLD.circles.filter(c=>c.surface==='wood'&&c.z>225);
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i];
      let n=0;
      while(Math.hypot(P.x-x,P.z-z)>.48){
        if(++n>80)throw Error('Loop stuck '+JSON.stringify({sign,i,x,z,at:[P.x,P.z]}));
        const last=[P.x,P.z],a=angle(last,path[i]);
        P.yaw+=Math.max(-.085,Math.min(.085,turn(a-P.yaw)));
        N.INPUT.keys={KeyW:Math.abs(turn(a-P.yaw))<.8};
        N.run(3,1/72);
        const d=Math.hypot(P.x-last[0],P.z-last[1]);
        if(d>.35||S.inside(S.deep,P.x,P.z))throw Error('Invalid movement at '+i);
        for(const c of trunks)clearance=Math.min(clearance,Math.hypot(P.x-c.x,P.z-c.z)-c.r);
        distance+=d;maxStep=Math.max(maxStep,d);
        if(frames++%3===0)N.renderOnce();
      }
    }
    N.INPUT.keys={};
    if(clearance<0)throw Error('Trunk overlap '+clearance);
    return {sign,frames,distance,points:path.length,maxStep,clearance,programs:N.renderer.info.memory.programs};
  },sign);
}

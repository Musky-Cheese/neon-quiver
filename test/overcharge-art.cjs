// Headless tests for mesh data, visual transforms and unmodified rewards.
// Run from the repository root with node test/overcharge-art.cjs.
const fs=require('node:fs'), assert=require('node:assert/strict'), zlib=require('node:zlib');
const src=k=>fs.readFileSync('src/'+k+'.js','utf8').replaceAll('\r','');
function block(k,a,b){
  const s=src(k), i=s.indexOf(a), j=s.indexOf(b,i+a.length);
  assert.ok(i>=0 && j>i, 'missing fixture boundary '+a);
  return s.slice(i,j);
}
// The hand and nocking trajectory are animated now. Compare the actual
// initial conditions of the shot instead of constraining the hand to a
// rigid pose. Use the previous deployed version as the reference.
if(process.argv.includes('--compare')){
  const prior=k=>require('node:child_process').execFileSync('git',['show','7d65f01:src/'+k+'.js'],{encoding:'utf8'});
  const launches=read=>{
    const game=read('game');
    const code=[block('engine',"'use strict';",'/* ---------------- renderer'),read('bow'),
      game.slice(game.indexOf('const PROJ ='),game.indexOf('function splitArrow')),
      `const PLAYER={x:-31,y:4.2,z:20,eyeH:1.61,swayX:.014,swayY:.01,ammo:Array(9).fill(1000)},
       GAME={shots:0}, shake=()=>{}, AUD={release(){}},recToken=()=>null,updateQuiverHUD=()=>{},zNoise=()=>{},
       UPG={pierce:[0,2,3,5],split:[0,3,4,5]},upLv=()=>3;
       Math.random=mulberry(79);
       for(const type of [0,2,3,4,6,7,8])for(const power of [.2,.32,.5,.65,.91,1])for(const angle of [-2.89,-1,.02,.41,2.91]){
         PLAYER.yaw=angle;PLAYER.pitch=angle*.39;BOW.type=type;fireArrow(power);
       }
       return PROJ.map(a=>[a.type,a.x,a.y,a.z,a.vx,a.vy,a.vz,...a.dir,a.power,a.pierce,a.split]);`];
    return new Function('Math',code.join('\n'))(Object.create(Math));
  };
  assert.deepEqual(launches(src),launches(prior));
  console.log('210 launch positions, directions, velocities and powers match production.');
}
const {manifest,blob}=new Function(src('models')+';return {manifest:MODEL_MANIFEST,blob:MODEL_BLOB}')();
const packed=zlib.gunzipSync(Buffer.from(blob,'base64'));
for (const name of ['g_right','g_left','g_forearm']){
  const m=manifest[name];
  const mesh=JSON.parse(fs.readFileSync('tools/sculpts/'+name+'.json','utf8'));
  const pos=mesh.pos;
  assert.equal(m.vc,pos.length/3);
  assert.equal(m.ic,mesh.idx.length);
  assert.ok(!m.i32 && m.ic/3<5000);
  assert.ok(pos.every(Number.isFinite) && mesh.nor.every(Number.isFinite));
  assert.ok(mesh.emi.some(e=>e>0) && mesh.emi.some(e=>e===0));
  for(let k=0;k<pos.length;k++) {
    const v=m.min[k%3]+packed.readUInt16LE(m.p+k*2)*m.sc[k%3]/65535;
    assert.ok(Math.abs(pos[k]-v)<.00002);
    if(name==='g_forearm' && k%3===1) assert.ok(Math.abs(v)<=.50001);
  }
  for(let i=0;i<m.ic;i+=3) {
    const [a,b,c]=mesh.idx.slice(i,i+3).map((v,k)=>{
      assert.equal(v,packed.readUInt16LE(m.i+2*(i+k)));
      assert.ok(v<m.vc);
      return pos.slice(v*3,v*3+3);
    });
    const [u,v,w]=b.map((x,i)=>x-a[i]), [x,y,z]=c.map((x,i)=>x-a[i]);
    assert.ok(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>1e-10,'degenerate face in '+name);
  }
}
// The equipment uses the real geometry writer. Inspect before upload, with
// no THREE context, to include the small zips and three individual vanes.
const cases=new Function([
  block('engine',"'use strict';",'/* ---------------- renderer'),
  block('engine','let GEO_EMIT','  build() {')+' build(){return this;} }',
  'const MESH={};', src('supply-cases'), 'return MESH;'
].join('\n'))();
for (const [name,g] of Object.entries(cases)) {
  assert.ok(g.n>300 && g.i.length/3<9000,name+' outside geometry budget');
  assert.equal(g.v.length,g.n*11);
  let floor=Infinity;
  for(let j=0;j<g.v.length;j+=11){
    const [x,y,z,nx,ny,nz]=g.v.slice(j,j+6);
    assert.ok(Math.abs(x)<.25 && Math.abs(z)<.18 && y<=.65,name+' outside bounds');
    assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<.0001,name+' invalid normal');
    floor=Math.min(floor,y);
  }
  assert.ok(Math.abs(floor)<.00001,name+' has no contact with its floor');
  for(let j=0;j<g.i.length;j+=3){
    const [a,b,c]=g.i.slice(j,j+3).map(i=>g.v.slice(11*i,11*i+3));
    const [u,v,w]=b.map((s,i)=>s-a[i]),[x,y,z]=c.map((s,i)=>s-a[i]);
    assert.ok(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>1e-11,name+' degenerate face '+j/3);
  }
  console.log(name,g.i.length/3,'triangles');
}
const code=[
  block('engine',"'use strict';",'/* ---------------- renderer'),
  block('engine','let GEO_EMIT','  build() {')+'}',
  block('game','const MPOOL','/* ---------------- settings'),
  src('bow'),src('fingers'),
  block('game','function supplyRefill','/* ---------------- input'),
  block('game','const PICKUPS =','function drawProjectiles'),
  block('districts','function supplyProp','function buildDistricts'),
  block('world','function nearestSupply','function updateSupplies'),
  block('world','function updateSupplies','\n}')+'}',
  block('world','function drawSupplies','\n}')+'}',
  block('objectives','function drawObjectives','function drawFieldObjectiveHUD'),
  `const MESH={box:'box',metal:'metal',cyl:'cyl',ring:'ring',cone:'cone',sphere:'sphere',
     medPouch:'aid',quiverBag:'bag',chargeCage:'cage',
     nqNocked:'nocked',nqBowPalm:'bowPalm',nqDrawPalm:'drawPalm',nqFlex:'fold',nqProximal:'base',nqMedial:'middle',nqDistal:'end',nqRiser:'riser',nqCuff:'cuff',nqSleeve:'jacket',nqServing:'serving',nqCam:'cam',nqLeaf0:'leaf0',nqLeaf1:'leaf1',nqLeaf2:'leaf2',nqLeaf3:'leaf3'};
   const verticalRay=[0,-1,0], contactSurface=()=>null;
   const MODEL={g_left:'left',g_right:'right',g_forearm:'sleeve'}, NEON={amber:[1,.55,.11],cyan:[.1,.8,.93]};
   const WORLD={lights:[],boxes:[],supplies:[]}, OBJ={}, SETTINGS={quality:2}, counts={};
   const PLAYER={x:0,z:30,y:0,maxHp:100,hp:97,ammo:Array(9).fill(0),quiverMax:20,vmIn:1,fov:70,reloadTime:.62};
   const noop=()=>{}, nearbyWorld=()=>WORLD.supplies, availTypes=()=>[0,2], ALLOT={2:2};
   const drawMutators=noop, updateQuiverHUD=noop, burst=noop, groundAt=(x,z,y)=>y, rgbHex=noop, upLv=()=>3;
   const AUD={pickup(t){this.last=t},heal(){this.last='heal'}};
   const GAME={state:'playing',toast(v){this.last=v}};
   const poses=[0,2,3,4,6,7,8], cam=M4.trs(M4.create(),123,5,-43,.01,.17,.015,1,1,1);
   function reset(){mpi=VM_ITEMS.n=WORLD_ITEMS.n=0}
   function check(list){
     const totals={};
     for(const {m,emit,col,mesh} of list.a.slice(0,list.n)){
       assert.ok(m.every(Number.isFinite) && emit.every(Number.isFinite) && col.every(Number.isFinite));
       if(list===VM_ITEMS){
         assert.ok(Math.hypot(m[12]-123,m[13]-5,m[14]+43)<2,'viewmodel escaped camera');
         totals[mesh]=(totals[mesh]||0)+1;
         counts[mesh]=Math.max(counts[mesh]||0,totals[mesh]);
       }
     }
   }
   const signatures=new Set();
   for(const type of [...poses,-1]){
     reset();
     const p={kind:type===-1?'health':'ammo',at:Math.max(type,0),x:0,z:28.12,t:1.27};
     PICKUPS.push(p);
     drawPickups(7);check(WORLD_ITEMS);
     const items=WORLD_ITEMS.a.slice(0,WORLD_ITEMS.n);
     assert.ok(items.length>=10 && items.some(it=>it.emit.some(v=>v>.1)));
     assert.ok(items.every(it=>Math.abs(it.m[12])<.5 && Math.abs(it.m[14]-p.z)<.5));
     signatures.add(JSON.stringify(items.map(it=>[it.mesh,...it.m])));
     updatePickups(.01); assert.equal(PICKUPS.length,1);
     p.z=29;updatePickups(.01); assert.equal(PICKUPS.length,0);
     if(type===-1){assert.equal(PLAYER.hp,100);assert.equal(GAME.last,'+3 HEALTH');assert.equal(AUD.last,'heal');}
     else {
       assert.equal(AUD.last,type);
       assert.equal(PLAYER.ammo[type],type===0?6:[2,4,7].includes(type)?2:3);
     }
   }
   assert.equal(signatures.size,8);
   assert.equal(supplyLift(0),.73);
   let bounces=0;
   for(let i=1;i<1000;i++){
     const h=supplyLift(i/1000);
     assert.ok(h>=0 && h<.76);
     if(supplyLift((i-1)/1000)>h && h<supplyLift((i+1)/1000)) bounces++;
   }
   assert.equal(bounces,2);
   assert.equal(supplyLift(.84),0);
   const fixed={kind:'ammo',at:0,x:0,z:28,t:2,floor:4.2,heading:0};
   PICKUPS.push(fixed);reset();drawPickups(2);
   const landed=Array.from(WORLD_ITEMS.a[0].m);
   assert.ok(Math.abs(landed[13]-4.2)<.001);
   PLAYER.z=26;fixed.t=22;reset();drawPickups(22);
   assert.deepEqual(Array.from(WORLD_ITEMS.a[0].m),landed,'Case turned to face the camera');
   PICKUPS.pop();PLAYER.z=30;
   dropPickup(0,30,'health',false,4.2);updatePickups(.01);
   assert.equal(PICKUPS.length,1);assert.equal(PICKUPS[0].floor,4.2);
   updatePickups(25);assert.equal(PICKUPS.length,0);
   for(const type of poses) for(const state of ['ready','drawing','letdown','release','reload']){
     for(const t of [0,.12,.44,.58,.9,1]){
       reset();Object.assign(BOW,{type,state,t,draw:t,relFrom:.85,carryOld:t<.45});
       drawBowViewmodel(cam,7,PLAYER);check(VM_ITEMS);
       assert.ok(BOW.tipWorld.every(Number.isFinite) && BOW.handWorld.every(Number.isFinite));
     }
   }
   for(const [mesh,cap] of Object.entries({box:96,metal:80,cyl:64,cone:12,ring:12,sphere:8}))
     assert.ok(counts[mesh]<=cap,'unwarmed '+mesh);
   for(const [mesh,n] of Object.entries({nocked:1,base:10,middle:10,end:10,fold:2,bowPalm:1,drawPalm:1,riser:1,cam:2,cuff:1,jacket:1,sleeve:1,serving:2,leaf0:2,leaf1:2,leaf2:2,leaf3:2}))
     assert.equal(counts[mesh],n,'missing hardware '+mesh);
   GEO_EMIT=[];
   const g=new Geo();
   const cache={kind:'cache',x:-33,z:34},terminal={kind:'terminal',x:9.5,z:4.5,ry:-.6};
   WORLD.supplies.push(cache,terminal);
   supplyProp(g,cache);supplyProp(g,terminal);
   assert.equal(WORLD.lights.length,1);assert.equal(GEO_EMIT.length,0);
   assert.equal(WORLD.boxes.length,2);assert.ok(g.v.every(Number.isFinite));
   assert.ok(g.i.every(i=>i>=0&&i<g.n));
   Object.assign(PLAYER,{x:-33,z:37,hp:72});updateSupplies(.1);drawSupplies(7);check(WORLD_ITEMS);
   assert.equal(cache.cd,0);PLAYER.z=35;updateSupplies(.1);
   assert.equal(cache.cd,70);assert.equal(PLAYER.ammo[0],16);assert.equal(PLAYER.ammo[2],3);assert.equal(PLAYER.hp,87);
   assert.equal(AUD.last,'cache');updateSupplies(.1);assert.equal(PLAYER.hp,87);
   Object.assign(PLAYER,{x:8.6,z:6});Object.assign(GAME,{wave:2,intermission:true});
   updateSupplies(.1);assert.equal(GAME.nearTerminal,terminal);
   reset();drawSupplies(7);check(WORLD_ITEMS);assert.ok(WORLD_ITEMS.n>2);
   for(const landed of [false,true]){
     reset();OBJ.cur={type:'drop',x:0,z:10,y:landed?0:4,prog:1.4,need:4,landed};
     drawObjectives(2);check(WORLD_ITEMS);assert.ok(WORLD_ITEMS.n>20);
   }
   return {counts,staticTriangles:g.i.length/3};`
].join('\n');
console.log('Art checks passed. Three packed meshes, eight pickup profiles, 210 held poses, supplies and drop.',
            new Function('assert',code)(assert));

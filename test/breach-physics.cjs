// Run with node test/breach-physics.cjs. Uses both shipped meshes, the
// gameplay solver and real box queries with deterministic starting poses.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
async function run(){
 const root=path.dirname(__dirname);
 const source=file=>fs.readFileSync(path.resolve(root,'src',file+'.js'),'utf8');
 const THREE=await import(pathToFileURL(path.resolve(root,'vendor/three.core.js')).href);
 const engine=source('engine'),game=source('game'),plate=source('breach-shell');
 const code=[
   engine.split('\n').find(x=>x.startsWith('function mulberry(')),
   engine.slice(engine.indexOf('let GEO_EMIT'),engine.indexOf('const MESH =')),
   source('models'), engine.slice(engine.indexOf('const MODEL =')),
   game.slice(game.indexOf('function groundAt('),game.indexOf('// Entry through a cylinder')),
   `
   const MESH={},DEBRIS=[],UNPAINTED=[1,1,1],verticalRay=[0,-1,0],contactSurface=()=>null,WORLD={};
   let blocks=[[],[]],taps=0;
   const worldCandidates=()=>blocks,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
   const fxRand=mulberry(3493842),fxRange=(a,b)=>a+(b-a)*fxRand(),ensurePose=()=>{};
   const zFrame=z=>z.rig.B.neck.matrixWorld.elements,PLAYER={at:()=>{}},AUD={helmet:()=>taps++};
   `,plate,`
   return {DEBRIS,releaseHelmet,stepHelmet,shellBottom,fxRange,loadModels,setup(layout){
     blocks=layout;taps=0;DEBRIS.length=0;
   },hits:()=>taps,MESH};`].join('\n');
 const api=new Function('THREE',code)(THREE),R=api.fxRange;
 assert.ok(await api.loadModels());
 const count=180;
 for(const scan of [true,false]){
  // Equal hits must reproduce the same flight even after consuming
  // unrelated particle randomness. Centre, high and off-axis strikes
  // exercise the direction of roll and the speed of the pitch.
  const matrixWorld=new THREE.Matrix4().compose(new THREE.Vector3(0,2,0),
    new THREE.Quaternion(),new THREE.Vector3(1.5,1.5,1.5));
  function launch(side,height,d,dir=[0,0,-1]){
    const z={rig:{mz:scan&&{geo:{userData:{shell:true}}},B:{neck:{matrixWorld}}},type:'brute'};
    const p=[scan?-.012:0,2+1.5*(scan?.278:.17),1.5*(scan?.052:.015)];
    p[0]+=side;p[1]+=height;
    api.setup([[],[]]);
    api.releaseHelmet(z,dir,p.map((x,i)=>x+d*dir[i]),1);
    const {shell:s,v}=api.DEBRIS[0];
    return [...v,...s.angular.toArray()];
  }
  const l=launch(-.146,0,0),r=launch(.146,0,0),m=launch(0,0,0);
  for(let j=0;j<23;j++)R(-1,1);
  assert.deepEqual(r,launch(.146,0,0));
  assert.ok(l[0]<m[0]&&r[0]>m[0]&&l[4]<0&&r[4]>0&&l[5]<0&&r[5]>0,'symmetric strike');
  assert.ok(launch(0,.136,0)[3]<m[3]&&launch(0,-.136,0)[3]>m[3],'crown torque');
  for(const dir of [[.36,.48,-.8],[-.8,.6,0],[0,-1,0],[0,1,0]]){
    const a=launch(.047,.038,.162,dir),b=launch(.047,.038,-.21,dir);
    assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-8),'invariance along the ray');
  }
  const stats=[];
  for(let trial=0;trial<count;trial++){
   const kind=trial%5,base=kind===2 ? .67 : 0;
   const wall=kind===1,roof=kind===3,post=kind===4;
   const blocks=[],poles=[];
   if(wall)blocks.push({x0:-8,x1:8,y0:0,y1:8,z0:-1.5,z1:-1});
   if(base)blocks.push({x0:-18,x1:18,y0:0,y1:base,z0:-18,z1:18,walkable:true});
   if(post)poles.push({x:0,z:-1.1,r:.33,h:8});
   const y=base+R(1.35,2.84),a=R(-.14,.43),yaw=R(-1.4,1.4),r=R(-.36,.36),sc=R(1.25,1.88);
   const room=y+sc*.41+.12;
   if(roof)blocks.push({x0:-11,x1:11,z0:-11,z1:11,y0:room,y1:room+.21});
   api.setup([blocks,poles]);
   const matrixWorld=new THREE.Matrix4().compose(new THREE.Vector3(0,y,0),
     new THREE.Quaternion().setFromEuler(new THREE.Euler(a,yaw,r,'YXZ')),new THREE.Vector3(sc*1.03,sc*.95,sc));
   const z={rig:{mz:scan&&{geo:{userData:{shell:true}}},B:{neck:{matrixWorld}}},type:'brute'};
   const angle=R(-.6,.6);
   api.releaseHelmet(z,[Math.sin(angle),R(-.39,.39),-Math.cos(angle)]);
   api.releaseHelmet(z,[0,0,-1]);
   assert.equal(api.DEBRIS.length,1);
   const d=api.DEBRIS[0],s=d.shell,hz=[20,24,30,60,90,120,144,240][trial%8];
   if(scan&&trial===0){
    const a=d.mesh.attributes.position.array;
    const radius=s.radius/Math.max(s.scale.x,s.scale.y,s.scale.z);
    for(let j=0;j<a.length;j+=3)
     assert.ok(Math.hypot(a[j],a[j+1],a[j+2])<radius,'Fitting outside collision radius');
   }
   let clearance=10,tilt,inside=0,t=0,top=0;
   for(let i=0;i<6*hz;i++){
    t=(i+1)/hz;
    api.stepHelmet(d,1/hz);
    const m=s.frame.elements;
    if(roof)top=Math.max(top,api.shellBottom(d.mesh,m,null,-1)-room);
    if(wall)inside=Math.max(inside,-1-d.p[2]+s.radius);
    if(post)inside=Math.max(inside,.33+s.radius-Math.hypot(d.p[0],d.p[2]+1.1));
    if(t<.11)continue;
    clearance=Math.min(clearance,api.shellBottom(d.mesh,m)-base);
    tilt=m[5]/s.scale.y;
    if(s.sleep)break;
   }
   const good=Math.abs(clearance-.003)<1e-5&&api.hits()===1&&s.sleep&&inside<1e-5&&top<1e-6;
   stats.push({trial,kind,hz,t,clearance,good,inside,top,tilt,v:d.v,w:s.angular.length(),p:d.p,sleep:s.sleep,hit:api.hits()});
  }
  const bad=stats.filter(s=>!s.good);
  console.log(scan?'Fitted':'Sculpted',count-bad.length,'of',count,'passed. Sleeping by',Math.max(...stats.map(q=>q.t)).toFixed(2),
    's. Upright',stats.filter(x=>x.tilt>.86).length,'inverted',stats.filter(x=>x.tilt<-.86).length);
  if(bad.length)console.log(bad.slice(0,2));
  assert.equal(bad.length,0,'Invalid clearance, contact count or bounce');
 }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1});
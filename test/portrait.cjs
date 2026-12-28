const fs=require('node:fs');
module.exports=async(p,save)=>{
 const out=process.argv[2],details={};
 // Each scene temporarily reuses a spawn seed. Finish streaming the lightmap
 // first so the engine's asynchronous texture UUIDs stay unique between scenes.
 if(await p.evaluate(()=>NQ.SETTINGS.look==='photo')){
  await p.evaluate(()=>{resetScene([0,170,Math.PI]);NQ.renderOnce()});
  await p.waitForFunction(()=>NQ.PR.state==='ready'&&NQ.REFLECT.ready);
 }
 const all=['walker','runner','walker_vendor','walker_dock','screamer','spitter','climber','brute','alpha','boss'],names=process.env.NAMES?process.env.NAMES.split(','):all;
 for(const name of names){
  const id=all.indexOf(name);
  const data=await p.evaluate(async({id,name})=>{
   const N=NQ,photo=N.SETTINGS.look==='photo',boss=name==='boss',dist=boss?3.85:.86;
   const random=Math.random;
   let seed=720; Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
   const a=photo?Math.PI:0;
   resetScene([0,photo?170:30,a,boss?.83:.058]);
   N.DREAD.on=false; N.PR.k=1;
   const z=N.spawnZombie(name.startsWith('walker')||name==='alpha'?'walker':name,0,home.z-dist*Math.cos(a),4);
   Object.assign(z,{yaw:a,scale:boss?z.scale:1,speed:0,mzAlpha:name==='alpha',outfit:name});
   if(boss)Object.assign(z,{state:'walk',y:0,dead:false});
   N.run(4); N.pose(home); N.bow('ready',0,0);
   const J=()=>document.querySelector('#gl').toDataURL('image/jpeg',.99).split(',')[1];
   for(let j=0;j<9;j++)N.renderOnce();const base=J();
   const m=z.rig.mz;
   if(!m||m.name!==name)throw Error('model '+name+' got '+m?.name);
   z.yaw=a+(id%2?.69:-.64);N.DREAD.on=!photo;
   N.run(1); N.pose(home); for(let j=0;j<7;j++)N.renderOnce();const side=J();
   Math.random=random;
   const close=m.close?.index,attr=m.geo.attributes,rig=z.rig;
   if(m.close){
    if(!close||close.count<=m.geo.index.count||close.count%3)throw Error('No local subdivision '+name);
    if(N.SETTINGS.quality>1&&rig.mesh.geometry!==(m.film||m.close))throw Error('Missing close mesh '+name);
    if(!m.mid||!m.remote||m.remote.index.count>=m.far.index.count)throw Error('Incomplete levels '+name);
    if(!rig.B.wristL||!rig.B.gripR||m.hands.length!==2)throw Error('Hand binding '+name);
    const bones=rig.mesh.skeleton.bones;
    if(bones.length!==m.boneNames.length+2+6)throw Error('Hand hierarchy '+name);
    for(const k of ['L','R']){
     if(!bones.includes(rig.B['finger'+k])||rig.B['finger'+k].parent!==rig.B['grip'+k])
      throw Error(name+' finger '+k);
    }
    const tags=new Set();
    for(const i of close.array)tags.add(attr.color.getW(i));
    for(const t of (name==='brute'?[4,5,8]:[2,3,4,5]))if(!tags.has(t))throw Error('Missing surface '+name+' '+t);
    if(attr.skinIndex.array.some(i=>i>=rig.mesh.skeleton.bones.length))throw Error('Bad bone '+name);
    const len=attr.position.count;
    for(const level of [m.close,m.mid,m.far,m.remote]){
     if(level.index.array.some(i=>i>=len))throw Error('Index out of range '+name);
     for(const k of Object.keys(attr))if(level.attributes[k]!==attr[k])throw Error('Unshared buffer '+k);
    }
    for(const k of Object.keys(attr)){
     if(m.close.attributes[k]!==attr[k]||m.far.attributes[k]!==attr[k])throw Error('Unshared vertex buffer '+k);
     if(attr[k].count!==len||attr[k].array.some(v=>!Number.isFinite(v)))throw Error('Bad attribute '+k);
    }
    const w=attr.skinWeight;
    for(let i=0;i<len;i++){
     if(Math.abs(1-w.getX(i)-w.getY(i)-w.getZ(i)-w.getW(i))>.012)throw Error('Bad weights '+name+' '+i);
    }
   }
   if(base===side||base.length<12000||side.length<12000)throw Error('Stale render '+name);
   return {base,side,stats:{name:m.name,close:close?.count,near:m.geo.index.count,far:m.far?.index.count,
   bounds:m.geo.boundingSphere.radius,texture:m.map.image.width,material:m.dermis?.image.width,head:z.head,health:z.hp}};
  },{id,name});
  for(const v of ['base','side'])fs.writeFileSync(out+'/'+name+'-'+v+'.jpg',Buffer.from(data[v],'base64'));
  details[name]=data.stats;console.log(name,data.stats.material,data.stats.head);
 }
 save('models',details);
 if(process.env.BENCH){process.env.CROWDS='1';await require('./cinema-combat.cjs')(p,save)}
}

const fs=require('node:fs');
module.exports=async (p,save)=>{
const out=process.argv[2];
if(process.env.LAMP){await p.keyboard.press('f');await p.evaluate(()=>{if(!NQ.DREAD.on)throw Error('toggle');window.lamp=true})}
for(const scene of ['face','street','ward','garden','runner','brute','climber','screamer','spitter','boss','crawler','vendor','dock']){
 const [jpg,data]=await p.evaluate(async scene=>{
  const N=NQ;
  let seed=720;Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const street=scene==='street',ward=scene==='ward',garden=scene==='garden',boss=scene==='boss',crawl=scene==='crawler';
  resetScene(ward?[-104,93,Math.PI,-.05]:garden?[0,170,Math.PI,0]:[0,30,0,boss?.44:crawl?-.55:street?-.11:-.04]);
  if(N.DREAD)N.DREAD.on=!!window.lamp;
  const spawn=(t,x,d)=>{
    let z=N.spawnZombie(t,x,30-d,4);Object.assign(z,{yaw:0,scale:boss?z.scale:1,speed:0});
    if(['dock','vendor','face'].includes(scene))z.outfit=scene==='face'?'walker':'walker_'+scene;
    if(crawl)z.crawl=1;
    if(boss)Object.assign(z,{y:0,state:'walk',dead:false});
    return z;
  };
  let z;
  if(street)for(let i=0;i<12;i++)spawn(['runner','walker','brute','spitter'][i%4],(i%4-1.5)*1.52,3+Math.floor(i/4)*5+(i%2));
  else if(!ward&&!garden)z=spawn(['face','crawler','vendor','dock'].includes(scene)?'walker':scene,0,boss?4.6:crawl?2.5:1.24);
  N.run(4);N.pose(home);N.bow('ready',0,0);
  for(let i=0;i<8;i++)N.renderOnce();
  return [snap(),[z?.rig?.key,z?.head,z?.rig?.mz?.nq]];
 },scene);
 fs.writeFileSync(out+'/'+scene+'.jpg',Buffer.from(jpg,'base64'));console.log(scene,JSON.stringify(data).slice(0,260));
}
if(!process.env.SHOTS_ONLY){
  process.env.CROWDS='1';
  await require('./cinema-combat.cjs')(p,save);
}
}

// Check traversability and the visible parts of each removable day tank.
module.exports=async(p,save)=>{
 const result=await p.evaluate(()=>{
   const N=NQ, P=N.PLAYER, tanks=N.WORLD.tanks;
   const batch=N.scene.getObjectByName('containers-and-vendors');
   resetScene([171,114,-.226,.28]);
   const count=()=>{
     N.renderOnce();
     const plates=N.scene.children.filter(m=>m.name==='signs').reduce((a,m)=>a+m.count,0);
     return [tanks.filter(t=>batch.getVisibleAt(t.model.id)).length,plates];
   };
   const original=count();
   for(const t of tanks)t.alive=false;
   const removed=count();
   N.play();resetScene([171,114,-.226,.28]);
   const restored=count();
   const models=original[0]===10&&removed[0]===0&&original[1]-removed[1]===20&&
     restored[0]===10&&restored[1]===original[1]&&tanks.every(t=>t.circle.h===t.h);
   const paths={};
   for(const [name,x,y,z,a,b] of [['west',217.6,.09,133.9,209,128.5],
     ['north',223.5,.09,136,221.6,122],['T101',126,11.632,87,117,77],['T102',153,11.632,87,144,77]]){
     N.play();resetScene([x,z,0,0,y]);N.navUpdate(x,z);
     const f=N.FLOOR_NAV.active,at=f.nearest(a,0,b),connected=at>=0&&f.parent[at]>=0;
     const walker=N.spawnZombie('walker',a,b,1);
     let nearest=Infinity,peak=0,last=[a,b],jumps=0;
     for(let i=0;i<2700&&P.hp===P.maxHp;i++){
       N.step(1/60);peak=Math.max(peak,walker.y);
       nearest=Math.min(nearest,Math.hypot(walker.x-P.x,walker.z-P.z,walker.y-P.y));
       if(Math.hypot(walker.x-last[0],walker.z-last[1])>2)jumps++;
       last=[walker.x,walker.z];
     }
     paths[name]={connected,nearest,peak,jumps,damage:P.maxHp-P.hp,last};
   }
   return {models,original,removed,restored,paths};
 });
 save('petrochem',result);console.log(JSON.stringify(result));
 if(!result.models||Object.values(result.paths).some(k=>!k.connected||k.nearest>2.5||k.jumps||!k.damage))process.exitCode=1;
};

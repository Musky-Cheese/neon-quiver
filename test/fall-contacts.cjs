// Broader contact sweep. Case 32 sends a blast toward the plaza barrier.
// Cover different strides, physical scales, inclinations and shoulder widths.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const log=await page.evaluate(()=>{
   const n=NQ,g=n.GAME,out=[],orig=Math.random;let seed=978;
   Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
   n.play();n.navUpdate(0,30);n.OBJ.armed=false;
   try{
    for(const type of ['runner','walker','brute','climber','spitter','screamer'])for(let i=0;i<36;i++){
     resetScene([0,30,0,-.13]);
     Object.assign(g,{wave:4,bannerT:0,toSpawn:1,spawnT:1e5,intermission:false});
     const z=n.spawnZombie(type,0,24.85,4);
     Object.assign(z,{lane:0,flank:0,los:true,losT:3});
     const hz=[30,60,90,120][i%4];
     for(let j=0;j<9+i%21;j++)n.step(1/60);
     const angle=(i*1.719)%6.283;
     const part=['legs','head','body'][i%3],dir=[Math.sin(angle),0,Math.cos(angle)];
     const blast=i>=29;
     if(blast)n.killTest(z,part,dir,z.b,1,true);
     else n.dmgTest(z,5000,part,part==='head'?z.head:part==='legs'?z.knL:z.b,dir);
     const rig=z.rig,B=rig.B;
     const row={type,i,hz,angle,part,blast,scale:z.scale,back:z.fallBack,pinned:!!z.wallPin,name:rig.key};
     let previous=null;
     row.peak=0;
     // A correction can clear the floor and still project the foot to
     // the opposite side of the hip in one frame. Measure both legs in
     // world space, including the actor's slide and any blast impulse.
     const joints=[B.kneeL,B.kneeR,B.ankleL,B.ankleR];
     for(let j=0;j<2*hz;j++){
       n.step(1/hz);
       const now=joints.map(b=>b.matrixWorld.elements.slice(12,15));
       if(previous)for(let k=0;k<now.length;k++){
         const [x,y,p]=now[k],a=previous[k];
         row.peak=Math.max(row.peak,Math.hypot(x-a[0],y-a[1],p-a[2])*hz/z.scale);
       }
       previous=now;
       if(j+1===hz*2)row.end={};
       const note=(k,h)=>{
         const v=(h-z.floor)/z.scale;if(!Number.isFinite(v))throw Error(type+' '+k);
         if(row[k]===undefined||v<row[k]){row[k]=v;row[k+'T']=z.dieT}
         if(row.end){const r=row.end;r[k]=Math.min(r[k]??10,v);r[k+'hi']=Math.max(r[k+'hi']??-10,v)}
       };
       note('head',z.head[1]);note('chest',z.b[1]);note('hip',z.a[1]);
       for(const k of ['L','R']){
         const e=B['ankle'+k].matrixWorld.elements,s=rig.shoes[k],w=B['grip'+k]?.matrixWorld.elements;
         note('sole',e[13]-s.depth*e[5]+Math.min(s.toe*e[9],-s.heel*e[9]));
         if(w)note('hand',w[13]-Math.max(0,.076*w[5]));
         note('knee',z['kn'+k][1]);note('elbow',B['elbow'+k].matrixWorld.elements[13]);
       }
     }
     row.root=[z.x,z.y,z.z];row.theta=[z.yaw,z.pitch,z.roll,z.rag?.pitch];row.touch=z.contactAt;row.settled=z.settled;out.push(row);
    }
   }finally{Math.random=orig}
   return out;
 });
 save('land-multi',log);
 assert.equal(log.length,216);
 for(const row of log){
   const s=JSON.stringify(row);
   assert.ok(row.settled&&!row.pinned&&row.touch>.19&&row.touch<1.36,s);
   assert.ok(row.head>.039&&row.chest>.039&&row.hip>.045,s);
   assert.ok(row.sole>-.016&&row.hand>-.008&&row.knee>.043&&row.elbow>.024,s);
   assert.ok(row.peak<14,s);
   assert.ok(row.end.head<.35&&row.end.chest<.35&&row.end.hip<.31,s);
   assert.ok(row.end.handhi<.123&&row.end.solehi<.084,s);
 }
 console.log(log.length,log.filter(x=>x.settled).length,'self-supported',log.filter(x=>x.pinned).length,'pinned');
};

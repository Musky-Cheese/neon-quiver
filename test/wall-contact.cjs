// node test/rebirth.cjs ../wall-contact webgpu test test/wall-contact.cjs
// Run at bodies backed against walls. Include oblique approaches,
// overlapping solids and a crawler from the Metro.
const assert=require('node:assert/strict');

module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME,i=n.INPUT,keys=i.keys,button=i.mouseDown,random=Math.random;
    const lanes=[
      // Obstacle, contact position, incoming direction, appearance seed.
      ['barrier',6,30.77,0,-1,44],
      ['corner',-5.9578881,25.37,.7526444,-.6584272,2002585],
      ['station',-91.4688787,-135.58,-.9174112,-.3979405,4820187],
      ['yard',31.58,-122.830227,.9962446,.0865831,911558],
      ['docks',173.0145575,-14.187,.662129,.7493899,5744778],
      ['platform',-25.8989104,-189.115,-.3533838,-.9354784,8430229],
      ['tank',173.542431,79.4425465,.8023962,.5967917,3795844],
      ['garden',27.1968338,240.212035,-.7929149,.6093324,9484611],
      ['rail',-86.9996542,97.872868,-.9793566,-.20214,8344253],
      ['post',227.44,-17.2086423,.6139328,-.7893583,2414867]
    ];
    const rows=[],bad=[];
    try{
      n.noLoop(true);n.play();n.DREAD.on=false;
      for(const hz of [24,60,144])for(const [name,x,w,dx,dz,id] of lanes){
        for(const kind of ['runner','brute','walker'])for(const frozen of [false,true]){
          n.clear();
          const yaw=Math.atan2(-dx,-dz);
          Object.assign(g,{wave:3,time:20,playT:0,intermission:true,interT:1e5,toSpawn:0,
            state:'playing',bannerT:0,breach:null});
          n.pose({x:x-2.72*dx,z:w-2.72*dz,y:0,yaw,pitch:0,eyeH:1.62,slide:0,grounded:true,
            hp:100,dead:false,stam:p.stamMax,winded:false,stamT:0,captor:null,vx:0,vy:0,vz:0,lastHurt:-99});
          n.navUpdate(p.x,p.z);
          let seed=id;
          Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
          const z=n.spawnZombie(kind,x-.12*dx,w-.12*dz,3);
          Object.assign(z,{yaw,flank:0,lane:0,los:true,losT:0,side:1,sleep:0});
          z.hunt.style='press';
          if(frozen){z.chill=4;z.chillK=0}
          i.mouseDown=false;i.keys={KeyW:true,ShiftLeft:true};
          let gap=5,peak=0,jump=0,step=0,last,approach=0;
          for(let t=0;t<1.16*hz;t++){
            const a=z.x,b=z.z,u=p.x,v=p.z;
            n.step(1/hz);
            gap=Math.min(gap,Math.hypot(z.x-p.x,z.z-p.z));
            peak=Math.max(peak,Math.hypot(z.x-a,z.z-b));
            if(last)jump=Math.max(jump,Math.hypot(...z.head.map((q,k)=>q-last[k])));
            last=z.head.slice();
            step=Math.max(step,Math.hypot(p.x-u,p.z-v));
            approach+=(p.x-u)*dx+(p.z-v)*dz;
          }
          const row={name,kind,hz,frozen,crawl:z.crawl,peak,gap,step,jump,approach,hp:p.hp};
          rows.push(row);
          if(!(gap>.50&&peak*hz<12&&jump*hz<14.4&&step*hz<10.62&&approach>1.29&&
               Math.abs(yaw-p.yaw)<.0001&&(!frozen||p.hp===100)))bad.push(row);
        }
      }
      return {rows,bad};
    }finally{
      Math.random=random;i.keys=keys;i.mouseDown=button;
      n.play();resetScene([0,14,0,.02]);
    }
  });
  save('wall-contact',result);
  assert.deepEqual(result.bad,[]);
  assert.equal(result.rows.length,180);
  assert.ok(result.rows.some(q=>q.crawl));
  console.log('Pressure',result.rows.length,'moving and frozen close contacts');
};

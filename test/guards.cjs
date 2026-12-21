// Measure the fitted pads against the gloved surface in bind space,
// then follow the same triangles through a full two-handed attack.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,T=n.THREE,geo=n.MZ.brute.close;
    const {position,color,skinIndex,uv}=geo.attributes;
    const idx=geo.index.array,triangles=[],pads=[],tags=new Set();
    const rnd=Math.random,input=n.INPUT.keys,mouse=n.INPUT.mouseDown;
    const point=i=>new T.Vector3().fromBufferAttribute(position,i);
    const onGlove=k=>k>7.125&&k<7.5;
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2],t=color.getW(a);
      if(!onGlove(t))continue;
      if(color.getW(b)!==t||color.getW(c)!==t)throw Error('mixed palm materials');
      if(t<7.224)triangles.push({a,b,c,arm:skinIndex.getX(a),shape:new T.Triangle(point(a),point(b),point(c))});
      else tags.add(t);
    }
    const closest=new T.Vector3(),posed=new T.Vector3(),target=new T.Vector3();
    let bind=0;
    for(let i=0;i<position.count;i++){
      if(!tags.has(color.getW(i)))continue;
      for(const v of [uv.getX(i),uv.getY(i)])if(v<0||v>1)throw Error('panel UV');
      // One in five vertices, including the turned edges of the guard.
      if(i%5)continue;
      const sample=point(i);
      let gap=Infinity,owner;
      for(const tri of triangles){
        if(tri.arm!==skinIndex.getX(i))continue;
        tri.shape.closestPointToPoint(sample,closest);
        const d=sample.distanceToSquared(closest);
        if(d<gap){gap=d;owner=tri}
      }
      const {a,b,c,shape}=owner;
      shape.closestPointToPoint(sample,closest);
      const weights=shape.getBarycoord(closest,new T.Vector3());
      if(!weights)throw Error('zero area supporting triangle');
      pads.push({i,a,b,c,weights});
      bind=Math.max(bind,Math.sqrt(gap));
    }
    let seed=274279,frames=[],first=-1;
    try{
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      n.INPUT.keys={};n.INPUT.mouseDown=false;
      n.noLoop(true);n.play();n.clear();n.DREAD.on=false;
      Object.assign(n.GAME,{time:11,playT:8,wave:4,toSpawn:1,spawnT:1e5,intermission:false,clearedShown:true});
      n.pose({x:0,y:0,z:30,yaw:0,pitch:0,grounded:true,vx:0,vy:0,vz:0,captor:null,hp:100});
      n.navUpdate(0,30);n.OBJ.armed=false;
      const z=n.spawnZombie('brute',0,23,5);
      Object.assign(z,{outfit:'brute',yaw:0,los:true,losT:12,side:-1,lane:0,flank:0,
        scale:1.39,speed:1.72,seed:.334,atkN:0,atkCd:0});
      for(let i=0;i<360;i++){
        n.step(1/60);
        if(z.moveName==='maul'&&first<0)first=i;
        if(first<0)continue;
        if(!z.moveName)break;
        if((i-first)%3)continue;
        const m=z.rig.mesh;
        const world=k=>{
          posed.fromBufferAttribute(position,k);
          return m.applyBoneTransform(k,posed).applyMatrix4(m.matrixWorld);
        };
        let max=0;
        for(const {i:k,a,b,c,weights:w} of pads){
          target.copy(world(a)).multiplyScalar(w.x);
          target.addScaledVector(world(b),w.y);
          target.addScaledVector(world(c),w.z);
          max=Math.max(max,target.distanceTo(world(k)));
        }
        frames.push({u:z.atkT,max,hit:z.hitDone});
      }
      return {tags:[...tags],backing:triangles.length,pads:pads.length,bind,frames};
    }finally{
      Math.random=rnd;n.INPUT.keys=input;n.INPUT.mouseDown=mouse;n.play();resetScene([0,14,0,.02]);
    }
  });
  save('guards',data);
  const peak=Math.max(...data.frames.map(f=>f.max));
  console.log('Knuckle guards',data.backing,'triangles',data.pads,'samples',data.bind,peak);
  assert.equal(data.tags.length,4);
  assert(data.backing>1200&&data.pads>550);
  assert(data.frames.length>22&&data.frames.some(f=>f.hit));
  assert(data.bind<.007&&peak<.013);
};

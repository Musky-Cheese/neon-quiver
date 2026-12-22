// Compare actual half-float world light to rays against the CPU-skinned
// triangles. Include the brim after a pooled rig crosses the plaza.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(async()=>{
    const n=NQ,T=n.THREE,a=n.RIG_LIGHT,R=n.renderer,P=n.PLAYER,G=n.GAME;
    n.noLoop(true);n.play();n.clear();n.DREAD.on=false;n.DBG.noVM=true;
    const ray=new T.Raycaster(),uv=new T.Vector2(),v=new T.Vector3(),rows=[];
    const dir=new T.Vector3(),from=new T.Vector3(),shadow=new T.MeshBasicMaterial({side:T.DoubleSide});
    function place(yaw,z,pitch){
      n.clear();
      Object.assign(G,{time:21,playT:0,wave:3,toSpawn:0,intermission:true,interT:500,bannerT:0});
      Object.assign(n.WX,{forced:'rain',wet:1,precip:.7,cover:0,snow:0});
      n.pose({x:0,z,yaw,pitch,y:0,eyeH:1.62,vmIn:1,vx:0,vy:0,vz:0,grounded:true,fov:51});
      n.navUpdate(0,z);n.bow('ready',0,0);n.INPUT.mouseDown=false;
    }
    const enemy=(type,across,d)=>{
      const x=P.x-Math.sin(P.yaw)*d+Math.cos(P.yaw)*across,z=P.z-Math.cos(P.yaw)*d-Math.sin(P.yaw)*across;
      return Object.assign(n.spawnZombie(type,x,z,1),{x,z,yaw:P.yaw,speed:0,scale:type==='brute'?1.48:1,
        idleClip:'idle',phase:1.1,breath:1,twT:5,seed:.441,flank:0,lane:0,los:true,losT:100,atkCd:100});
    };
    let reused=false,prev=null;
    for(const [name,type,yaw,z,d] of [['front','brute',0,25,2.7],['back','brute',Math.PI,19,2.82],['side','runner',-2.09,21,2.21]]){
      place(yaw,z,type==='brute'?.208:.052);
      const actor=enemy(type,0,d);
      n.run(26);P.fov=46;
      for(let i=0;i<5;i++)n.renderOnce();
      const rig=actor.rig,m=rig.mesh,u=rig.u;
      if(m===prev)reused=true;
      prev=m;
      if(a.active!==1||!rig.casters||a.world.children.length||u.uCastInfo.value.x<.99)throw Error('Missing close light '+name);
      for(const proxy of rig.casters)
        if(proxy.geometry!==m.geometry||proxy.skeleton!==m.skeleton||!proxy.bindMatrixInverse.equals(m.bindMatrixInverse)
          ||proxy.material.positionNode!==m.material.positionNode)throw Error('Stale cast '+name);
      const A=u.uCastA.value,B=u.uCastB.value,sun=A.clone(),local=B.clone();
      const world=n.GPOST.world,rt=world.renderTarget,{width:w,height:h}=rt;
      const sample=async(sky,lamp)=>{
        A.copy(sun);B.copy(local);
        if(!sky)A.elements[12]+=5;
        if(!lamp)B.elements[12]+=5;
        world.updateBefore({renderer:R});
        const data=await R.readRenderTargetPixelsAsync(rt,0,0,w,h);
        if(!(data instanceof Uint16Array)||data.length!==4*w*h)throw Error('Expected RGBA16F');
        return data;
      };
      const off=await sample(false,false),bright=await sample(true,false),spot=await sample(false,true);
      const full=await sample(true,true);
      const g=m.geometry,geo=new T.BufferGeometry(),part=g.attributes.part;
      const pos=new Float32Array(3*g.attributes.position.count);
      for(let i=0;i<pos.length/3;i++){
        m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).toArray(pos,i*3);
      }
      geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(g.index);
      const skin=new T.Mesh(geo,shadow);
      const sets=[0,1].map(()=>({visible:0,blocked:0,shaded:0,lit:0,shadow:0,pass:0,brim:0,lift:0}));
      const half=T.DataUtils.fromHalfFloat;
      let without=null;
      if(type==='brute'){
        // Drop the brim through the same hidden-part bit used by a strike.
        // Keep the rest of the actor, the pose and the world lights fixed.
        actor.helmetGone=true;n.renderOnce();
        if(!u.uHide.value[8])throw Error('Brim still attached');
        without=await sample(true,true);
      }
      const step=Math.max(5,Math.round(h/40));
      const points=[];
      for(let y=step;y<h*.93;y+=step)for(let x=Math.floor(w*.33);x<w*.67;x+=step)points.push([x,y]);
      if(without){
        // Concentrate extra rays around the narrow opening under the lip.
        const eye=v.fromArray(actor.head).project(n.camera);
        const cx=Math.floor((.5+.5*eye.x)*w),cy=Math.floor((.5-.5*eye.y)*h);
        const fine=Math.max(3,Math.round(h/160));
        for(let y=cy-9*fine;y<=cy+9*fine;y+=fine)for(let x=cx-9*fine;x<=cx+9*fine;x+=fine){
          if(x>=0&&y>=0&&x<w&&y<h)points.push([x,y]);
        }
      }
      for(const [x,y] of points){
        uv.set(2*(x+.5)/w-1,1-2*(y+.5)/h);
        ray.setFromCamera(uv,n.camera);ray.near=.08;ray.far=7;
        const [p]=ray.intersectObject(skin,false);
        if(!p)continue;
        const j=4*(x+w*(n.backend()==='webgpu'?y:h-1-y));
        const L=buf=>.299*half(buf[j])+.587*half(buf[j+1])+.114*half(buf[j+2]);
        const base=L(off),normal=p.face.normal;
        if(!(base>.003)||normal.dot(ray.ray.direction)>-.11)continue;
        for(let i=0;i<2;i++){
          dir.copy(i?u.uCastDir.value:a.sun.value);
          if(normal.dot(dir)<.26)continue;
          const s=sets[i],change=1-L(i?spot:bright)/base;
          from.copy(p.point).addScaledVector(normal,.0039);
          ray.set(from,dir);ray.near=.001;ray.far=4.4;
          const hits=ray.intersectObject(skin,false);
          if(hits.length){
            s.blocked++;s.shaded+=change;
            if(change>.013)s.shadow++;
            if(without&&part.getX(p.face.a)!==8&&hits.every(h=>part.getX(h.face.a)===8)){
              s.brim++;s.lift+=L(without)/Math.max(.001,L(full))-1;
            }
          }else{
            s.visible++;s.lit+=change;
            if(change<.013)s.pass++;
          }
        }
      }
      const rr=x=>+x.toFixed(4);
      rows.push({name,key:u.uCastDir.value.toArray().map(rr),info:u.uCastInfo.value.toArray().map(rr),
        sets:sets.map(s=>({...s,shaded:rr(s.shaded),lit:rr(s.lit),lift:rr(s.lift)}))});
      geo.dispose();
    }
    shadow.dispose();
    place(0,21,.084);
    const crew=[enemy('runner',-1.5,4),enemy('walker',.2,3.57),enemy('brute',1.84,4.4),enemy('walker',-.52,6.02),enemy('runner',0,16)];
    n.run(3);P.fov=72;
    const before=a.casts;
    n.renderOnce();
    const crowd=crew.map(z=>z.rig.u.uCastInfo.value.toArray()),calls=a.casts-before;
    n.clear();n.run(2);n.renderOnce();
    const empty=a.active;
    n.DBG.noVM=false;
    return {rows,crowd,calls,empty,reused};
  });
  save('rig-light',result);
  assert.ok(result.reused,'No rig reuse');
  assert.equal(result.empty,0);
  assert.equal(result.calls,6);
  const ids=result.crowd.filter(c=>c[0]>.5).map(c=>c[3]).sort();
  assert.deepEqual(ids,[0,1,2]);
  assert.equal(result.crowd.at(-1)[0],0,'Distant rig should release its tile');
  let brim=0,lift=0;
  for(let i=0;i<2;i++){
    const sum=k=>result.rows.reduce((s,r)=>s+r.sets[i][k],0);
    const blocked=sum('blocked'),visible=sum('visible');
    const dark=sum('shaded')/blocked,light=sum('lit')/visible;
    assert.ok(blocked>=25&&visible>65,'Insufficient coverage');
    assert.ok(dark>.056&&light<.044&&dark>light*4&&sum('shadow')>.832*blocked,'Cast registration '+i);
    brim+=sum('brim');lift+=sum('lift');
  }
  assert.ok(brim>1&&lift/brim>.05,'Lost helmet did not lift shadow');
};

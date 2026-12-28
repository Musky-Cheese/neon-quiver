// Track the rendered clamp against the skinned triangle through movement,
// LOD changes, recoil and a fall. The target, quiver and starting segment
// are staged. The impact uses a standard shaft and the normal game clock.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME,rand=Math.random;
    const T=n.THREE,vertex=new T.Vector3(),at=new T.Vector3(),rows=[],frames=[];
    const mouse=n.INPUT.mouseDown,keys=n.INPUT.keys;
    n.noLoop(true);n.play();n.DREAD.on=false;n.INPUT.mouseDown=false;n.INPUT.keys={};
    const dist=(a,b)=>Math.hypot(...a.map((d,i)=>d-b[i]));
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    try{
      for(const [name,part,off] of [
        ['walker','head',.88],['walker_dock','body',-.78],['walker_vendor','legs',-.43],
        ['runner','head',-.4],['runner','legs',.34],['climber','body',0],
        ['brute','body',.22],['brute','head',0],['alpha','body',-.34],
        ['spitter','head',.51],['screamer','body',0],['boss','body',-.3]
      ]){
        let seed=5963;
        Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
        resetScene([0,30,0,-.07]);
        Object.assign(g,{wave:3,bannerT:0,toSpawn:1,spawnT:1e5,intermission:false});
        const kind=name==='alpha'?'walker':name.split('_')[0];
        const z=n.spawnZombie(kind,0,24,4);
        Object.assign(z,{mzAlpha:name==='alpha',outfit:name,scale:name==='boss'?1.85:kind==='brute'?1.55:1,
          hp:720,maxHp:720,speed:0,yaw:0,los:true,losT:99,lane:0,flank:0,seed:.41});
        if(kind==='boss')Object.assign(z,{y:0,state:'walk'});
        for(let i=0;i<9;i++)n.step(1/60);
        n.renderOnce();
        const blend=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f);
        const aim=part==='head'?z.head.slice():part==='body'?blend(z.a,z.b,.42):blend(z.knL,z.ftL,.43);
        aim[0]+=off*z.scale*(part==='head'?.19:part==='body'?.24:.085);
        p.ammo[0]=20;
        n.fire(0,1);
        const a=n.PROJ.at(-1);
        Object.assign(a,{x:aim[0],y:aim[1],z:aim[2]+.72*z.scale,vx:0,vy:0,vz:-104});
        n.step(1/60);
        const w=z.stuck[0],s=w?.surface,m=z.rig.mesh;
        const row={name,part,off,hit:a.hits.includes(z),rig:z.rig.mz?.name,actual:w?.part,
          bary:s?.bary,hold:w?.hold?.length,embed:w?.embed,material:w?.medium,levels:[]};
        rows.push(row);
        if(!s)continue;
        let prev,dlast;
        const sample=f=>{
          n.renderOnce();
          const lod=['film','close','mid','geo','far','remote'].find(k=>z.rig.mz[k]===m.geometry);
          if(!row.levels.includes(lod))row.levels.push(lod);
          at.set(0,0,0);
          for(let j=0;j<3;j++){
            const v=m.getVertexPosition(s.points[j],vertex).applyMatrix4(m.matrixWorld);
            at.addScaledVector(v,s.bary[j]);
          }
          const mark=at.toArray();
          let gap=1e3,shaft,index;
          for(let j=0;j<n.WORLD_ITEMS.n;j++){
            const im=n.WORLD_ITEMS.a[j].m;
            const axis=[im[4],im[5],im[6]],L=Math.hypot(...axis);
            if(Math.abs(L-.78)>.0001)continue;
            const dir=axis.map(x=>x/L),tip=dir.map((x,i)=>im[12+i]+x*(L*.5-w.embed));
            const d=dist(mark,tip);
            if(d<gap){
              gap=d;index=j;
              shaft={dir,tail:dir.map((x,i)=>im[12+i]-x*L*.5),tip};
            }
          }
          const moved=prev&&dist(prev,mark),angle=dlast&&shaft?Math.acos(Math.max(-1,Math.min(1,dot(dlast,shaft.dir)))):null;
          let bottom=Infinity,rod=Infinity,points=0;
          if(shaft){
            for(const j of [index,index+1]){
              const e=n.WORLD_ITEMS.a[j];
              if(e?.m!==n.WORLD_ITEMS.a[index].m)continue;
              const m=e.m,P=e.mesh.attributes.position;
              for(let i=0;i<P.count;i++){
                const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
                const flex=Math.max(0,m[15]-y)**2;
                const h=m[13]+x*m[1]+y*m[5]+z*m[9]+m[7]*flex;
                bottom=Math.min(bottom,h);
                if(y<.5-w.embed/.78)rod=Math.min(rod,h);
                points++;
              }
            }
          }
          const [tx,,tz]=shaft?.tail||mark,face=n.contactSurface(tx,.04,tz,[0,-1,0],.052);
          const tile=face?.ny>.8?Math.max(0,face.y):0;
          frames.push({name,part,f,lod,gap,bottom,rod,tile,points,tail:shaft?.tail,mark,moved,angle});
          prev=mark;dlast=shaft?.dir;
        };
        sample(0);z.speed=1.43;
        for(let f=1;f<=143;f++){
          if(f===17)n.pose({z:41});
          if(f===23)n.pose({z:30});
          if(f===35)n.killTest(z,'body',[0,0,-1],z.b.slice(),1,false);
          n.step(1/60);
          if([1,3,5,8,16,17,22,23,26,34,36,42,54,69,85,108,143].includes(f))sample(f);
        }
      }
    }finally{Math.random=rand;n.INPUT.mouseDown=mouse;n.INPUT.keys=keys;n.play();resetScene([0,14,0,.02])}
    return {api:n.backend(),rows,frames};
  });
  save('pin',data);
  assert.equal(data.rows.length,12);
  assert.equal(data.frames.length,216);
  assert.ok(data.rows.filter(r=>r.levels.length>=2).length>=8);
  assert.ok(data.rows.some(r=>r.hold>=3));
  for(const r of data.rows){
    const note=JSON.stringify(r);
    assert.ok(r.hit&&r.rig===r.name&&r.hold>=1,note);
    assert.ok(r.part==='legs'?r.actual==='kneeL':r.part===r.actual,note);
    assert.ok(r.bary.every(v=>v>=-1e-6&&v<=1.000001),note);
    assert.ok(Math.abs(r.bary.reduce((a,b)=>a+b)-1)<1e-6,note);
    assert.ok(r.embed>=.021&&r.embed<=.181,note);
    if(r.material==='plate')assert.ok(r.embed<.04,note);
    if(r.name==='climber')assert.ok(r.embed>.17,note);
    if(r.name==='walker')assert.ok(r.embed<.03,note);
  }
  for(const s of data.frames){
    const note=JSON.stringify(s);
    assert.ok(s.gap<1e-4&&s.points>=620,note);
    assert.ok(s.bottom>=s.tile-1e-4&&s.rod>=s.tile-1e-4,note);
  }
  console.log(data.api,data.frames.length,'poses, max gap (µm)',1e6*Math.max(...data.frames.map(t=>t.gap)),
    'minimum shaft clearance (mm)',1e3*Math.min(...data.frames.map(t=>t.bottom-t.tile)));
};

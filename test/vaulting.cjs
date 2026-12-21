// node test/rebirth.cjs ../vaulting webgpu test test/vaulting.cjs
// Check contact against the real skinned body, independently of the IK targets.
const assert=require('node:assert/strict');

module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,g=n.GAME,input=n.INPUT,p=n.PLAYER,T=n.THREE;
    const oldKeys=input.keys,oldMouse=input.mouseDown,rng=Math.random;
    const rows=[],events=[],bad=[];
    const check=(ok,reason,e)=>{if(!ok)bad.push({reason,...e})};
    // Target, initial distance, heading, seed and speed. Keep the initial
    // body size constant across renderers and vary it in the traffic tests.
    const sites=[
      ['plaza',6,33.22,9,0,1,44,5.34],
      ['nexus',-105.25,108,9,0,1,48,5.9],
      ['shop',-12.9,95,9.32,-1,0,3010535,5.73],
      ['reverse',5.75,26.88,10,0,-1,96,5.49],
      ['wide',225.6,94,9.32,1,0,9014771,5.88],
      ['ticket',6,33.22,9,0,1,44,2.23,'walker'],
      ['vendor',-5.5,28.35,10,0,1,44,2.17,'walker_vendor'],
      ['dock',17,51.81,9,0,1,151,2.42,'walker_dock'],
      ['heavy',6,33.22,9,0,1,44,1.87,'brute']
    ];
    function reset(site){
      const [name,x,w,d,dx,dz,id,speed,outfit='runner']=site,yaw=Math.atan2(dx,dz);
      n.clear();input.mouseDown=false;input.keys={};
      Object.assign(g,{time:20,playT:0,wave:3,intermission:true,bannerT:0,interT:1e5,
        state:'playing',toSpawn:0,breach:null});
      n.pose({x,y:0,z:w,eyeH:1.62,yaw,captor:null,hp:100,dead:false,lastHurt:-99,
        vx:0,vy:0,vz:0,grounded:true,slide:0});
      n.navUpdate(x,w);
      let seed=id;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      const z=n.spawnZombie(outfit.split('_')[0],x-dx*d,w-dz*d,3);
      Object.assign(z,{yaw,outfit,scale:outfit==='brute'?1.44:1,speed,flank:0,lane:0,los:true,losT:0,side:1,sleep:0});
      z.hunt.style=name==='plaza'||name==='wide'||name==='reverse'?'coil':'cut';
      z.hunt.range=10;z.hunt.hold=.65;
      if(outfit!=='runner')Object.assign(z.hunt,{style:'press',range:7,hold:1.14});
      return z;
    }
    const point=new T.Vector3();
    const samples=new Map();
    function probe(r,box,side,scale){
      const mesh=r.mesh,g=mesh.geometry,att=g.attributes.position;
      let profile=samples.get(att);
      if(!profile){
        const {skinIndex:id,skinWeight:weights}=g.attributes;
        const bones=mesh.skeleton.bones;
        const parts=bones.map(b=>{
          for(const k of ['L','R'])if(r.B['grip'+k]===b||r.B['wrist'+k]===b||r.B['finger'+k]===b)return k;
          return null;
        });
        profile=[];
        for(const i of new Set(g.index.array)){
          let heavy=0;
          for(let j=1;j<4;j++)if(weights.getComponent(i,j)>weights.getComponent(i,heavy))heavy=j;
          profile.push([i,parts[id.getComponent(i,heavy)]]);
        }
        samples.set(att,profile);
      }
      let pen=0,palm=Infinity;
      // One fingertip can meet a height threshold on its own.
      // Also measure the footprint of the supported skin.
      let l=Infinity,u=-Infinity,f=Infinity,b=-Infinity;
      for(const [i,k] of profile){
        point.fromBufferAttribute(att,i);
        mesh.applyBoneTransform(i,point);
        point.applyMatrix4(mesh.matrixWorld);
        const wall=Math.min(point.x-box.x0,box.x1-point.x,point.z-box.z0,box.z1-point.z);
        if(wall<0)continue;
        pen=Math.max(pen,Math.min(wall,box.y1-point.y));
        if(k===side){
          const gap=(point.y-box.y1)/scale;
          palm=Math.min(palm,gap);
          if(gap<.011){
            l=Math.min(l,point.x);u=Math.max(u,point.x);
            f=Math.min(f,point.z);b=Math.max(b,point.z);
          }
        }
      }
      return {pen,palm,span:Math.max(0,Math.min(u-l,b-f)/scale)};
    }
    try{
      n.noLoop(true);n.play();n.DREAD.on=false;
      for(const rate of [24,60,144])for(const site of sites){
        const z=reset(site),dt=1/rate;
        let at=0,end=0,fast=false,first=0,pen=0,high=0,low=Infinity,count=0,hand=null;
        let prev=null,slip=0,box=null,slow=100,dip=0,exitSpeed=0,span=1;
        for(let tick=1;tick<rate*7;tick++){
          const before=z.vault;
          n.step(dt);
          const v=z.vault;
          if(before&&!v&&!end){end=tick;exitSpeed=z.sp}
          if(z.moveName&&!first)first=tick;
          if(!v){if(first||end&&tick-end>rate*2)break;continue}
          if(!at){
            at=tick;fast=!!v.fast;hand=v.hand===1?'R':'L';
            box=n.WORLD.boxes.find(b=>b.y1===v.top&&v.x>=b.x0&&v.x<=b.x1&&v.z>=b.z0&&v.z<=b.z1);
          }
          check(box&&p.hp===100&&!first&&Number.isFinite(z.head[1]),'attack during crossing or unstable pose',{at,tick});
          if(!box)break;
          const r=z.rig;
          const m=probe(r,box,hand,z.scale);
          pen=Math.max(pen,m.pen);
          slow=Math.min(slow,z.mv);
          const travel=v.t*v.travel-v.lip;
          const supported=fast?travel>=-.331&&travel<-.034:v.t>.245&&v.t<.4;
          if(supported){
            const here=new T.Vector3().setFromMatrixPosition(r.B['wrist'+hand].matrixWorld);
            if(prev)slip=Math.max(slip,here.distanceTo(prev));
            prev=here;high=Math.max(high,m.palm);low=Math.min(low,m.palm);count++;
            span=Math.min(span,m.span);
          }
          if(fast&&v.t>.44&&v.t<.52)dip=Math.max(dip,r.B.pelvis.matrixWorld.elements[13]-v.top);
        }
        const row={site:site[0],model:z.rig?.mz?.name,span,rate,at,end,first,fast,pen,high,low,slip,slow,exitSpeed,hand,count,dip};
        rows.push(row);
        check(at&&end&&fast===(!site[8]&&site[0]!=='wide'),'choose a safe traversal',row);
        check(row.model===(site[8]||'runner'),'exercise each fit',row);
        check(span>.069,'broad support across the hand',row);
        check(count&&high<.018&&low>=-.005&&slip<.017,'stable palm',row);
        check(pen<.015,'surface clearance',row);
        if(fast){
          check(slow>2.6&&exitSpeed>2.6&&dip>.45,'carry momentum and clear the lip',row);
          check(first&&first-end>=.25*rate,'recovery before pursuit',row);
        }
      }

      // The landing is occupied before take-off, or the archer steps
      // into it in midair. Never push the player through the barricade.
      for(const action of ['occupied','close','leg','shock','freeze']){
        const z=reset(sites[0]);
        if(action==='occupied'){
          const blocker=n.spawnZombie('walker',6,31.66,3);
          blocker.stun=12;
        }
        let start=0,fast=false,occurred=false,side=0,near=Infinity,end=0;
        for(let t=1;t<=180;t++){
          const v=z.vault;
          if(v){
            if(!start){start=t;fast=!!v.fast}
            if(v.exit)side=v.exit;
            if(!occurred&&v.t>=(action==='close'?.04:.43)){
              occurred=true;
              if(action==='close')input.keys.KeyW=true;
              if(action==='leg')n.dmgTest(z,1,'legs',z.knL,[0,0,-1]);
              if(action==='shock')z.stun=1;
              if(action==='freeze'){z.chill=1;z.chillK=0}
            }
          }
          n.step(1/60);
          if(start)near=Math.min(near,Math.hypot(z.x-p.x,z.z-p.z));
          if(start&&!z.vault){end=t;break}
        }
        const row={action,start,fast,end,side,near,hp:p.hp};
        events.push(row);
        if(action==='occupied')check(!fast,'occupied exit',row);
        else if(action==='close')check(fast&&side&&near>.68&&p.hp===100,'exit clearance',row);
        else check(fast&&occurred&&end-start<26&&!z.moveName&&p.hp===100,'interruptible',row);
      }
      // Check with live shafts, independently of the traversal ray.
      // A standing target can be hit through the middle in either
      // direction. Both terminals and the overhead panels stop a shot.
      const shots=[];
      for(const dir of [1,-1]){
        for(const [label,x,h,stop] of [
          ['clear',-104,1.48,0],['lip',-104,.834,dir>0?103.52:104.48],
          ['west',-107.45,1.39,dir>0?103.964:104.032],
          ['east',-100.55,1.39,dir>0?103.964:104.032],
          ['queue',-108.927,2.646,dir>0?103.889:104.078],
          ['overhead',-104,4.166,dir>0?103.11:103.394]
        ]){
          n.clear();input.keys={};input.mouseDown=false;
          n.pose({x,z:104-dir*5,y:0,eyeH:1.62,grounded:true,dead:false,vx:0,vy:0,vz:0});
          n.shootAt(x,h+.128,label==='overhead'?103.22:104);
          const a=n.PROJ[0];
          n.run(4);
          const hit=a.z+.05*a.dir[2],row={label,dir,hit,stuck:a.stuck,embed:a.embed};
          shots.push(row);
          check(stop?a.stuck&&a.embed===.031&&Math.abs(hit-stop)<.003:
            !a.stuck&&dir*(a.z-104)>1,'admissions collision',row);
        }
      }
      return {rows,bad,events,shots};
    }finally{
      Math.random=rng;input.keys=oldKeys;input.mouseDown=oldMouse;
      n.play();resetScene([0,14,0,.02]);
    }
  });
  save('vaulting',result);
  assert.deepEqual(result.bad,[]);
  assert.equal(result.rows.length,27);
  assert.equal(result.shots.length,12);
  console.log('Vaulting',result.rows.length,'approaches and',result.events.length,'interruptions or obstructions');
};

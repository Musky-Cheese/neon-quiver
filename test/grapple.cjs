// Q=2 node test/rebirth.cjs ../grapple webgpu test test/grapple.cjs
// A grab that becomes a bite, what a hit does to the player's body and view,
// and the mark a Screamer leaves on the pack. Stepped on the real clock
// without rendering, except where the eye uniforms are read back.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME,b=n.BOW,i=n.INPUT,kick=n.CAM_KICK,rule=n.BITE;
    const random=Math.random,keys=i.keys,mouse=i.mouseDown,choice=n.SETTINGS.difficulty;
    const rows=[],bad=[],check=(ok,caseId,name,info)=>{if(!ok)bad.push({caseId,name,info})};
    const headByMesh=new Map(),vertex=new n.THREE.Vector3();
    const stand={x:0,z:30,y:0,pitch:-.09,yaw:0,grounded:true,vmIn:1,hp:100,lastHurt:-99,
      captor:null,dead:false,vy:0,vx:0,vz:0,eyeH:1.62,crouch:0,drawTime:1,kx:0,kz:0,gore:0};
    function stage(difficulty='standard'){
      let seed=274279;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      n.SETTINGS.difficulty=difficulty;
      i.keys={};i.dx=i.dy=0;i.mouseDown=false;
      n.play();n.clear();n.DREAD.on=false;
      Object.assign(g,{time:11,playT:8,wave:4,toSpawn:1,spawnT:1e5,intermission:false,clearedShown:true});
      Object.assign(b,{recurve:false,impact:null});
      n.pose(stand);n.navUpdate(p.x,p.z);n.OBJ.armed=false;
      n.run(4);n.pose(stand);
    }
    function attacker(style,side=1){
      const heavy=style==='maul',charge=style==='drive';
      const type=heavy?'brute':charge?'runner':'walker',speed=heavy?1.72:charge?5:2.47;
      const z=n.spawnZombie(type,0,23,5);
      Object.assign(z,{outfit:type,yaw:0,los:true,losT:12,side:-side,lane:0,flank:0,
        scale:heavy?1.39:1,speed,seed:style==='snare'?1.334:.334,atkN:0,atkCd:0});
      z.hunt.style='';z.hunt.hold=.6;
      return z;
    }
    // Nearest skinned point of the head to the player's eye.
    function headGap(z){
      const mesh=z.rig.mesh,geo=mesh.geometry;
      let head=headByMesh.get(geo);
      if(!head){
        head=[];
        const {skinIndex:id,skinWeight:w}=geo.attributes,bones=mesh.skeleton.bones;
        for(const j of new Set(geo.index.array))for(let k=0;k<4;k++)
          if(w.getComponent(j,k)>.5&&/^(neck|head|jaw)/i.test(bones[id.getComponent(j,k)].name)){head.push(j);break}
        headByMesh.set(geo,head);
      }
      let gap=Infinity;
      for(const j of head){
        mesh.getVertexPosition(j,vertex).applyMatrix4(mesh.matrixWorld);
        gap=Math.min(gap,Math.hypot(vertex.x-p.x,vertex.y-p.y-p.eyeH,vertex.z-p.z));
      }
      return [gap,head.length];
    }
    // One committed strike. `act` may press keys once the player is held.
    function strike(name,style,hz,difficulty,act){
      stage(difficulty);
      const z=attacker(style);
      const hits=[],row={name,hz,attack:'',hits,held:0,far:0,head:Infinity,points:0,roll:0,pitch:0,yaw:0,
        gore:0,shove:0,fov:0,stumble:0,freed:-1,dragged:0,cause:''};
      let hp=100,latch=-1,after=0,was=false;
      for(let j=0;j<hz*8;j++){
        if(p.captor===z&&act)act(z,row);
        n.step(1/hz);
        if(after&&z.moveName)break;
        if(z.moveName&&!row.attack)row.attack=z.moveName;
        if(!row.attack)continue;
        if(!z.moveName)after++;
        if(p.hp<hp){
          if(latch<0)latch=j;
          hits.push({at:(j-latch)/hz,lost:hp-p.hp,cause:p.lastHit.cause,clock:z.atkT});
          hp=p.hp;row.cause=p.lastHit.cause;
        }
        if(p.captor===z){
          row.held++;was=true;
          row.far=Math.max(row.far,Math.hypot(z.x-p.x,z.z-p.z));
          const [gap,count]=headGap(z);
          row.head=Math.min(row.head,gap);row.points=count;
        }else if(was&&row.freed<0){row.freed=(j-latch)/hz;row.dragged=p.z-30;i.keys={}}
        row.roll=Math.max(row.roll,Math.abs(kick.roll));
        row.pitch=Math.max(row.pitch,Math.abs(kick.pitch));row.drop=Math.min(row.drop||0,kick.pitch);
        row.yaw=Math.max(row.yaw,Math.abs(kick.yaw));
        row.gore=Math.max(row.gore,p.gore);
        row.fov=Math.max(row.fov,p.fov);
        row.stumble=Math.max(row.stumble,z.balance||0);
        if(after>hz*.5)break;
      }
      row.shove=p.z-30;row.side=p.x;row.hp=p.hp;
      const aim=Math.atan2(p.x-z.x,p.z-z.z)-z.yaw;
      row.turned=Math.abs(Math.atan2(Math.sin(aim),Math.cos(aim)));row.apart=Math.hypot(p.x-z.x,p.z-z.z);
      row.heldTime=row.held/hz;
      // Leave the fight and let the view come to rest.
      i.keys={};n.clear();
      n.run(Math.round(hz*1.6),1/hz);
      row.rest=Math.abs(kick.roll)+Math.abs(kick.pitch)+Math.abs(kick.yaw)+Math.abs(kick.vr)+Math.abs(kick.vp)+Math.abs(kick.vy);
      row.push=Math.abs(p.kx)+Math.abs(p.kz);
      n.run(Math.round(hz*5),1/hz);
      row.dry=p.gore;row.fovRest=p.fov;
      rows.push(row);
      return row;
    }
    try{
      n.noLoop(true);
      const tick=hz=>1.5/hz+.012;
      for(const hz of [30,60,120]){
        // Nothing done: the grab, then both bites on the beat, then release.
        let r=strike(hz+'/bite/hold','snare',hz,'standard');
        const [grab,one,two]=r.hits;
        check(r.attack==='snare'&&r.hits.length===3,r.name,'grab and two bites',r);
        if(r.hits.length===3){
          check(Math.abs(one.at-rule.first)<tick(hz)&&Math.abs(two.at-rule.first-rule.beat)<tick(hz),r.name,'bites land on the beat',r);
          check(grab.cause==='Walker grab'&&one.cause==='Walker bite'&&two.cause==='Walker bite',r.name,'named for the death screen',r);
          check(Math.abs(one.lost/grab.lost-rule.power/.65)<.01&&Math.abs(one.lost-two.lost)<1e-6,r.name,'bite damage',r);
          check(grab.clock>=.42&&grab.clock<=.76&&one.clock<=.76&&two.clock<=.76,r.name,'strike clock waits for the teeth',r);
        }
        check(Math.abs(r.freed-(rule.first+rule.beat+rule.out))<tick(hz),r.name,'grip opens after the last bite',r);
        check(r.points>40&&r.head>.2,r.name,'head stays in front of the lens',r);
        check(r.far<1.2,r.name,'body stays on its prey',r);
        check(r.gore>.7&&r.dry===0,r.name,'blood on the lens, then gone',r);
        check(r.roll+r.pitch+r.yaw>.02&&r.roll<.3&&r.pitch<.2&&r.yaw<.2&&r.rest===0,r.name,'view is wrenched and returns',r);
        check(r.fov>78.5&&Math.abs(r.fovRest-78)<.05,r.name,'field of view recovers',r);
        check(Math.abs(r.shove)<.02&&r.push===0,r.name,'a bite does not throw the player',r);
        check(!r.stumble,r.name,'a spent grip is not a miss',r);
        check(r.turned<.3&&r.apart>1.08,r.name,'lets go, rocks back and keeps facing its prey',r);

        // Backing away on foot does not work. Both bites still land.
        r=strike(hz+'/bite/back','snare',hz,'standard',()=>{i.keys.KeyS=true});
        check(r.hits.length===3&&r.far<1.2&&r.dragged>.5&&r.dragged<2.4,r.name,'cannot walk out of it',r);

        // Turning and sprinting does, at the price of the first bite.
        r=strike(hz+'/bite/sprint','snare',hz,'standard',()=>{p.yaw=Math.PI;i.keys.KeyW=i.keys.ShiftLeft=true});
        check(r.hits.length===2&&r.freed>rule.first&&r.freed<rule.first+rule.beat-.05&&r.stumble>.3,r.name,'sprinting clear costs one bite',r);

        // The counter the prompt names: one jump, no teeth.
        r=strike(hz+'/bite/jump','snare',hz,'standard',()=>{i.keys.Space=true});
        check(r.hits.length===1&&r.cause==='Walker grab',r.name,'a jump breaks it before the bite',r);
        check(r.freed>=0&&r.freed<.2,r.name,'freed at once',r);
        check(r.stumble>.3,r.name,'the body pitches after its prey',r);
        check(r.gore<.2,r.name,'no bite, no blood from one',r);

        // Assisted gives longer to react to the first one.
        r=strike(hz+'/bite/assisted','snare',hz,'assisted');
        check(r.hits.length===3&&Math.abs(r.hits[1].at-rule.first*1.35)<tick(hz),r.name,'assisted lead',r);

        // Heavy blows move the player. A swipe does not.
        r=strike(hz+'/maul','maul',hz,'standard');
        check(r.hits.length===1&&r.shove>.7&&r.shove<1.5&&r.push===0,r.name,'maul throws the player back',r);
        check(r.pitch>.025&&r.drop<0&&r.rest===0&&r.gore>.3&&r.dry===0,r.name,'maul drives the head down, with blood',r);
        r=strike(hz+'/drive','drive',hz,'standard');
        check(r.hits.length===1&&r.shove>.45&&r.shove<1.1&&r.push===0,r.name,'charge throws the player back',r);
        r=strike(hz+'/rake','rake',hz,'standard');
        check(r.hits.length===1&&Math.abs(r.shove)<1e-9&&Math.abs(r.side)<1e-9,r.name,'swipe leaves the player standing',r);
        check(r.roll>.02&&r.yaw>.01&&r.rest===0,r.name,'swipe turns the head aside',r);
      }

      // Screamer: everything inside nine metres is driven, shows it and answers.
      stage();
      const s=n.spawnZombie('screamer',0,17,5);
      Object.assign(s,{yaw:0,los:true,losT:12,screamCd:0});
      const pack=[[-2,20],[0,21],[2,20],[0,6]].map(([x,w])=>{
        const z=n.spawnZombie('walker',x,w,5);
        Object.assign(z,{outfit:'walker',yaw:0,los:true,losT:12,atkCd:9,seed:.334+x*.1});
        return z;
      });
      const far=pack[3],near=pack.slice(0,3);
      let pulse=-1,answered=[];
      const scream={name:'scream',buff:[],answers:[],eyes:[],calm:[],faded:[]};
      for(let j=0;j<60*8&&scream.faded.length<1;j++){
        n.step(1/60);
        if(pulse<0&&near[0].buffT>0){
          pulse=j;
          scream.buff=pack.map(z=>z.buffT);
          scream.answers=pack.map(z=>z.answer||0);
        }
        if(pulse>=0&&j===pulse+18){
          n.renderOnce();
          const read=z=>{const u=z.rig.u.uPE.value;return [u[5].x,u[5].y,u[5].z,u[3].z]};
          scream.eyes=near.map(read);scream.calm=read(far);
        }
        if(pulse>=0)near.forEach((z,k)=>{if(!answered[k]&&!(z.answer>0)){answered[k]=(j-pulse)/60}});
        if(pulse>=0&&j===pulse+60*6+6){
          n.renderOnce();
          scream.faded=near.map(z=>[z.buffT,z.rig.u.uPE.value[3].z]);
        }
      }
      scream.answered=answered;
      rows.push(scream);
      check(pulse>=0&&scream.buff.slice(0,3).every(v=>v>5.9)&&!scream.buff[3],'scream','reach of the scream',scream);
      check(scream.answers.slice(0,3).every(v=>v>.2&&v<.8)&&new Set(scream.answers.slice(0,3).map(v=>v.toFixed(2))).size===3&&!scream.answers[3],
        'scream','pack answers one after another',scream);
      check(answered.filter(Boolean).length===3&&answered.every(v=>v<.9),'scream','answers are spent',scream);
      check(scream.eyes.length===3&&scream.eyes.every(e=>e[2]>.9&&e[0]>.75&&e[1]<.4&&e[3]>.13),'scream','driven eyes take the violet',scream);
      check(scream.calm[3]<.05,'scream','eyes outside the reach are unchanged',scream);
      check(scream.faded.length===3&&scream.faded.every(e=>e[0]===0&&e[1]<.05),'scream','eyes return when it wears off',scream);
      return {rows,bad};
    }finally{
      Math.random=random;n.SETTINGS.difficulty=choice;i.keys=keys;i.mouseDown=mouse;
      n.play();resetScene([0,14,0,.02]);
    }
  });
  save('grapple',result);
  assert.deepEqual(result.bad,[]);
  assert.equal(result.rows.length,25);
  console.log('Grapple, hit reel and scream',result.rows.length,'cases');
};

// Q=2 node test/rebirth.cjs ../brace webgpu test test/bracing.cjs
// The actual strike clock, stepped without rendering. Body shots against
// holds use the bow and projectile. A separate injected wound interrupts
// the overhead windup to check that both hands recover continuously.
// A grab that is not broken goes on to bite twice (test/grapple.cjs times
// those). Contact and recovery are still measured from the first hit.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,g=n.GAME,b=n.BOW,i=n.INPUT;
    const random=Math.random,keys=i.keys,mouse=i.mouseDown,choice=n.SETTINGS.difficulty;
    const tipsByMesh=new Map(),vertex=new n.THREE.Vector3();
    const rows=[],bad=[],check=(ok,caseId,name,info)=>{if(!ok)bad.push({caseId,name,info})};
    function run(hz,style,side,action,recurve=false){
      const name=[hz,style,side,action,recurve?'field':'compound'].join('/');
      const heavy=style==='maul',charge=style==='drive';
      const type=heavy?'brute':charge?'runner':'walker',speed=heavy?1.72:charge?5:2.47;
      let seed=274279;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      i.keys={};i.dx=i.dy=0;i.mouseDown=false;
      n.play();n.clear();n.DREAD.on=false;
      Object.assign(g,{time:11,playT:8,wave:4,toSpawn:1,spawnT:1e5,intermission:false,clearedShown:true});
      Object.assign(b,{recurve,impact:null});
      const stand={x:0,z:30,y:0,pitch:-.09,yaw:0,grounded:true,vmIn:1,hp:100,lastHurt:-99,
        captor:null,dead:false,vy:0,vx:0,vz:0,eyeH:1.62,crouch:0,drawTime:recurve?.76:1};
      n.pose(stand);n.navUpdate(p.x,p.z);n.OBJ.armed=false;
      if(action==='duck')i.keys.KeyC=true;
      n.run(4);n.pose(stand);
      const z=n.spawnZombie(type,0,23,5);
      Object.assign(z,{outfit:type,yaw:0,los:true,losT:12,side:-side,lane:0,flank:0,
        scale:heavy?1.39:1,speed,seed:style==='snare'?1.334:.334,atkN:0,atkCd:0});
      z.hunt.style='';z.hunt.hold=.6;
      let skinGap=Infinity,bend=0;
      let attack='',hand,after=0,hit=0,held=0,peak=0,post=0,gap=9,hp=100,t=0,last;
      let holdAtShot=false,shot=0,broken=false,wound=0,arm=0,jump=0,blow=0,first=0,cut=false;
      for(let j=0;j<hz*7;j++){
        if(z.moveName){
          if(action==='dodge')i.keys[side<0?'KeyD':'KeyA']=true;
          if(action==='cut'&&z.atkT>.237&&!cut){
            n.dmgTest(z,2,'body',z.b,[0,.045,-1]);
            cut=true;
          }
          if(action==='break'){
            if(z.atkT>.413&&b.state==='ready'&&!shot){i.mouseDown=true;n.bowStartDraw()}
            if(p.captor===z&&z.atkT>.674&&!shot){
              holdAtShot=true;
              const [x,y,w]=z.b;
              n.pose({yaw:Math.atan2(p.x-x,p.z-w)-p.swayX,
                pitch:Math.atan2(y-p.y-p.eyeH+.04,Math.hypot(p.x-x,p.z-w))-p.swayY});
              i.mouseDown=false;
              const power=n.bowRelease();
              if(power){n.fireArrow(power);shot=power}
            }
          }
          if(action==='strafe'&&p.captor===z)i.keys[side>0?'KeyD':'KeyA']=true;
        }
        n.step(1/hz);
        // An unopposed follow-up can start after a 380 ms cooldown.
        // Keep its hand, damage and impulse out of the first strike.
        if(after&&z.moveName)break;
        if(z.moveName&&!attack)attack=z.moveName;
        if(!attack)continue;
        if(!z.moveName)after++;
        if(z.moveName){t=z.atkT;hand=z.handSide}
        if(p.hp<hp){if(!hit)first=t;hit++;hp=p.hp;blow=t}
        if(p.captor)held++;
        if(shot&&z.hp<z.maxHp&&!wound){wound=z.maxHp-z.hp;broken=!p.captor&&!z.moveName}
        if(b.impact)arm=Math.max(arm,Math.hypot(b.impact.x,b.impact.y));
        const B=z.rig.B;
        // Measure each finger from the original palm reference. The
        // middle knuckle is already partway down that length.
        const tips=['L','R'].map(k=>{
          const joint=B['finger'+k];
          const pos=new n.THREE.Vector3(0,-.083,0).sub(joint.position).applyMatrix4(joint.matrixWorld);
          const open=new n.THREE.Vector3(0,-.083,0).applyMatrix4(B['grip'+k].matrixWorld);
          if(hit)bend=Math.max(bend,pos.distanceTo(open)/z.scale);
          return pos;
        });
        if(hit&&z.moveName){
          const mesh=z.rig.mesh,g=mesh.geometry;
          let hands=tipsByMesh.get(g);
          if(!hands){
            hands=[];
            const {skinIndex:id,skinWeight:w}=g.attributes;
            const bones=mesh.skeleton.bones;
            for(const j of new Set(g.index.array)){
              for(let k=0;k<4;k++){
                if(w.getComponent(j,k)>.04&&/^(grip|wrist|finger)/.test(bones[id.getComponent(j,k)].name)){
                  hands.push(j);break;
                }
              }
            }
            tipsByMesh.set(g,hands);
          }
          for(const j of hands){
            mesh.getVertexPosition(j,vertex).applyMatrix4(mesh.matrixWorld);
            skinGap=Math.min(skinGap,Math.hypot(vertex.x-p.x,vertex.y-p.y-p.eyeH,vertex.z-p.z));
          }
        }
        if(last)for(let k=0;k<2;k++){
          const speed=hz*tips[k].distanceTo(last[k]);
          peak=Math.max(peak,speed);
          if(hit&&first!==t&&z.moveName)post=Math.max(post,speed);
          if(after===1)jump=Math.max(jump,speed);
        }
        if(hit&&z.moveName)for(const pt of tips)
          gap=Math.min(gap,Math.hypot(pt.x-p.x,pt.y-(p.y+p.eyeH),pt.z-p.z));
        last=tips;
        if(after>hz*.414)break;
      }
      const row={name,hp,attack,hit,held,shot,wound,broken,arm,peak,post,jump,gap,skinGap,bend,blow,first,travel:p.x};
      rows.push(row);
      check(attack===style&&hand===side&&after>0,name,'clock and side',row);
      check(peak<25&&jump<8,name,'continuous attack and return',row);
      if(action==='cut'||action==='dodge'){
        check(!hit&&!arm&&!held,name,'no redirected hit or impulse',row);
        if(action==='cut')check(cut,name,'injected wound',row);
      }else{
        const bites=style==='snare'&&action!=='break'?2:0;
        check(hit===1+bites&&arm>.24&&first>=.42&&first<=.76,name,'one hit at contact',row);
        check(gap>.185&&post<14,name,'arm stops outside the eye',row);
        check(skinGap>.185&&Number.isFinite(skinGap),name,'skin clears the eye',row);
        if(action==='hold')check(bend>(charge?.009:heavy?.02:.027)&&bend<.041,name,'fingers close on contact',row);
        if(style==='snare'){
          check(held&&!p.captor,name,'limited grip',row);
          if(action==='strafe')check(Math.abs(p.x)>.25,name,'partial movement',row);
          if(action==='break')check(holdAtShot&&shot>=.2&&shot<.55&&wound&&broken&&!z.dead,
            name,'partial draw breaks the grip before a lethal hit',row);
        }
      }
    }
    try{
      n.noLoop(true);n.SETTINGS.difficulty='standard';
      for(const hz of [30,60,120])for(const side of [-1,1]){
        for(const kind of ['drive','maul','snare']){
          run(hz,kind,side,'hold');
          run(hz,kind,side,'dodge');
        }
        run(hz,'drive',side,'duck');
        run(hz,'maul',side,'duck');
        run(hz,'maul',side,'cut');
        run(hz,'snare',side,'strafe');
        for(const recurve of [false,true])run(hz,'snare',side,'break',recurve);
      }
      return {rows,bad};
    }finally{
      Math.random=random;n.SETTINGS.difficulty=choice;i.keys=keys;i.mouseDown=mouse;
      n.play();resetScene([0,14,0,.02]);
    }
  });
  save('bracing',result);
  assert.equal(result.rows.length,72);
  assert.deepEqual(result.bad,[]);
  console.log('Contact and recovery',result.rows.length,'strikes');
};

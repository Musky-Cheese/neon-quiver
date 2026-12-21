// Run from the game root with test/rebirth.cjs ../pursuit webgpu test test/pursuit.cjs.
// Ordinary AI in a clear lane. Vary the stride on entry, then test steering,
// the first support change, the locked attack and the first step afterwards.
const assert = require('node:assert/strict');
module.exports = async (page,save) => {
  const result = await page.evaluate(() => {
    const n=NQ, p=n.PLAYER, g=n.GAME, input=n.INPUT, T=n.THREE;
    const oldKeys=input.keys, random=Math.random, oldMouse=input.mouseDown;
    const rows=[], checks=[], soles=new Map();
    const point=new T.Vector3(), tip=new T.Vector3(), wrist=new T.Vector3(), elbow=new T.Vector3();
    const thigh=new T.Line3(), closest=new T.Vector3();
    const check=(ok,label,details)=>{
      if (!ok) throw Error(label+' '+JSON.stringify(details));
      checks.push(label);
    };
    function spawn(i,range=13.8) {
      input.keys={};input.mouseDown=false;
      resetScene([0,30,0,-.035]);g.playT=0;g.wave=3;
      n.pose({hp:100,dead:false,captor:null,lastHurt:-99});
      let seed=120+423*i;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      const z=n.spawnZombie('runner',0,30-range,3);
      Object.assign(z,{yaw:0,flank:0,lane:0,los:true,losT:0,sleep:0,phase:Math.PI*i/6});
      if (range<10) z.hunt.style='';
      return z;
    }
    // Sample the low vertices after skinning. A stationary ankle alone
    // doesn't tell us whether the sole has actually found the road.
    function shoe(r) {
      const mesh=r.mesh, attr=mesh.geometry.attributes.position;
      let ids=soles.get(attr);
      if (!ids) {
        ids=[];
        for (let i=0;i<attr.count;i++) if (attr.getY(i)<.03) ids.push(i);
        soles.set(attr,ids);
      }
      let bottom=Infinity;
      for (const i of ids) {
        point.fromBufferAttribute(attr,i);
        mesh.applyBoneTransform(i,point);
        bottom=Math.min(bottom,point.applyMatrix4(mesh.matrixWorld).y);
      }
      return bottom;
    }
    // Distances to a thigh centreline, in metres at unit scale.
    function clear(B,key) {
      thigh.start.setFromMatrixPosition(B['hip'+key].matrixWorld);
      thigh.end.setFromMatrixPosition(B['knee'+key].matrixWorld);
      elbow.setFromMatrixPosition(B['elbow'+key].matrixWorld);
      wrist.setFromMatrixPosition(B['wrist'+key].matrixWorld);
      tip.set(0,-.079,0).applyMatrix4(B['grip'+key].matrixWorld);
      let d=1;
      for (let i=0;i<=16;i++) {
        if (i<=8) point.lerpVectors(elbow,wrist,i/8);
        else point.lerpVectors(wrist,tip,(i-8)/8);
        thigh.closestPointToPoint(point,true,closest);
        d=Math.min(d,point.distanceTo(closest));
      }
      return d;
    }
    try {
      n.noLoop(true);n.play();n.DREAD.on=false;n.navUpdate(0,30);
      for (const rate of [24,60,144]) for (let i=0;i<12;i++) {
        const dt=1/rate, z=spawn(i), dodge=i%3!==0;
        let gap=1, raises=0, sprint=0, samples=0, extension=0, approach=0;
        for (let k=0;k<rate*6&&!z.moveName;k++) {
          n.step(dt);
          const m=z.motion, B=z.rig.B;
          if (z.moveName) break;
          gap=Math.min(gap,clear(B,'L')/z.scale,clear(B,'R')/z.scale);
          const hi=key=>B['grip'+key].matrixWorld.elements[13]-B['shoulder'+key].matrixWorld.elements[13];
          if (m.run>.91&&p.z-z.z>8.2) {
            sprint++;
            if (Math.max(hi('L'),hi('R'))>-.082*z.scale) raises++;
          }
          if (p.z-z.z<4.65) {
            const k=z.gaitProfile.lead===1?'R':'L';
            extension+=B['grip'+k].matrixWorld.elements[14]-B['shoulder'+k].matrixWorld.elements[14];
            approach++;
          }
        }
        const origin=z.yaw, side=z.motion.pushSide;
        check(z.moveName==='drive'&&Math.abs(side)===1,'commits on one side',[i,rate,z.moveName]);
        let maxGap=0, minGap=1, drift=0, firstHit=0, airborne=0, landed=false;
        for (let k=0;k<rate*1.7&&z.moveName;k++) {
          if (dodge && k*dt>=.19) input.keys[i%2?'KeyA':'KeyD']=true;
          n.step(dt);
          if (!z.moveName) break;
          const m=z.motion, t=z.atkT;
          drift=Math.max(drift,Math.abs(z.yaw-origin));
          if (p.hp<100 && !firstHit) firstHit=t;
          if (t>.15&&t<.25) {
            check(m[side===1?'R':'L'].locked,'support foot is down',[i,rate,t]);
            const height=shoe(z.rig);
            maxGap=Math.max(maxGap,height);
            minGap=Math.min(minGap,height);
            samples++;
          }
          if (t>.34&&t<.49&&!m.L.locked&&!m.R.locked) airborne++;
          if (t>.58&&t<.69) landed||=m[side===1?'L':'R'].locked;
        }
        const row={i,rate,style:z.hunt.style,dodge,side,gap,raises,sprint,reach:extension/(approach*z.scale),
          samples,maxGap,minGap,drift,firstHit,airborne,landed,hp:p.hp,recovery:z.balance};
        rows.push(row);
        check(samples>0&&maxGap<.028&&minGap>-.006&&airborne>0&&landed,'plant, flight and landing',row);
        check(drift<.0001&&(!dodge?firstHit>=.42&&firstHit<=.76:p.hp===100&&z.balance>.39),'one locked charge, sidestep wins',row);
        check(gap>.087&&(!sprint||raises>0)&&row.reach>.31,'clear swing and visible reach',row);
      }
      const idle=spawn(22,3.7);
      idle.speed=0;idle.atkCd=50;
      n.run(55);
      const level=idle.lookP, arm=idle.motion.reaching;
      input.keys.KeyC=true;n.run(42);
      const low=idle.lookP;
      input.keys={};n.run(16);input.keys.Space=true;n.run(17);
      const high=idle.lookP;
      check(arm>.72&&low>level+.08&&high<level-.1,'eyes follow crouch and jump',{arm,level,low,high});
      idle.los=false;idle.losT=8;
      const remembered=[idle.mx,idle.mz];
      input.keys={};p.x+=4;n.run(47);
      check(idle.motion.reaching<.05&&idle.mx===remembered[0]&&idle.mz===remembered[1],
        'no new target through lost sight',[idle.mx,idle.mz,remembered]);
      for (const phase of [.08,.28,.48,.62]) {
        const z=spawn(3,7);
        for (let j=0;j<220&&(!z.moveName||z.atkT<phase);j++) n.run(1);
        check(z.moveName==='drive','interrupt an actual charge',phase);
        n.dmgTest(z,6,'body',z.b,[0,0,-1]);
        n.run(3);
        check(!z.moveName && !z.motion.pushSide && !z.motion.L.driving && !z.motion.R.driving &&
          Number.isFinite(z.head[1]),'return support control after interruption',phase);
      }
      return {rows,checks:checks.length};
    } finally {
      Math.random=random;input.keys=oldKeys;input.mouseDown=oldMouse;
      n.play();resetScene([0,14,0,.02]);
    }
  });
  save('pursuit',result);
  assert.equal(result.rows.length,36);
  assert.ok(result.rows.some(x=>x.side===1)&&result.rows.some(x=>x.side===-1));
  console.log('Pursuit',result.rows.length,'charges',result.checks,'checks');
};

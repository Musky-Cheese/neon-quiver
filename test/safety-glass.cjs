// Exercise the real projectile, collision, recovery and flood systems for
// every marked shopfront on both sides. Use via test/rebirth.cjs.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const report=await p.evaluate(()=>{
    const N=NQ,G=N.GLASS_BAYS;
    const checks=[],failures=[],routes=[],used=new Set();
    const check=(ok,b,message,...args)=>{
      if(!ok)failures.push([b?.id,b?.type,message,...args]);
      else checks.push(message);
    };
    const pos=(b,d)=>[b.x+b.s*d,b.z+b.c*d,Math.atan2(b.s,b.c)+(d<0?Math.PI:0),0];
    const dist=b=>(N.PLAYER.x-b.x)*b.s+(N.PLAYER.z-b.z)*b.c;
    const source=b=>{
      const q=b.range;
      return q.index.array.slice(q.begin,q.middle).some(i=>i!==q.index.array[q.begin]);
    };
    const touch=b=>N.contactSurface(b.x,1.361,b.z,[b.s,0,b.c],.126)?.kind;
    const start=(b,d)=>{
      N.play();N.DREAD.on=false;N.DREAD.next=1e6;
      resetScene(pos(b,d));N.bow('ready',0,0);
      N.pose({...home,eyeH:1.63,swayX:0,swayY:0});
    };
    const fire=(type,power)=>{
      N.PLAYER.ammo[type]=type?6:N.PLAYER.ammo[type];
      N.bow('drawing',power,type);
      N.fire(type,N.bowRelease());const a=N.PROJ.at(-1);N.run(7);return a;
    };
    const walk=(frames,key='KeyW')=>{
      N.INPUT.keys[key]=true;N.run(frames);N.INPUT.keys[key]=false;
    };
    const count=N.NAV.walk.length;
    for(const b of G){
      check(b.cells.length>0,b,'Threshold is in the navigation map');
      for(const c of b.cells){
        check(!used.has(c.k),b,'Each cell has one owner',c.k);used.add(c.k);
      }
      for(const side of [-1,1]){
        start(b,side*1.326);
        check(!b.broken&&!b.cracked&&source(b)&&touch(b)==='glass',b,'Intact glass',side,touch(b));
        check(b.cells.every(q=>N.NAV.block[q.k]&&N.NAV.free[q.k]===q.free),b,'Closed navigation',side);
        walk(34);
        const stop=dist(b)*side;
        check(stop>.314&&stop<.752,b,'Stops at pane',side,stop);
        start(b,side*1.666);
        const startCount=N.PLAYER.ammo[0];
        const shot=fire(0,1);
        check(shot?.stuck&&shot.drop?.bay===b&&!shot.drop.done&&b.broken,b,'Full draw',side,shot?.contact?.kind,dist(b));
        check(touch(b)!=='glass'&&!source(b),b,'No ghost pane',side,touch(b));
        check(b.cells.every(q=>!N.NAV.block[q.k]&&N.NAV.free[q.k]===q.k),b,'Updated routing',side);
        N.run(58);
        const landed=shot.drop?.done&&Math.abs(shot.y-shot.drop.floor)<.002;
        check(landed&&!shot.tok?.done,b,'Shaft settles on far side before pickup',side,shot.y);
        walk(44);
        const crossed=dist(b)*-side;
        check(crossed>.7,b,'Walk through opening',side,crossed);
        check(shot.tok.done&&N.PLAYER.ammo[0]===startCount,b,'One recovery',side,N.PLAYER.ammo[0]);
        routes.push([b.id,b.type,side,b.cells.length,stop,crossed]);
      }
    }
    const b=G.find(q=>q.type==='clinic');
    start(b,-3.42);
    const weak=fire(0,.33);
    check(b.cracked&&!b.broken&&source(b)&&weak.drop?.bay===b,b,'First glance');
    N.run(56);check(b.marks.length===2&&weak.tok&&!weak.tok.done,b,'Crack visible from either side');
    const second=fire(0,.35);
    check(b.broken&&b.marks.length===0&&second.drop?.bay===b,b,'Second hit shatters and clears cracks');
    for(const type of [2,3,4,6,7,8]){
      start(b,-3.34);
      const a=fire(type,1);
      check(b.broken,b,'Special arrow opens the pane',type);
      if(type===3)check((a.x-b.x)*b.s+(a.z-b.z)*b.c>.7,b,'Piercer continues',a.x,a.z);
    }
    start(b,-3.3);
    const z=N.spawnZombie('walker',b.x+b.s*2.54,b.z+b.c*2.54,4);
    z.yaw=Math.atan2(-b.s,-b.c);z.sleep=20;
    N.run(1);
    const hp=z.hp;
    // A stooped walker's head can be 66 cm below an upright one's.
    // Direct the unassisted release into the actual centre of the torso.
    const centre=z.a.map((v,i)=>v*.4+z.b[i]*.6);
    const dx=centre[0]-N.PLAYER.x,dz=centre[2]-N.PLAYER.z;
    const dy=centre[1]-N.PLAYER.eyeH-N.PLAYER.y+.042;
    N.pose({yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),swayY:0,swayX:0});
    const piercer=fire(3,1);N.run(5);
    check(z.hp<hp&&piercer.hits.includes(z),b,'Piercer can hit a target behind glass',z.hp,hp);
    start(b,-3.42);
    const foe=N.spawnZombie('walker',b.x+b.s*1.642,b.z+b.c*1.642,2);
    foe.sleep=99;foe.nerve=1;foe.speed=2.52;foe.lane=0;
    const listener=N.spawnZombie('walker',b.x+16,b.z+3,2);
    Object.assign(listener,{nerve:1,sleep:99,losT:2});
    N.run(1);
    check(listener.sleep>1,b,'Out of bow earshot before impact');
    fire(0,1);
    check(listener.sleep<=0&&Math.hypot(listener.mx-b.x,listener.mz-b.z)<.17,b,
      'Pane crash reaches more distant listener',listener.mx,listener.mz,listener.mode);
    N.run(138);
    check(foe.sleep<=0&&foe.hp===foe.maxHp,b,'Standard is spent and wakes enemy',foe.sleep,foe.hp,foe.maxHp);
    const advance=(foe.x-b.x)*b.s+(foe.z-b.z)*b.c;
    check(advance<-.32,b,'Infected follows through opening',advance);
    N.play();
    check(G.every(q=>!q.broken&&!q.cracked&&q.box.y1===q.h&&source(q)),b,'New game restores all glass');
    check(N.NAV.walk.length===count,b,'No new spawn position');
    return {panes:G.length,checks:checks.length,failures,routes,api:N.backend(),cells:used.size};
  });
  save('safety-glass',report);console.log(report.api,report.panes,report.checks,'checks',report.cells,'cells',report.failures.length,'failures',report.failures.slice(0,6));
  assert.ok(report.panes>=12);
  assert.deepEqual(report.failures,[]);
};

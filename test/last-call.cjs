// test/rebirth.cjs <output> webgpu test test/last-call.cjs
// Real projectiles and navigation. No softening of enemy damage or cooldowns.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const reports=[];
  for(let i=0;i<2;i++){
    const row=await page.evaluate(i=>{
      const n=NQ,{GAME:g,PLAYER:p,ALARM:rules}=n,a=n.rescueBars[i],r={i,routes:a.route.size,checks:[]};
      function check(ok,what){
        if(!ok)throw Error('van '+i+' '+what+' (at '+a.active+', '+a.cool+')');
        r.checks.push(what);
      }
      const setup=(angle=0,offset=12)=>{
        n.play();
        resetScene([a.x+offset*Math.sin(angle),a.z+offset*Math.cos(angle),angle,0]);
        n.navUpdate(p.x,p.z);
        Object.assign(g,{wave:3,bannerT:0,toSpawn:1,spawnT:10000,intermission:false,clearedShown:true});
        n.OBJ.armed=false;
        p.ammo.fill(20);n.bow('ready',0,0);n.INPUT.keys.KeyE=false;
      };
      const shoot=(type=0)=>{
        const d=Math.hypot(a.x-p.x,a.z-p.z);
        const angle=Math.atan2(p.x-a.x,p.z-a.z);
        p.yaw=angle;
        p.pitch=Math.atan((rules.y-p.eyeH-p.y+.04+.00048*d*d)/d);
        p.swayX=p.swayY=0;n.fire(type);n.run(13);
      };
      check(r.routes>200&&r.routes<1800,'bounded flow map');
      for(const u of a.route.values()){
        if(n.NAV.block[u.k]||u.next&&u.next.steps>=u.steps)throw Error('bad route');
        if(u.next){
          const v=u.next,dx=(u.k%n.NAV.w)-(v.k%n.NAV.w),dz=u.k-v.k-dx;
          if(Math.abs(dx)>1||Math.abs(dz)>n.NAV.w||n.NAV.block[u.k-dx]||n.NAV.block[u.k-dz])throw Error('path cuts a corner');
        }
      }
      setup();shoot();check(a.active>6.7&&a.active<=7,'roof hit');
      const first=n.PROJ[0],serial=a.serial,active=a.active;
      check(first.stuck&&first.drop&&!first.drop.done&&p.ammo[0]===19,'one spent standard');
      g.pause();n.run(31);check(a.active===active,'paused clock');g.resume();
      shoot();check(a.active<active&&a.serial===serial,'no refresh on repeat');
      n.run(97);const drop=first.drop;
      check(drop.done&&Math.abs(first.y-drop.floor)<.001&&first.y<.33,'landed on street');
      r.landing=[first.x,first.y,first.z];
      n.pose({x:first.x,z:first.z});n.run(6);
      check(first.tok.done&&p.ammo[0]===20&&n.RECQ.length===0&&!n.PROJ.length,'one refund per arrow');
      p.ammo[0]=17;n.run(30);
      check(p.ammo[0]===17,'no second refund');
      n.pose(home);n.run(305);check(!a.active&&a.cool>20,'cooldown');
      const left=a.cool;shoot(7);check(!a.active&&a.cool<left&&a.serial===serial,'shock cannot bypass cooldown');
      n.run(60*24+1);shoot(7);check(a.active>9.7,'shock duration');
      shoot(4);check(a.cool>23.6&&!a.active,'cryo cancels');
      setup();check(a.cool===0&&!a.active,'new game clears clock');shoot(4);check(!a.active,'cryo is silent');
      setup((i?2:13)*Math.PI/9);shoot();check(!a.active&&n.PROJ[0]?.stuck,'solid truck roof');
      // Confirm that the optical component alone cannot activate through cover.
      setup();const low={};const roof=n.rescueHit(a,[a.x,2.01,a.z],[a.x,3.1,a.z],low);
      check(roof===0&&!low.bar,'cannot shoot up through roof');
      setup();
      const positions=Array.from(a.route.values()).filter(q=>Math.hypot(q.x-a.x,q.z-a.z)<19&&
        Math.hypot(q.x-a.x,q.z-a.z)>8&&Math.hypot(q.x-p.x,q.z-p.z)>15);
      function spawn(type,j){
        const q=positions[Math.floor(positions.length*j/54)],z=n.spawnZombie(type,q.x,q.z,3);
        Object.assign(z,{yaw:Math.atan2(p.x-z.x,p.z-z.z),los:true,losT:.9});
        return z;
      }
      const guard=spawn('brute',0),wounded=spawn('walker',1),elite=spawn('runner',2),alpha=spawn('walker',3);
      wounded.hp--;elite.elite=true;alpha.alpha='GUARD';
      const attacking=spawn('walker',4);
      Object.assign(attacking,{moveName:'rake',state:'attack',duration:.91,handSide:1,stepDistance:0,atkT:.025});
      const far=n.spawnZombie('walker',a.x,a.z+28,3);
      const pack=Array.from({length:42},(_,j)=>spawn(j%5?'walker':'runner',j+6));
      const distance=z=>Math.hypot(a.x-z.x,a.z-z.z),avg=()=>pack.reduce((n,z)=>n+distance(z),0)/pack.length;
      const before=avg();
      shoot();
      check(![attacking,wounded,guard,elite,alpha,far].some(z=>z.signal)&&attacking.moveName,'commitments, elites, wounds and radius');
      const diverted=pack.filter(z=>z.signal===a);
      check(diverted.length>=38,'crowd diverts');
      const injured=diverted[0];injured.hp--;n.run(52);check(!injured.signal,'damage restores pursuit');
      let peak=0;const last=pack.map(z=>[z.x,z.z]);
      for(let f=0;f<240;f++){
        n.run(1);
        for(let j=0;j<pack.length;j++){
          const z=pack[j];peak=Math.max(peak,Math.hypot(last[j][0]-z.x,last[j][1]-z.z));last[j]=[z.x,z.z];
        }
      }
      const after=avg();
      r.pack={size:pack.length,diverted:diverted.length,before,after,peak};
      check(after<before-2.2&&peak<.42&&!injured.signal,'route progress without relocation or re-aggro');
      n.run(160);check(!a.active&&pack.every(z=>!z.signal),'resume pursuit');
      setup();
      const mark=spawn('walker',21);shoot();
      check(mark.signal,'walker listening');
      // Use a free annulus to verify a crouched approach and noisy shot.
      const cell=Array.from(a.route.values()).find(q=>{
        const d=Math.hypot(q.x-mark.x,q.z-mark.z);return d>4.55&&d<5.28;
      });
      if(!cell)throw Error('test route missing');
      n.pose({x:cell.x,z:cell.z,crouch:1,eyeH:1.07});n.INPUT.keys.KeyC=true;n.run(1);
      check(mark.signal,'quiet crouch');
      p.yaw=.4;p.pitch=1;n.fire(0);n.run(1);check(!mark.signal,'nearby player shot');
      n.INPUT.keys.KeyC=false;n.pose({crouch:0,eyeH:1.62});
      setup();
      n.objStart('rescue');const o=n.OBJ.cur;
      check(o?.type==='rescue'&&o.van===a,'eligible objective');
      const old=g.scrap,score=g.score;
      n.INPUT.keys.KeyE=true;n.run(82);check(!o.prog,'cannot take a dormant recorder');
      shoot();n.run(36);check(!o.prog,'cannot copy remotely');
      const sign=i?-1:1;
      n.pose({x:a.x+sign*2.25*a.c+1.15*a.s,z:a.z-sign*2.25*a.s+1.15*a.c});
      n.run(36);check(o.prog>0&&g.scrap===old,'hold confirmation');
      n.INPUT.keys.KeyE=false;n.run(22);check(o.prog===0,'release interrupts copy');
      n.INPUT.keys.KeyE=true;n.run(100);check(!n.OBJ.cur&&g.scrap===old+58&&g.score===score+58*14,'single payment');
      n.run(80);check(g.scrap===old+58,'cannot repeat reward');
      setup();p.ammo.fill(0);n.objStart('rescue');check(n.OBJ.cur.type!=='rescue','no empty quiver objective');
      n.play();n.clear();n.INPUT.keys.KeyE=false;
      return r;
    },i);
    reports.push(row);save('last-call',reports);
    console.log('Van',i,row.routes,'nodes',row.checks.length,'checks',row.pack);
    assert(row.checks.length>=22);
  }
};

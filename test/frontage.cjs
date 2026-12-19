// Physical walk from the road across every lawn, gate and stoop. Test
// the east and west kitchens in both directions and survey their floors.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
 const report=await p.evaluate(()=>{
  const N=NQ,P=N.PLAYER,G=N.GAME,I=N.INPUT,V=N.NAV,homes=N.STREET_DETAIL.homes;
  const failures=[],porches=[],doors=[],cover=[],pursuits=[],gaps=[];
  N.play();resetScene([0,116,0,0]);G.interT=1e6;
  const check=(ok,...args)=>{if(!ok)failures.push(args)};
  const round=k=>+k.toFixed(3);
  function set(x,z,yaw){
    I.keys={};I.mouseDown=false;I.dx=I.dy=0;
    N.clear();
    N.pose({...home,x,z,yaw,grounded:true,pitch:0,stam:5,winded:false,hp:100,captor:null,dead:false});
    N.navUpdate(x,z);
    N.run(4);
  }
  check(homes.length===32,'Building count',homes.length);
  const lots=[];
  for(const [i,h] of homes.entries()){
    lots.push([i,h.x,h.z,h.w,h.d]);
    if(h.garage)lots.push(['g'+i,h.x+h.garage*Math.cos(h.yaw)*(h.w/2+1.9),h.z+.5*Math.cos(h.yaw),3.6,6]);
  }
  for(let i=0;i<lots.length;i++)for(const b of lots.slice(i+1)){
    const a=lots[i],dx=Math.abs(a[1]-b[1])-(a[3]+b[3])/2,dz=Math.abs(a[2]-b[2])-(a[4]+b[4])/2;
    check(dx>=0||dz>=0,'House overlap',a,b);
    if(dx<1.12&&dz<1.12)gaps.push([a[0],b[0],round(Math.max(dx,dz))]);
  }
  for(const [i,h] of homes.entries()){
    const s=Math.cos(h.yaw),road=h.z<129?116:142;
    if(!h.open){
      const wall=h.z+s*h.d/2;
      const row={i};
      for(const fps of [30,60,120]){
        set(h.x,road,h.yaw);I.keys.KeyW=true;
        if(fps===30)I.keys.ShiftLeft=true;
        let peak=0;
        const steps=new Set();
        for(let k=0;k<1.8*fps;k++){
          N.step(1/fps);peak=Math.max(peak,P.y);
          steps.add(round(P.y));if(P.y>.66&&(P.z-wall)*s<.422)break;
        }
        const stop=(P.z-wall)*s;
        row[fps]=[...steps,round(stop)];
        check(peak>=.699&&Math.abs(stop-.42)<.005,'Cannot reach porch',i,fps,row[fps]);
        I.keys={KeyS:true};N.run(Math.ceil(1.51*fps),1/fps);
        check(P.y<.09&&(P.z-wall)*s>5,'Cannot leave porch',i,fps,P.x,P.z,P.y);
      }
      porches.push(row);
      continue;
    }
    for(const side of [-1,1]){
      const z=side>0?road:h.z-h.d/2-1.14;
      set(h.x,z,side===1?0:Math.PI);I.keys.KeyW=true;
      let n=0,peak=0;
      while((P.z-h.z)*side>-(h.d/2+.99)&&n++<250){N.step(1/60);peak=Math.max(peak,P.y)}
      doors.push({i,side,n,stop:[P.x,P.z],peak});
      check(n<=250&&peak<.21,'Blocked cottage corridor',doors.at(-1));
    }
    let plants=0;
    for(const m of N.UNDERGROWTH.meshes)for(const c of m.userData.cells)for(let k=0;k<c.matrices.length;k+=16){
      const x=c.matrices[k+12],z=c.matrices[k+14];
      if(Math.abs(x-h.x)<h.w/2&&Math.abs(z-h.z)<h.d/2)plants++;
    }
    check(!plants,'Plants in room',i,plants);
    cover.push({i,plants,nav:Array.from({length:11},(_,j)=>V.block[N.navIdx(h.x,h.z+j-5)])});
    check(cover.at(-1).nav.every(k=>!k),'Navigation closed the hallway',i,cover.at(-1).nav);
    for(const side of [-1,1])for(const dx of [-2.64,0,2.64]){
      set(h.x,h.z,0);
      const z=N.spawnZombie('runner',h.x+dx,h.z+side*5.22,3);
      Object.assign(z,{speed:4.8,yaw:side>0?0:Math.PI,sleep:0,lane:Math.sign(dx),losT:0});
      z.hunt.style='';z.hunt.hold=6;
      let reach=50;
      for(let k=0;k<375&&P.hp>=100;k++){
        N.run(1);reach=Math.min(reach,Math.hypot(z.x-P.x,z.z-P.z));
      }
      pursuits.push([i,side,dx,round(reach),P.hp,round(z.x),round(z.z),z.state,z.moveName,z.tok,z.los]);
      check(P.hp<100&&reach<2.15,'Unreachable player in cottage',pursuits.at(-1));
    }
  }
  for(const road of [116,142]){
    set(-57,road,-Math.PI/2);I.keys={KeyW:true,ShiftLeft:true};
    N.run(1220);
    check(P.x>56&&Math.abs(P.z-road)<.2,'Blocked crossing',road,P.x,P.z);
  }
  I.keys={};N.play();
  return {porches,doors,cover,pursuits,gaps,failures,walk:V.walk.length};
 });
 save('frontage',report);
 console.log(report.porches.length,'porches at 3 rates,',report.doors.length,'through routes,',report.pursuits.length,'indoor pursuits,',report.failures.length,'failures',report.failures.slice(0,8));
 assert.equal(report.failures.length,0);
};

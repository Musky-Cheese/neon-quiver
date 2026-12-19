// Run in test/rebirth.cjs with either renderer. Capture real skinned
// joints on every step and exercise the blast crossing at several phases.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const log=await page.evaluate(()=>{
    const n=NQ,g=n.GAME,out=[],old=n.AUD.fallThump;
    let hits=0;
    n.AUD.fallThump=()=>hits++;
    try{
      for(const hz of [20,24,30,40,60,90,120,144])for(const id of ['walk','charge','leg','cross','back','blast','helmet','head']){
        n.play();resetScene([0,30,0,-.13]);
        n.navUpdate(0,30);n.OBJ.armed=false;
        Object.assign(g,{wave:4,bannerT:0,toSpawn:1,spawnT:1e5,intermission:false});
        const run=id==='charge'||id==='leg',v=run?6.4:id==='walk'?0:1.34;
        const x=run?-1:0,z=n.spawnZombie(id==='helmet'?'brute':run?'runner':'walker',x,25.85,4);
        Object.assign(z,{yaw:Math.PI*.5,scale:1,lane:0,flank:0,los:true,losT:3,side:1,seed:.71});
        for(let j=0;j<21;j++){
          n.step(1/60);
          Object.assign(z,{x,z:25.85,yaw:Math.PI*.5,sp:v,mvx:v,mvz:0,speed:v||.01,mv:Math.min(1,v)});
        }
        const dead=g.kills;
        const part=id==='leg'?'legs':id==='head'||id==='helmet'?'head':'body';
        const direction=id==='back'?[1,0,0]:id==='cross'?[0,0,-1]:[-1,0,0];
        if(id==='blast')n.killTest(z,part,direction,z.b,1,true);
        else n.dmgTest(z,500,part,part==='head'?z.head:id==='leg'?z.knL:z.b,direction);
        if(z.wallPin||!z.dead||g.kills!==dead+1)throw Error('Blocked lane or missing credit');
        hits=0;
        let palm=10,toe=10,knee=10,elbow=10,palmEnd=10,peak=0;
        let touch=0,lowest=10,highest=-1,pitch=0,rise=0,velocity=0;
        for(let i=0;i<2*hz;i++){
          const last=z.head.slice();
          n.step(1/hz);
          const r=z.rig,B=r.B;
          palmEnd=10;
          for(const k of ['L','R']){
            const e=B['ankle'+k].matrixWorld.elements,shoe=r.shoes[k];
            const y=e[13]-e[5]*shoe.depth+Math.min(e[9]*shoe.toe,-e[9]*shoe.heel);
            toe=Math.min(toe,y);
            const t=B['grip'+k]?.matrixWorld.elements;
            if(t)palmEnd=Math.min(palmEnd,t[13]-.076*t[5],t[13]);
            knee=Math.min(knee,B['knee'+k].matrixWorld.elements[13]);
            elbow=Math.min(elbow,B['elbow'+k].matrixWorld.elements[13]);
          }
          if(i)peak=Math.max(peak,Math.hypot(...last.map((q,j)=>q-z.head[j]))*hz);
          palm=Math.min(palm,palmEnd);
          const values=[...z.head,...z.a,...z.b,...z.ftL,...z.ftR,z.yaw,z.pitch,z.roll];
          if(!values.every(Number.isFinite))throw Error(id+' lost a joint');
          velocity=Math.max(velocity,Math.hypot(...last.map((p,j)=>p-z.head[j]))*hz);
          if(z.landed&&!touch)touch=z.dieT;
          lowest=Math.min(lowest,z.ftL[1],z.ftR[1]);
          highest=Math.max(highest,z.head[1]);
          rise=Math.max(rise,z.y);
          pitch=Math.max(pitch,Math.abs(z.pitch));
        }
        out.push({id,hz,palm,palmEnd,knee,toe,elbow,peak,lowest,highest,velocity,pitch,touch,rise,hits,dx:z.x-x,dz:z.z-25.85,
          head:z.head[1],chest:z.b[1],hip:z.a[1],helmet:z.helmetGone,shed:z.headless||z.jawGone,
          settled:z.settled,back:z.fallBack});
      }
    }finally{n.AUD.fallThump=old}
    return out;
  });
  save('landing',log);
  for(const row of log){
    const {id,touch,hits,dx,dz,pitch,rise,head,chest,hip}=row,details=JSON.stringify(row);
    assert.ok(row.settled&&hits===1&&touch>.21&&touch<1.34,details);
    assert.ok(pitch<=1.5001&&head<.338&&chest<.347&&hip<.3,details);
    assert.ok(head>.044&&chest>.044&&hip>.044,details);
    assert.ok(row.toe>-.009&&row.palm>.004&&row.knee>.014&&row.elbow>.03,details);
    assert.ok(row.peak<(id==='blast'?16:11.6),details);
    assert.equal(row.helmet,id==='helmet',details);assert.equal(row.shed,false,details);
    if(id==='charge'||id==='leg')assert.ok(!row.back&&dx>.47&&dx<1.1,details);
    if(id==='walk')assert.ok(row.back&&dx<0&&dx>-.44,details);
    if(id==='cross')assert.ok(dz<-.126&&Math.abs(dx)<.51,details);
    if(id==='blast')assert.ok(rise>.21&&row.back,details);
    if(id==='back')assert.ok(!row.back&&dx>.3,details);
  }
  console.log('Landings',log.length,'contacts',log.reduce((n,x)=>n+x.hits,0));
};

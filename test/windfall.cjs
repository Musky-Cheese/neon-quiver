const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async(page,save)=>{
  const r=await page.evaluate(()=>{
    const N=NQ,W=N.WINDFALL,P=W.pieces;
    resetScene([-6,16,0,-.51]);
    const count=P.length,paper=P.filter(p=>!p.leaf).length;
    const check=()=>P.every(p=>p.y>=0&&Number.isFinite(p.x+p.z+p.pitch+p.roll+p.yaw+p.y+p.spin)&&N.looseClear(p.x,p.z,p.r));
    const hits=[];
    let steps=0,valid=true;
    for(const hz of [30,60,120])for(const [wet,snow] of [[0,0],[1,0],[.34,.85]]){
      N.resetWindfall();Object.assign(N.WX,{wet,cover:snow,flowX:0,flowZ:0});
      const got=N.stirWindfall(-6,.13,13,3.61,6.54,true);
      let peak=0;
      for(let j=0;j<hz*3;j++){
        N.updateWindfall(1/hz);steps++;
        for(const p of P)peak=Math.max(peak,p.y);
        if(!check())valid=false;
      }
      const distance=P.reduce((a,p)=>a+Math.hypot(p.x-p.u,p.z-p.v),0);
      hits.push({hz,wet,snow,got,peak,distance,active:P.filter(p=>p.active).length});
    }
    const gusts=[];
    for(const cover of [0,1]){
      N.resetWindfall();Object.assign(N.WX,{wet:cover,cover,flowX:.817,flowZ:.534});
      let peak=0;
      for(let j=0;j<720;j++){
        N.updateWindfall(1/60);steps++;
        peak=Math.max(peak,P.filter(p=>p.active).length);
        valid=valid&&check();
      }
      gusts.push({cover,peak,distance:P.reduce((a,p)=>a+Math.hypot(p.x-p.u,p.z-p.v),0)});
    }
    // Fire an actual projectile at a dry paving slab beside the nearest
    // drain. Force calm air so only the arrow impact can move the litter.
    Object.assign(N.WX,{state:'dry',forced:'dry',wet:0,cover:0,wind:0,flowX:0,flowZ:0,storm:0});
    N.resetWindfall();
    const point=P[0];
    N.pose({...home,x:point.x,z:point.z+3.632});
    N.shootAt(point.x,.112,point.z);
    N.run(8);
    const arrow=P.filter(p=>p.active).length;
    N.resetWindfall();
    N.scuffWindfall(P[0].x,.021,P[0].z,null);
    const player=P.filter(p=>p.active).length;
    N.resetWindfall();N.scuffWindfall(P[0].x,.021,P[0].z,{crawl:false});
    const walker=P.filter(p=>p.active).length;
    N.resetWindfall();N.explode(-6,.18,13,3.77);
    const blast=P.filter(p=>p.active).length;
    N.resetWindfall();
    const rest=P.every(p=>p.x===p.u&&p.z===p.v&&p.y===0&&!p.active);
    return {count,paper,steps,hits,valid,gusts,arrow,player,walker,blast,rest,
      points:P.slice(0,5).map(({x,z,leaf})=>({x,z,leaf}))};
  });
  save('windfall',r);
  console.log(r);
  for(const key of ['rest','kick','lift','land']){
    const result=await page.evaluate(key=>{
      const N=NQ,W=N.WINDFALL;
      if(key==='rest'){
        N.play();
        if(N.PART.alive||N.PART.n||N.DLIGHTS.length||N.SHAKE.amt||N.FLOATS.length||N.ARCS.length)throw Error('Retry carried effects');
        resetScene([-6,14.96,0,-.804]);N.resetWindfall();
        N.DBG.noVM=true;N.DREAD.on=false;N.DREAD.next=1e6;
        Object.assign(N.WX,{state:'dry',forced:'dry',wet:.261,cover:0,flowX:0,flowZ:0,precip:0,snow:0});
      }else{
        if(key==='kick')N.stirWindfall(-6,.141,13.17,2.61,4.844,true);
        for(let j=0;j<(key==='kick'?4:key==='lift'?10:126);j++)N.updateWindfall(1/60);
      }
      for(let i=0;i<11;i++)N.renderOnce();
      let error=0,checked=0;
      for(const p of W.pieces){
        if((p.x+6)**2+(p.z-14.96)**2>36)continue;
        const m=p.m,b=p.mesh.attributes.position.array;
        let low=Infinity;
        for(let i=0;i<b.length;i+=3)low=Math.min(low,m[1]*b[i]+m[5]*b[i+1]+m[9]*b[i+2]+m[13]);
        error=Math.max(error,Math.abs(low-N.looseHeight(p.x,p.z)-p.y));checked++;
      }
      return {error,checked,image:snap()};
    },key);
    fs.writeFileSync(path.join(process.argv[2],'forms-'+key+'.jpg'),Buffer.from(result.image,'base64'));
    console.log(key,result.error,result.checked);
    assert.ok(result.checked>=5&&result.error<.00001);
  }
  await page.evaluate(()=>{NQ.DBG.noVM=false;NQ.resetWindfall()});
  assert.ok(r.count>66&&r.count-r.paper<=80&&r.paper<=32&&r.valid&&r.rest);
  assert.ok(r.arrow&&r.blast&&r.player&&r.walker);
  for(let i=0;i<9;i+=3){
    const [dry,wet,snow]=r.hits.slice(i,i+3);
    assert.ok(dry.distance>wet.distance&&wet.distance>snow.distance&&dry.peak>wet.peak&&snow.peak<.21);
    assert.ok(dry.got>=5&&dry.peak>.31);
  }
  assert.ok(r.hits.every(h=>!h.active));
  for(const [i,h] of r.hits.entries()){
    assert.ok(Math.abs(r.hits[i%3].distance-h.distance)<.00001);
    assert.ok(Math.abs(r.hits[i%3].peak-h.peak)<.004);
  }
  assert.ok(r.gusts[0].peak>0&&r.gusts[0].distance>r.gusts[1].distance);
};

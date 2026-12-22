// Recreate real releases, including the initial 40 cm from the
// player's eye to the launch point. Check both sides of every window.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(()=>{
    const N=NQ,P=N.PLAYER,B=N.BOW;
    const result={through:[],stops:[],flights:[],fans:[],pierce:[]};
    const reset=(pt=[0,26,0,0,26])=>{
      N.play();N.DREAD.on=false;N.DREAD.next=1e6;
      resetScene(pt);N.pose({...home,eyeH:1.63,swayX:0,swayY:0,vy:0});P.sink=0;
    };
    const release=(type=0,recurve=false,power=1)=>{
      P.ammo[type]=6;B.recurve=recurve;N.bow('drawing',power,type);
      N.fire(type,N.bowRelease());return N.PROJ.at(-1);
    };
    for(const b of N.GLASS_BAYS)for(const sign of [-1,1]){
      reset([b.x+sign*b.s*1.346,b.z+sign*b.c*1.346,Math.atan2(b.s,b.c)+(sign<0?Math.PI:0)]);
      N.INPUT.keys.KeyW=true;N.run(38);N.INPUT.keys.KeyW=false;
      const stop=sign*((P.x-b.x)*b.s+(P.z-b.z)*b.c);
      result.stops.push(stop);
      N.pose({swayX:0,swayY:0});
      const a=release(0);N.step(1/60);
      if(!a.drop||a.drop.bay!==b||!b.broken)result.through.push([b.id,sign,stop]);
    }
    const sound=N.AUD.split;
    let fan;
    try{
      N.AUD.split=function(){const a=N.PROJ.at(-1);fan=[a.x,a.y,a.z];return sound.apply(this,arguments)};
      for(const hz of [20,24,30,40,50,60,90,120,144,165,240])for(const recurve of [false,true]){
        for(const type of [0,2,3,4,7,8]){
          reset();
          const a=release(type,recurve),start=[a.x,a.y,a.z];
          const duration=.2;
          for(let t=0;t<duration-1e-10;t+=1/hz)N.step(Math.min(1/hz,duration-t));
          result.flights.push({hz,type,recurve,dx:a.x-start[0],dy:a.y-start[1],dz:a.z-start[2]});
        }
        reset();fan=null;
        const split=release(6,recurve),start=[split.x,split.y,split.z],d=Math.abs(split.vz)*.04;
        for(let t=0;t<.1-1e-10;t+=1/hz)N.step(Math.min(1/hz,.1-t));
        result.fans.push({hz,recurve,d,actual:fan&&start[2]-fan[2],count:N.PROJ.length,
          times:N.PROJ.map(a=>a.age),inherited:N.PROJ.every(a=>a.flight===split.flight)});
      }
    }finally{N.AUD.split=sound}
    for(const hz of [20,30,60,120,240]){
      const b=N.GLASS_BAYS[2];
      reset([b.x-b.s*1.8,b.z-b.c*1.8,Math.atan2(b.s,b.c)+Math.PI,0]);
      const a=release(3),orig=[a.x,a.z];
      N.step(1/hz);
      const actual=Math.hypot(a.x-orig[0],a.z-orig[1]);
      const error=Math.abs(actual-Math.hypot(a.vx,a.vz)/hz);
      result.pierce.push({hz,actual,error,broken:b.broken});
    }
    // Decode the very matrices submitted for a real arrow on wet
    // paving. The free end should overshoot in both directions but
    // neither the entry point nor the embedded tip can move with it.
    result.bends=[];
    for(const recurve of [false,true]){
      reset([1.11,19.38,0,-.594]);N.pose({pitch:-.594});
      const a=release(0,recurve);
      for(let j=0;j<24&&!a.stuck;j++)N.step(1/240);
      if(!a.contact)throw Error('Expected road contact');
      const at=[a.contact.x,a.contact.y,a.contact.z],d=a.dir.slice();
      for(const t of [0,.017,.052,.1,.133,.26,.5,.75]){
        a.stuckT=t;N.renderOnce();
        const draw=N.WORLD_ITEMS;
        const station=.5-a.embed/.78;
        let error=Infinity,marker=0;
        for(const {m} of draw.a.slice(0,draw.n)){
          if(Math.abs(Math.hypot(m[4],m[5],m[6])-.78)>1e-5)continue;
          const delta=s=>d.map((v,j)=>m[12+j]+m[4+j]*s+m[j*4+3]*Math.max(0,m[15]-s)**2
            -at[j]-v*(s-station)*.78);
          const drift=Math.max(Math.hypot(...delta(station)),Math.hypot(...delta(.5)));
          if(drift>1e-5)continue;
          marker++;
          if(drift>=error)continue;
          error=drift;
          const end=delta(-.5),mid=delta((station-.5)*.5);
          result.bends.push({recurve,t,drift,end,mid});
        }
        if(marker!==2)throw Error('Shaft and nock lost contact at '+t+' s');
      }
    }
    return result;
  });
  save('shaft-clock',data);
  const f=data.flights.filter(q=>q.type===0&&!q.recurve).map(q=>q.dy);
  const spread=Math.max(...f)-Math.min(...f);
  const summary={leaks:data.through.length,stops:data.stops.length,dropSpread:spread,
    fan:data.fans.filter(q=>!q.recurve).map(q=>+q.actual?.toFixed(3)),
    piercing:data.pierce.map(p=>+p.error.toFixed(4))};
  console.log(summary);
  assert.equal(data.through.length,0,'arrow bypassed a closed pane');
  assert.ok(data.stops.every(v=>v>=.31&&v<.68));
  for(const r of data.flights){
    const ref=data.flights.find(q=>q.type===r.type&&q.recurve===r.recurve);
    assert.ok(Math.hypot(r.dx-ref.dx,r.dy-ref.dy,r.dz-ref.dz)<.0001,'drift at '+r.hz+' Hz');
  }
  for(const r of data.fans){
    assert.ok(r.count===3&&r.inherited);
    assert.ok(Math.abs(r.actual-r.d)<.0001&&r.times.every(t=>Math.abs(t-.06)<.000001),'irregular fan at '+r.hz);
  }
  assert.ok(data.pierce.every(r=>r.error<.00001),'Piercer lost part of a step');
  assert.ok(data.pierce[0].broken);
  for(const recurve of [false,true]){
    const series=data.bends.filter(a=>a.recurve===recurve);
    assert.equal(series.length,8);
    const mags=series.map(a=>Math.hypot(...a.end));
    assert(mags[1]>.025&&mags[1]<.048&&mags[6]<.001&&mags[7]<.00001);
    assert(series[1].end.reduce((s,v,k)=>s+v*series[2].end[k],0)<0,'No rebound');
    for(const pose of series){
      const n=Math.hypot(...pose.end),h=Math.hypot(...pose.mid);
      assert(pose.drift<.00001&&Math.abs(n*.25-h)<.00001,'Contact slid or whole arrow pivoted');
    }
  }
};

// Playwright driver under test/rebirth.cjs. Use movement controls to
// enter and leave the three shops and to try walking through each seat.
module.exports=async(page,save)=>{
  const summary=await page.evaluate(()=>{
    const n=NQ,p=n.PLAYER,world=n.WORLD,g=n.GAME;
    const rooms=n.STREET_DETAIL.plots.filter(q=>q.type==='ramen'),bodies=world.circles.filter(s=>s.stool);
    const report=[];
    if(rooms.length!==3||bodies.length!==19)throw Error('diner count '+rooms.length+' '+bodies.length);
    const check=(pass,what,more)=>{if(!pass)throw Error(what+' '+JSON.stringify(more))};
    for(const r of rooms){
      n.play();
      const s=Math.sin(r.yaw),c=Math.cos(r.yaw);
      const local=(x,z)=>[(x-r.x)*c-(z-r.z)*s,(x-r.x)*s+(z-r.z)*c];
      const pos=(x,z)=>[r.x+c*x+s*z,r.z-s*x+c*z,r.yaw+Math.PI,-.068];
      resetScene(pos(0,-1.4));g.interT=10000;n.INPUT.keys={KeyW:true};
      n.run(58);const enter=local(p.x,p.z);
      check(enter[1]>2.6,'blocked threshold',[r.x,enter]);
      n.INPUT.keys={KeyS:true};n.run(69);const exit=local(p.x,p.z);
      check(exit[1]<-.44,'blocked exit',[r.x,exit]);
      n.INPUT.keys={};const seats=[];
      for(const q of bodies){
        const [x,z]=local(q.x,q.z);
        if(Math.abs(x)>r.w/2||z<0||z>r.d)continue;
        check(n.groundAt(q.x,q.z,.86,.03)===q.h,'stool support',q);
        resetScene(pos(x,z-1.2));n.INPUT.keys.KeyW=true;
        n.run(25);n.INPUT.keys.KeyW=false;
        const offset=local(p.x,p.z)[1]-z;
        check(offset<-.33&&offset>-.92,'stool collision',{x,z,offset});
        seats.push({x,z,offset});
      }
      report.push({room:r.x,enter,exit,seats});
    }
    return report;
  });
  console.log('Diners',summary.map(a=>[a.room,a.enter,a.exit,a.seats.length]));save('diner',summary);
};

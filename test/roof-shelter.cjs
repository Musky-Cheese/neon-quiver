// Run via test/rebirth.cjs with a rainy Look. Check the actual roof texture,
// player ground, dry lens and projectile collision, independent of captures.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const data=await p.evaluate(()=>{
    resetScene([16,94.6,0,0]);
    const n=NQ,checks=[];
    const check=(pass,label,value)=>{
      if(!pass)throw Error(label+' '+JSON.stringify(value));
      checks.push({label,value});
    };
    const tex=n.NQU.uIndoor.value.image,B=n.NQU.uOccB.value;
    const read=(x,z)=>tex.data[Math.floor((z-B.y)*B.w*tex.height)*tex.width+Math.floor((x-B.x)*B.z*tex.width)]*.1;
    for(const [x,z,covered] of [[16,94.75,1],[11.31,92.27,1],[11.98,91.27,0],[16,90.8,0],[22,95.36,0],[10.02,95,0]]){
      n.pose({x,z,y:.05});n.run(3);n.renderOnce();
      check(n.LENS.cover===covered,'Lens '+[x,z],n.LENS.cover);
      check(covered?read(x,z)>=4.92:!read(x,z),'Roof map '+[x,z],read(x,z));
      check(Math.abs(n.PLAYER.y-.05)<.001,'Standing surface '+[x,z],n.PLAYER.y);
    }
    Object.assign(n.LENS,{wet:.83,t:n.GAME.time,run:.72,chk:0});
    n.pose({x:16,z:94.6,y:.05});
    for(let j=0;j<29;j++){
      n.run(15);n.renderOnce();
    }
    check(n.LENS.wet<.18&&n.LENS.run<.05,'Lens dries', [n.LENS.wet,n.LENS.run]);
    for(const [pitch,target] of [[1.17,4.19],[-1.19,.05]]){
      n.clear();n.bow('drawing',1,0);n.pose({x:16,z:94.6,y:.05,yaw:0,pitch});n.fire(0,1);
      const a=n.PROJ[0]; // A shot at our own feet immediately returns to the quiver.
      n.run(6);
      const contact=a&&a.y+.05*a.dir[1];
      check(a?.stuck&&Math.abs(contact-target)<.002,'Arrow into '+target,[contact,a?.contact?.kind]);
      check(a.tok.done===(target<1),'Recovery altitude '+target,a.tok.done);
    }
    return {api:n.backend(),checks};
  });
  save('roof-shelter',data);
  assert.equal(data.checks.length,23);
  console.log('Fuel shelter and collision',data.api,data.checks.length);
};

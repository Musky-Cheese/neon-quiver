// Compare against the previous 3-axis slab loop with axes permuted,
// degenerate extents, parallel rays and casts starting exactly on a face.
const fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync('src/game.js','utf8');
const hit=new Function(code.slice(code.indexOf('function boxHit('),code.indexOf('function rayWorld('))+';return boxHit;')();
function clip(b,origin,velocity,limit){
  const low=[b.x0,b.y0,b.z0],high=[b.x1,b.y1,b.z1];
  let start=0,end=limit;
  for(let i=0;i<3;i++){
    if(Math.abs(velocity[i])<1e-9){
      if(origin[i]<low[i]||origin[i]>high[i])return Infinity;
    }else{
      let left=(low[i]-origin[i])/velocity[i],right=(high[i]-origin[i])/velocity[i];
      if(left>right)[left,right]=[right,left];
      start=Math.max(start,left);end=Math.min(end,right);
      if(start>end)return Infinity;
    }
  }
  return start;
}
let state=6241123,hits=0,count=0;
const r=()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
for(let i=0;i<16384;i++){
  const b={x0:42+r(),y0:3*r(),z0:-137+r()};
  const origin=[],velocity=[];
  for(const ax of ['x','y','z']){
    const lo=b[ax+'0'],hi=b[ax+'1']=lo+(i%13?r()*3:0);
    origin.push(i%9?lo-1+4*r():r()>.5?lo:hi);
    const angle=r();
    velocity.push(angle<.13?0:angle<.146?(r()-.5)*2e-9:r()*4-2);
  }
  for(const t of [0,.011,1,8.48,95,Infinity]){
    const expected=clip(b,origin,velocity,t),actual=hit(b,...origin,...velocity,t);
    assert.equal(actual,expected);
    count++;hits+=Number.isFinite(actual);
  }
}
assert.ok(hits>10000&&hits<count/2);
console.log(count,'slab clips matched',hits,'contacts');

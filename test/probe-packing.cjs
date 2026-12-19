// Ensure that the 64px faces and all roughness bands of all 240 views
// fit without aliasing. Keep the baker in lockstep with reflectionTile().
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('src/reflections.js','utf8'),sites=require('../baked/reflections/sites.json');
const {tile,w,h}=vm.runInNewContext(src.slice(0,src.indexOf('const REFLECT='))+
  '({tile:reflectionTile,w:REF_W,h:REF_H})',{REF_SITES:sites});
assert.equal(sites.length,240);
assert.equal(w,1536);assert.equal(h,3456);
const used=new Uint8Array(w*h);
let pixels=0;
for(const [i,s] of sites.entries()){
  const [x,y]=tile(i);
  assert.ok(s.slice(1).every(Number.isFinite));
  for(const [offset,size] of [[0,64],[128,32],[192,16],[224,16]]){
    if(size===64&&i>=96)continue;
    assert.ok(x>=0&&x+3*size<=w&&y+offset>=0&&y+offset+2*size<=h);
    for(let j=0;j<2*size;j++){
      const k=(y+offset+j)*w+x;
      for(let t=k;t<k+3*size;t++){
        if(used[t])throw Error('Overlapping probes '+i+' and '+(used[t]-1));
        used[t]=i+1;pixels++;
      }
    }
  }
}
assert.equal(pixels,96*33792+144*9216);
assert.ok(pixels/(w*h)>.86);
assert.ok(sites.length<256,'One byte per address');
console.log({cameras:sites.length,pixels,width:w,height:h,used:pixels/(w*h),saved:2*w*4*(3840-h)});

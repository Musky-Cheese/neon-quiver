// Exercise the WebGPU BatchedMesh draw loop with a synthetic encoder.
// Re-expand each run into the original ordered (draw range, instance)
// sequence that the vertex shader sees, even across alternating LODs.
const fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync('vendor/three.webgpu.js','utf8').replaceAll('\r','');
const start=code.indexOf('for ( let i = 0; i < drawCount; ) {',code.indexOf('const bytesPerElement = object._multiDrawBytesPerElement;',code.indexOf('class WebGPUBackend')));
const end=code.indexOf('} else if ( hasIndex === true )',start);
assert.ok(start>0&&end>start);
const draw=new Function('starts','counts','hasIndex','bytesPerElement','passEncoderGPU','info','object','const drawCount=counts.length;\n'+code.slice(start,end));
let seed=345268;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let total=0,calls=0;
for(const stride of [0,2,4]){
  for(let i=0;i<200;i++){
    const count=i<5?i:Math.floor(5+rand()*400);
    const starts=new Int32Array(count),counts=new Int32Array(count);
    let x=0,n=3;
    for(let j=0;j<count;j++){
      if(rand()<(i%5)/5)x=Math.floor(rand()*4)*30000;
      if(rand()<.17)n=Math.floor(rand()*4)*99+3;
      starts[j]=x*(stride||1);counts[j]=n;
    }
    const a=[],info=[],object={},add=(first,n,beg,size)=>{
      assert.equal(first,a.length);
      for(let k=0;k<n;k++)a.push([beg,size,first+k]);
    };
    draw(starts,counts,stride!==0,stride,{
      drawIndexed(size,n,offset,base,first){
        assert.ok(stride);assert.equal(base,0);add(first,n,offset*stride,size);
      },
      draw(size,n,offset,first){assert.equal(stride,0);add(first,n,offset,size)}
    },{update(o,size,n){assert.equal(o,object);info.push(size*n)}},object);
    assert.equal(a.length,count);
    let groups=0,t=0;
    for(let j=0;j<count;j++){
      if(!j||starts[j-1]!==starts[j]||counts[j-1]!==counts[j])groups++;
      assert.deepEqual(a[j],[starts[j],counts[j],j]);t+=counts[j];
    }
    assert.equal(info.length,groups);
    assert.equal(info.reduce((a,v)=>a+v,0),t);
    total+=count;calls+=groups;
  }
}
console.log(total,'ordered ranges,',calls,'instanced calls');

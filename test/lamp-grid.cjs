// node test/lamp-grid.cjs. Independent sphere vs cell membership for
// the WebGL2 fragment lookup, including the six open ends of the grid.
const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('src/cluster.js','utf8');
const first=source.indexOf('function newLampGrid()'),end=source.indexOf('const GL_BINS=',first);
assert(first>=0&&end>first);
const {newLampGrid,fillLampGrid}=new Function(source.slice(first,end)+
  '\nreturn {newLampGrid,fillLampGrid}')();
const grid=newLampGrid(),data=grid.data;
let seed=81548,candidates=0,checked=0,overflow=0;
function rnd(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
const lookup=data.subarray(768*4,4096);
const reference=Float32Array.from(lookup,()=>rnd());
lookup.set(reference);
function check(cam,light,count,reach=1){
  const air={pos:[],col:[],count:{value:count}},near=[];
  for(let i=0;i<light.length;i++){
    const [x,y,z,w]=light[i];
    if(i<count){
      air.pos.push({x,y,z,w});
      air.col.push({x:i,y:i+.25,z:i+.5});
    }else near.push({p:[x,y,z],r:w,c:[i,i+.25,i+.5],rad:i%2?0:1.75,k:.5});
  }
  fillLampGrid(grid,cam,air,near,reach);
  assert.deepEqual(lookup,reference);
  assert.equal(grid.active,light.length);
  assert.ok(grid.packed*4<=data.length);
  assert.equal(grid.x%6+0,0);
  assert.equal(grid.z%6+0,0);
  const spheres=[];
  for(let i=0;i<light.length;i++){
    const p=4*i,v=i<count?1:.5;
    assert.deepEqual(Array.from(data.subarray(p,p+4)),light[i].map((x,j)=>Math.fround(j===3&&i>=count&&!(i%2)?x*reach:x)));
    assert.deepEqual(Array.from(data.subarray(4096+p,4100+p)),[i*v,(i+.25)*v,(i+.5)*v,i<count||i%2?1:-1.75]);
    spheres.push([data[p]-grid.x,data[p+1]+6-.1875,data[p+2]-grid.z,(data[p+3]+.001)**2]);
  }
  const delta=(i,v,n)=>v<i*6&&i>0?i*6-v:v>(i+1)*6&&i+1<n?v-(i+1)*6:0;
  let failed=0;
  const seen=new Uint8Array(light.length);
  for(let cell=0;cell<6144;cell++){
    const u=cell%32,w=(cell>>5)%32,v=cell>>10;
    const address=data[8192+4*cell],n=data[8193+4*cell];
    seen.fill(0);
    if(address===1966){failed++;assert.equal(n,light.length)}
    else assert.ok(address>=8192&&address+Math.ceil(n/8)<=grid.packed);
    for(let k=0;k<n;k++){
      const word=data[4*address+(k>>1)];
      const index=(word>>((k%2)*10))&1023;
      assert.ok(index<light.length&&!seen[index],'invalid or repeated light '+index);
      seen[index]=1;
    }
    for(let i=0;i<spheres.length;i++){
      const s=spheres[i];
      const d2=delta(u,s[0],32)**2+delta(v,s[1],6)**2+delta(w,s[2],32)**2;
      if(d2<s[3]-1e-8){
        candidates++;
        if(!seen[i])throw Error('lost sphere '+i+' from '+cell);
      }else if(d2>s[3]+1e-8&&address!==1966&&seen[i])throw Error('spurious light '+i+' in '+cell);
    }
    checked++;
  }
  assert.equal(failed,grid.overflow);
  overflow+=failed;
}
for(const n of [656,1,0,113,16,0,514,42,639]){
  const x=(rnd()-.5)*416,z=(rnd()-.42)*494;
  const batch=Array.from({length:n},(_,i)=>[x+(rnd()-.5)*257,(rnd()-.285)*59,z+(rnd()-.5)*254,
    i%11===0?18:.13+16.5*rnd()]);
  check([x,1.62,z],batch,Math.min(16,n),n%2?.64:1);
}
assert.equal(overflow,0);
// A ceiling light belongs to the storey above the pavement. The
// small point on the split must still illuminate both sides.
check([0,1.62,0],[[.5,3,.5,2.72],[1,.1875,1,.003],[.5,-1.25,.5,.58]],3);
assert.equal(grid.counts[16*32+16],2);
assert.equal(grid.counts[1024+16*32+16],2);
assert.equal(grid.overflow,0);
// Crowding and a larger-than-normal range exercise both fallback paths.
// A fresh sparse row must ignore every stale index from the previous draw.
check([0,0,0],Array.from({length:656},(_,i)=>[.5+i*.0001,0,-.5,10]),16);
assert.ok(overflow>0);
const dense=overflow;
check([-.001,0,5.999],Array.from({length:62},(_,i)=>[1+i*.0001,0,0,244]),6);
assert.ok(overflow>dense);
check([6,6,-6],[[0,0,0,6],[-96,0,-96,.24],[96,0,96,.24],[96,36,96,11.999]],2);
check([0,0,0],[],0);
// Equal spheres with different colours should sum exactly once. A
// change of reach, glow width or falloff leaves a distinct lobe.
const strip={p:[2,3,2],r:9,rad:.6,k:3,c:[.5,.25,.125]};
const variants=[strip,{...strip,c:[.25,.25,1]},strip,
  {...strip,r:7},{...strip,rad:.2},{...strip,rad:0},{...strip,p:[2.00015,3,2]}];
fillLampGrid(grid,[0,0,0],{count:{value:0}},variants,1);
assert.deepEqual(Array.from(data.subarray(4096,4099)),[3.75,2.25,3.75]);
assert.equal(grid.counts[1024+16*32+16],5);
assert.equal(grid.active,5);
assert.throws(()=>fillLampGrid(grid,[0,0,0],{count:{value:0}},Array(657),1),/capacity/);
assert.deepEqual(lookup,reference);
console.log(checked,'cells',candidates,'intersections',overflow,'over-budget cells checked');

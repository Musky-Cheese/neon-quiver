// node test/city-cells.cjs. Use the bundled Three math and run the
// browser's Blob worker body unchanged, including transferable buffers.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {Worker:Thread}=require('node:worker_threads');
const {resolveObjectURL}=require('node:buffer');
const T=require('../vendor/three.core.js');
const src=f=>fs.readFileSync('src/'+f+'.js','utf8').replaceAll('\r','');
function part(file,first,stop){
  const text=src(file),a=text.indexOf(first),b=text.indexOf(stop,a);
  assert(a>=0&&b>a);return text.slice(a,b);
}
class Worker {
  constructor(url){
    this.body=resolveObjectURL(url).text();
    this.pending=[];this.dead=false;
    this.body.then(code=>{
      if(this.dead)return;
      const head="const {parentPort:p}=require('node:worker_threads');const self={postMessage:(a,b)=>p.postMessage(a,b)};\n";
      this.thread=new Thread(head+code+'\np.on("message",data=>self.onmessage({data}));',{eval:true});
      this.thread.on('message',data=>this.onmessage({data}));
      this.thread.on('error',e=>this.onerror({preventDefault(){},error:e}));
      for(const data of this.pending)this.thread.postMessage(data);
    });
  }
  postMessage(data){this.pending.push(data)}
  terminate(){this.dead=true;this.thread?.terminate()}
}
const load=worker=>new Function('THREE','Worker','navigator',[
  part('engine',"'use strict';",'/* ---------------- renderer'),
  part('engine','let GEO_EMIT','/* ---------------- Unit meshes'),
  'const WORLD_CHUNK_SIZE=56,WORLD_FAR_CHUNK=168;',
  part('r3','function weldVerts','// The same lossless clean-up'),
  'return {Geo,M4,spatialChunks,unpackWorldCell,prepareWorldCells};'
].join('\n'))(T,worker,{hardwareConcurrency:12,deviceMemory:8});
(async()=>{
  const {Geo,M4,spatialChunks,unpackWorldCell,prepareWorldCells}=load(Worker);
  const a=new Geo(),b=new Geo(2);
  for(let j=0;j<440;j++){
    const m=M4.trs(M4.create(),(j%21-11)*9,1,-Math.floor(j/21)*7,.12,.3,-.29,3,4,5);
    for(const g of [a,b]){
      g.box(m,[.124,.236,.765],0,j%5===0?14:j%61===1?2:j%37===5?3.375:j%13===2?1.2:j%11===3?9.4:4);
      // Mark up the authored buffer in place before the next growth.
      const v=g.v;v[v.length-2]=j/29;
      assert.equal(v.length,11*g.n);
    }
  }
  const one=a.build(),two=b.finishGroup();
  for(const k of Object.keys(one.attributes))assert.deepEqual(one.attributes[k].array,two.attributes[k].array);
  assert.deepEqual(one.index.array,two.index.array);
  const source={near:one,garden:two};
  const result=await prepareWorldCells(source);
  assert.equal(result.size,2);
  for(const [name,g] of Object.entries(source)){
    const group=result.get(g);
    assert.deepEqual(group,spatialChunks(g,56,name==='near'));
    const paved=group.filter(c=>unpackWorldCell(c).userData.pavers);
    assert.equal(paved.length,name==='near'?1:0);
    assert.equal(group.some(c=>unpackWorldCell(c).userData.leaves),name==='near');
    assert.equal(group.reduce((a,c)=>a+c.index.length,0),one.index.count);
    for(const c of group){
      const mesh=unpackWorldCell(c),pos=mesh.attributes.position;
      assert.equal(mesh.userData.cullBox,mesh.boundingBox);
      if(name==='near'){
        const a=mesh.attributes.nqm;
        for(let j=0;j<a.count;j++){
          const finish=Math.round(a.getY(j));
          assert.equal(finish===2||finish===3,mesh.userData.pavers);
          assert.equal(finish===1||finish===9,mesh.userData.facade);
          assert.equal(a.getY(j)===14,mesh.userData.leaves);
        }
      }
      assert(mesh.index.array instanceof Uint16Array);
      for(let i=0;i<pos.count;i++){
        const p=new T.Vector3().fromBufferAttribute(pos,i);
        assert(mesh.boundingBox.containsPoint(p));
        assert(mesh.boundingSphere.distanceToPoint(p)<1e-6);
      }
    }
  }
  // A blocked worker, including construction denied by CSP, leaves the
  // input available for the synchronous kernel.
  for(const W of [undefined,class {constructor(){throw Error('unavailable')}}]){
    assert.equal((await load(W).prepareWorldCells(source)).size,0);
    assert.deepEqual(result.get(one),spatialChunks(one,56,true));
  }
  console.log('City packing verified',one.attributes.position.count,'vertices,',result.get(one).length,'cells');
})().catch(e=>{console.error(e.stack);process.exitCode=1});

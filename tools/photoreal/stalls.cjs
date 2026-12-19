// Export the individual local recipes before city transforms. Assets are
// shared by every occurrence of the same stall in the market.
// node test/rebirth.cjs build/stalls webgpu test tools/photoreal/stalls.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const manifest=await p.evaluate(()=>{
    const {width,height,firstRow,layout,vertices,stock,surfaces}=NQ.STALL_LIGHT;
    return {width,height,firstRow,layout,vertices,stock,surfaces};
  });
  const M=manifest;
  console.log(M.layout,M.stock.length,'prototypes',M.vertices,'verts',M.surfaces.length,'faces');
  assert.ok(M.vertices<=M.width*(M.height-M.firstRow)*3&&M.vertices>10000);
  assert.equal(M.surfaces.length,32);
  for(const row of M.stock){
    const data=await p.evaluate(key=>{
      const encode=t=>{
        const b=new Uint8Array(t.buffer,t.byteOffset,t.byteLength);
        let s='';
        for(let j=0;j<b.length;j+=24000)s+=String.fromCharCode(...b.subarray(j,j+24000));
        return btoa(s);
      };
      const g=NQ.STALL_LIGHT.sources.get(key),a=g.attributes;
      const packed=new Float32Array(a.position.count*10);
      for(let i=0;i<a.position.count;i++){
        const j=i*10;
        for(let k=0;k<3;k++){
          packed[j+k]=a.position.getComponent(i,k);
          packed[j+k+3]=a.normal.getComponent(i,k);
          packed[j+k+6]=a.color.getComponent(i,k);
        }
        packed[j+9]=Math.max(0,a.nqm.getX(i));
      }
      return {v:encode(packed),i:encode(Uint32Array.from(g.index.array))};
    },row.key);
    for(const k of ['v','i'])fs.writeFileSync(path.join(process.argv[2],row.key+'.'+k),Buffer.from(data[k],'base64'));
  }
  save('stalls',M);
};

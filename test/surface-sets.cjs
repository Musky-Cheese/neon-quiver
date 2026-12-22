// Inspect all material IDs, including preallocated world and weapon batches.
module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const seen=new Set(),groups={},geoBytes={},unique=new Set(),meshes={},missed=[];
    function query() {
      NQ.scene.traverse(m=>{
        const g=m.geometry,a=g?.attributes.nqm,mat=m.material;
        if(!g||seen.has(g))return;
        seen.add(g);
        {
          let bytes=0;
          for(const buff of [g.index,...Object.values(g.attributes)]) {
            const b=buff?.array?.buffer;
            if(!b||unique.has(b))continue;
            unique.add(b);bytes+=b.byteLength;
          }
          const family=m.name?.split('-')[0]||mat?.nqKind||'unlabelled';
          geoBytes[family]=(geoBytes[family]||0)+bytes;
          meshes[family]=(meshes[family]||0)+1;
        }
        if(!a||!mat.nqKind)return;
        const ids=NQ.surfaceIDs(mat,m);
        const key=mat.nqKind+' '+Object.keys(mat.defines).filter(k=>k.startsWith('NQ_')).join('+')+(m.isBatchedMesh?' batched':'');
        const group=groups[key]??={};const values=new Set();
        for(let i=0;i<a.count;i++)values.add(+(a.getY(i)).toFixed(4));
        for(const id of values){
          const finish=Math.round(id);
          if(ids&&!ids.includes(finish))missed.push({key,finish,mesh:m.name,id});
          group[finish]=(group[finish]||0)+1;
        }
      });
    }
    query();
    resetScene([-5,14,.01,0]);
    for(const type of [0,2,3,4,6,7,8]){NQ.bow('drawing',1,type);NQ.renderOnce();query();}
    return {groups,missed,geoBytes,meshes,heap:performance.memory?.usedJSHeapSize};
  });
  save('surfaces',result);
  const assert=require('node:assert/strict');
  assert.deepEqual(result.missed,[],'a material finish was pruned from its geometry');
  assert.ok(Object.entries(result.groups).some(([k,v])=>k.includes('NQ_PARK')&&v[14]),'no cutout canopy');
  assert.ok(!result.groups['static '][14],'canopy in opaque city');
  const street=result.groups['static NQ_PAVERS'];
  assert.equal(street[2],1,'the two squares should share one draw');
  assert.ok(street[3]>0,'missing road and stencil pass');
  for(const id of [1,2,3,9])assert.ok(!result.groups['static '][id],'mixed finish '+id);
  const panels=result.groups['static NQ_WALL'];
  assert.ok(panels[1]&&panels[9],'window finish missing');
  assert.ok(Object.keys(result.groups).length>=10);
  console.log('Geometry backing stores',Math.round(Object.values(result.geoBytes).reduce((a,b)=>a+b,0)/1e6),'MB');
};

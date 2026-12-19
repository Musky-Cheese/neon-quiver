// Inspect the real WebGPU cluster buffer after alternating low- and
// high-occupancy cells. An earlier frame may leave bytes AFTER a sentinel.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const results=await page.evaluate(async()=>{
   const N=NQ,C=N.CL,R=N.renderer;
   if(!R.backend.device)throw Error('This test needs WebGPU');
   const results=[];let view;
   const T=N.THREE;
   C.inspect=(node,camera,grid)=>{view={node,camera,grid}};
   const {NX,NY,NZ,PER}=C;
   async function read(blank){
     const {node,camera,grid}=view;
     const list=new Int32Array(await R.getArrayBufferAsync(grid));
     if(list.length!==NX*NY*NZ*PER)throw Error('unexpected buffer size '+list.length);
     let occupied=0,visited=0,peak=0,dense=0;
     for(let cell=0;cell<list.length;cell+=PER){
       let n=0;
       while(n<PER&&list[cell+n]!==0){
         if(list[cell+n]>node._count.value || list[cell+n]<0 || (n&&list[cell+n]<=list[cell+n-1]))throw Error('Stale cluster entry');
         n++;
       }
       if(n)occupied++;
       if(n===PER)dense++;
       peak=Math.max(peak,n);
     }
     if(blank&&occupied!==0)throw Error('stale light in empty frame');
     const lights=node._order.map(i=>{
        const l=node._active[i];
        if(l.decay!==1)throw Error('light has non-unit decay');
        const v=new T.Vector3().setFromMatrixPosition(l.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        return {v,r:l.distance};
     });
     // Reconstruct independent sphere/box tests on a deterministic
     // subset. Ignore only round-off ties at the surface of the sphere.
     const p=camera.projectionMatrix.elements;
     for(let cell=5;cell<NX*NY*NZ;cell+=43){
        const x=cell%NX,y=Math.floor(cell/NX)%NY,z=Math.floor(cell/(NX*NY));
        const near=node._sliceNear(z),far=node._sliceFar(z,camera.far);
        const X=(x*2/NX-1)/p[0],XX=((x+1)*2/NX-1)/p[0];
        const Y=(1-(y+1)*2/NY)/p[5],YY=(1-y*2/NY)/p[5];
        const lo=new T.Vector3(Math.min(X*near,X*far),Math.min(Y*near,Y*far),-far);
        const hi=new T.Vector3(Math.max(XX*near,XX*far),Math.max(YY*near,YY*far),-near);
        const box=new T.Box3(lo,hi);let n=0;
        for(const [i,{v,r}] of lights.entries()){
          if(n===PER)break;
          const d=box.distanceToPoint(v)-r;
          const included=list[cell*PER+n]===i+1;
          if((d<-.00025&&!included)||(d>.00025&&included))throw Error('Cell '+cell+' light '+i+' d '+d+' included '+included);
          if(included)n++;
          visited++;
        }
     }
     return {blank,occupied,visited,dense,peak,lights:lights.length,world:camera===N.camera};
   }
   try {
     N.DBG.noVM=true;
     for(const frame of [[0,26,0],[-12,43.7,3.14,-.06],[80,1,-1.6],[-4,189,.6],[218,-8,-1.4]]){
       resetScene(frame);
       for(let i=0;i<8;i++)N.renderOnce();
       results.push(await read(false));
       const {node,camera}=view,old=node.clusteredLights;
       try{node.clusteredLights=[];node.updateBefore({renderer:R,camera});results.push(await read(true));}
       finally{node.clusteredLights=old;node.updateBefore({renderer:R,camera});}
     }
   } finally{delete C.inspect;N.DBG.noVM=false;}
   return results;
 });
 save('cluster-coverage',results);
 const visits=results.reduce((s,x)=>s+x.visited,0),peak=Math.max(...results.map(q=>q.peak));
 console.log('Checked',visits,'sphere tests, max',peak,'lights per cell');
 assert.ok(peak>=5&&visits>20000);
 assert.ok(results.every(r=>r.blank?r.occupied===0:r.occupied>0));
};

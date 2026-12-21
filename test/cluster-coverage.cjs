// Inspect the real WebGPU cluster buffer after alternating low- and
// high-occupancy cells. An earlier frame may leave bytes AFTER a sentinel.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const results=await page.evaluate(async()=>{
   const N=NQ,C=N.CL,R=N.renderer;
   if(!R.backend.device)throw Error('This test needs WebGPU');
   const results=[];let view;
   const T=N.THREE;
   C.inspect=(node,camera,grid)=>{view={node,camera,grid,projection:camera.projectionMatrix.clone()}};
   const {NX,NY,NZ,PER}=C;
   // Compare every depth interval with an exhaustive search. Independently
   // sort signed view depths keeping original order at ties.
   function verifySlices(node){
     const old=node.clusteredLights,items=[];
     const camera=new T.PerspectiveCamera(70,1.5,.02,120);
     let seed=9334;
     const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
     for(let i=0;i<C.MAX+84;i++)items.push({
       visible:true,intensity:.5,distance:random()*23+.01,color:new T.Color(),userData:{},decay:1,
       matrixWorld:new T.Matrix4().makeTranslation(i*.01,0,i%7===0?0:165*(random()-.74))
     });
     try{
       for(let k=0;k<348;k++){
         const size=k<8?[0,1,159,160,161,255,1024,1081][k]:Math.floor(random()*items.length);
         camera.far=[5.6,50,110,120,1400][k%5];
         camera.matrixWorldInverse.makeRotationY(k%3===1?0:random()*Math.PI*2);
         const active=node.clusteredLights=items.slice(0,size);
         node.updateLightsTexture(camera);
         const v=new T.Vector3();
         const sorted=active.slice(0,C.MAX).map((light,i)=>({
           i,r:light.distance,d:-Math.fround(v.setFromMatrixPosition(light.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z)
         })).sort((a,b)=>a.d-b.d);
         if(node._order.length!==sorted.length||sorted.some((p,i)=>p.i!==node._order[i]))throw Error('Depth order '+k);
         for(let z=0;z<NZ;z++){
           const near=node._sliceNear(z),far=node._sliceFar(z,camera.far);
           let a=-1,b=0;
           for(let i=0;i<sorted.length;i++){
             const {d,r}=sorted[i];
             if(d+r>=near&&d-r<=far){if(a<0)a=i;b=i+1}
           }
           if(node._zData[4*z]!==Math.max(0,a)||node._zData[4*z+1]!==b)throw Error('Depth sweep '+k+' slice '+z);
         }
       }
     }finally{node.clusteredLights=old}
   }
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
     // Reconstruct sphere/box and signed plane distances on a deterministic
     // subset. Ignore only round-off ties at the surface of the sphere.
     const p=view.projection.elements;
     for(let cell=5;cell<NX*NY*NZ;cell+=43){
        const x=cell%NX,y=Math.floor(cell/NX)%NY,z=Math.floor(cell/(NX*NY));
        const near=node._sliceNear(z),far=node._sliceFar(z,camera.far);
        const X=(x*2/NX-1+p[8])/p[0],XX=((x+1)*2/NX-1+p[8])/p[0];
        const Y=(1-(y+1)*2/NY+p[9])/p[5],YY=(1-y*2/NY+p[9])/p[5];
        const lo=new T.Vector3(Math.min(X*near,X*far),Math.min(Y*near,Y*far),-far);
        const hi=new T.Vector3(Math.max(XX*near,XX*far),Math.max(YY*near,YY*far),-near);
        const box=new T.Box3(lo,hi);let n=0;
        const planes=[
          new T.Vector3(-1,0,-X),new T.Vector3(1,0,XX),
          new T.Vector3(0,-1,-Y),new T.Vector3(0,1,YY)
        ].map(v=>v.normalize());
        for(const [i,{v,r}] of lights.entries()){
          if(n===PER)break;
          let d=box.distanceToPoint(v)-r;
          if(d<=.00025)for(const normal of planes)d=Math.max(d,normal.dot(v)-r);
          const included=list[cell*PER+n]===i+1;
          if((d<-.00025&&!included)||(d>.00025&&included))throw Error('Cell '+cell+' light '+i+' d '+d+' included '+included);
          if(included)n++;
          visited++;
        }
     }
     return {blank,occupied,visited,dense,peak,offset:[p[8],p[9]],lights:lights.length,world:camera===N.camera};
   }
   try {
     N.DBG.noVM=true;
     for(const frame of [[0,26,0],[-12,43.7,3.14,-.06],[80,1,-1.6],[-4,189,.6],[218,-8,-1.4],[0,9.96,0,.02],[0,129,0],[0,-138,3.14],[146,0,1.58],[-122,-16,-1.3]]){
       resetScene(frame);
       for(let i=0;i<8;i++)N.renderOnce();
       results.push(await read(false));
       const {node,camera}=view,old=node.clusteredLights;
       // Shift the perspective centre as if rendering a tile of a larger
       // frame. This is larger than normal jitter to exercise both axes.
       const original=camera.projectionMatrix.clone();
       // Three clears the render list after the last pass. Reuse exactly
       // the active lights of this pass for the off-axis dispatch.
       node.clusteredLights=node._active.slice();
       try{
         camera.projectionMatrix.elements[8]+=.038;camera.projectionMatrix.elements[9]-=.023;
         node.updateBefore({renderer:R,camera});
         results.push(await read(false));
       }finally{camera.projectionMatrix.copy(original);node.clusteredLights=old;}
       try{node.clusteredLights=[];node.updateBefore({renderer:R,camera});results.push(await read(true));}
       finally{node.clusteredLights=old;node.updateBefore({renderer:R,camera});}
     }
     verifySlices(view.node);
   } finally{delete C.inspect;N.DBG.noVM=false;}
   return results;
 });
 save('cluster-coverage',results);
 const visits=results.reduce((s,x)=>s+x.visited,0),peak=Math.max(...results.map(q=>q.peak));
 console.log('Checked',visits,'sphere tests, max',peak,'lights per cell');
 assert.ok(peak>=5&&visits>20000);
 assert.ok(results.every(x=>x.dense===0),'Examine cells at the storage limit');
 assert.ok(results.every(r=>r.blank?r.occupied===0:r.occupied>0));
};

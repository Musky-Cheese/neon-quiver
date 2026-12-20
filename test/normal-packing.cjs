// NORMAL_REFERENCE=1 Q=3 LOOK=neon H=1080 node test/rebirth.cjs build/normals webgpu test test/normal-packing.cjs
// Compare the decoded half-float buffer used by GTAO to the same fragment's
// uncompressed camera-space normal. Extra target and readback only in this test.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
 const rows=[];
 for(const [name,cam]of Object.entries({yard:[-99,-105.37,Math.PI,-.168,.44],group:[0,30,0,-.17],pond:[-19.31,196.1,-1.46,-.32],street:[-15,116,1.56,.07],canopy:[-6,233,-2.95,.15],garden:[-11,201,0,-.12],hall:[-.03,165,Math.PI,.08]})){
  const entry=await page.evaluate(async({name,cam})=>{
   const N=NQ,R=N.renderer,V=N.THREE.DataUtils.fromHalfFloat,G=N.GPOST,W=G.world,rt=W.renderTarget;
   resetScene(cam);
   if(name==='group')for(let j=0;j<28;j++)N.spawnZombie(['walker','brute','spitter','runner'][j%4],(j%7-3)*1.43,25.5-(j/7|0)*2,5);
   for(let i=0;i<24;i++){
    N.step(1/60);N.pose({...home,yaw:home.yaw+.02*Math.sin(i/8)});N.renderOnce();
   }
   if(G.pre||!G.taa||!G.ao)throw Error('GTAO pass contract');
   const idx=n=>rt.textures.indexOf(W.getTexture(n));
   const w=Math.floor(rt.width/64)*64,h=rt.height;
   const T=N.THREE,{texture,vec4}=N.TSL;
   const out=new T.RenderTarget(rt.width,rt.height,{type:T.HalfFloatType,depthBuffer:false});
   const mat=new T.NodeMaterial();
   mat.fragmentNode=vec4(window.sampleNormals(texture(W.getTexture('velocity'))).normalize(),1);
   const quadMesh=new T.QuadMesh(mat),target=R.getRenderTarget();
   try {R.setRenderTarget(out);quadMesh.render(R)} finally {R.setRenderTarget(target)}
   const data=await R.readRenderTargetPixelsAsync(out,0,0,w,h);
   mat.dispose();out.dispose();
   const known=await R.readRenderTargetPixelsAsync(rt,0,0,w,h,idx('normalRef'));
   let max=0,sum=0,miss=0,points=0,invalid=0,bad=0,small=0,cover=0,quad=[0,0,0,0,0,0,0,0];
   for(let i=0;i<data.length;i+=4){
    const x=V(data[i]),y=V(data[i+1]),z=V(data[i+2]);
    const X=V(known[i]),Y=V(known[i+1]),Z=V(known[i+2]),A=V(known[i+3]);
    if(!Number.isFinite(x+y+z+X+Y+Z+A)){invalid++;continue}
    if(A<.25)continue;
    cover++;
    const m=X*X+Y*Y+Z*Z;
    if(m<.00001){small++;continue;}
    if(m>1.02||m<.98||Math.abs(x*x+y*y+z*z-1)>.004)bad++;
    const c=(x*X+y*Y+z*Z)/Math.sqrt(m*(x*x+y*y+z*z));
    const error=Math.acos(Math.max(-1,Math.min(1,c)))*180/Math.PI;
    quad[(X<0)*4+(Y<0)*2+(Z<0)]++;
    points++;max=Math.max(max,error);sum+=error;
    if(error>.3)miss++;
   }
   return {name,w,h,points,cover,small,invalid,bad,miss,max,avg:sum/points,quad};
  },{name,cam});
  rows.push(entry);console.log(name,entry.points,'degree',entry.avg.toFixed(4),entry.max.toFixed(4),[entry.miss,entry.invalid,entry.small,entry.bad]);
  save('packed',rows);
 }
 for(const {name,miss,invalid,bad,points,avg,small,cover,w,h} of rows){
   assert.equal(invalid+bad+miss+small,0,name);
   assert.ok(cover>.92*w*h&&points>1e5&&avg<.08,name);
 }
 // Include the back hemisphere and near-axis normals.
 for(let i=0;i<8;i++)assert.ok(rows.some(r=>r.quad[i]>500));
};
module.exports.instrument=code=>{
 const sub=(a,b)=>{assert.ok(code.includes(a),a);code=code.replace(a,()=>b)};
 sub('return mrt({ output: c, velocity: vec4(0), reactive:',
     'return mrt({ output: c, normalRef:vec4(0), velocity: vec4(0), reactive:');
 sub('const m = mrt({ output, velocity: taaVelocity, reactive: vec4(0) });',`
    const m = mrt({ output, velocity: taaVelocity, reactive: vec4(0),
      normalRef:Fn((_,b)=>b.material?.transparent?vec4(0):vec4(THREE.TSL.normalViewGeometry.mul(THREE.TSL.faceDirection),1))() });
    m.setBlendMode('normalRef',new THREE.BlendMode(THREE.MaterialBlending));
    m.setClearColor('normalRef',0x000000,0);`);
 sub("world.getTexture('reactive').type = THREE.UnsignedByteType;",
     "world.getTexture('reactive').type = THREE.UnsignedByteType; world.getTexture('normalRef');");
 return code+'\nwindow.sampleNormals=motionNormals;\n';
};

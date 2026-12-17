// Photorealism bake, step 1 of 3 (PHOTOREALISM.md): write the section's geometry for the baker.
//   LOOK=photo Q=2 node test/rebirth.cjs build/photoreal webgl test tools/photoreal/export_section.cjs
// Loads the game, asks src/photoreal.js for the chart layout and the nearby meshes, and writes
//   build/photoreal/section.glb   charts and paper (lightmap UVs), solid, cards (blossom cards), glow
//   build/photoreal/section.json  the layout hash and rectangles, probe grids, sun and sky, lights inside the manor
// Step 2 is tools/photoreal/bake.py in Blender, step 3 tools/photoreal/pack.py.
const fs=require('node:fs'),path=require('node:path');
module.exports=async p=>{
  const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
  const info=await p.evaluate(()=>{
    const N=NQ;resetScene([0,170,Math.PI,0]);N.renderOnce();
    const list=N.prExportList();if(!list)throw Error('layout failed: '+N.PR.note);
    const L=N.PR.layout,T=N.THEMES.photo,H=N.PR_HALL;
    return {list,layout:{hash:L.hash,atlas:2048,groundPx:1024,scale:L.scale,texels:L.texels,rects:L.charts.map(c=>[c.x,c.y,c.tw,c.th])},
      section:N.PR_SECTION,ground:N.PR_GROUND,hall:H,probes:N.PR_PROBES,probeSize:N.prProbeDims(),
      sun:{dir:T.sunDir,colour:T.sun},sky:{up:T.ambHi,down:T.ambLo},
      lights:N.WORLD.lights.filter(l=>l.p[0]>H.x0&&l.p[0]<H.x1&&l.p[2]>H.z0&&l.p[2]<H.z1).map(l=>({p:l.p,r:l.r,kind:l.kind||'',c:l.c||null}))};
  });
  // gather triangles per role. Chart meshes are split: triangles with lightmap UVs are bake targets, the rest only block and bounce.
  const roles={paper:{P:[],N:[],C:[],U:[],I:[]},charts:{P:[],N:[],C:[],U:[],I:[]},solid:{P:[],N:[],C:[],I:[]},cards:{P:[],N:[],C:[],I:[]},glow:{P:[],N:[],C:[],I:[]}};
  const f32=s=>{const b=Buffer.from(s,'base64');return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};
  const foliageTint=[.073,.125,.045], stoneTint=[.24,.22,.19];
  let tris=0;
  for(let i=0;i<info.list.length;i++){
    const m=await p.evaluate(i=>NQ.prExportMesh(i),i),P=f32(m.position),Nn=m.normal?f32(m.normal):null,C=m.color?f32(m.color):null,E=m.emit?f32(m.emit):null,U=m.uv1?f32(m.uv1):null;
    const ib=Buffer.from(m.index,'base64'),I=new Uint32Array(ib.buffer,ib.byteOffset,ib.byteLength/4),remap={};
    const tint=m.role==='foliage'?foliageTint:m.role==='stone'?stoneTint:null;
    for(let t=0;t<I.length;t+=3){
      const a=I[t],b=I[t+1],c=I[t+2];
      let role=m.role==='cards'?'cards':'solid';
      if(m.role==='charts'&&U&&U[a*2]>=0&&U[b*2]>=0&&U[c*2]>=0)role='charts';
      else if(E&&E[a*2]>=.5&&role==='solid')role='glow';          // nqm.x is the emission of the face
      if(role==='charts' && E && E[a*2+1]===.25)role='paper';
      if(tint) role='solid';
      const R=roles[role],map=remap[role]||(remap[role]=new Map());
      for(const v of [a,b,c]){
        let n=map.get(v);
        if(n===undefined){n=R.P.length/3;map.set(v,n);R.P.push(P[v*3],P[v*3+1],P[v*3+2]);
          if(Nn)R.N.push(Nn[v*3],Nn[v*3+1],Nn[v*3+2]);else R.N.push(0,1,0);
          if(tint)R.C.push(...tint);else if(C)R.C.push(C[v*3],C[v*3+1],C[v*3+2]);else R.C.push(.62,.36,.42);
          if(R.U)R.U.push(U[v*2],1-U[v*2+1]);}                     // glTF v runs down; Blender's importer flips it back
        R.I.push(n);
      }
      tris++;
    }
    console.log('mesh',m.name,m.role,I.length/3);
  }
  // minimal GLB: one node and mesh per role
  const bin=[],views=[],acc=[],nodes=[],meshes=[];let off=0;
  const add=(arr,type,target,minmax)=>{const b=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength);views.push({buffer:0,byteOffset:off,byteLength:b.length,target});bin.push(b);off+=b.length;
    const pad=(4-off%4)%4;if(pad){bin.push(Buffer.alloc(pad));off+=pad}
    const n={VEC3:3,VEC2:2,SCALAR:1}[type],a={bufferView:views.length-1,componentType:arr instanceof Uint32Array?5125:5126,count:arr.length/n,type};
    if(minmax){a.min=[1e9,1e9,1e9];a.max=[-1e9,-1e9,-1e9];for(let i=0;i<arr.length;i++){const k=i%3;if(arr[i]<a.min[k])a.min[k]=arr[i];if(arr[i]>a.max[k])a.max[k]=arr[i]}}
    acc.push(a);return acc.length-1};
  const counts={};
  for(const [name,R] of Object.entries(roles)){
    if(!R.I.length)continue;counts[name]=R.I.length/3;
    const at={POSITION:add(new Float32Array(R.P),'VEC3',34962,true),NORMAL:add(new Float32Array(R.N),'VEC3',34962),COLOR_0:add(new Float32Array(R.C),'VEC3',34962)};
    if(R.U)at.TEXCOORD_0=add(new Float32Array(R.U),'VEC2',34962);
    meshes.push({name,primitives:[{attributes:at,indices:add(new Uint32Array(R.I),'SCALAR',34963)}]});nodes.push({name,mesh:meshes.length-1});
  }
  let json=Buffer.from(JSON.stringify({asset:{version:'2.0',generator:'neon-quiver photoreal export'},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,accessors:acc,bufferViews:views,buffers:[{byteLength:off}]}));
  if(json.length%4)json=Buffer.concat([json,Buffer.alloc(4-json.length%4,32)]);
  const head=Buffer.alloc(12);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(12+8+json.length+8+off,8);
  const jh=Buffer.alloc(8);jh.writeUInt32LE(json.length,0);jh.writeUInt32LE(0x4e4f534a,4);const bh=Buffer.alloc(8);bh.writeUInt32LE(off,0);bh.writeUInt32LE(0x004e4942,4);
  fs.writeFileSync(path.join(out,'section.glb'),Buffer.concat([head,jh,json,bh,...bin]));
  delete info.list;info.triangles=counts;
  fs.writeFileSync(path.join(out,'section.json'),JSON.stringify(info));
  console.log('section.glb',((12+8+json.length+8+off)/1048576).toFixed(1)+' MB',JSON.stringify(counts),'charts',info.layout.rects.length,'scale',info.layout.scale.toFixed(3),'hash',info.layout.hash);
};

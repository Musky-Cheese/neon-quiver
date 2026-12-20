// node tools/photoreal/deciduous.cjs path/to/tree_bark_03
// Original branching, folded leaf geometry and painted venation. Bark comes
// from Rob Tuytel's Tree Bark 03 (CC0, https://polyhaven.com/a/tree_bark_03).
// Install the pinned dependencies in tools/fal_assets. Run from the game root.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const sharp=require('../fal_assets/node_modules/sharp');
const {MeshoptEncoder:enc}=require('../fal_assets/node_modules/meshoptimizer');
const {Vector3}=require('../../vendor/three.core.js');
const V=(...args)=>new Vector3(...args);
const {cos,sin,PI,hypot,sqrt,max,min,abs}=Math, tau=PI*2;
const add=(base,a,r,y)=>base.clone().add(V(cos(a)*r,y,sin(a)*r));
const radial=(a,r,h=0)=>V(cos(a)*r,h,sin(a)*r);
const between=(a,b,t)=>a.clone().lerp(b,t);
const clamp=(x,m=0,n=1)=>max(m,min(n,x));
function random(seed){
  return (a=0,b=1)=>a+(b-a)*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function plantMesh(r){
  const pos=[],nor=[],uv=[],mask=[],fine=[],coarse=[];
  function vertex(p,n,u,v,w=0,ambient=1,bend=0){
    const i=pos.length/3;
    pos.push(...p);nor.push(...n,0);uv.push(u,v);
    mask.push(Math.round(w*255),Math.round(clamp(ambient)*255),Math.round(clamp(bend)*255),255);
    return i;
  }
  // Parallel-transport the tangent down a curved stem. The two index sets
  // close over the same root flare, scaffold branches and terminal buds.
  function branch(points,radii,sides,farSides,grooves=0){
    const start=pos.length/3;
    const width=clamp(radii[0]*tau*.938,.041,.977);
    const offset=r(.01,.99-width),profile=r(0,2.3);
    let y=r(),axis=V(1,0,0);
    for(let j=0;j<points.length;j++){
      const pt=points[j],up=points[min(j+1,points.length-1)].clone().sub(points[max(j-1,0)]).normalize();
      if(abs(up.dot(axis))>.98)axis=V(0,0,1);
      const forward=V().crossVectors(axis,up).normalize();
      axis=V().crossVectors(up,forward).normalize();
      if(j)y-=pt.distanceTo(points[j-1])*.84;
      for(let i=0;i<=sides;i++){
        const f=i/sides,a=tau*f;
        const n=axis.clone().multiplyScalar(cos(a)).addScaledVector(forward,sin(a));
        const toe=grooves*(.076*cos(a*6+profile)+.089*sin(3*a+.37*j)+.046*sin(a*11-.44*j));
        const rad=radii[j]*(1+toe);
        vertex(pt.clone().addScaledVector(n,rad),n,(offset+width*f)*.8,y,0,
          clamp(.64+pt.y*.237+.23*toe,.33,.94));
      }
    }
    const mesh=(list,k)=>{
      if(!k)return;
      for(let j=1;j<points.length;j++)for(let i=0;i<k;i++){
        const a=start+(j-1)*(sides+1)+Math.round(i*sides/k);
        const b=start+(j-1)*(sides+1)+Math.round((i+1)*sides/k);
        list.push(a,a+sides+1,b,b,a+sides+1,b+sides+1);
      }
    };
    mesh(fine,sides);mesh(coarse,farSides);
  }
  return {vertex,branch,pos,nor,uv,mask,fine,coarse};
}
function crown(){
  const r=random(902461),curl=random(191015);
  const {vertex,branch,pos,nor,uv,mask,fine,coarse}=plantMesh(r);
  let blades=0;
  const axis=[V(),V(.006,.109,0),V(-.022,.385,.04),V(.031,.82,.084),V(.014,1.14,.016),
    V(-.034,1.482,.066),V(-.023,1.838,.037),V(-.116,2.181,.087),V(-.069,2.554,.117),
    V(-.189,2.976,.16),V(-.118,3.422,.221),V(-.029,3.765,.25),V(.015,4.064,.288)];
  branch(axis,[.246,.221,.164,.139,.132,.111,.091,.077,.065,.048,.04,.017,.006],22,7,1);
  for(let i=0;i<9;i++){
    const a=i*2.4+r(-.22,.22);
    branch([add(axis[2],a,.082,.018),radial(a,.176,.147),radial(a+.12,.293,.07),
      radial(a+.24,r(.412,.59),-.002)],[.065,.089,.063,.0035],8,0,.71);
  }
  // Eight panels around a folded midrib. The far representation keeps a
  // single, broader fan across a whole spray. It uses only existing tips.
  function leaf(pt,heading,size,drop,shade,colour){
    const length=size*r(.81,1.245),width=length*r(.226,.367);
    const span=radial(heading,1,drop).normalize();
    const side=V().crossVectors(V(0,1,0),span).normalize().applyAxisAngle(span,r(-.664,.664));
    const n=V().crossVectors(span,side).normalize().lerp(V(0,1,0),.433).normalize();
    const mid=pt.clone().addScaledVector(span,length*r(.396,.616));
    const angle=r(.19,.44);
    const v=(p,normal,u,y,ao)=>vertex(p,normal,(1024+u*236+10)/1280,(colour*256+y*232+12)/1024,1,shade*ao,1-y);
    const root=v(pt,n,.5,.992,.604);
    const ridge=v(mid.clone().addScaledVector(n,width*.297),n,.5,.47,.954);
    const end=pt.clone().addScaledVector(span,length);
    end.y-=length*r(.096,.226);
    end.addScaledVector(side,curl(-.29,.29)*width);
    const tip=v(end,n,.5,.01,1.068);
    for(const f of [-1,1]){
      const twist=curl(-.196,.291),q=n.clone().addScaledVector(side,f*angle).normalize();
      // Slightly asymmetric blades with a rounded shoulder, folded midrib
      // and a drooping edge that catches a different light on each side.
      const edge=(p,s,u,w,y,dy,tone)=>{
        const a=between(p,mid,s).addScaledVector(side,f*width*w);
        a.y+=width*dy;
        return v(a,q,.5+u*f,y,tone);
      };
      const heel=edge(pt,curl(.34,.56),.307,curl(.58,.827),.763,-.123+twist,.793);
      const shoulder=edge(pt,curl(.869,1.143),.48,curl(.884,1.153),.47,twist,.937+.062*f);
      const taper=edge(end,curl(.526,.64),.318,curl(.516,.853),.251,twist-.131,.983);
      for(const [a,b] of [[root,heel],[heel,shoulder],[shoulder,taper],[taper,tip]]){
        fine.push(ridge,a,b,ridge,b,a);
      }
    }
    blades++;
    return {root,ridge,tip};
  }
  function shoot(pt,heading,len,rise,exposure){
    const end=add(pt,heading,len,rise);
    const knee=add(between(pt,end,.51),heading+1.57,r(-.041,.033),r(.003,.05));
    branch([pt,knee,end],[.0057,.0038,.0011],3,0);
    const tint=r()<.08?3:Math.floor(r(0,3)),cluster=[];
    for(let i=0;i<8;i++){
      const s=(i+r(.33,.685))/8;
      const a=s<=.5?between(pt,knee,s*2):between(knee,end,(s-.5)*2);
      const dir=heading+(i%2?-1:1)*r(.951,1.674)*(1-.513*s);
      const size=r(.136,.229)*(1-.22*s);
      const blade=leaf(a,dir,size,r(-.689,.43)+rise*.758,exposure*r(.664,1.034),r()<.81?tint:Math.floor(r(0,3)));
      cluster.push(blade);
    }
    const a=cluster[0].root,b=cluster[2].tip,c=cluster[3].tip,d=cluster[7].tip;
    coarse.push(a,b,c,a,c,b,b,d,c,b,c,d);
  }
  // Lateral branches follow a phyllotactic spiral up the main leader.
  // Every leaf starts on a twig, which starts on a branch centre line.
  for(let j=0;j<14;j++){
    const a=j*2.399+r(-.39,.39),k=j/13;
    const anchor=4+Math.floor(k*7),base=between(axis[anchor],axis[anchor+1],r(.09,.88));
    const size=(1.324-.809*k+.233*sin(k*PI))*r(.824,1.158);
    const height=(1.417-.911*k)*r(.48,1.264);
    const fork=add(base,a,size*.256,height*.358);
    const b=a+r(-.346,.423);
    const mid=add(fork,b,size*.419,height*r(.119,.246));
    const tip=add(mid,b+r(-.433,.29),size*.291,height*.405);
    const stem=.059-.037*k;
    branch([base,fork,mid,tip],[stem,.784*stem,.57*stem,.011],8,4,.371);
    const pts=[base,fork,mid,tip];
    for(let f=0;f<5;f++){
      const t=.403+f*.61,h=Math.floor(t);
      const base=between(pts[h],pts[h+1],t-h);
      const side=b+(f%2?-1:1)*r(.468,1.506)*(f===4?.418:1);
      const reach=r(.362,.603)*(1-.34*k),lift=r(.154,.508)*(1-.36*k);
      const bend=add(base,side,reach*.40,lift*.446);
      const end=add(bend,side+r(-.27,.431),reach*.57,lift*.54);
      branch([base,bend,end],[.018,.012,.0034],5,3);
      for(let i=0;i<5;i++){
        const s=(i+.414)/5;
        const origin=s<=.5?between(base,bend,s*2):between(bend,end,(s-.5)*2);
        const direct=side+(i%2?-1:1)*r(.481,1.614)*(i===4?.227:1);
        const exposure=clamp(.263+origin.y*.139+hypot(origin.x,origin.z)*.142+.191*s+r(-.17,.132),.3,1);
        shoot(origin,direct,r(.17,.341),r(-.134,.337),exposure);
      }
    }
  }
  assert.ok(pos.length/3<65535);
  return {pos,nor,uv,mask,fine,coarse,blades};
}

// A one-metre bark strip wraps in V. Each leaf has a central rib with
// lateral veins, pigment granulation and an independently sloped normal.
async function atlas(dir){
  const W=1280,H=1024,r=random(45214),read=async(name,channels=3)=>{
    let im=sharp(path.join(dir,name+'.jpg')).resize(H,H);
    if(channels===1)im=im.greyscale();
    const buf=await im.raw().toBuffer();
    assert.equal(buf.length,H*H*channels);return buf;
  };
  const bark=await read('Diffuse'),normals=await read('nor_gl'),ao=await read('AO',1);
  const paint=Buffer.alloc(W*H*3),bump=Buffer.alloc(paint.length);
  const inks=[[78,112,49],[99,132,58],[56,101,56],[141,137,49]];
  const byte=x=>Math.round(clamp(x,0,255));
  for(let y=0;y<H;y++){
    for(let x=0;x<W;x++){
      const k=(y*W+x)*3;
      if(x<H){
        const j=y*H+x;
        for(let c=0;c<3;c++){
          paint[k+c]=byte(bark[j*3+c]*(.64+ao[j]*.000941));
          bump[k+c]=normals[j*3+c];
        }
        continue;
      }
      const tone=y>>8,u=(x-1152)/118,t=(y%256-12)/232,s=abs(u);
      const a=t*9.67-s*(1.334+.701*t)+sin(t*40)*.061+(u<0?.21:0);
      const g=abs(a-Math.round(a)),rib=clamp(1-s*41),vein=clamp(1-g*22);
      const light=.798+.141*(1-t)+.141*(1-s)+r(-.066,.066)+.044*sin(a*5.9);
      for(let c=0;c<3;c++)paint[k+c]=byte(inks[tone][c]*light+(rib*61+vein*22)*(c===2?.468:1));
      bump[k]=byte(128+Math.sign(u)*(rib*51+s*20));bump[k+1]=byte(128+vein*28+r(-5,5));bump[k+2]=251;
    }
  }
  const jpg=(buf,q)=>sharp(buf,{raw:{width:W,height:H,channels:3}}).jpeg({quality:q,chromaSubsampling:'4:4:4'}).toBuffer();
  return [await jpg(paint,85),await jpg(bump,81)];
}

function pack(data,images,species='Deciduous',name='Avenue tree'){
  const ext='KHR_meshopt_compression',extensionsUsed=[ext,'KHR_mesh_quantization'];
  const views=[],buffers=[{byteLength:0},{byteLength:0,extensions:{[ext]:{fallback:true}}}];
  const accessors=[],chunks=[];
  function append(buf){
    const offs=buffers[0].byteLength,size=buf.byteLength;
    chunks.push(Buffer.from(buf.buffer,buf.byteOffset,size));
    if(size%4)chunks.push(Buffer.alloc(4-size%4));
    buffers[0].byteLength+=(size+3)&~3;
    return offs;
  }
  function attr(input,count,stride,type,componentType,filter,other={}){
    const indices=type==='SCALAR',mode=indices?'TRIANGLES':'ATTRIBUTES';
    const buf=enc.encodeGltfBuffer(new Uint8Array(input.buffer,input.byteOffset,input.byteLength),count,stride,mode);
    const encoded={buffer:0,byteOffset:append(buf),byteLength:buf.length,byteStride:stride,count,mode,filter};
    const bytes=count*stride,bufferView=views.length;
    views.push({buffer:1,byteOffset:buffers[1].byteLength,byteLength:bytes,target:indices?34963:34962,
      byteStride:indices?undefined:stride,extensions:{[ext]:encoded}});
    buffers[1].byteLength+=(bytes+3)&~3;
    return accessors.push({bufferView,componentType,type,count,...other})-1;
  }
  const n=data.pos.length/3,lo=[Infinity,Infinity,Infinity],hi=lo.map(k=>-k);
  const points=Float32Array.from(data.pos,v=>Math.round(v*8192)/8192);
  for(let i=0;i<points.length;i++){
    const j=i%3;lo[j]=min(lo[j],points[i]);hi[j]=max(hi[j],points[i]);
  }
  const attributes={
    POSITION:attr(enc.encodeFilterExp(points,n,12,19,'SharedVector'),n,12,'VEC3',5126,'EXPONENTIAL',{min:lo,max:hi}),
    NORMAL:attr(enc.encodeFilterOct(Float32Array.from(data.nor),n,4,8),n,4,'VEC3',5120,'OCTAHEDRAL',{normalized:true}),
    TEXCOORD_0:attr(enc.encodeFilterExp(Float32Array.from(data.uv),n,8,16,'SharedVector'),n,8,'VEC2',5126,'EXPONENTIAL'),
    COLOR_0:attr(Uint8Array.from(data.mask),n,4,'VEC4',5121,undefined,{normalized:true})
  };
  const indices=attr(Uint16Array.from(data.fine),data.fine.length,2,'SCALAR',5123);
  const imageViews=images.map(bytes=>({mimeType:'image/jpeg',
    bufferView:views.push({buffer:0,byteOffset:append(bytes),byteLength:bytes.length})-1}));
  const glb={asset:{version:'2.0',generator:'Neon Quiver / '+species,copyright:'Bark texture CC0 Rob Tuytel, Poly Haven'},
    extensionsUsed,extensionsRequired:extensionsUsed,buffers,bufferViews:views,accessors,
    meshes:[{name,primitives:[{attributes,indices,material:0}]}],
    nodes:[{mesh:0}],scenes:[{nodes:[0]}],scene:0,
    images:imageViews,textures:[{source:0},{source:1}],
    materials:[{doubleSided:false,normalTexture:{index:1},pbrMetallicRoughness:{
      baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.88}}]};
  const text=Buffer.from(JSON.stringify(glb)),njson=(text.length+3)&~3,len=buffers[0].byteLength;
  const header=Buffer.alloc(njson+28,32);
  [0x46546c67,2,header.length+len,njson,0x4e4f534a].forEach((w,i)=>header.writeUInt32LE(w,i*4));
  text.copy(header,20);
  header.writeUInt32LE(len,njson+20);header.writeUInt32LE(0x004e4942,njson+24);
  return Buffer.concat([header,...chunks]);
}
async function generate(){
  const src=process.argv[2]||'textures_src/tree_bark_03';
  await enc.ready;
  const model=crown(),blob=pack(model,await atlas(src));
  const hash=b=>createHash('sha1').update(b).digest('hex').slice(0,10);
  const dst='models/tree.glb',levels='models/scenery-lod.json',table=JSON.parse(fs.readFileSync(levels));
  const far=Uint32Array.from(model.coarse);
  const old=hash(fs.readFileSync(dst)),id=hash(blob);
  const result=[far.length,Buffer.from(enc.encodeIndexBuffer(far,far.length,4)).toString('base64')];
  if(table[old]&&old!==id)delete table[old];
  table[id]=result;
  fs.writeFileSync(dst,blob);
  fs.writeFileSync(levels,JSON.stringify(table)+'\n');
  console.log({id,verts:model.pos.length/3,leaves:model.blades,near:model.fine.length/3,far:far.length/3,bytes:blob.length});
}
module.exports={crown,plantMesh,pack,V,random,between,clamp};
if(require.main===module)generate().catch(e=>{console.error(e);process.exitCode=1});

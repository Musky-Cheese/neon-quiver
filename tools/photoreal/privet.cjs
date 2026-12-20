// node tools/photoreal/privet.cjs (install tools/fal_assets dependencies first).
// Clipped broadleaf hedge, modelled back to the roots. The avenue tree supplies
// the painted venation, bark and normal map. No runtime mesh generation.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const sharp=require('../fal_assets/node_modules/sharp');
const {MeshoptEncoder:enc}=require('../fal_assets/node_modules/meshoptimizer');
const {plantMesh,pack,V,random,between}=require('./deciduous.cjs');
const {cos,sin,PI}=Math;
const up=V(0,1,0),cross=(a,b)=>V().crossVectors(a,b).normalize();

function privet(){
  const r=random(121873),curl=random(843112),model=plantMesh(r);
  const {branch,vertex,fine,coarse}=model;
  let blades=0;
  // A petiole, a folding midrib and a curved tip. Each blade shades itself
  // at the petiole and curls away from the sun towards the margins.
  function leaf(root,axis,length,ink,sky){
    const side=cross(up,axis).applyAxisAngle(axis,curl(-1.05,1.05));
    const n=cross(axis,side).lerp(up,.291).normalize();
    const width=length*curl(.222,.341);
    const half=root.clone().addScaledVector(axis,length*.577);
    const sharp=half.clone().addScaledVector(n,width*.189);
    const tip=root.clone().addScaledVector(axis,length).addScaledVector(side,width*curl(-.36,.36));
    tip.y-=length*curl(.096,.294);
    const v=(p,a,x,y,tone)=>vertex(p,a,(1034+x*236)/1280,(ink*256+y*232+12)/1024,1,sky*tone,1-y);
    const a=v(root,n,.5,.992,.508),b=v(sharp,n,.5,.47,1),c=v(tip,n,.5,.016,1.059);
    let rim;
    for(const sign of [-1,1]){
      const q=n.clone().addScaledVector(side,sign*curl(.19,.46)).normalize();
      const twist=curl(-.194,.179);
      const trace=(f,u,height,light)=>{
        const edge=between(root,tip,f).addScaledVector(side,sign*width*u);
        edge.addScaledVector(n,width*(height+twist));
        return v(edge,q,.5+.466*u*sign,1-f,light+.037*sign);
      };
      const heel=trace(curl(.208,.299),curl(.542,.754),.042,.762);
      const edge=trace(curl(.472,.564),curl(.911,1.065),.034,.957);
      const taper=trace(curl(.709,.814),curl(.682,.844),-.053,.949);
      if(sign===-1)rim=taper;
      if(sign>0)fine.push(b,heel,a,b,edge,heel,b,taper,edge,b,c,taper);
      else fine.push(b,a,heel,b,heel,edge,b,edge,taper,b,taper,c);
    }
    blades++;
    return [a,c,rim];
  }
  // The same tips of the outer leaves form a broad fan on the far mesh.
  function spray(base,end,exposure){
    branch([base,end],[.0033,.0015],3,0);
    const axis=end.clone().sub(base).normalize();
    const side=cross(up,axis),normal=cross(axis,side);
    const spin=r(0,PI),size=r(.078,.124),tips=[];
    const ink=r()<.049?3:Math.floor(r(0,3));
    let first;
    for(let j=0;j<8;j++){
      const t=(j+r(.17,.84))/8,stem=between(base,end,t);
      const angle=spin+j*2.39996+r(-.21,.21);
      const dir=axis.clone().multiplyScalar(.371+t*.88);
      dir.addScaledVector(side,cos(angle)).addScaledVector(normal,sin(angle)).normalize();
      const [root,tip,taper]=leaf(stem,dir,size*r(.826,1.164)*(1-.193*t),
        r()<.842?ink:Math.floor(r(0,3)),exposure*(.749+.32*t)*r(.84,1.13));
      if(j===0)first=root;
      tips.push({tip,taper});
    }
    const ring=[0,6,1,4,7,2,5];
    for(let j=0;j<ring.length;j++){
      const a=tips[ring[j]],b=tips[ring[(j+1)%ring.length]];
      // A spray can face either way. Keep the winding consistent with
      // the mean vertex normal when the leaf tips are joined together.
      const p=i=>V().fromArray(model.pos,i*3),n=i=>V().fromArray(model.nor,i*4);
      const face=cross(p(a.tip).sub(p(first)),p(b.taper).sub(p(first)));
      const mean=n(first).add(n(a.tip)).add(n(b.taper));
      if(face.dot(mean)<0)coarse.push(first,b.taper,a.tip);
      else coarse.push(first,a.tip,b.taper);
    }
  }
  const count=9;
  for(let i=0;i<count;i++){
    const x=(i+.5)/count*2-1+r(-.037,.037),z=r(-.066,.066);
    const foot=V(x,-.007,z),fork=V(x+r(-.037,.037),r(.092,.161),z+r(-.023,.023));
    const knee=V(x+r(-.07,.07),.399,r(-.053,.053));
    const head=V(x+r(-.032,.032),r(.711,.796),r(-.063,.063));
    branch([foot,fork,knee,head],[.03,.017,.011,.006],6,3,.69);
    // Flaring roots sink just below turf. A low fork breaks up the trimmed
    // bottom edge without a solid skirt between the trunks.
    for(let j=0;j<3;j++){
      const a=j*2.094+i*2.4+r(-.3,.3);
      branch([between(foot,fork,.387),V(x+.076*cos(a),-.012,z+.076*sin(a))],[.011,.006],4,0);
    }
    for(const face of [-1,1])for(let k=0;k<4;k++){
      const start=k===0?between(foot,fork,.684):k===1?fork:between(fork,knee,k===2?.62:.996);
      const y=.213+.18*k+r(-.042,.038);
      const mid=V(x+r(-.067,.067),y-.048,face*r(.124,.173));
      const outer=V(x+r(-.069,.069),y,face*r(.19,.243));
      branch([start,mid,outer],[.009,.006,.004],4,0);
      for(const lateral of [-1,0,1]){
        const root=lateral===0?mid:outer;
        const end=V(x+.102*lateral+r(-.046,.046),y+r(-.066,.093),face*r(.298,.36));
        spray(root,end,.355+y*.613+r(-.098,.121));
      }
    }
    // Vary the crown height smoothly along the section. Close the ends as
    // well, so a free-standing hedge has no open cross section.
    const top=.887+.027*sin(i*1.867);
    for(const side of [-1,1]){
      const limb=V(x+r(-.063,.063),top-.087,.158*side);
      branch([head,limb],[.006,.0038],3,0);
      for(const j of [0,1,2]){
        const end=V(x+(j%2?-.086:.055)+r(-.062,.062),top+r(-.034,.043),side*(.022+.115*j+r(-.036,.036)));
        spray(j===0?head:limb,end,r(.761,.994));
      }
    }
    if(i===0||i===count-1){
      for(let j=0;j<4;j++)for(let s=-1;s<=1;s++){
        const root=j<2?between(fork,knee,j*.58):between(knee,head,j===2?.14:.71);
        spray(root,V((i?1:-1)*r(.948,1.01),.247+.19*j+r(-.036,.036),.16*s+r(-.037,.037)),r(.47,.798));
      }
    }
  }
  assert.ok(model.pos.length/3<65535);
  return {...model,blades};
}

async function textures(){
  const b=fs.readFileSync('models/tree.glb'),len=b.readUInt32LE(12);
  const j=JSON.parse(b.subarray(20,20+len)),bin=b.subarray(28+len);
  assert.equal(j.asset.generator,'Neon Quiver / Deciduous');
  return Promise.all(j.images.map(({bufferView})=>{
    const {byteOffset,byteLength}=j.bufferViews[bufferView];
    return sharp(bin.subarray(byteOffset,byteOffset+byteLength))
      .resize(480,384).jpeg({quality:85,chromaSubsampling:'4:4:4'}).toBuffer();
  }));
}
async function generate(){
  await enc.ready;
  const model=privet(),blob=pack(model,await textures(),'Privet','Garden hedge');
  const hash=b=>createHash('sha1').update(b).digest('hex').slice(0,10);
  const dst='models/prop_hedge.glb',levels='models/scenery-lod.json',table=JSON.parse(fs.readFileSync(levels));
  const far=Uint32Array.from(model.coarse);
  const old=hash(fs.readFileSync(dst)),id=hash(blob);
  const result=[far.length,Buffer.from(enc.encodeIndexBuffer(far,far.length,4)).toString('base64')];
  if(table[old]&&old!==id)delete table[old];
  table[id]=result;
  fs.writeFileSync(dst,blob);
  fs.writeFileSync(levels,JSON.stringify(table)+'\n');
  console.log({id,verts:model.pos.length/3,leaves:model.blades,near:model.fine.length/3,far:far.length/3,bytes:blob.length});
}
module.exports={privet};
if(require.main===module)generate().catch(e=>{console.error(e);process.exitCode=1});

/* ============================================================
   The infected at arm's length. A scan has some 15,000 triangles, enough
   for a street and not for a face in yours: hoods, skulls and shoulders
   showed their corners. Once per breed, at load, the close mesh is split
   until no edge on it can be seen, curved to the scan's own normals, and
   pushed in and out by the relief baked from the scan (tools/film.cjs).
   Every body of a breed shares the result. The first vertices are the close
   mesh's own, in order, so a wound addresses the same skin on every level.
   ============================================================ */
const FILM_EDGE={body:.0112,head:.0046,hand:.0066};   // metres: edges longer than this are split
const FILM_DEPTH=1.15,FILM_PASSES=4;
// A dozen faces is all a player can read at once. When more crowd in, the dense bodies go to the nearest: the
// distance they start at closes in while there are too many and drifts back out when there is room.
const FILM_FIT={most:12,reach:1};
// Pores cast nothing a shadow texel can hold and a puddle cannot show them. Those passes draw the scan's own mesh,
// which has the same outline, and the dense one goes to the eye alone (and to the close-up light on the nearest three).
function filmForEyeOnly(mesh,mz){
  let dense=false;
  mesh.onBeforeShadow=()=>{dense=mesh.geometry===mz.film;if(dense)mesh.geometry=mz.close};
  mesh.onAfterShadow=()=>{if(dense)mesh.geometry=mz.film;dense=false};
  // An arrow asks where a vertex is now. The dense mesh keeps no copy to answer from and begins with the close one's.
  const at=mesh.getVertexPosition;
  mesh.getVertexPosition=(i,out)=>{
    const g=mesh.geometry;
    if(g===mz.film)mesh.geometry=mz.close;
    at.call(mesh,i,out);
    mesh.geometry=g;return out;
  };
}
const _filmAside=[];
function filmAside(){
  for(const z of ZRIG.live){const r=z.rig;if(r?.mz?.film&&r.mesh.geometry===r.mz.film){r.mesh.geometry=r.mz.close;_filmAside.push(r)}}
}
function filmBack(){
  for(const r of _filmAside)r.mesh.geometry=r.mz.film;
  _filmAside.length=0;
}
function fitFilm(){
  let n=0;
  for(const z of ZRIG.live){const r=z.rig;if(r?.mz?.film&&r.mesh.geometry===r.mz.film&&r.mesh.visible)n++}
  const F=FILM_FIT;F.n=n;
  if(n>F.most)F.reach=Math.max(.3,F.reach*(n>F.most*1.5?.93:.985));
  else if(n<F.most-2)F.reach=Math.min(1,F.reach*1.01);
}
const filmImage=(url,srgb)=>new THREE.TextureLoader().loadAsync(url).then(t=>{
  t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.needsUpdate=true;return t;
});
// The three film maps of a breed, or nothing: without them the scan's own 1K maps stay.
async function filmScan(t){
  const v=typeof FILM_VER!=='undefined'&&FILM_VER[t];
  if(!v||SETTINGS.quality<2||GPU.soft||(navigator.deviceMemory??8)<8)return null;
  const at='textures/film_'+t,q='?v='+v;
  const [map,relief,height]=await Promise.all([filmImage(at+'.webp'+q,true),filmImage(at+'_relief.jpg'+q),filmImage(at+'_height.webp'+q)]);
  const c=document.createElement('canvas'),{width,height:rows}=height.image;
  c.width=width;c.height=rows;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(height.image,0,0);
  const rgba=g.getImageData(0,0,width,rows).data,field=new Uint8Array(width*rows);
  for(let i=0;i<field.length;i++)field[i]=rgba[i*4];
  height.dispose();
  return {map,relief,field,width,rows};
}
// Runs in a worker: plain arrays in, plain arrays out, nothing of the page's.
function filmSplit({size,arrays,index,film,eyeLine,edges:FILM_EDGE,gain:FILM_DEPTH,passes:FILM_PASSES}){
  const keys=Object.keys(arrays);
  let count=arrays.position.length/3;
  const room=count*16,data={};
  for(const k of keys){data[k]=new Float32Array(room*size[k]);data[k].set(arrays[k])}
  const id=data.skinIndex,wt=data.skinWeight;
  let P=data.position,C=data.color,weld=new Int32Array(room);
  // Copies of a vertex at an atlas cut share one place, one normal and one
  // depth, or the surface would open along every seam.
  const places=new Map();
  for(let i=0;i<count;i++){
    const k=P[i*3]+'/'+P[i*3+1]+'/'+P[i*3+2];
    let w=places.get(k);if(w===undefined)places.set(k,w=places.size);
    weld[i]=w;
  }
  let spots=places.size;
  const spotAt=new Int32Array(room);
  let W=new Float32Array(room*3),fixed=new Uint8Array(room);
  const N=data.normal;
  for(let i=0;i<count;i++){
    const w=weld[i]*3;
    W[w]+=N[i*3];W[w+1]+=N[i*3+1];W[w+2]+=N[i*3+2];
    // Teeth, lids, hair and fittings are modelled already. Skin that meets them stays where it meets them.
    if(C[i*4+3]>1.5)fixed[weld[i]]=1;
  }
  const unit=w=>{const n=Math.hypot(W[w],W[w+1],W[w+2])||1;W[w]/=n;W[w+1]/=n;W[w+2]/=n};
  for(let w=0;w<spots;w++)unit(w*3);
  const hands=wt&&(i=>{const y=P[i*3+1];return y<1.03&&y>.72&&Math.abs(P[i*3])>.135});
  const limit=i=>P[i*3+1]>eyeLine-.16&&Math.abs(P[i*3])<.15?FILM_EDGE.head:hands(i)?FILM_EDGE.hand:FILM_EDGE.body;
  const skin=[],rest=[];
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2];
    (C[a*4+3]<=1.5&&C[b*4+3]<=1.5&&C[c*4+3]<=1.5?skin:rest).push(a,b,c);
  }
  let tris=Uint32Array.from(skin);
  const ids=new Float64Array(8),amounts=new Float64Array(8);
  for(let pass=0;pass<FILM_PASSES;pass++){
    const cut=new Map(),spot=new Map(),out=[];
    const split=(a,b)=>{
      let u=weld[a],v=weld[b];
      if(u===v||fixed[u]&&fixed[v])return -1;
      if(u>v){[a,b]=[b,a];[u,v]=[v,u]}
      const key=a*4194304+b,old=cut.get(key);
      if(old!==undefined)return old;
      const p=a*3,q=b*3,dx=P[q]-P[p],dy=P[q+1]-P[p+1],dz=P[q+2]-P[p+2];
      const far=Math.min(limit(a),limit(b));
      if(dx*dx+dy*dy+dz*dz<far*far){cut.set(key,-1);return -1}
      // Stopping part way would leave one side of a seam split and the other whole.
      if(count>=room)throw Error('dense body out of room');
      const m=count++;
      const where=u*4194304+v;let w=spot.get(where);
      if(w===undefined){
        spot.set(where,w=spots++);
        const x=u*3,y=v*3,o=w*3,turn=W[x]*W[y]+W[x+1]*W[y+1]+W[x+2]*W[y+2];
        // The curve through both normals, straightened out at a hard crease.
        const bend=.125*zEase(turn,.3,.9);
        const s=-bend*(dx*W[x]+dy*W[x+1]+dz*W[x+2]),t=bend*(dx*W[y]+dy*W[y+1]+dz*W[y+2]);
        for(let k=0;k<3;k++){
          P[m*3+k]=(P[p+k]+P[q+k])*.5+s*W[x+k]+t*W[y+k];
          W[o+k]=W[x+k]+W[y+k];
        }
        unit(o);spotAt[w]=m;
      }else{const o=spotAt[w]*3;P[m*3]=P[o];P[m*3+1]=P[o+1];P[m*3+2]=P[o+2]}
      weld[m]=w;
      for(const k of keys){
        if(k==='position'||k==='skinIndex'||k==='skinWeight')continue;
        const n=size[k],d=data[k];
        if(k==='part'){d[m]=d[a];continue}
        for(let l=0;l<n;l++)d[m*n+l]=(d[a*n+l]+d[b*n+l])*.5;
      }
      const l=Math.hypot(N[m*3],N[m*3+1],N[m*3+2])||1;N[m*3]/=l;N[m*3+1]/=l;N[m*3+2]/=l;
      // Bones of both ends, the four strongest kept.
      let used=0;
      for(const e of [a*4,b*4])for(let k=0;k<4;k++){
        const amount=wt[e+k];if(!(amount>0))continue;
        let at=0;while(at<used&&ids[at]!==id[e+k])at++;
        if(at===used){ids[used]=id[e+k];amounts[used++]=0}
        amounts[at]+=amount;
      }
      let total=0;
      for(let k=0;k<4;k++){
        let best=-1;for(let l=0;l<used;l++)if(amounts[l]>0&&(best<0||amounts[l]>amounts[best]))best=l;
        id[m*4+k]=best<0?0:ids[best];wt[m*4+k]=best<0?0:amounts[best];
        if(best>=0){total+=amounts[best];amounts[best]=0}
      }
      for(let k=0;k<4;k++)wt[m*4+k]/=total;
      cut.set(key,m);return m;
    };
    const before=count;
    for(let j=0;j<tris.length;j+=3){
      const a=tris[j],b=tris[j+1],c=tris[j+2],ab=split(a,b),bc=split(b,c),ca=split(c,a);
      if(ab>=0&&bc>=0&&ca>=0)out.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
      else if(ab>=0&&bc>=0)out.push(a,ab,c,ab,b,bc,ab,bc,c);
      else if(bc>=0&&ca>=0)out.push(b,bc,a,bc,c,ca,bc,ca,a);
      else if(ca>=0&&ab>=0)out.push(c,ca,b,ca,a,ab,ca,ab,b);
      else if(ab>=0)out.push(a,ab,c,ab,b,c);
      else if(bc>=0)out.push(b,bc,a,bc,c,a);
      else if(ca>=0)out.push(c,ca,b,ca,a,b);
      else out.push(a,b,c);
    }
    tris=Uint32Array.from(out);
    if(count===before)break;
  }
  // Relief: one depth per place, still at the eyes and wherever modelled parts sit on the skin.
  const depth=new Float32Array(spots),shares=new Uint16Array(spots),uv=data.uv,{field,width,rows}=film;
  const sample=(u,v)=>{
    const x=clamp(u*width-.5,0,width-1.001),y=clamp(v*rows-.5,0,rows-1.001),i=x|0,j=y|0,f=x-i,g=y-j,o=j*width+i;
    return lerp(lerp(field[o],field[o+1],f),lerp(field[o+width],field[o+width+1],f),g)/255-.5;
  };
  const touched=new Uint8Array(count);
  for(const i of tris)touched[i]=1;
  for(let i=0;i<count;i++)if(touched[i]){
    const x=Math.abs(C[i*4])-3.1,y=C[i*4+1],z=C[i*4+2];
    const eye=zEase(Math.hypot(x*.62,y),1.05,1.9)+(Math.abs(z)>3?1:0);
    depth[weld[i]]+=sample(uv[i*2],uv[i*2+1])*Math.min(1,eye);shares[weld[i]]++;
  }
  for(let i=0;i<count;i++)if(touched[i]){
    const w=weld[i];if(fixed[w])continue;
    const d=depth[w]/shares[w]*.005*FILM_DEPTH;
    for(let k=0;k<3;k++)P[i*3+k]+=W[w*3+k]*d;
  }
  const result={};
  for(const k of keys)result[k]=new arrays[k].constructor(data[k].subarray(0,count*size[k]));
  const all=new Uint32Array(tris.length+rest.length);
  all.set(tris);all.set(rest,tris.length);
  return {arrays:result,index:all};
}
// A few workers share the cast, so the title keeps moving while they cut. Without workers the page does it.
const FILM_JOBS={url:null,idle:[],waiting:[],busy:0};
function filmJob(job){
  if(typeof Worker!=='function')return Promise.resolve().then(()=>filmSplit(job));
  const J=FILM_JOBS;
  return new Promise((done,fail)=>{J.waiting.push({job,done,fail});filmNext()});
}
function filmNext(){
  const J=FILM_JOBS,most=clamp((navigator.hardwareConcurrency||4)>>2,1,4);
  while(J.waiting.length&&(J.idle.length||J.busy<most)){
    const {job,done,fail}=J.waiting.shift();
    let worker=J.idle.pop();
    if(!worker){
      J.url||(J.url=URL.createObjectURL(new Blob(['const clamp='+clamp+',lerp='+lerp+';\n'+zEase+'\n'+filmSplit+
        '\nself.onmessage=({data})=>{try{const r=filmSplit(data);self.postMessage(r,[r.index.buffer,...Object.values(r.arrays).map(a=>a.buffer)])}catch(e){self.postMessage({error:String(e)})}};'],{type:'text/javascript'})));
      worker=new Worker(J.url,{name:'NQ bodies'});
    }
    J.busy++;
    const end=r=>{
      worker.onmessage=worker.onerror=null;J.busy--;
      if(J.waiting.length)J.idle.push(worker);else worker.terminate();
      filmNext();
      if(r?.arrays)done(r);else fail(Error(r?.error||'dense body worker'));
    };
    worker.onmessage=e=>end(e.data);
    worker.onerror=e=>{e.preventDefault();end(null)};
    worker.postMessage(job);
  }
}
async function filmBody(close,film,eyeLine){
  const src=close.attributes,size={},arrays={};
  for(const k in src){size[k]=src[k].itemSize;arrays[k]=src[k].array}
  const r=await filmJob({size,arrays,index:close.index.array,film:{field:film.field,width:film.width,rows:film.rows},eyeLine,
    edges:FILM_EDGE,gain:FILM_DEPTH,passes:FILM_PASSES});
  const g=new THREE.BufferGeometry();
  for(const k in src)g.setAttribute(k,new THREE.BufferAttribute(r.arrays[k],size[k],src[k].normalized));
  g.setIndex(new THREE.BufferAttribute(r.index,1));g.boundingSphere=close.boundingSphere;
  // Nothing on the page reads these once they are on the card (see fastdraw.js), and the cast holds 190 MB of them.
  g.userData.scan=close;
  if(GEOFREE.on)for(const a of [g.index,...Object.values(g.attributes)])a.nqFree=true;
  return g;
}

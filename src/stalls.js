// Kiosks share a coordinate frame within each prototype. Bake their
// counters and merchandise once, regardless of how many occupy the market.
// The bottom of the same chart carries per-vertex visibility for small
// curved objects. Restore it on the CPU so no extra shader input is needed.
const STALL_LIGHT={
  width:836,height:1119,layers:1,firstRow:807,baked:'1b4aecde',state:'idle',ready:uniform(0),
  layout:'',applied:0,stock:[],surfaces:[],vertices:0
};
function prepareStalls(book){
  if(!ROOM_LIGHT.plots.length)return;
  const S=STALL_LIGHT;
  const keys=Array.from(book.recipes.keys()).filter(k=>/^(counter\d|wares\d\d|supper|barrow\d)$/.test(k)).sort();
  let hash=2166136261;
  const add=x=>{hash=Math.imul(hash^Math.round(x*1000),16777619)};
  const selected=[];
  if(window.__NQ_CAPTURE)S.sources=new Map();
  for(const key of keys){
    const geo=book.recipes.get(key)[0];
    if(S.sources)S.sources.set(key,geo);
    const {position:P,nqm:Q,normal:N}=geo.attributes;
    const V=P.array;
    for(let j=0;j<key.length;j++)add(key.charCodeAt(j));
    add(P.count);add(geo.index.count);
    for(let j=0;j<V.length;j+=11)add(V[j]);
    S.stock.push({key,count:P.count,offset:S.vertices});
    S.vertices+=P.count;
    if(!key.startsWith('counter'))continue;
    const type=+key.slice(7);
    const a=3+type%3*278,b=3+Math.floor(type/3)*269;
    const assign=(i,w,h,x,y)=>{
      const val=at=>[V[3*at],V[3*at+1],V[3*at+2]];
      const o=val(i),dir=j=>val(i+j).map((v,t)=>v-o[t]);
      const entry={type,a:a+x,b:b+y,width:w,height:h,o,u:dir(1),v:dir(3),n:[N.getX(i),N.getY(i),N.getZ(i)]};
      selected.push({i,Q,entry});S.surfaces.push(entry);
    };
    const idx=geo.index.array;
    for(let j=0;j<idx.length;j+=3){
      const i=idx[j];
      if(idx[j+3]!==i||idx[j+5]!==i+3||Q.getX(i)!==0||P.getX(i)>-1.4||P.getX(i+1)<1.4)continue;
      const y=P.getY(i),z=P.getZ(i);
      if(N.getY(i)>.99&&Math.abs(y-1)<.001&&z>1.35)assign(i,268,64,0,0);
      if(N.getZ(i)>.99&&Math.abs(z+1.073)<.001&&Math.abs(y)<.004)assign(i,184,139,0,69);
      if(N.getY(i)>.99&&Math.abs(y-1.309)<.002&&z<-.62)assign(i,221,28,0,213);
      if(N.getY(i)>.99&&Math.abs(y-.961)<.002&&z<-.62)assign(i,152,17,0,246);
    }
  }
  S.layout=(hash>>>0).toString(16);
  if(S.layout!==S.baked||S.surfaces.length!==32)return;
  const base=ROOM_LIGHT.layers+STREET_LIGHT.layers+PUBLIC_LIGHT.layers;
  for(const {i,Q,entry:q} of selected){
    for(let j=0;j<4;j++){
      const u=q.a+.5+(j===1||j===2?q.width-1:0),v=q.b+.5+(j>1?q.height-1:0);
      Q.setXY(i+j,-4-base-u/S.width,Q.getY(i+j)+.25*v/S.height);
    }
  }
}
async function stallLighting(tex){
  const S=STALL_LIGHT,base=2+ROOM_LIGHT.layers+STREET_LIGHT.layers+PUBLIC_LIGHT.layers;
  if(!S.baked||S.layout!==S.baked||S.surfaces.length!==32||!COMMERCE.batch){S.state='unavailable';return}
  await loadLightingLayers(tex,S,base,'market');
  if(S.state!=='ready')return;
  const batch=COMMERCE.batch,C=batch.geometry.attributes.color;
  const pixels=tex.image.data,start=(S.height*base+S.firstRow)*S.width*4;
  for(const {key,count,offset} of S.stock){
    const r=batch.getGeometryRangeAt(COMMERCE.recipes.get(key)[0]);
    if(!r||r.vertexCount!==count)continue;
    S.applied+=count;
    for(let j=0;j<count;j++){
      const ix=offset+j,i=r.vertexStart+j;
      const x=pixels[start+Math.floor(ix/3)*4+ix%3]/255;
      const factor=.285+.827*x;
      C.setXYZ(i,C.getX(i)*factor,C.getY(i)*factor,C.getZ(i)*factor);
    }
  }
  C.needsUpdate=true;
}

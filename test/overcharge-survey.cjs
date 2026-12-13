// Test-only instrumentation of the unmodified bundle. Inspect actual geometry,
// including card extents, before city batches discard per-object boundaries.
module.exports.instrument=src=>{
 const insert=(where,code)=>{if(!src.includes(where))throw Error('Survey hook out of date '+where);src=src.replace(where,where+'\n'+code+'\n')};
 insert('function buildCity() {','window.survey={houses:[],shops:[],cherry:[]};');
 insert('function shopBody(x0, x1, z0, z1, h, face, col, type, smat = 1) {','survey.shops.push({x0,x1,z0,z1,face,type})');
 insert('const burnt = R() < 0.15, two = R() < 0.55, w = 7.5 + R() * 1.5, d = 7 + R() * 1.2, h = two ? 5.8 : 3.2;',
 'if(GEO_EMIT) survey.houses.push({x,z:z-fz,w,d,h,face});');
 insert('function openCottage(g,x,z,solid,east){','survey.houses.push({x,z,w:8,d:8,h:3.4,open:true});');
 insert('function propSakura(g, R, x, z, s = 1, planter = false, ringCol = null, detail = 3, solidTree = true) {','const start=g.v.length, flowers=WORLD.blossoms.length;');
 const end='  if (solidTree) {';
 if (!src.includes(end)) throw Error('Missing tree marker');
 src=src.replace(end,`
 const b={x,z,s,left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
 const add=(v,i,r)=>{b.left=Math.min(b.left,v[i]-r);b.right=Math.max(b.right,v[i]+r);b.top=Math.min(b.top,v[i+2]-r);b.bottom=Math.max(b.bottom,v[i+2]+r)};
 for(let i=start;i<g.v.length;i+=11)add(g.v,i,0);
 for(let i=flowers;i<WORLD.blossoms.length;i+=12)add(WORLD.blossoms,i,WORLD.blossoms[i+6]);
 if (GEO_EMIT) survey.cherry.push(b);`+end);
 return src;
};
module.exports.audit=async(p,save)=>{
 const result=await p.evaluate(()=>{
   const W=NQ.WORLD,S=window.survey;
   const plants=[...S.cherry,...W.treeSpots.filter(a=>a.z<165).map(t=>({...t,plain:true}))];
   const clashes=[];
   for(const t of plants)for(const h of S.houses){
     const r=t.h*.36||0,dx=Math.max((t.left??t.x-r)-h.x,h.x-(t.right??t.x+r))-h.w/2-.3,
       dz=Math.max((t.top??t.z-r)-h.z,h.z-(t.bottom??t.z+r))-h.d/2-.5;
     if(Math.max(dx,dz)<0)clashes.push({x:t.x,z:t.z,hx:h.x,hz:h.z,depth:-Math.max(dx,dz),plain:!!t.plain});
   }
   const buildings=W.boxes.filter(b=>(b.y0||0)<.18&&b.y1>3&&b.x1-b.x0>2&&b.z1-b.z0>2);
   const inside=(x,z,b)=>x>b.x0+.08&&x<b.x1-.08&&z>b.z0+.08&&z<b.z1-.08;
   const checks={};
   for(const [name,list] of Object.entries({cherry:S.cherry,tree:W.treeSpots,car:W.carSpots,bush:W.propSpots.filter(v=>['azalea','boxwood','shrub','hydrangea'].includes(v.kind)),supplies:W.supplies,sign:W.signs.map(s=>({x:s.m[12],z:s.m[14],y:s.m[13]}))})){
    const hits=[];
    for(const a of list)if(buildings.some(b=>(a.y||0)<b.y1&&inside(a.x,a.z,b)))hits.push([a.x,a.z,a.y]);
    checks[name]={checked:list.length,inside:hits};
   }
   const views={};
   for(const a of S.shops){
    const d={'-x':[-1,0],'+x':[1,0],'-z':[0,-1],'+z':[0,1]}[a.face];
    const x=(a.x0+a.x1+d[0]*(a.x1-a.x0))/2,z=(a.z0+a.z1+d[1]*(a.z1-a.z0))/2;
    const yaw=Math.atan2(d[0],d[1]);
    if(!views[a.type]){
     views[a.type]=[x+8*d[0],z+8*d[1],yaw,.19];
     views[a.type+'-in']=[x-1.24*d[0],z-1.24*d[1],yaw,-.012];
    }
    a.extracted=NQ.NEON_L.src.filter(l=>l.kind==='neon'&&l.p[1]<4.5&&Math.hypot(l.p[0]-x+4*d[0],l.p[2]-z+4*d[1])<5.3).length;
   }
   return {...S,clashes,checks,views,fires:W.fires,supplies:W.supplies,lights:W.lights.length,boxes:W.boxes.length};
 });
 save('survey',result); console.log('Trees',result.clashes,'Views',result.views);
 if(process.env.ASSERT_CLEAR&&result.clashes.length)throw Error('Trees overlap suburban envelopes');
 return result;
};

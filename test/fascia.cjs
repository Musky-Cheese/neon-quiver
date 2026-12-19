// Print and inspect one real facade of each kind, including its visibility
// from the street and from a grazing angle under the edge of the canopy.
const assert=require('node:assert/strict');
module.exports=async(p,save)=>{
  const signs=await p.evaluate(()=>{
    const W=NQ.WORLD;
    const blocked=(x,y,z)=>W.boxes.some(b=>b.y0<y&&b.y1>y&&b.x0<x&&b.x1>x&&b.z0<z&&b.z1>z);
    return W.signs.filter(s=>s.fascia).map(s=>{
      const m=s.m,x=m[12],z=m[14],cos=m[10],sin=m[8],width=Math.hypot(m[0],m[2]);
      const from=(r,slide)=>{
        for(;r>.56;r-=.167){
          const cx=x+r*sin+slide*cos,cz=z+r*cos-slide*sin;
          if(!blocked(cx,1.6,cz))return [cx,cz,Math.atan2(cx-x,cz-z),Math.atan2(3.41,Math.hypot(r,slide))];
        }
        return null;
      };
      const clear=[-.49,0,.49].every(t=>!blocked(x+t*width*cos,m[13],z-t*width*sin));
      return {title:s.fascia,store:s.store,colour:s.radiance,width,clear,seed:s.seed,mid:[x,z],
        near:from(Math.min(7.62,width*.81),.3),side:from(3.86,-width*.478)||from(3.86,width*.478)};
    });
  });
  save('signs',signs);
  // Seven boards would be behind the perpendicular rows on the east.
  // The four accessible corner shops have separate passage markers.
  assert.equal(signs.length,32);
  assert.ok(signs.every(s=>s.clear&&s.near),JSON.stringify(signs.filter(s=>!s.clear||!s.near)));
  const shots={};
  const distance=s=>Math.hypot(s.near[0]-s.mid[0],s.near[1]-s.mid[1]);
  for(const s of signs.sort((a,b)=>distance(b)-distance(a))){
    assert.ok(s.width>1.5&&s.width<=11.01&&s.colour.every(v=>Number.isFinite(v)&&v>0));
    const key=s.title.toLowerCase().replace(/[^a-z0-9]/g,'');
    if(shots[key])continue;
    shots[key]=s.near;
    if(process.env.SIDE==='1'&&s.side)shots[key+'side']=s.side;
  }
  console.log(signs.length+' light boxes',Object.keys(shots).join(' '));
  assert.equal(new Set(signs.map(s=>s.title)).size,16);
  process.env.EXTRA=JSON.stringify(shots);
  process.env.VIEWS=process.env.VIEWS||'spawn,plaza,'+Object.keys(shots).join(',');
  await require('./realism-views.cjs')(p,save);
};

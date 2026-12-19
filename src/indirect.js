// Inward-facing rectangles at stations and public buildings. Pack UVs
// into the same two spare channels as the shop shells. Geometry is static
// and shared across all lighting modes, including the fallback renderer.
const PUBLIC_LIGHT={
  width:836,height:1119,layers:5,baked:'10e4c7d1',layout:'',state:'idle',
  ready:uniform(0),count:0,maps:[],stats:{},ms:0
};
// Residential block, public galleries and the enclosed port buildings
// use a separate set of pages. Static work here can be rebaked without
// invalidating ward or platform charts.
const COURT_LIGHT={
  width:836,height:1119,layers:4,baked:'d26e8c1f',layout:'',state:'idle',
  ready:uniform(0),count:0,maps:[],stats:{},ms:0
};
function chartBase(S){
  return ROOM_LIGHT.layers+STREET_LIGHT.layers+(S===COURT_LIGHT?PUBLIC_LIGHT.layers+STALL_LIGHT.layers:0);
}
function preparePublicLight(S=PUBLIC_LIGHT){
  if(!ROOM_LIGHT.plots.length)return;
  const extra=S===COURT_LIGHT,charts=[],start=performance.now();
  const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const base=chartBase(S);
  function zone(x,y,z){
    if(y<-.002||y>13)return;
    if(extra){
      if(x< -73.85&&x> -138.04&&Math.abs(z)<31&&y<9.42){
        if(x< -93.96&&x> -132.04&&Math.abs(z)>8.8&&Math.abs(z)<17.6&&y>3.27&&y<6.41)return 'flat';
        if(y>2.99&&x> -126.4&&x< -107.4&&Math.abs(z)<8.8)return 'bridge';
        if(y<6.63)return 'arcade';
      }
      if(x>151&&x<162&&Math.abs(z)<10&&y<4.72||
         x>165&&x<186.83&&z< -31.72&&z> -48.23&&y<8.16||
         x>235.74&&x<248.21&&z>18.16&&z<25.13&&y<3.69)return 'dock';
      if(x>53&&x<186&&z< -51&&z> -106&&y<8.1)return 'freight';
      return;
    }
    if(y<2.77&&y>.391&&(
       Math.abs(x+99.25)<1.55&&Math.abs(z+102.25)<22.5||
       Math.abs(z+148.75)<1.55&&Math.abs(x+.25)<22.5||
       Math.abs(z+163.75)<1.55&&Math.abs(x+7.75)<15))return 'train';
    if(x> -131.2&&x< -76.8&&z>90.88&&z<141.16&&y<12.59)return 'clinic';
    if(x> -119&&x< -89&&z>79&&z<=90.88&&y<5.72)return 'canopy';
    if(x> -129&&x< -98&&z> -129&&z< -68&&y<5.01)return 'metro';
    if(x> -50&&x<50&&z> -173&&z< -135&&y<7)return 'depot';
    if(x>214.8&&x<226.2&&z>125.9&&z<142.1&&y<4.61)return 'control';
  }
  const density={flat:18,arcade:10,bridge:14,dock:7,freight:4,train:19,clinic:7,canopy:8,metro:10,depot:6,control:10};
  const cutoff={flat:.18,arcade:.45,bridge:.29,dock:1.3,freight:4.9,train:.077,clinic:1.8,canopy:1,metro:1.4,depot:3,control:.52};
  for(const geo of [WORLD.mesh,WORLD.meshProps]){
    if(!geo?.index)continue;
    const {position,normal,nqm}=geo.attributes;
    const P=position.array,N=normal.array,Q=nqm.array,I=geo.index.array;
    // Geo.quad always emits four private vertices, in winding order.
    // Skip bevels, cylinders, luminous surfaces and special shaders.
    for(let j=0;j+5<I.length;j+=3){
      const a=I[j];
      if(I[j+1]!==a+1||I[j+2]!==a+2||I[j+3]!==a||I[j+4]!==a+2||I[j+5]!==a+3)continue;
      j+=3;
      const mat=Q[a*2+1];
      if(Q[a*2]!==0||!Number.isInteger(mat)||
        !(mat===0||mat===4||extra&&(mat===13||mat===20||mat===52||mat===54)||mat===8||mat===11||mat===15||mat===16||mat===21||mat===29||mat===41||mat===42||mat===45))continue;
      const ix=3*a;
      const x=.5*(P[ix]+P[ix+6]),y=.5*(P[ix+1]+P[ix+7]),z=.5*(P[ix+2]+P[ix+8]);
      const place=zone(x,y,z);
      if(!place)continue;
      const dy=N[ix+1],along=Math.abs(dy)>.93;
      if(place==='train'){
        const margin=x< -80?(x+99.25)*N[ix]:z< -156?(z+163.75)*N[ix+2]:(z+148.75)*N[ix+2];
        if(margin>.56||dy>.8&&y>2.6||dy<-.87&&y<.53)continue;
      }
      if(dy<-.9&&y<.2||place==='clinic'&&y<.11&&!along)continue;
      const ux=P[ix+3]-P[ix],uy=P[ix+4]-P[ix+1],uz=P[ix+5]-P[ix+2];
      const vx=P[ix+9]-P[ix],vy=P[ix+10]-P[ix+1],vz=P[ix+11]-P[ix+2];
      const du=ux*ux+uy*uy+uz*uz,dv=vx*vx+vy*vy+vz*vz;
      if(du*dv<cutoff[place]**2||Math.min(du,dv)<.0144||
         Math.max(du,dv)>(place==='depot'?108:61)**2)continue;
      const o=[P[ix],P[ix+1],P[ix+2]],u=[ux,uy,uz],v=[vx,vy,vz],n=[N[ix],N[ix+1],N[ix+2]];
      if(Math.abs(dot3(u,v))>.0009*Math.sqrt(du*dv)||Math.abs(dot3(u,n))>.001||Math.abs(dot3(v,n))>.001)continue;
      if(o.some((f,i)=>Math.abs(f+u[i]+v[i]-P[ix+6+i])>.001))continue;
      const ppm=density[place]*(along&&dy<0&&place!=='train'?.71:1);
      const w=Math.min(S.width-6,Math.max(5,1+Math.round(Math.sqrt(du)*ppm)));
      const h=Math.min(S.width-6,Math.max(5,1+Math.round(Math.sqrt(dv)*ppm)));
      const turn=w<h;
      charts.push({Q,i:a*2,place,o,u:turn?v:u,v:turn?u:v,n,turn,width:Math.max(w,h),height:Math.min(w,h)});
    }
  }
  // Sort by size and choose the lowest free run on the first page that
  // fits. Guard texels keep bilinear interpolation away from neighbours.
  charts.sort((p,q)=>q.height-p.height||q.width-p.width);
  const pages=[],stats={};
  let hash=2166136261;
  const stamp=x=>{hash=Math.imul(hash^Math.round(x*1000),16777619)};
  for(const q of charts){
    const W=q.width+4,H=q.height+4;
    let x=0,y=0;
    for(let i=0;i<=pages.length;i++){
      if(!pages[i])pages.push(new Uint16Array(S.width));
      const row=pages[i];
      y=S.height+1;
      for(let a=0;a<=S.width-W;){
        let b=a+1;
        while(b<=S.width-W&&row[b]===row[a])b++;
        if(row[a]<y){
          let m=row[a];
          for(let k=a+1;k<a+W&&m<y;k++)m=Math.max(m,row[k]);
          if(m<y){y=m;x=a}
        }
        a=b;
      }
      if(y+H>S.height)continue;
      row.fill(y+H,x,x+W);
      q.a=x+2;q.b=y+2;q.layer=i;
      break;
    }
    const s=stats[q.place]??={faces:0,pixels:0};
    s.faces++;s.pixels+=q.width*q.height;
    for(const v of [...q.o,...q.u,...q.v,...q.n,q.a,q.b,q.width,q.height,q.layer])stamp(v);
  }
  S.layout=(hash>>>0).toString(16);
  S.top=pages.length?Math.max(...pages[pages.length-1]):0;
  S.stats=stats;S.count=charts.length;S.pages=pages.length;
  const apply=S.pages===S.layers&&S.layout===S.baked;
  for(const q of charts){
    const {i,Q,turn}=q;
    if(apply)for(let j=0;j<4;j++){
      const u=turn?j>1:j===1||j===2;
      const v=turn?j===1||j===2:j>1;
      Q[i+2*j]=-4-base-q.layer-(q.a+.5+(u?q.width-1:0))/S.width;
      Q[i+2*j+1]+=(q.b+.5+(v?q.height-1:0))/S.height*.25;
    }
    delete q.Q;delete q.i;delete q.turn;
  }
  if(window.__NQ_CAPTURE)S.maps=charts;
  S.ms=performance.now()-start;
}
async function publicLighting(tex,S=PUBLIC_LIGHT){
  if(!S.count||!S.baked||S.layout!==S.baked||S.pages!==S.layers){
    S.state='unavailable';return;
  }
  return loadLightingLayers(tex,S,2+chartBase(S),S===COURT_LIGHT?'courts':'transit');
}

// Three filtered maps of the actual working ceiling fixtures. These fit
// below the charts on the last page. Layer one is the street-level ward.
// Unpowered fixtures never appear in the specular response of the vinyl.
function writeFixtureReflections(tex,base){
  const S=PUBLIC_LIGHT,A=tex.image.data,dy=848;
  if(S.top>dy)throw Error('No room for fixture reflections');
  const offset=((base+S.layers-1)*S.height+dy)*S.width;
  for(let j=0;j<260;j++)A.fill(0,(offset+j*S.width)*4,(offset+(j+1)*S.width)*4);
  for(const {x,y,z,red} of STREET_DETAIL.medLamps){
    if(z<91)continue;
    const floor=Math.floor(y/4.2),u=(x+138)*4,v=(z-78)*4;
    const tint=red?[1,.073,.028]:[.724,.89,.928];
    for(let j=Math.max(0,Math.floor(v)-8);j<Math.min(260,v+8);j++){
      for(let i=Math.max(0,Math.floor(u)-12);i<Math.min(272,u+12);i++){
        const dx=Math.max(0,Math.abs(i+.5-u)-4.3),dz=Math.max(0,Math.abs(j+.5-v)-.49);
        const r=dx*dx+dz*dz;
        const falloff=Math.exp(-r*.41)*.79+Math.exp(-r*.055)*.21;
        const k=4*(offset+j*S.width+272*floor+i);
        for(let c=0;c<3;c++)A[k+c]=Math.max(A[k+c],Math.round(tint[c]*falloff*255));
        A[k+3]=255;
      }
    }
  }
}

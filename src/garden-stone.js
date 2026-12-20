// Stonework in Sakura Gardens. Lay out each joint once so neighbouring
// pieces follow the same course around the bend. The ring order below
// is clockwise in XZ, yielding outward walls and an upward cap.
function gardenRockFace(g,a,b,c,col,mat){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u,area=Math.hypot(i,j,k);
  if(area<1e-8)return;
  const nx=i/area,ny=j/area,nz=k/area;
  const start=g._vert(null,...a,nx,ny,nz,col,0,mat);
  g._vert(null,...b,nx,ny,nz,col,0,mat);
  g._vert(null,...c,nx,ny,nz,col,0,mat);
  g.i.push(start,start+1,start+2);
}
// A weathered crown and a graded, dark foot. Share the bank vertices
// so sunlight follows the cut instead of outlining each triangle.
function weatheredStone(g,joints,crown,col){
  const n=joints.length,base=g.n,mat=16.056;
  const N=[.292,.622,.88,.969,1],p=[];
  for(const row of joints)for(const v of row)p.push(v);
  p.push(crown);
  const normals=new Float32Array(3*p.length);
  const tri=(i,j,k)=>{
    const a=p[i],b=p[j],c=p[k];
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    const size=Math.hypot(nx,ny,nz);
    if(size<1e-10)return;
    const r=1/Math.sqrt(size);
    for(const h of [i,j,k]){
      normals[3*h]+=nx*r;normals[3*h+1]+=ny*r;normals[3*h+2]+=nz*r;
    }
    g.i.push(base+i,base+j,base+k);
  };
  for(let i=0;i<n;i++){
    const a=i*5,b=(i+1)%n*5;
    for(let j=1;j<5;j++){
      tri(a+j-1,b+j-1,b+j);tri(a+j-1,b+j,a+j);
    }
    tri(a+4,b+4,n*5);
  }
  for(let i=0;i<p.length;i++){
    const nx=normals[3*i],ny=normals[3*i+1],nz=normals[3*i+2],len=Math.hypot(nx,ny,nz);
    const scale=i===5*n?1.018:N[i%5];
    g._vert(null,...p[i],nx/len,ny/len,nz/len,col.map(v=>v*scale),0,mat);
  }
}
function gardenStone(g,R,outline,y,col,rock=false,baseY=-.007,rough=1){
  const n=outline.length,bx=outline.reduce((a,b)=>a+b[0],0)/n,bz=outline.reduce((a,b)=>a+b[1],0)/n;
  const height=y-baseY,rx=(R()-.5)*.013*rough,rz=(R()-.5)*.013*rough;
  const joints=outline.map(([x,z])=>{
    const dx=x-bx,dz=z-bz,width=Math.hypot(dx,dz);
    // Random cleaves operate in metres for paving and relative to
    // the stone's own scale on the wet side of the bank.
    const small=n===7, f=rock?1:(.986-R()*.013);
    const inset=Math.min(.219,(.009+.014*R())/Math.max(.036,width));
    const point=(s,h)=>[bx+dx*s,baseY+h*height+rx*dx+rz*dz,bz+dz*s];
    return rock?[
      point(small?.68+R()*.17:.83+R()*.19,0),point(.967+R()*.063,.31+R()*.14),
      point(.869+R()*.122,.614+R()*.149),point((small?.54:.782)+R()*.142,.804+R()*.13),
      point((small?.223:.673)+R()*.107,.962+R()*.044)
    ]:[
      point(f,0),point(f,.581+R()*.25),point(f-inset*.34,.91+R()*.046),
      point(f-inset,.978+R()*.022)
    ];
  });
  if(rock&&baseY<=.035&&y>.035)pondContour(joints);
  const crown=[bx,y+(R()-.4)*(rock?.011:.0027),bz],mat=rock?16.056:16.25;
  if(rock&&n===7)return weatheredStone(g,joints,crown,col);
  for(let i=0;i<n;i++){
    const a=joints[i],b=joints[(i+1)%n];
    for(let j=1;j<a.length;j++){
      const k=rock?[0,.362,.721,.917,1][j]:[0,.426,.766,1.041][j];
      const tint=col.map(c=>c*k);
      gardenRockFace(g,a[j-1],b[j-1],b[j],tint,mat);
      gardenRockFace(g,a[j-1],b[j],a[j],tint,mat);
    }
    gardenRockFace(g,a.at(-1),b.at(-1),crown,col,mat);
  }
}
function quarryStone(g,R,x,z,w,d,top,angle,colour,base=-.04,steps=13){
  const u=Math.cos(angle),v=Math.sin(angle),outline=[];
  const cut=.661+.211*R(),slant=R()*.351-.176;
  for(let j=0;j<steps;j++){
    const f=TAU*(j+.44*(R()-.5))/steps,b=Math.cos(f),c=-Math.sin(f);
    const tilt=Math.max(.01,b+c*slant,-c*.87-b*.27);
    const k=(.906+.196*R())*Math.min(1,cut/tilt);
    outline.push([x+k*(b*w*u+c*d*v),z+k*(c*d*u-b*w*v)]);
  }
  gardenStone(g,R,outline,top,colour,true,base);
}
function gardenTread(g,x,z,yaw,seed){
  const R=mulberry(seed*236137|0),light=.109+R()*.093;
  const color=[light*.937,light,light*(.91+R()*.174)];
  // Flat enough to plant a foot. Each cap sits at the same 20 cm as
  // its walkable collision volume, with a water stain at the base.
  quarryStone(g,R,x,z,.528+R()*.036,.451+R()*.044,.2,yaw,color,-.032,14);
  for(let j=0;j<3;j++){
    const a=yaw+j*2.4,s=.044+.093*R(),b=.392+R()*.092;
    quarryStone(g,R,x+Math.sin(a)*b,z+Math.cos(a)*b,s,s*.887,.036+s*.546,a,
      color.map(k=>k*(.451+R()*.214)),-.026,7);
  }
}
// Clip a convex piece against one side of a joint. Positive is inside.
function gardenClip(points,distance){
  const poly=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],p=distance(a),q=distance(b);
    if(p>=0)poly.push(a);
    if((p<0)!==(q<0))poly.push([lerp(a[0],b[0],p/(p-q)),lerp(a[1],b[1],p/(p-q))]);
  }
  return poly;
}
// The loop and the main walk use the same seeded, uneven cuts as the
// visible slabs. Keep just their footprints while planting the verge.
const GARDEN_PAVING=[];
function gardenFootprint(points){
  const x=points.map(p=>p[0]),z=points.map(p=>p[1]);
  GARDEN_PAVING.push({points,x0:Math.min(...x),x1:Math.max(...x),z0:Math.min(...z),z1:Math.max(...z)});
}
function gardenPavingGap(x,z){
  let d=1.44;
  for(const slab of GARDEN_PAVING){
    if(x<slab.x0-1.2||x>slab.x1+1.2||z<slab.z0-1.2||z>slab.z1+1.2)continue;
    const a=slab.points;
    let inside=false;
    for(let i=0,j=a.length-1;i<a.length;j=i++){
      const p=a[j],q=a[i],dx=q[0]-p[0],dz=q[1]-p[1];
      if((p[1]>z)!==(q[1]>z)&&x<p[0]+(z-p[1])*dx/dz)inside=!inside;
      const t=clamp(((x-p[0])*dx+(z-p[1])*dz)/Math.max(1e-10,dx*dx+dz*dz),0,1);
      d=Math.min(d,(p[0]+dx*t-x)**2+(p[1]+dz*t-z)**2);
    }
    if(inside)return 0;
  }
  return Math.sqrt(d);
}
function gardenPaving(g,R,pts,w,y){
  const loop=w<2,random=mulberry(loop?63934:177304),nodes=[];
  // Retain the old stream of path draws for every subsequent tree and
  // building. Only the original five draws per stone touch the town RNG.
  for(let j=1;j<pts.length;j++){
    const [x,z]=pts[j-1],[u,v]=pts[j];
    const pieces=Math.max(1,Math.round(Math.hypot(u-x,v-z)/1.1));
    for(let i=0;i<pieces;i++){
      for(let k=0;k<5;k++)R();
      const t=(i+(i?random()*.26-.13:0))/pieces;
      nodes.push([lerp(x,u,t),lerp(z,v,t)]);
    }
  }
  if(!loop)nodes.push(pts.at(-1));
  const edges=nodes.map(([x,z],j)=>{
    const a=nodes[j-1]||(loop?nodes.at(-1):nodes[0]);
    const b=nodes[j+1]||(loop?nodes[0]:nodes.at(-1));
    const angle=Math.atan2(b[0]-a[0],b[1]-a[1])+(random()-.5)*.192;
    return [-1,1].map(k=>{
      const offset=k*w*(.474+random()*.048);
      return [x+offset*Math.cos(angle),z-offset*Math.sin(angle)];
    });
  });
  const fill=(q,light)=>{
    if(q.length<3)return;
    const area=Math.abs(q.reduce((sum,[x,z],i)=>{
      const [u,v]=q[(i+1)%q.length];return sum+x*v-z*u;
    },0))*.5;
    if(area<.059)return;
    const corners=[];
    for(let i=0;i<q.length;i++){
      const a=q[(i+q.length-1)%q.length],b=q[i],c=q[(i+1)%q.length];
      const offset=(p,d)=>Math.min(.31,d/Math.max(.001,Math.hypot(p[0]-b[0],p[1]-b[1])));
      for(const p of [a,c]){
        const t=offset(p,.022+.12*random()**2);
        corners.push([lerp(b[0],p[0],t),lerp(b[1],p[1],t)]);
      }
    }
    gardenFootprint(corners);
    const tint=random()-.5;
    gardenStone(g,random,corners,y+.017+random()*.008,
      [light*(.965+tint*.155),light*.99,light*(.976-tint*.163)],false,-.008,.53);
  };
  for(let j=0;j<edges.length-(loop?0:1);j++){
    const [a,b]=edges[j],[d,c]=edges[(j+1)%edges.length];
    let q=[a,d,c,b];
    if(loop)q=gardenClip(q,p=>.6*Math.max(0,1-Math.abs(p[1]-194)/14)-1.146-p[0]);
    const mid=.343+random()*.314,x=lerp(a[0],b[0],mid),z=lerp(a[1],b[1],mid);
    const cut=.266*(random()-.5),dx=d[0]-a[0]+(b[0]-a[0])*cut,dz=d[1]-a[1]+(b[1]-a[1])*cut;
    const edge=([u,v])=>(u-x)*dz-(v-z)*dx;
    const light=.147+.081*random();
    if(random()<(loop?.43:.819)){
      fill(gardenClip(q,edge),light);
      fill(gardenClip(q,p=>-edge(p)),.146+.08*random());
    }else fill(q,light);
    // Gravel accumulates at joints. Keep the path clear through the
    // water crossing, where the first tread runs up against the bank.
    if(q.length<3)continue;
    for(let k=0;k<4;k++){
      const t=random(),s=.012+.038*random()**2;
      const u=lerp(a[0],b[0],t),v=lerp(a[1],b[1],t);
      if(loop&&u>-.59)continue;
      if(s>.034&&random()>.59)continue;
      const col=.051+random()*.123;
      g.blob(pT(PM.a,u,.012+Math.min(.005,s*.22),v,random()*6),s,s*.518,s*.774,.3,random()*91,[col,col*.97,col*.84],0,16.056,6,4);
    }
  }
}

// Iris fans, last year's straw, winter sedge and water-worn rubble. The
// lowest blades emerge from below the water, not the dry top of the berm.
function pondMargin(g,bed){
  const R=mulberry(8236781);
  function fan(index,x,z,size,t){
    const dir=R()*6.28,fall=R();
    for(let j=0;j<11;j++){
      const rot=dir+(j%2?0:Math.PI)+(R()-.5)*(.21+fall*1.51);
      const l=R(),k=size*(.69+R()*.56);
      const h=k*(.71-l*.53),r=k*(.09+l*.43);
      const ox=x+(R()-.5)*size*.174,oz=z+(R()-.5)*size*.174;
      const dry=R()<.192,deep=R()*.099;
      const blade=dry?[.205+deep,.125+deep,.054]:[.048+deep,.129+deep,.037+deep*.46];
      const pigment=blade.map(c=>c*(1+.052*t));
      const y=bed(index,ox,oz)-Math.min(0.071,.018+h*.132);
      sakuraBlade(g,ox,y,oz,rot,h,r,k*(.011+fall*.012),l,.51*(l-.68*fall),pigment);
    }
  }
  for(let j=0;j<SAKURA_POOL.length;j++){
    const [x,z]=SAKURA_POOL[j],a=TAU*j/SAKURA_POOL.length,u=Math.cos(a),v=Math.sin(a);
    if(Math.abs(z-192)<.77)continue;
    const colony=Math.cos(9*a+.37)+.72*Math.sin(4*a-1.7);
    for(let k=0;k<7;k++){
      const t=(R()-.5)*.638,r=R()**2*.938-.21;
      const size=(.033+.163*R()**2)*(colony>.7?1.3:.793);
      const h=r<=0?.032:r<.39?.071+r*.201:.155-(r-.39)*.29;
      const px=x+u*r+v*t,pz=z+v*r-u*t;
      const c=.097+.131*R(),floor=bed(j,px,pz);
      bed.rock(j,px,pz,size);
      quarryStone(g,R,px,pz,size,size*(.56+R()*.353),Math.max(floor+.31*size,h+size*(.251+.623*R())),a+R()*.8,
        [c*.939,c,c*(.797+R()*.241)],Math.min(floor-size*.21,h-size*.93-.033),7);
    }
    if(colony>.083&&R()<.83){
      for(let n=0;n<4;n++){
        const t=(R()-.5)*.42,r=R()*.356-.149;
        const s=(.265+.568*R())*(.753+.229*colony);
        fan(j,x+u*r+v*t,z+v*r-u*t,s,colony);
      }
    }
    if(j%3!==2){
      const r=.659+.23*R();
      fan(j,x+u*r,z+v*r,.221+.264*R(),-.63);
    }
  }
  for(const side of [-1,1]){
    // Clamps, footings and the lashing holding the overhead cables.
    const x=side*4.6,z=194,metal=[.098,.102,.086],flax=[.258,.172,.076];
    quarryStone(g,R,x,z,.364,.304,.189,.34*side,[.189,.183,.169],-.037,11);
    const base=pT(PM.a,x,0,z);
    g.lathe(base,[[.174,.174],[.174,.206],[.151,.219],[.127,.224],[.123,.269],[.101,.282],[.096,.36]],metal,0,4,18,true);
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      g.lathe(pT(PM.a,x+.144*Math.sin(a),0,z+.144*Math.cos(a)),[[.017,.206],[.017,.229],[.015,.234]],metal,0,4,6,true);
    }
    for(const [h,r] of [[.375,.077],[.823,.077],[5.449,.065]]){
      const cord=[];
      for(let j=0;j<=96;j++){
        const a=j*TAU/16;
        cord.push([x+r*Math.sin(a),h+j*.00129,z+r*Math.cos(a)]);
      }
      g.tube(cord,cord.map(()=>.0116),flax,0,0,6,false);
    }
  }
}

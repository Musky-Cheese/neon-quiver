/* Waterline meshes for the shallow, traversable gardens. Both banks use
   the same samples as the wet surface. The first course slopes into the
   water and the last disappears below the lawn. No separate shoreline decal. */
const SAKURA_POOL = [], SAKURA_STREAM = [];
function sakuraStrip(kind,a,b) {
  for (let j=1;j<a.length;j++) {
    sakuraWaterTri(kind,a[j-1],a[j],b[j]);
    sakuraWaterTri(kind,b[j],b[j-1],a[j-1]);
  }
}
// Flatten the same triangles that quad() emits. Sample both halves of
// each bank strip because the top edge changes elevation between sections.
function sakuraBed(rows,closed) {
  const n=rows.length;
  const face=(x,z,a,b,c)=>{
    const u=b[0]-a[0],v=b[2]-a[2],s=c[0]-a[0],t=c[2]-a[2];
    const den=u*t-v*s;
    if(Math.abs(den)<1e-10)return 0;
    const dx=x-a[0],dz=z-a[2],j=(dx*t-dz*s)/den,k=(dz*u-dx*v)/den;
    return j>=0&&k>=0&&j+k<=1?a[1]+(b[1]-a[1])*j+(c[1]-a[1])*k:0;
  };
  return (index,x,z)=>{
    let h=closed?.012:z>=160?.013:0;
    // Offsets are local. Include both sides of a bend and wrap at the pond seam.
    for(let i=index-3;i<=index+2;i++){
      if(!closed&&(i<0||i>=n-1))continue;
      const a=rows[(i+n)%n],b=rows[(i+1+n)%n];
      for(let j=0;j<3;j++){
        const p=a[j],q=b[j],r=b[j+1],s=a[j+1];
        const up=(q[2]-p[2])*(s[0]-p[0])>(q[0]-p[0])*(s[2]-p[2]);
        h=Math.max(h,face(x,z,p,q,up?r:s),face(x,z,r,s,up?p:q));
      }
    }
    return h;
  };
}
// Subdivide the original bank triangles along their actual diagonals.
// A shared crest normal softens the transition from bare silt to the turf.
// Shade the gravel directly under each stone in the vertex colours.
function sakuraSoil(g,rows,closed,stones){
  const sections=rows.length-(closed?0:1),cuts=closed?5:2;
  const length=sections*cuts,step=cuts*3+1,start=g.n;
  const first=g.i.length;
  function tri(a,b,c){
    const i=a*11,j=b*11,k=c*11;
    const x=v[j]-v[i],y=v[j+1]-v[i+1],z=v[j+2]-v[i+2];
    const u=v[k]-v[i],h=v[k+1]-v[i+1],w=v[k+2]-v[i+2];
    const nx=y*w-z*h,ny=z*u-x*w,nz=x*h-y*u;
    for(const n of [i,j,k]){v[n+3]+=nx;v[n+4]+=ny;v[n+5]+=nz}
  }
  const near=[];
  for(let i=0;i<sections;i++){
    const a=rows[i],b=rows[(i+1)%rows.length];
    near.length=0;
    for(let j=i-4;j<=i+4;j++){
      if(!closed&&(j<0||j>=rows.length))continue;
      near.push(...stones[(j+rows.length)%rows.length]);
    }
    const end=!closed&&i===sections-1?cuts:cuts-1;
    for(let u=0;u<=end;u++)for(let t=0;t<step;t++){
      const j=t?Math.floor((t-1)/cuts):0;
      const p=a[j],q=b[j],r=b[j+1],s=a[j+1];
      const h=u/cuts,k=t/cuts-j;
      const up=(q[2]-p[2])*(s[0]-p[0])>(q[0]-p[0])*(s[2]-p[2]);
      const cross=up?Math.min(h,k):Math.max(0,h+k-1);
      const at=d=>p[d]*(1-h-k+cross)+q[d]*(h-cross)+s[d]*(k-cross)+r[d]*cross;
      const x=at(0),z=at(2);
      let cover=0;
      for(const rock of near){
        const d=((x-rock.x)**2+(z-rock.z)**2)*rock.inv;
        if(d<1)cover=Math.max(cover,(1-d)**2);
      }
      const f=t/(step-1),shade=(.973+.121*pHash(x,z,47))*(1-.864*cover);
      const pigment=[.126*shade,.102*shade,.073*shade];
      const id=g._vert(null,x,at(1),z,0,0,0,pigment,0,17.064+.328*f);
      if(t===0||u===cuts)continue;
      const back=i*cuts+u+1===length&&closed?start+t:id+step;
      const l=id-1,m=back-1;
      if(up)g.i.push(l,m,back,l,back,id);
      else g.i.push(id,back,m,id,m,l);
    }
  }
  // Obtain the live vertex range after the final ring is appended.
  const v=g.v;
  for(let i=first;i<g.i.length;i+=3)tri(g.i[i],g.i[i+1],g.i[i+2]);
  for(let i=start*11+3;i<v.length;i+=11){
    const size=Math.hypot(v[i],v[i+1],v[i+2])||1;
    v[i]/=size;v[i+1]/=size;v[i+2]/=size;
  }
}
function sakuraBank(g,line,closed) {
  const n=line.length, last=closed?n:n-1;
  const rows=line.map(([x,z,dx,dz,w,h])=>[
    [x-.073*dx,.003,z-.073*dz], [x+.047*dx,.072,z+.047*dz],
    [x+w*.51*dx,h,z+w*.51*dz], [x+w*dx,.007,z+w*dz]
  ]);
  const bed=sakuraBed(rows,closed);
  const stones=rows.map(()=>[]);
  bed.rock=(i,x,z,r)=>stones[i].push({x,z,inv:1/(r*1.49+.061)**2});
  bed.finish=()=>sakuraSoil(g,rows,closed,stones);
  for(let i=0;i<last;i++){
    const [x,z,dx,dz,w,h]=line[i], noise=j=>pHash(x,z,j+201);
    // Tiny talus follows the water line where the larger outcrops part.
    if(closed||(Math.abs(x)>2.28&&dz>0)) {
      const density=closed?5:2;
      for(let j=0;j<density;j++){
        const t=noise(j*7)-.5, d=w*(noise(j*7+1)*.58-.1);
        const s=.043+.108*noise(j*7+2), k=.15+.129*noise(j*7+3);
        const px=x+dx*d+dz*t*.53,pz=z+dz*d-dx*t*.53,ry=s*(.41+.28*noise(j*7+4));
        const floor=bed(i,px,pz),y=floor+ry*(.51*noise(j*7+6)-.19);
        const start=g.i.length;
        g.blob(pT(PM.a,px,y,pz,t*6),
          s,ry,s*.71,.24,noise(j*7+5)*49,[k,k*.91,k*.79],0,16.056,8,5);
        bed.rock(i,px,pz,s);
        if(closed)pondRock(g,start);
      }
      if(noise(40)<.57 && Math.sin(i*.61)+.76*Math.sin(i*.171)>-.31) {
        const rx=x+dx*w*.66,rz=z+dz*w*.66;
        const density=closed?13:9;
        for(let j=0;j<density;j++){
          const a=noise(64+j)*TAU,u=Math.cos(a),v=Math.sin(a),off=noise(96+j)*.277;
          const px=rx+u*off,pz=rz+v*off,s=.111+.197*noise(149+j);
          const floor=bed(i,px,pz),col=[.042,.079+noise(171+j)*.107,.023];
          sakuraBlade(g,px,floor-.016,pz,a,s,s*(.39+.542*noise(202+j)),
            .007+.008*noise(234+j),.27+.496*noise(264+j),.63*noise(281+j)-.315,col,true);
        }
      }
    }
  }
  return bed;
}
// A creased iris blade. The width axis twists around the centreline.
// Its derivative turns the leaf normal as the tip curls into the water.
function sakuraBlade(g,x,y,z,angle,height,reach,width,bend,twist,c,tuft=false){
  const u=Math.cos(angle),v=Math.sin(angle),fold=.203+.204*bend;
  // Short grass needs a bend and a pointed tip, without the central ridge.
  const levels=tuft?[0,.498,1]:[0,.284,.58,.813,1];
  const across=tuft?[-1,1]:[-1,0,1];
  const add=(a,b,d)=>g.i.push(a,b,d);
  for(const side of [1,-1]){
    let last;
    for(const t of levels){
      const d=reach*t*(.35+.65*t),a=angle+twist*t*(1.64-.64*t);
      const h=height*(t+.241*Math.sin(t*Math.PI)-.337*bend*t*t*t);
      const dr=reach*(.35+1.3*t),dy=height*(1+.241*Math.PI*Math.cos(t*Math.PI)-1.011*bend*t*t);
      const sa=Math.sin(a),ca=Math.cos(a),slope=dr*Math.cos(angle-a);
      const length=Math.hypot(dy,slope);
      const nx=-ca*dy/length,ny=slope/length,nz=-sa*dy/length;
      const px=x+u*d,py=y+h,pz=z+v*d;
      const w=width*(1-t*t)*(.75+.32*Math.sin(t*Math.PI));
      const gain=(.409+.939*t)*(side>0?1:.875);
      const root=g.n;
      for(const edge of t===1?[0]:across){
        const rise=edge?0:w*fold*.808;
        const roll=edge*fold*(1-.38*t);
        const dx=nx+sa*roll,dz=nz-ca*roll;
        const r=side/Math.hypot(dx,ny,dz),k=gain*(edge?(.93+edge*.036):1.091);
        const tint=[c[0]*k,c[1]*k,c[2]*k];
        g._vert(null,px+sa*edge*w+rise*nx,py+rise*ny,pz-ca*edge*w+rise*nz,
          dx*r,ny*r,dz*r,tint,.5+edge*.5,.318+.069*t);
      }
      if(last!==undefined){
        for(let j=0;j<across.length-1;j++){
          const a=last+j,b=t===1?root:root+j;
          if(t!==1)side>0?add(a,b,b+1):add(a,b+1,b);
          const tip=t===1?root:b+1;
          side>0?add(a,tip,a+1):add(a,a+1,tip);
        }
      }
      last=root;
    }
  }
}
// Interleaved fans of iris blades, a few brown seed heads and broken
// outcrops. Use position hashes so these details never reseed the city.
function sakuraRush(g,bed,index,x,z,size) {
  const r=i=>pHash(x,z,i);
  for(let i=0;i<17;i++){
    const a=i*2.4+r(i),u=Math.cos(a),v=Math.sin(a),s=size*(.6+r(i+29)*.67);
    const h=s*(.25+.39*r(i+72)),d=s*(.09+.31*r(i+110)),w=.011*s;
    const px=x+u*s*.103,pz=z+v*s*.103;
    const col=[.058+r(i)*.067,.153+r(i+3)*.137,.036+r(i+4)*.041];
    const floor=bed(index,px,pz);
    sakuraBlade(g,px,floor-.022,pz,a,h,d,w*(.837+.315*r(i+99)),.176+.591*r(i+41),r(i+58)*.97-.485,col);
  }
  if(r(200)<.45){
    const y=bed(index,x,z)-.018;
    const a=[x,y+.68*size,z+.08],b=[x+.012,y+.802*size,z+.1];
    g.tube([[x,y,z],a],[.008,.006],[.21,.24,.077],0,0,4);
    g.tube([a,b],[.018,.015],[.306,.162,.079],0,0,6);
  }
}
function sakuraOutcrop(g,bed,index,x,z,s,angle) {
  const r=i=>pHash(x,z,i),u=Math.cos(angle),v=Math.sin(angle);
  for(let i=0;i<7;i++){
    const size=s*(i===0?1:.14+.55*r(i+23)), t=i===0?0:s*(.5+r(i+44))*(i%2?1:-1), d=i===0?0:s*(r(i+66)-.55);
    const px=x+t*v+d*u,pz=z-t*u+d*v,y=.027+size*(r(i)-.4)*.23,k=.103+r(i+56)*.172;
    const h=Math.min(.26,size*(.39+.29*r(i+81)));
    const start=g.i.length;
    // Keep the climbable rocks at their authored elevations. Their loose
    // neighbours settle into the bank within part of their own radius.
    const floor=bed(index,px,pz);
    const seat=size>.295?y:clamp(y,floor-0.34*h,floor+0.38*h);
    g.blob(pT(PM.a,px,seat,pz,angle+r(i)*.77,.08,r(i+5)*.17),size*.89,h,size*.76,.23,97*r(i+37),[k*.91,k,k*1.037],0,16.056,10,6);
    bed.rock(index,px,pz,size*.91);
    if(pz>182&&pz<202)pondRock(g,start);
    if(size>.295){
      const r=size*.51;
      WORLD.boxes.push({x0:px-r,x1:px+r,z0:pz-r,z1:pz+r,y0:0,y1:Math.min(.302,y+h*.94),walkable:true});
    }
  }
}
function sakuraLilies(g,x,z,seed){
  const R=mulberry(57231*seed);
  // Central vein, curled margin and a notch facing away from the stem.
  for(let j=0;j<10;j++){
    const a=seed+j*2.4,offset=Math.sqrt(j)*.171;
    const u=x+offset*Math.cos(a),v=z+offset*Math.sin(a);
    const r=.081+.089*R(),y=.039+.0014*j,shade=.61+.54*R();
    const pad=[.051*shade,.143*shade,.033+.038*R()],ratio=.83+.157*R();
    const centre=[u,y,v],ring=[],rim=[],points=[];
    for(let i=0;i<=16;i++){
      const t=a+.159+i*(TAU-.318)/16,d=r*(.951+.079*R())*(1+.083*Math.cos(t-a));
      const dx=d*Math.cos(t),dz=d*Math.sin(t)*ratio;
      ring.push([u+dx*.759,y+.003,v+dz*.759]);
      rim.push([u+dx,y+.004+.008*R()**2+.017*Math.max(0,Math.sin(t+seed))**6,v+dz]);
      points.push([u+dx,v+dz]);
      if(!i)continue;
      const ink=pad.map(c=>c*(.94+.117*R())),lip=ink.map(c=>c*1.26);
      gardenRockFace(g,centre,ring[i],ring[i-1],ink,0);
      gardenRockFace(g,ring[i-1],ring[i],rim[i],lip,0);
      gardenRockFace(g,ring[i-1],rim[i],rim[i-1],lip,0);
      if(i%2){
        const end=ring[i],near=ring[i-1],tip=[u,y+.002,v];
        const line=ink.map(c=>c*1.89);
        gardenRockFace(g,tip,[end[0],end[1]+.001,end[2]],[lerp(end[0],near[0],.048),end[1]+.001,lerp(end[2],near[2],.048)],line,0);
      }
    }
    SAKURA_WATER.pads.push(points);
  }
  // Two whorls of folded petals around a short cup of golden stamens.
  for(let i=0;i<19;i++){
    const a=i*2.4+seed,dx=Math.cos(a),dz=Math.sin(a),f=i/19;
    const radius=.129-f*.088,h=.057+.089*f+.015*R();
    const at=(t,b,lip)=>[x+dx*t*radius-dz*b,.063+h*t*t+lip,z+dz*t*radius+dx*b];
    const c=[.958,.708+.107*f,.753+.051*f],inside=[.956,.474+.114*f,.527+.166*f];
    const p=at(.05,0,0),q=at(.475,.026,.019),r=at(.503,-.026,.021),m=at(.516,0,.006),tip=at(1,0,0);
    for(const [a,b,d,shade] of [[p,m,q,inside],[p,r,m,inside],[q,m,tip,c],[m,r,tip,c]]){
      gardenRockFace(g,a,b,d,shade,0);
      gardenRockFace(g,a,d,b,shade,0);
    }
  }
  for(let j=0;j<17;j++){
    const a=j*2.4,r=Math.sqrt(j)*.007;
    g.tube([[x,.066,z],[x+r*Math.cos(a),.127-.021*R(),z+r*Math.sin(a)]],[.0022,.0036],[.853,.369+.252*R(),.035],.023,0,5);
  }
}
function propPond(g,R,cx,cz,rx,rz){
  // Consume the original forty stone rolls to keep following landmarks fixed.
  for(let i=0;i<40;i++)if(R()>=.35){R();R();R();}
  const n=112,bank=[],outcrops=[],rushes=[],grid=[],center=[cx,cz,1.28,0];
  for(let i=0;i<n;i++){
    const a=i/n*TAU,u=Math.cos(a),v=Math.sin(a);
    const k=1+.104*Math.sin(a*3+1.3)+.068*Math.sin(a*5+.4)+.026*Math.sin(a*11)+.009*Math.cos(21*a);
    const x=cx+u*rx*k,z=cz+v*rz*k,h=pHash(x,z);
    SAKURA_POOL.push([x,z]);
    bank.push([x,z,u,v,.64+h*.377,.106+.073*h]);
    const lip=.015+.024*h;
    grid.push([center,...[.38,.63,.78,.88,.945,1].map(t=>[cx+(x-cx)*t,cz+(z-cz)*t,
      lip+1.27*(1-t*t)*(1+.109*Math.sin(a*3+t*7)),0])]);
    const outcrop=Math.sin(a*7+.4)+.55*Math.cos(a*4);
    if(Math.abs(z-cz)>1 && outcrop>.04 && i%2===0)outcrops.push([i,x+u*.14,z+v*.14,.294+.32*h,a]);
    if(outcrop<-.47&&h<.59)rushes.push([i,x+u*.227,z+v*.227,.66+h*.67]);
    if(h<.17)outcrops.push([i,x-u*.31,z-v*.31,.117+h*.74,a]);
  }
  const bed=sakuraBank(g,bank,true);
  for(const args of rushes)sakuraRush(g,bed,...args);
  for(const args of outcrops)sakuraOutcrop(g,bed,...args);
  pondMargin(g,bed);bed.finish();
  for(const [x,z] of [[-19,195.13],[-16.53,197.07],[-14.55,185.91],[-6.02,197.29]])
    sakuraRush(g,bed,Math.round(Math.atan2((z-cz)/rz,(x-cx)/rx)*n/TAU+n)%n,x,z,.78);
  for(let i=0;i<n;i++)sakuraStrip('pond',grid[i],grid[(i+1)%n]);
  for(const [x,z,s] of [[-5.62,194.4,2],[-15.1,187.45,9],[-17.4,193.9,4],[-9.08,196.7,3],[-6.22,194.65,6]])
    sakuraLilies(g,x,z,s);
  WORLD.ponds.push({x:cx,z:cz,rx,rz,outline:SAKURA_POOL});
}
function buildSakuraRiver(g,R){
  // The residential lots end at z=155.6. The hedge begins at 162.6.
  // Pin the channel at the abutments, let both margins wander elsewhere.
  for(let i=0;i<40;i++)if(Math.abs(-60+i*3+(R()-.5)*2)>=3){R();R();R();R();R();}
  const north=[],south=[],grid=[],outcrops=[],rushes=[],n=248;
  for(let i=0;i<=n;i++){
    const x=i*.5-62,k=clamp((Math.abs(x)-2.15)/4,0,1);
    const z0=156.61+k*(.15*Math.sin(.42*x)+.09*Math.cos(1.15*x)+.043*Math.sin(2.61*x));
    const z1=160.39+k*(.38*Math.sin(.32*x+.6)+.11*Math.cos(1.41*x)+.052*Math.sin(2.25*x));
    for(const side of [-1,1]){
      const z=side<0?z0:z1,r=pHash(x,z),cover=Math.cos(x*.63+side)+Math.sin(x*.34+side*.71);
      (side<0?north:south).push([x,z,0,side,.653+.122*r,.124+.125*r]);
      if(Math.abs(x)<2.42||Math.abs(x)>60)continue;
      if(cover>.27&&i%2===0)outcrops.push([side,i,x,z+(side<0?.259:.145),.31+.25*r,side*1.57]);
      if(side===1&&cover<-.45&&r>.41)rushes.push([i,x,z+side*.186,r*.59+.385]);
      if(cover<-.97&&i%3===0)outcrops.push([side,i,x,z-side*.105,.16+r*.16,side]);
      if(side===1&&i%6===0&&r<.48)propBush(x,z+.77,.64,221,.37);
    }
    grid.push([0,.07,.16,.31,.53,.71,.85,.94,1].map(t=>{
      const z=lerp(z0,z1,t),d=.023+.89*Math.sin(t*Math.PI)**.73*(1+.062*Math.cos(x*.79+z));
      const eddy=Math.max(0,1-Math.hypot((Math.abs(x)-1.96)*.85,Math.abs(z-158.5)-1.24));
      return [x,z,d,Math.max(eddy,Math.abs(t*2-1)**2*(.45+.4*Math.sin(x*1.13+t*6)))];
    }));
  }
  for(let i=0;i<n;i++)sakuraStrip('river',grid[i],grid[i+1]);
  const aBed=sakuraBank(g,north,false),bBed=sakuraBank(g,south,false);
  for(const [side,...args] of outcrops)sakuraOutcrop(g,side<0?aBed:bBed,...args);
  for(const args of rushes)sakuraRush(g,bBed,...args);
  aBed.finish();bBed.finish();
  // Split granite on the built-up bank. The opposite side stays a reed bed.
  for(const side of [-1,1]){
    for(let i=0;i<56;i++){
      const x=side*(2.668+i*1.04),j=Math.round((x+62)*2);
      const k=.167+.091*pHash(x,1),z=north[j][1]-.353;
      const slope=Math.atan2(north[j-1][1]-north[j+1][1],1);
      g.rbox(pT(PM.a,x,.124,z,slope),1.008,.29+.052*pHash(x,2),.551,.047,[k,k*.98,k*.936],0,16,1);
      WORLD.boxes.push({x0:x-.51,x1:x+.51,z0:z-.28,z1:z+.28,y0:0,y1:.269});
    }
    propToro(g,side*3.15,161.26,true,'yukimi',Math.PI);
    for(const xx of [14.4,36.9])propToro(g,side*xx,161.52,true,'yukimi',Math.PI);
  }
  SAKURA_STREAM.push(...north.map(p=>p.slice(0,2)),...south.reverse().map(p=>p.slice(0,2)));
}
function propFootBridge(g,x,z,solid){
  const wood=[.247,.125,.075],red=[.483,.048,.023],dark=[.047,.036,.04],bronze=[.51,.281,.093];
  const box=(u,y,v,w,h,d,c,m=13)=>g.box(M4.trs(PM.a,x+u,y,z+v,0,0,0,w,h,d),c,0,m);
  const arch=t=>.441-.043*t*t;
  for(const side of [-1,1]){
    // Stone shoes, end caps, bearing piles. Leave the center open under the span.
    for(let i=-2;i<=2;i++)box(i*.855,.074,side*2.266,.846,.24,.789,[.244,.221,.206],16);
    box(0,.081,side*2.768,3.76,.16,.28,[.29,.269,.252],16);
    box(0,.029,side*3.109,3.84,.098,.399,[.29,.269,.252],16);
    solid(x-2.12,x+2.12,0,.19,z+side*2.38-.54,z+side*2.38+.54);
    for(const edge of [-1,1]){
      box(edge*1.58,.13,side*1.22,.174,.378,.21,dark);
      box(edge*1.58,.106,side*1.22,.206,.083,.244,bronze,4);
    }
    solid(x+side*1.746-.064,x+side*1.746+.064,.13,1.17,z-2.51,z+2.51,'wood');
    for(let i=-3;i<=3;i++){
      const t=i*.832,h=arch(t);
      box(side*1.746,h+.416,t,.147,.981,.147,red);
      box(side*1.746,h+.922,t,.182,.04,.182,dark,4);
      box(side*1.746,h+.974,t,.128,.068,.128,bronze,4);
      if(i===3)continue;
      const end=arch(t+.832);
      for(const [y,r,c] of [[-.094,.088,dark],[.41,.041,red],[.798,.067,red],[.86,.04,dark]]){
        const u=x+side*1.746;
        g.tube([[u,h+y,z+t],[u,end+y,z+t+.832]],[r,r],c,0,13,8);
      }
    }
  }
  for(let i=-12;i<=12;i++){
    const t=i*.2,h=arch(t),k=.84+.22*pHash(i,13);
    g.box(M4.trs(PM.a,x,h-.052,z+t,Math.atan(.086*t),0,0,3.69,.101,.197),wood.map(c=>c*k),0,13);
    solid(x-1.84,x+1.84,0,h,z+t-.1,z+t+.1,'wood');
  }
}

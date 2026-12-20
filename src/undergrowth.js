// Ground cover in metre space. Six shared recipes for thousands of stands.
// The slots in each instance block stay fixed so material programs can be
// compiled once. The order of plants within a patch is spatially shuffled.
const UNDERGROWTH={meshes:[],stats:{},sites:0,triangles:0,x:1e5,z:1e5,last:-1};
function groundPlant(form,seed){
  const R=mulberry(seed),g=new Geo(),r=(a,b)=>a+R()*(b-a);
  const tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
  const vert=(p,n,c,k)=>g._vert(null,...p,...n,tint(c,k),Math.max(0,p[1]),40);
  const tri=(a,b,c)=>g.i.push(a,b,c);
  // Root to tip. Each shade group darkens towards the dense crown and
  // receives progressively more sky as it curls over its neighbours.
  function leaf(x,y,z,angle,h,reach,width,dye,twist,droop=0){
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const pt=(a,t,j)=>[x+h*reach*a*dx-j*dz,y+h*t,z+h*reach*a*dz+j*dx];
    const n=(s)=>[-dx*s,Math.sqrt(1-s*s),-dz*s];
    const root=n(.747),kneel=n(.52),tip=n(.292);
    const L=vert(pt(0,0,width*.51),root,dye,.192);
    const V=vert(pt(.345,.658,width),kneel,dye,.926);
    const U=vert(pt(.326,.594,-width*.93),kneel,dye,.591);
    const T=vert(pt(1,1.053-droop,twist),tip,dye,1.232);
    const H=vert(pt(0,0,-width*.574),root,dye,.199);
    tri(L,V,U);tri(H,L,U);tri(U,V,T);
  }
  const tube=(start,end,rad,col)=>{
    const a=g.n;
    for(let j=0;j<4;j++){
      const t=j*TAU/4,x=Math.cos(t),z=Math.sin(t),n=[x*.8,.6,z*.8];
      vert([start[0]+rad*x,start[1],start[2]+rad*z],n,col,.49);
      vert([end[0]+rad*x*.68,end[1],end[2]+rad*z*.68],n,col,.93);
    }
    for(let j=0;j<8;j+=2){const left=a+j,right=a+((j+2)%8);g.i.push(left,left+1,right,right,left+1,right+1)}
  };
  const leafInk=[[.084,.145,.039],[.132,.193,.041],[.132,.167,.062],[.073,.135,.062],[.211,.196,.082]];
  if(form==='grass'||form==='sedge'){
    const thick=form==='sedge';
    for(let n=0;n<(thick?4:7);n++){
      const a=n*2.4+R(),d=r(.064,.369),size=r(.67,1.18)*(thick?1.8:1);
      const x=d*Math.cos(a),z=d*Math.sin(a),x0=r(.017,.059);
      const col=leafInk[Math.floor(R()*(thick?5:4))];
      for(let j=0;j<(thick?8:5);j++){
        const t=j*2.4+r(-.8,.8),h=size*r(.089,.178);
        const spread=r(.159,.881);
        leaf(x+x0*Math.cos(t),-.008,z+x0*Math.sin(t),t,h,spread,r(.006,.0123),
          tint(j===0&&R()<.45?leafInk[4]:col,r(.73,1.29)),r(-.039,.039),spread*.531);
      }
      if(thick&&n%2===0){
        // Plumes on bowed stems, with paired grains tapering at the tip.
        const t=R()*TAU,dx=Math.cos(t),dz=Math.sin(t),h=.289+r(.039,.147);
        const q=[x+.077*dx,h,z+.077*dz],p=[q[0]+dx*.073,h+.114,q[2]+dz*.073];
        tube([x,.008,z],q,.004,leafInk[2]);tube(q,p,.0027,leafInk[4]);
        for(let k=0;k<7;k++){
          const u=k/7,v=.055-.0031*k;
          leaf(lerp(q[0],p[0],u),h+u*.114,lerp(q[2],p[2],u),t+(k%2?1.19:-1.64),v,
            .716,.0083,[.437,.331,.123],.002,.126);
        }
      }
    }
  }else if(form==='rosette'){
    // Irregular, pleated basal rosette. Two laminae fold at the midrib.
    for(let i=0;i<13;i++){
      const t=i*2.4+R()*.451,dx=Math.cos(t),dz=Math.sin(t),h=r(.152,.45),d=r(.27,.584);
      const ink=tint(i%3===0?[.061,.141,.053]:[.07,.211,.093],r(.58,1.031));
      let row;
      const lean=r(-.25,.29);
      for(let j=0;j<=5;j++){
        const u=j/5,w=.003+r(.068,.098)*Math.sin(u*Math.PI);
        const a=h*(Math.sin(u*2.352)+.157*u);
        const ring=[];
        for(let f=-1;f<=1;f++){
          const side=f*w+d*lean*u*u,distance=d*u*(.412+.588*u);
          ring.push(vert([distance*dx-side*dz,a-Math.abs(f)*w*(j%2?.559:.3),distance*dz+side*dx],
            norm3([dx*(u-.71)-f*dz*.416,.702,dz*(u-.71)+f*dx*.416]),ink,(f===0?1.17:.773)*(.172+.96*u)));
        }
        if(row)for(let k=0;k<2;k++){
          tri(row[k],ring[k],ring[k+1]);tri(row[k],ring[k+1],row[k+1]);
        }
        row=ring;
      }
    }
  }else if(form==='fern'){
    // Arched rachis with paired leaflets instead of a camera-facing card.
    for(let j=0;j<6;j++){
      const angle=j*2.4+r(-.35,.35),dx=Math.cos(angle),dz=Math.sin(angle),w=r(.354,.616),h=r(.194,.426);
      const root=t=>[dx*t*t*w,h*(Math.sin(t*2.453)+t*.14),dz*t*t*w];
      const ink=tint([.089,.219,.058],r(.64,1.063));
      for(let k=0;k<5;k++)tube(root(k/5),root((k+1)/5),.0045,ink);
      for(let k=0;k<=8;k++){
        const t=.283+.084*k,size=(.04+.08*Math.sin((t-.17)*3.7))*(1-t*.224),p=root(t);
        for(const side of [-1,1]){
          const a=angle+side*(1.42-.553*t),u=Math.cos(a),v=Math.sin(a);
          const n=[-u*.223,.928,-v*.299];
          const A=vert(p,n,ink,.511);
          const B=vert([p[0]+u*size*.41-v*.018,p[1]+.021,p[2]+v*size*.41+u*.018],n,ink,.752);
          const D=vert([p[0]+u*size*.442+v*.02,p[1]+.014,p[2]+v*size*.442-u*.02],n,ink,.892);
          const T=vert([p[0]+u*size,p[1]+.032*(.92-t),p[2]+v*size],n,ink,1.29);
          tri(A,B,D);tri(B,T,D);
        }
      }
    }
  }else{
    // Small, asymmetric sprays among the long grass. Wild chicory and
    // cream meadow flowers have cupped petals with warm stamens.
    const ink=form==='chicory'?[.291,.227,.51]:[.684,.621,.45];
    for(let i=0;i<7;i++){
      const t=TAU*R(),x=.338*Math.cos(t),z=.337*Math.sin(t);
      const u=x+r(-.114,.134),v=z+r(-.129,.087),h=r(.159,.388);
      tube([x,-.006,z],[u,h,v],.0045,[.161,.204,.076]);
      for(let k=0;k<5;k++)leaf(x,.001,z,t+k*2.4,r(.094,.189),.956,.0162,leafInk[0],-.015,.131);
      const core=vert([u,h,v],[0,1,0],[.51,.269,.03],1);
      for(let k=0;k<8;k++){
        const a=k*TAU/8,dx=Math.cos(a),dz=Math.sin(a),rad=r(.027,.047),drop=r(-.009,.016);
        const point=(d,w,dy,c,b)=>vert([u+dx*d-dz*w,h+dy,v+dz*d+dx*w],[-dx*.3,.954,-dz*.3],c,b);
        const A=point(.011,0,.007,ink,.537),B=point(rad,.012,drop,ink,.942);
        const D=point(rad,-.012,drop-.0041,ink,1.137),E=point(.011,-.011,.007,[.56,.362,.057],.849);
        tri(A,B,D);tri(A,D,E);tri(A,E,core);
      }
    }
  }
  return g.build();
}

function growTerrain(){
  const R=mulberry(371005), groups=new Map(), protos=new Map(), A=UNDERGROWTH;
  const near=(a,b,d)=>Math.abs(a-b)<d;
  const add=(type,x,z,w,h)=>{
    const cell=type==='grass'?5:type==='sedge'?8:11;
    const tag=type+':'+Math.floor(x/cell)+':'+Math.floor(z/cell);
    if(!groups.has(tag))groups.set(tag,{type,list:[]});
    groups.get(tag).list.push({x,z,w,h,a:TAU*R()});
    A.stats[type]=(A.stats[type]||0)+1;
  };
  // Pre-index low obstacles once. The world's collision and route maps are
  // inputs only. Large empty lawn quads are never treated as obstructions.
  const mask=new Uint8Array(512*1024);
  // Walkable interiors have no solid collider across the doors. Mask
  // the floor and the full reach of grass blades along the threshold.
  for(const b of WORLD.indoor){
    if(b.z1<74||b.z0>318||b.x1< -63||b.x0>63)continue;
    const start=Math.max(0,Math.floor((b.x0+64-.49)*4)),end=Math.min(512,Math.ceil((b.x1+64+.49)*4));
    for(let j=Math.max(0,Math.floor((b.z0-72-.49)*4));j<Math.min(1024,Math.ceil((b.z1-72+.49)*4));j++)
      mask.fill(1,j*512+start,j*512+end);
  }
  for(const b of WORLD.boxes){
    if(b.z1<74||b.z0>318||b.x1< -63||b.x0>63||b.y1<.11||b.y0>.223)continue;
    const start=Math.max(0,Math.floor((b.x0+64-.083)*4)),end=Math.min(511,Math.ceil((b.x1+64+.083)*4));
    if(end<=start)continue;
    for(let j=Math.max(0,Math.floor((b.z0-72-.084)*4));j<Math.min(1024,Math.ceil((b.z1-72+.084)*4));j++)
      mask.fill(1,j*512+start,j*512+end);
  }
  function trail(line,rad,closed=true){
    for(let j=0;j<line.length-(closed?0:1);j++){
      const [x,z]=line[j],b=line[(j+1)%line.length];
      const steps=Math.ceil(Math.hypot(b[0]-x,b[1]-z)*3);
      for(let s=0;s<steps;s++){
        const i=4*(lerp(x,b[0],s/steps)+64),j0=4*(lerp(z,b[1],s/steps)-72);
        for(let k=Math.floor(j0-rad);k<=j0+rad;k++){
          const width=Math.sqrt(Math.max(0,rad*rad-(k-j0)*(k-j0)));
          mask.fill(1,k*512+Math.floor(i-width),k*512+Math.ceil(i+width));
        }
      }
    }
  }
  trail(SAKURA_TRAIL,5.69);
  for(const line of SAKURA_LINKS)trail(line,5.82,false);
  trail(SAKURA_POOL,1.31);trail(SAKURA_SHORE,1.61);
  const regions=[[75.5,101,61,.608],[101,156.16,61,.511],[160.81,166.2,60.4,.561],
    [166.2,225,34,.556],[225,313.5,55,.724]];
  for(const [z0,z1,span,step] of regions)for(let b=z0;b<z1;b+=step)for(let a=-span;a<span;a+=step){
    const x=a+(R()-.5)*step*.91,z=b+(R()-.5)*step*.91,X=Math.abs(x);
    if(mask[Math.floor((z-72)*4)*512+Math.floor((x+64)*4)])continue;
    let margin=false;
    if(z<100){
      if(X<24.34)continue;
      if(z<83.2&&R()<.73)continue;
      margin=X<25.46||z>95.6||X>57;
    }else if(z<156.5){
      if(X<8.684||near(z,116,7.612)||near(z,142,7.612))continue;
      margin=X<12.15||X>55||z<102||z>155;
    }else if(z<225){
      // Keep the bridge approaches, the stepping stones and the shrine clear.
      const path=Math.max(0,.623-Math.abs(z-194)*.049);
      if(X<(z<166.5?3.84:1.321)+path)continue;
      if(near(x,20,3.32)&&near(z,205,3.18))continue;
      if(near(z,219,6.15)&&X<9.752)continue;
      const loop=Math.hypot((x+11)/12.5,(z-192)/9);
      if(near(loop,1,.092))continue;
      if(loop<1&&sakuraInside(SAKURA_POOL,x,z))continue;
      if(near(z,192,1.013)&&x<0&&x> -22.7)continue;
      margin=loop<.909||near(loop,1,.214)||X<3.879||X>26||z<166.4||near(z,207.5,1.16);
      if(X<3.94&&z>204.9)continue;
    }else{
      if(sakuraInside(SAKURA_SHORE,x,z))continue;
      margin=X>39||z<242||z>297;
    }
    // Short turf occurs in colonies. Lodge drier seed heads in a longer,
    // meandering band. Widely spaced flowers only occur inside that band.
    const mass=(Math.cos(x*.663+z*.238)+Math.sin(z*1.192-Math.cos(x*.558))+
      .51*Math.cos(x*2.031-z*1.224)+.683*Math.sin(x*.167+z*.493))*.153+.508;
    const high=clamp(mass+(margin?.213:0),.014,1.25);
    const bright=z>161&&z<229;
    const growth=(.239+high*high*1.073)*(.766+.618*R())*(bright?.891:1.129);
    if(R()>.23-high*.197){
      const size=(.836+R()*.506)*step*1.982;
      add('grass',x,z,size,growth);
    }
    if(high>.579&&R()<(high-.451)*(margin?.887:.569))
      add('sedge',x,z,.706+.509*R(),growth*(.612+.281*R()));
    if(high>.68&&R()<(margin?.121:.027)){
      const s=(.493+R()*.65)*(margin?1.281:.766);
      add(R()<.576?'rosette':'fern',x,z,s,s*(.719+R()*.415));
    }
    if(high>.75&&z>84&&R()<(bright?.053:.022)&&X<47){
      const t=Math.sin(x*.447+z*.262)>.204?'chicory':'aster',size=.53+R()*.582;
      add(t,x,z,size,size);
    }
  }
  // Height changes from short turf to seed heads in the lee of the fence.
  // Keep blade tips clear of paths, steps, scooters and fire bowls.
  const lawn=mulberry(66104);
  for(const row of STREET_DETAIL.homes){
    const s=Math.cos(row.yaw),street=row.z<129?116:142;
    const front=row.z+s*row.d/2;
    const edge=Math.abs(front-street)-2.32;
    const tall=row.burnt?.194:row.boarded?1.305:.61+lawn()*.48;
    for(let side of [-1,1])for(let u=.98;u<5.284;u+=.377)for(let v=.429;v<edge;v+=.39){
      const a=(u+lawn()*.27)*side,b=v+(lawn()-.5)*.287;
      const x=row.x+a,z=front+s*b;
      if(Math.abs(a)<1.98&&b<2.74)continue;
      if(row.burnt&&Math.hypot(a+s*row.gs*2.5,b-3)<.682)continue;
      if(mask[Math.floor((z-72)*4)*512+Math.floor((x+64)*4)])continue;
      const verge=Math.max(0,1.095-Math.abs(b-4.4))*(row.open?.361:1);
      const cluster=.51+.231*Math.cos(x*3.41-z*1.267)+.21*Math.cos(z*1.53+x*1.115);
      if(lawn()>.326+.605*cluster+.43*verge)continue;
      const size=.459+lawn()*.377,growth=tall*(.27+.56*cluster+.576*verge);
      add('grass',x,z,size,growth);
      if(growth>.739&&lawn()<.316) add('sedge',x,z,size*.83,growth*.72);
      if(growth>.764&&lawn()<.099) add(cluster>.447?'aster':'chicory',x,z,size,size*.94);
    }
  }
  const E=new THREE.Matrix4(),I=new THREE.Matrix4();
  for(const [key,{type,list}] of groups){
    // All six species share a wind shader. No per-cell render objects.
    if(!protos.has(type)){
      const geo=groundPlant(type,3868+protos.size*1237);
      const capacity=A.stats[type];
      const mesh=new THREE.Mesh(streamedInstances(geo,capacity),MAT.turf);
      mesh.name='street-detail-turf-'+type;
      mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;
      mesh.receiveShadow=true;mesh.castShadow=false;mesh.visible=false;
      mesh.userData={type,cells:[],capacity};
      scene.add(mesh);A.meshes.push(mesh);protos.set(type,mesh);
      A.sites+=A.stats[type];A.triangles+=A.stats[type]*geo.index.count/3;
    }
    const mesh=protos.get(type);
    const matrices=new Float32Array(list.length*16);
    let xmin=1e6,xmax=-1e6,zmin=1e6,zmax=-1e6;
    for(let i=list.length-1;i>=0;i--){
      const j=Math.floor(R()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
      let {x,z,w,h,a}=list[i];
      if(x>-26&&x<3&&z>163&&z<214){
        // Keep the root and the leeward leaf tips off flagstone. Ease
        // plants into the verge before narrowing the footprint. Changing
        // their transform preserves the site count and seeded draw order.
        const grass=type==='grass',r=grass?.442:.603,wind=grass?.098:type==='sedge'?.335:.289;
        const radius=w*r+wind;
        let gap=gardenPavingGap(x,z);
        if(gap<radius){
          const dx=gardenPavingGap(x+.007,z)-gardenPavingGap(x-.007,z);
          const dz=gardenPavingGap(x,z+.007)-gardenPavingGap(x,z-.007);
          const n=Math.hypot(dx,dz);
          const t=Math.min(.48,(radius-gap)*0.47)/Math.max(n,1e-6);
          x+=dx*t;z+=dz*t;
          gap=gardenPavingGap(x,z);
          w=Math.min(w,Math.max(.16,(gap-wind)/r));
        }
      }
      E.makeRotationY(a).multiply(I.makeScale(w,h,w)).setPosition(x,.009,z).toArray(matrices,i*16);
      xmin=Math.min(x,xmin);xmax=Math.max(x,xmax);
      zmin=Math.min(z,zmin);zmax=Math.max(z,zmax);
    }
    mesh.userData.cells.push({x:(xmin+xmax)*.5,z:(zmin+zmax)*.5,r:Math.hypot(xmax-xmin,zmax-zmin)*.5+.918,matrices});
  }
}
// The set of roots changes only after the camera moves or turns. Copy
// contiguous runs, no geometry churn while drawing or moving the player.
function streamGroundCover(cam){
  const q=SETTINGS.quality,x=cam[0],z=cam[2],A=UNDERGROWTH;
  const u=-camM[8],v=-camM[10];
  const prime=R3.warming||R3.primeBatches;
  if(!prime&&A.last===q&&(x-A.x)**2+(z-A.z)**2<1.985&&(u-A.u)**2+(v-A.v)**2<.029)return;
  A.x=x;A.z=z;A.u=u;A.v=v;A.last=prime?-1:q;
  const reach=GRASS_RANGE.value,quality=q===1?.493:q===2?.869:1;
  for(const m of A.meshes){
    const {cells,type}=m.userData;
    const matrix=m.geometry.attributes.iX.data,buffer=matrix.array;
    let n=0;
    if(z>73-reach&&Math.abs(x)<63+reach)for(const c of cells){
      const a=c.x-x,b=c.z-z,r=c.r,len=Math.sqrt(a*a+b*b);
      if(len>reach+r+1.5||u*a+v*b< -r-2-.16*len)continue;
      const fade=clamp((len-r*.74-reach*.236)/(reach*.718),0,1);
      const count=Math.ceil(c.matrices.length/16*quality*(1-fade*(type==='grass'?.861:.605)));
      buffer.set(c.matrices.subarray(0,count*16),n*16);n+=count;
    }
    if(!n&&prime){
      buffer.set(cells[0].matrices.subarray(0,16));
      buffer[13]=-71;n=1;
    }
    m.visible=n>0;m.geometry.instanceCount=n;
    if(n)upRange(matrix,n*16);
  }
}

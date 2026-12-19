// Measurements in millimetres from the front depth maps of the ten bind poses.
// Lip half-width, half-height, recess at corners, asymmetry, missing crowns,
// eye aperture, expression gain and mandibular excursion, in radians.
const INJURY = {
  walker:        [32,10,18, 2,0x412,5.5,.84,.28],
  walker_dock:   [31, 9,15,-2,0x249,4.4,.74,.24],
  walker_vendor: [28, 8,13, 3,0x920,5.3,.71,.29],
  runner:        [34,14,19, 3,0x021,5.1,1.1,.32],
  brute:         [ 0, 0, 0, 0,    0,4.6,.63,.06],
  spitter:       [30,15,17,-2,0x461,6.9,.98,.29],
  climber:       [27, 9,16, 2,0x852,4.8,.93,.27],
  screamer:      [33,25,16, 2,0x204,6.8,1.3,.39],
  alpha:         [37,16,13,-3,0x082,6.3,1.2,.36],
  boss:          [35,14,22, 2,0x111,6.1,1.2,.35]
};

// Extend the shared buffers once at template load. None of this runs when a
// body spawns. Only the close index addresses the oral cavity and lids.
// COLOR.w tags 2..10 distinguish wet tissue, enamel, cornea, lid, hair,
// cloth, metal, reflective tape and glass. Each triangle has one material.
function buildAnatomy(name,geo,close,skel,logical){
  const [cx,sep,ey,dl,dr,my,mz]=LANDMARKS[name];
  const [width,height,recess,skew,lost,aperture]=INJURY[name];
  const random=mulberry(8309+name.length*731+my*7+ey);
  const neck=skel.bones.findIndex(b=>b.name==='neck'),jaw=skel.bones.findIndex(b=>b.name==='jaw');
  const origin=new THREE.Vector3().setFromMatrixPosition(skel.bones[neck].matrixWorld);
  const {position:p,color:col,normal:n,uv,skinIndex:id,skinWeight:wt,part}=geo.attributes;
  const ox=origin.x+cx*.001,oy=origin.y,oz=origin.z;
  const X=i=>(p.getX(i)-ox)*1000,Y=i=>(p.getY(i)-oy)*1000,Z=i=>(p.getZ(i)-oz)*1000;
  const extra={};for(const k of Object.keys(geo.attributes))extra[k]=[];
  const index=[],fine=[],src=close.index.array;
  let tris=index;
  function vertex(x,y,z,nx,ny,nz,c,tag,w=0,partId=5,u=0,v=0,bone=neck){
    const i=p.count+extra.part.length,inv=1/(Math.hypot(nx,ny,nz)||1);
    extra.position.push(ox+x*.001,oy+y*.001,oz+z*.001);
    extra.normal.push(nx*inv,ny*inv,nz*inv);
    extra.color.push(c[0],c[1],c[2],tag);
    extra.uv.push(u,v);extra.part.push(partId);
    extra.skinIndex.push(bone,jaw,0,0);extra.skinWeight.push(1-w,w,0,0);
    return i;
  }
  function quad(a,b,c,d){tris.push(a,b,c,a,c,d)}
  function grid(h,v,point,flip=false){
    let prev=[];
    for(let j=0;j<=v;j++){
      const row=[];
      for(let i=0;i<=h;i++){
        row.push(point(i/h,j/v,i,j));
        if(i&&j){
          const a=prev[i-1],b=prev[i],c=row[i],d=row[i-1];
          if(flip)quad(a,d,c,b);else quad(a,b,c,d);
        }
      }
      prev=row;
    }
  }
  const tone=(c,v)=>[c[0]*v,c[1]*v,c[2]*v];
  function oval(x,y,z,rx,ry,rz,c,tag,w=0,N=8,M=5,tilt=0,bone=neck,partId=w>.8?6:5){
    const co=Math.cos(tilt),si=Math.sin(tilt);
    grid(N,M,(u,v)=>{
      const a=u*TAU,b=(v-.5)*Math.PI,s=Math.sin(a)*Math.cos(b),t=Math.sin(b),q=Math.cos(a)*Math.cos(b);
      return vertex(x+s*rx*co-t*ry*si,y+t*ry*co+s*rx*si,z+q*rz,
        co*s/rx-si*t/ry,co*t/ry+si*s/rx,q/rz,tone(c,.83+.17*q),tag,w,partId,u,v,bone);
    });
  }
  // Clip the existing triangulation at a continuous, asymmetric lip line.
  // Interpolate UVs on each side of a chart edge. Loft each boundary segment
  // to a common throat. The cut and the lining share positions and weights.
  if(width){
    const dist=new Float32Array(p.count).fill(8),corners=new Map();
    const mid=x=>my+skew*x/width+1.8*(x/width)**2+.86*Math.sin(x*.25+skew)
      +2.1*Math.exp(-(((x/width-.66* Math.sign(skew))/.24)**2));
    for(let i=0;i<p.count;i++){
      const x=X(i),y=Y(i)-mid(x),z=Z(i)-mz;
      if(Math.abs(x)>width+29||Math.abs(y)>height+25||z< -51||z>28)continue;
      const r=(Math.abs(x/width)**2.5+Math.abs(y/height)**2.5)**.4;
      dist[i]=r-1;
      const blend=(1-zEase(r,1,1.84))*zEase(z,-51,-33);
      const target=mz-recess*(x/width)**2+1.25-1.3*Math.cos(x*.28);
      p.setZ(i,lerp(p.getZ(i),oz+target*.001,blend*.83));
      const a=lerp(wt.getY(i)*(id.getY(i)===jaw?1:0),clamp(.5-y/(2*height),0,1),blend);
      if(blend>.001&&Math.abs(x)<width+16){id.setXYZW(i,neck,jaw,0,0);wt.setXYZW(i,1-a,a,0,0)}
    }
    function edge(a,b){
      if(a>b)[a,b]=[b,a];
      const key=a*65536+b;
      if(corners.has(key))return corners.get(key);
      const t=dist[a]/(dist[a]-dist[b]);
      const read=(attr,k)=>lerp(attr.getComponent(a,k),attr.getComponent(b,k),t);
      const x=lerp(X(a),X(b),t),y=lerp(Y(a),Y(b),t),z=lerp(Z(a),Z(b),t);
      const s=x/width,q=(y-mid(x))/height,w=clamp(.5-.59*q,0,1);
      const tissue=vertex(x,y,z,read(n,0),read(n,1),read(n,2),[read(col,0),read(col,1),read(col,2)],1,w,5,read(uv,0),read(uv,1));
      const lip=[tissue],dark=.79+.19*Math.sin(x*1.37+y*.75),u=mid(x);
      // Two receding lip rolls, buccal wall, then soft palate.
      const rows=[[1,1,z,.15,1,.85],[.949,.88,z+1.1,.45,1,1.18],
        [.88,.715,mz-recess*s*s-1.8,.93,.23,.86],[.92,.84,mz-recess*s*s-9,1,-.06,.44],
        [.85,.95,mz-33,.76,.46,.18],[.52,.74,mz-48,.42,.91,.065],[0,0,mz-56,0,1,.018]];
      for(const [sx,sy,d,k,nz,value] of rows){
        lip.push(vertex(sx*x,lerp(my,u+(y-u)*sy,sx?1:0),d,-s*k,-q*k,nz,
          tone([.084,.016,.013],dark*value),2,sx?w:.45,w>.84?6:5));
      }
      corners.set(key,lip);return lip;
    }
    for(let j=0;j<src.length;j+=3){
      const a=src[j],b=src[j+1],c=src[j+2];
      if(dist[a]>=0&&dist[b]>=0&&dist[c]>=0){index.push(a,b,c);continue}
      if(dist[a]<0&&dist[b]<0&&dist[c]<0)continue;
      const poly=[];let start,end;
      for(const [v,k] of [[a,b],[b,c],[c,a]]){
        if(dist[v]>=0)poly.push(v);
        if((dist[v]>=0)!==(dist[k]>=0)){
          const ring=edge(v,k);poly.push(ring[0]);if(dist[v]>=0)start=ring;else end=ring;
        }
      }
      for(let i=2;i<poly.length;i++)index.push(poly[0],poly[i-1],poly[i]);
      for(let i=1;i<start.length-1;i++)quad(end[i],start[i],start[i+1],end[i+1]);
    }
    const size=width/32;
    // Crowns widen at the cutting edge. Unequal mesial corners and exposed
    // roots make individual teeth legible under grazing light.
    for(let arch=0;arch<2;arch++){
      const dir=arch?-1:1,rootY=my+dir*(height*.74+1.8);
      grid(22,4,(u,v)=>{
        const s=u*2-1,x=s*width*.86,k=(v-.5)*Math.PI;
        return vertex(x,rootY+Math.sin(k)*4.5+skew*s,mz-12-17*s*s+4*Math.cos(k)-arch*3,
          s,Math.sin(k),Math.cos(k),tone([.112,.013,.014],.74+.19*Math.sin(24*s)),2,arch,arch?6:5);
      });
      for(let i=0;i<10;i++){
        const j=i-4.5,at=Math.abs(j),tooth=i+arch*3;
        if(lost&(1<<(tooth%12)))continue;
        const x=j*(7.2-.34*at)*size+random()*.74-.37,s=x/width;
        const z=mz-9-20*s*s-arch*4+1.3*random();
        const y=rootY+skew*s-dir*1.55;
        const len=Math.min(height*.66+1.7,(at===2.5?12.2:10.8)*size)*(.78+.26*random())*(arch?.88:1);
        const wide=(3.67-.31*at)*size*(.88+.13*random());
        const chip=random()>.63?random()*.52:.074,lean=(random()-.5)*2.4;
        const stain=random(),enamel=tone([.46,.383-.067*stain,.298-.077*stain],.67+.29*random());
        grid(7,4,(u,v,k,l)=>{
          const a=u*TAU,dx=Math.sin(a),dz=Math.cos(a),rad=[.71,.98,1,.95,.05][l];
          const edge=len*([-.24,.21,.6,.95,1][l])*(1-chip*Math.max(0,dx));
          const shade=(.29+.71*zEase(v,0,.6))*(.74+.26*dz);
          return vertex(x+dx*wide*rad+lean*v,y-dir*edge,z+dz*rad*(3.1-v)+dx*wide*s*-.94,
            dx+.7*s,dir*(.6-v)*1.1,dz,tone(enamel,shade),3,arch,arch?6:5,u,v);
        },!arch);
      }
    }
    oval(-1,my-height*.61,mz-25,width*.55,5.8,13,[.124,.021,.027],2,1,14,7,.075);
    oval(0,my+height*.34,mz-37,3.2,5.1,2.4,[.053,.005,.006],2);
  }else{
    // The Brute's intact respirator seals the mouth. A flexible valve sits
    // inside the centre vent. Its grille stays fixed to the mask.
    oval(0,my,mz,20,20,4,[.023,.023,.02],8,0,14,6);
    for(let j=-2;j<=2;j++)oval(0,my+j*5,mz+4,15-j*j,1.3,1.5,[.112,.095,.074],8,.07,7,3);
    for(const i of src)index.push(i);
  }
  // A convex, almond-shaped exposed cornea. The two lid margins meet on
  // its surface. Their corners stay fixed during independent partial blinks.
  for(const side of [-1,1]){
    const ex=side*sep,ez=(side<0?dl:dr)-.1;
    const injured=(name==='alpha'&&side>0)||(name==='walker_vendor'&&side<0);
    const gap=aperture*.855*(injured?.41:1+.055*side*Math.sign(skew));
    const half=name==='alpha'?14.9:name==='climber'?11.9:13.1;
    const slant=side*(name==='runner'||name==='boss'?3.35:1.6);
    const shape=u=>Math.max(0,1-u*u)**.68;
    const depth=(a,b)=>ez+1.35-5.9*a*a-1.02*b*b-side*2.6*a;
    for(let j=0;j<p.count;j++){
      const dx=(X(j)-ex)/half,dy=(Y(j)-ey-slant*dx)/gap;
      if(Math.abs(dx)>1.7||Math.abs(dy)>4||Math.abs(Z(j)-ez)>20)continue;
      const blend=1-zEase(dx*dx+dy*dy*.72,.78,1.59);
      const back=depth(dx,dy)-2.4;
      p.setZ(j,lerp(p.getZ(j),oz+back*.001,blend));
    }
    grid(14,5,(u,v)=>{
      const a=2*u-1,b=(v*2-1)*shape(a);
      return vertex(ex+a*half,ey+slant*a+gap*b,depth(a,b),a*.94+side*.19,b*.54,1,
        [side*3.1+a*half*.10,b*gap*.10,injured?1:0],4);
    });
    for(const upper of [-1,1]){
      grid(14,4,(u,v,i,j)=>{
        const a=2*u-1,b=shape(a),y=b*gap;
        const y0=ey+slant*a+upper*y;
        const out=[-.24,.18,.84,2.65,6.1][j],front=[.60,.89,.61,-1.57,-6.4][j];
        const scale=(.63+.37*b)*(upper>0?.89:1.04)*[.51,1.04,.78,.64,.42][j];
        const c=tone(name==='screamer'?[.27,.173,.157]:name==='climber'?[.085,.042,.032]:[.128,.074,.061],scale);
        const pull=(upper===1?-1.49:.58)*y*(1-v);
        return vertex(ex+a*(half+v*1.74),y0+upper*out,depth(a,b)+front,
          a*.52+side*.16,upper*(v*1.6-.75),1,c,5,0,5,pull*.001,side);
      },upper===-1);
    }
    oval(ex-side*(half-.86),ey-1.4,ez-.4,1.75,1.21,1.3,[.149,.028,.021],2);
  }
  tris=fine;
  // Narrow tapered ribbons. Roots are sampled on the scan itself, including
  // temple flyaways. At a distance the original silhouette takes over.
  function ribbon(x,y,z,dx,dy,dz,bow,wide,c,tag=6,bone=neck,partId=5){
    grid(1,dy< -46?4:dy< -9?2:1,(u,t)=>{
      const a=Math.sin(t*Math.PI),b=wide*(1-.91*t)*(2*u-1);
      return vertex(x+dx*t+bow*a+b,y+dy*t,z+dz*t+a*1.25,dx*.034+(u-.5)*.84,.21,1,
        tone(c,.48+.59*a),tag,0,partId,u,t,bone);
    },dy<0);
  }
  const long=name==='screamer'||name==='runner'||name==='walker_vendor';
  const hair=long||name==='walker'||name==='spitter';
  const beard=name==='walker'||name==='walker_dock'||name==='spitter';
  const locks=name==='runner'?[.011,.009,.013]:[.024,.015,.011];
  for(let j=0;j<p.count;j++){
    const x=X(j),y=Y(j),z=Z(j),ax=Math.abs(x),side=Math.sign(x);
    if(y>ey+16&&y<ey+119&&hair&&n.getZ(j)>-.15){
      const cap=y>ey+(long?66:74)&&z>(dl+dr)*.5-105;
      const temple=ax>65&&ax<110&&z>dl-110;
      if((cap||temple)&&random()<.26){
        const len=long&&temple?32+143*random():7+14*random();
        ribbon(x,y,z,side*(random()*10-3),-len,random()*6+.9,side*(1+random()*2.5),.44+random()*1.24,tone(locks,.52+random()*1.75));
      }
    }
    if(beard&&y>my-39&&y<my+3&&z>mz-32&&ax<49&&(ax>33||y<my-14)&&random()<.42)
      ribbon(x,y,z,random()*2-1,-2-random()*5,2.4,.6,.46,tone(locks,.55+random()),6,id.getX(j));
    if(y>ey+7&&y<ey+16&&Math.abs(ax-sep)<16&&z>dl-8&&n.getZ(j)>.4&&name!=='boss'&&name!=='climber'&&random()<.47)
      ribbon(x,y,z,side*4,-1.85,1.3,side*1.55,.65,tone(locks,1.2+random()));
  }
  // Extend each ragged cuff and lower hem from outer-facing vertices only.
  // Keep the same dominant limb as the root so folds follow the arm.
  if(name!=='climber'&&name!=='boss'){
    const cloth=name==='walker_dock'?[.265,.061,.016]:name==='spitter'?[.18,.15,.033]:
      name==='walker_vendor'?[.115,.073,.045]:[.029,.024,.022];
    let count=0;
    for(let j=0;j<p.count&&count<36;j++){
      const x=X(j),y=Y(j),z=Z(j);
      if(y> -428||y< -627||Math.abs(x)<109||z<15||n.getZ(j)<.2||wt.getX(j)<.82||random()>.124)continue;
      const joint=skel.bones[id.getX(j)];
      if(logical(joint.name).startsWith('elbow')&&p.getY(j)<joint.matrixWorld.elements[13]-.244)continue;
      const side=Math.sign(x);
      ribbon(x,y+2,z-1,side*(4+random()*9),-15-random()*44,7+random()*7,3*side,
        1.2+random()*5.5,tone(cloth,.7+random()),7,id.getX(j),part.getX(j));count++;
    }
  }
  // Each bind pose has a different arm length. Measure two narrow slices
  // under each elbow for the carpus and the shared finger flexion axis.
  const hands=[];
  for(const k of LEG_SIDES){
    const side=k==='R'?1:-1,bone=skel.bones.findIndex(b=>logical(b.name)==='elbow'+k);
    if(bone<0)continue;
    const arm=[],offset=new THREE.Vector3().setFromMatrixPosition(skel.bones[bone].matrixWorld);
    let tip=Infinity;
    for(let j=0;j<p.count;j++){
      if(id.getX(j)!==bone||wt.getX(j)<.88||p.getY(j)>offset.y-.17)continue;
      arm.push(j);tip=Math.min(tip,p.getY(j));
    }
    if(arm.length<24)continue;
    const pivot=y=>{
      let x=0,z=0,count=0;
      for(const j of arm)if(Math.abs(p.getY(j)-y)<.024){x+=p.getX(j);z+=p.getZ(j);count++}
      return new THREE.Vector3(count?x/count:offset.x,y,count?z/count:offset.z);
    };
    const wrist=pivot(tip+(offset.y-tip)*.386),knuckle=pivot(tip+.086);
    // addAnkles appends two joints before the hand hierarchy.
    const first=skel.bones.length+2+2*hands.length;
    hands.push({k,bone,w:wrist.clone().sub(offset),f:knuckle.clone().sub(wrist)});
    const nails=[];
    for(const j of arm){
      const y=p.getY(j),roll=1-zEase(y,wrist.y-.046,wrist.y+.049);
      if(roll<=0)continue;
      const curl=1-zEase(y,knuckle.y-.035,knuckle.y+.021);
      id.setXYZW(j,bone,first,first+1,0);wt.setXYZW(j,1-roll,roll*(1-curl),roll*curl,0);
      const tendons=Math.cos((p.getZ(j)-wrist.z)*283+side*y*16);
      p.setX(j,p.getX(j)+side*.0018*tendons*roll*(1-curl)*Math.max(0,side*n.getX(j)));
      if(y<tip+.049&&n.getX(j)*side>.46&&Math.abs(n.getY(j))<.75)nails.push(j);
    }
    // Small stained plates on the outward surfaces of separated tips.
    // A fused or gloved hand may have no suitable nail beds.
    if(name==='alpha')continue;
    const beds=[];
    for(const j of nails.sort((a,b)=>p.getY(a)-p.getY(b))){
      if(beds.some(i=>Math.abs(Z(j)-Z(i))<17)||beds.length===4)continue;
      beds.push(j);
      oval(X(j)-.8*side,Y(j)+2,Z(j),2.3,6.8,4.3,[.196,.148,.105],3,0,6,3,
        side*(.08+.24*random()),first+1,part.getX(j));
    }
  }
  const fittings=[];
  fitWardrobe(name,geo,X,Y,Z,extra,vertex,fittings,fine);
  for(const i of fittings)index.push(i);
  // Keep the large fittings in the normal full index as the close detail
  // drops away. The two reduced meshes still share the unmodified body LOD.
  if(fittings.length)geo.setIndex(Array.from(geo.index.array).concat(fittings));
  if(p.count+extra.part.length>65535)throw Error('Infected index capacity '+name);
  for(const [k,attr] of Object.entries(geo.attributes)){
    const raw=new attr.array.constructor(attr.array.length+extra[k].length);
    raw.set(attr.array);raw.set(extra[k],attr.array.length);
    const dst=new THREE.BufferAttribute(raw,attr.itemSize,attr.normalized);
    geo.setAttribute(k,dst);close.setAttribute(k,dst);
  }
  close.setIndex(index.concat(fine));
  const mid=new THREE.BufferGeometry();
  for(const [key,attr] of Object.entries(geo.attributes))mid.setAttribute(key,attr);
  // Typed array view on the CPU. The GPU allocates a second index only.
  mid.setIndex(new THREE.BufferAttribute(close.index.array.subarray(0,index.length),1));
  mid.boundingSphere=geo.boundingSphere;
  return {mid,hands};
}

// The same axes and inverse bind transforms are used by every instance.
function fitHands(profile,bones,inverses,B) {
  for(const {k,bone,w,f} of profile){
    let parent=bone;
    for(const [label,offset] of [['wrist',w],['grip',f]]){
      const b=new THREE.Bone();
      b.name=label+k;b.position.copy(offset);B[b.name]=b;
      bones[parent].add(b);
      inverses.push(new THREE.Matrix4().makeTranslation(-offset.x,-offset.y,-offset.z).multiply(inverses[parent]));
      parent=bones.length;bones.push(b);
    }
  }
}

function handPose(z,r,time) {
  const hold=z.climbState==='perch'||z.crawl,alive=!z.dead;
  const recoil=alive?Math.min(1,Math.abs(z.R.h)*3):0;
  const grab=alive&&z.moveName?zEase(z.atkT,.18,.49)*(1-zEase(z.atkT,.63,.96)):0;
  for(const {k} of r.mz.hands){
    const side=k==='R'?1:-1,t=time*2.7+z.seed*2+side;
    const flex=alive?.065*Math.sin(t+.42*Math.sin(.71*t))+.028*Math.sin(t*2.32):0;
    const lag=clamp(z.motion?.turn||0,-3,3)*.019;
    r.B['wrist'+k].quaternion.copy(qEuler(hold?-.14:.05+flex-.19*grab,
      -lag+side*(.063+grab*.08),side*(.053+flex-.14*recoil)));
    r.B['grip'+k].quaternion.copy(qEuler(flex,0,-side*(.09+flex+(hold?.26:.31*grab)+recoil*.085)));
  }
}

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
  screamer:      [31,20,16, 2,0x204,6.8,1.3,.39],
  alpha:         [37,16,13,-3,0x082,6.3,1.2,.36],
  boss:          [35,14,22, 2,0x111,6.1,1.2,.35]
};

// Fit a transverse bend axis through the middle knuckles of each hand.
// Roll, finger slope (radians), reach, depth correction and falloff (mm),
// and maximum additional curl. Left and right scans are asymmetric.
// The Runner instead hinges two surviving fingers separately at the palm.
const DIGIT_FIT={
  walker_dock:   [[.343,.57,43.3,-12.1,35.5,.646],[.315,.57,38.5,-13.2,36,.637]],
  walker:        [[.177,.367,33.1,-7.7,36,.624],[.02,.117,36.3,-4.4,35.6,.635]],
  walker_vendor: [[.302,.42,37.7,-10.8,36,.576],[.285,.42,37.7,-12.2,36,.604]],
  alpha:         [[-.614,.18,60.9,14.6,35.2,.725],[-.624,.117,59.2,18.8,33,.746]],
  climber:       [[.27,.633,35,-9.5,36,.432],[.237,.57,36.7,-7.6,36,.521]],
  boss:          [[.696,.639,54,-17.2,36,.291],[.032,.57,72,-9,30.1,.577]],
  spitter:       [[.238,.42,36,-5.5,36,.482],[.173,.367,33.3,-6.3,36,.537]],
  screamer:      [[-.047,.42,30.3,-10.6,36,.434],[-.096,.449,29,-12.3,36,.459]],
  brute:         [[.311,.82,58.5,-8.1,36,.515],[.334,.82,61.9,-7.5,36,.483]]
};
function fitDigit(name,side,knuckle){
  const fit=DIGIT_FIT[name];
  if(!fit)return null;
  const [axis,angle,reach,offset,width,limit]=fit[side>0?1:0];
  const c=Math.cos(angle),s=Math.sin(angle);
  const u=side*Math.cos(axis),v=Math.sin(axis);
  const d=(-s*reach-c*offset)*.001;
  const joint=new THREE.Vector3(u*d,(-c*reach+s*offset)*.001,v*d);
  const x=knuckle.x+joint.x,y=knuckle.y+joint.y,z=knuckle.z+joint.z;
  return {joint,axis,limit,weight(a,b,f){
    const t=(y-b)*c+((x-a)*u+(z-f)*v)*s;
    return zEase(t,-.001*width,.001*width);
  }};
}

// Extend the shared buffers once at template load. None of this runs when a
// body spawns. Only the close index addresses the oral cavity and lids.
// COLOR.w tags 2..11 distinguish wet tissue, enamel, cornea, lid, hair,
// cloth, metal, reflective tape, glass and the lamp lens. Tags between 7.125
// and 7.5 use panel UVs for glove materials. Each triangle has one material.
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
    // Mouth corners fall with a slack mandible. Follow the asymmetric
    // damaged cheek instead of cutting the same smiling arc in every head.
    const downturn=name==='screamer'?2:name==='runner'?2.9:name==='alpha'?1.2:4.6;
    const mid=x=>my+skew*x/width-downturn*(x/width)**2+.57*Math.sin(x*.21+skew)
      +2.6*Math.exp(-(((x/width-.58*Math.sign(skew))/.31)**2));

    // Corner pinch, lift over the left and right canines and central
    // lower-lip drop. Heights are fractions of each scan's aperture.
    const [pinch,left,right,drop]={
      walker:        [.42, .08, .43, -.11],
      walker_dock:   [.47, .09,-.12, -.04],
      walker_vendor: [.40,-.09, .24, -.14],
      runner:        [.37, .36, .09,  .06],
      spitter:       [.47, .09,-.14, -.02],
      climber:       [.32,-.13, .49, -.23],
      screamer:      [.27, .11, .08,  .16],
      alpha:         [.27, .47,-.10,  .03],
      boss:          [.43, .06, .34,  .09],
    }[name];
    const peak=(s,w)=>Math.exp(-((s/w)**2));
    const span=(s,upper)=>{
      const sculpt=upper ? left*peak(s+.39,.29)+right*peak(s-.39,.29)
        -.123*peak(s,.18)+.055*peak(Math.abs(s)-.22,.11)
        : drop*peak(s,.51)-.09*peak(Math.abs(s)-.74,.27);
      return height*clamp(1+(sculpt-pinch*s*s),.34,1.41);
    };
    // The Screamer's chin recedes under the open mouth. Carry the
    // mandibular margin out to the front of the lower teeth, then
    // ease it back into the original profile at the throat.
    const jawDepth=name==='screamer'?-43:-27;
    const upperDepth=name==='boss'?-51:name==='spitter'?-36:-27;
    for(let i=0;i<p.count;i++){
      const x=X(i),y=Y(i)-mid(x),z=Z(i)-mz;
      if(Math.abs(x)>width+29||Math.abs(y)>height+25||z< -72||z>28)continue;
      const h=span(x/width,y>=0);
      const r=(Math.abs(x/width)**2.5+Math.abs(y/h)**2.5)**.4;
      dist[i]=r-1;
      const blend=(1-zEase(r,1,1.84))*zEase(z+recess*(x/width)**2,y<0?jawDepth:upperDepth,-12);
      const target=mz-recess*(x/width)**2+1.25-1.3*Math.cos(x*.28);
      p.setZ(i,lerp(p.getZ(i),oz+target*.001,blend*.83));
      let weight=0;
      for(let j=0;j<4;j++)if(id.getComponent(i,j)===jaw)weight+=wt.getComponent(i,j);
      const a=lerp(weight,clamp(.5-y/(2*h),0,1),blend);
      if(blend>.001&&Math.abs(x)<width+16){id.setXYZW(i,neck,jaw,0,0);wt.setXYZW(i,1-a,a,0,0)}
    }
    function edge(a,b){
      if(a>b)[a,b]=[b,a];
      const key=a*65536+b;
      if(corners.has(key))return corners.get(key);
      const t=dist[a]/(dist[a]-dist[b]);
      const read=(attr,k)=>lerp(attr.getComponent(a,k),attr.getComponent(b,k),t);
      const x=lerp(X(a),X(b),t),y=lerp(Y(a),Y(b),t),z=lerp(Z(a),Z(b),t);
      const s=x/width,offset=y-mid(x),q=offset/span(s,offset>=0);
      const w=clamp(.5-.59*q,0,1);
      const tissue=vertex(x,y,z,read(n,0),read(n,1),read(n,2),[read(col,0),read(col,1),read(col,2)],1,w,5,read(uv,0),read(uv,1));
      // Some scans include a second surface deep inside the mouth.
      // A cut through that layer is not another lip. Keep the skin cut
      // but never loft an internal fragment across the visible aperture.
      const behind=z<mz-recess*s*s-17.5||Math.abs(s)**2.5+Math.abs(q)**2.5<.56;
      if(behind){const rim=[tissue];corners.set(key,rim);return rim}
      const lip=[tissue],dark=.78+.15*Math.sin(x*1.37+y*.75),u=mid(x);
      // Smooth the inside of the lip onto the analytic cut. Preserve the
      // outside seam verbatim even if the scan has very uneven triangles.
      const radial=clamp((Math.abs(s)**2.5+Math.abs(q)**2.5)**.4,.74,1.26);
      const widthAt=x/radial,dy=q/radial*span(widthAt/width,q>=0);
      const depth=mz-recess*s*s+.94-.76*Math.cos(x*.28);
      // Two receding lip rolls, buccal wall, then soft palate.
      const vermilion=(1.51+.75*peak(Math.abs(s)-.22,.17)-.54*q)*(1-.34*s*s);
      const rows=[[1,1,z,.15,1,.55],[.983,.922,z+vermilion*.86,.22,1,1.12],
        [.94,.817,z+vermilion,.67,.79,1.28],[.895,.72,mz-recess*s*s-1.8,.93,.23,.86],
        [.92,.84,mz-recess*s*s-9,1,-.06,.44],[.85,.95,mz-33,.76,.46,.18],
        [.52,.74,mz-48,.42,.91,.065],[0,0,mz-56,0,1,.018]];
      for(const [sx,sy,d,k,nz,value] of rows){
        const smooth=lip.length===1?0:lip.length===2?.55:.93;
        const pX=lerp(x,widthAt,smooth);
        const pY=mid(pX)+lerp(y-u,dy,smooth)*sy;
        const pZ=d+(lip.length<4?(depth-z)*smooth:0);
        lip.push(vertex(sx*pX,sx?pY:my,pZ,-s*k,-q*k,nz,
          tone([.117,.034,.028],dark*value),2,sx?w:.45,w>.84?6:5,s,-lip.length/8));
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
      for(let i=1;i<Math.min(start.length,end.length)-1;i++)quad(end[i],start[i],start[i+1],end[i+1]);
    }
    const size=width/32;
    // A separate arc for each jaw. The incisors are broad, spatulate
    // and slightly translucent. The canines narrow to one exposed point.
    // Keep each chipped tooth embedded in its own scalloped gum line.
    const roots=mulberry(my*817+cx*79);
    for(let arch=0;arch<2;arch++){
      const dir=arch?-1:1,rootY=my+dir*(height*.75+1.16);
      const arc=(arch?4.3:0)+(name==='boss'?3.8:name==='spitter'?2.95:0);
      // Two profiles have a recessed cheek. Turn the outer gum
      // and the last molar into the same recess, including in profile.
      const turn=s=>arch?0:name==='boss'?zEase(-s,.39,.89)*16.8:
        name==='spitter'?zEase(s,.39,.85)*14.8:0;
      const attachment=s=>rootY+skew*s-downturn*s*s;
      grid(48,6,(u,v)=>{
        const s=u*2-1,x=s*width*.87,k=(v-.5)*Math.PI;
        const fold=Math.sin(x*.973+.5*arch);
        return vertex(x,attachment(s*.87)+Math.sin(k)*4.5+dir*fold*.88,
          mz-12-16.4*s*s+4.7*Math.cos(k)-arc+.37*fold-turn(s*.87),
          s,Math.sin(k),Math.cos(k),tone([.163,.029,.024],.67+.19*fold+.13*Math.cos(k)),2,arch,arch?6:5,u,-.52);
      });
      for(let i=0;i<10;i++){
        const j=i-4.5,at=Math.abs(j),tooth=i+arch*3,canine=at===2.5;
        const absent=lost&(1<<(tooth%12));
        const x=j*(7.58-.352*at)*size*(arch?.915:1)+roots()*.69-.345,s=x/width;
        if(!arch&&((name==='boss'&&i===0)||(name==='spitter'&&i>=8)))continue;
        const z=mz-8.36-20.4*s*s-arc+1.14*roots()-turn(s);
        const y=attachment(s)-dir*.77;
        const len=Math.min(height*.672+1.75,(canine?12.3:11.38)*size)*(.82+.23*roots())*(arch?.86:1);
        const wide=(at===.5?4.2:at===1.5?3.45:canine?3.31:2.87)*size*(.92+.13*roots())*(arch?.87:1);
        const chip=roots()>.55?.12+.42*roots():.027,lean=(roots()-.5)*2.15;
        const stain=roots(),enamel=tone([.421,.372-.056*stain,.309-.076*stain],.67+.33*roots());
        // In an empty socket the gum recess remains shaded. Occasionally
        // a fractured root is still visible at the crown margin.
        if(absent&&roots()<.64)continue;
        const broken=absent?.29:1;
        const side=roots()>.5?1:-1,twist=roots()-.5;
        grid(10,6,(u,v,k,l)=>{
          const a=u*TAU,b=Math.sin(a),c=Math.cos(a);
          const dx=Math.sign(b)*Math.pow(Math.abs(b),.724);
          const dz=Math.sign(c)*Math.pow(Math.abs(c),.69);
          const taper=canine?1-.51*zEase(v,.5,1):1;
          const rad=[.58,.89,.96,1,.977,.855,.035][l];
          const corner=zEase(side*dx,-.12,.81);
          const edge=len*([-.32,.04,.34,.65,.916,.986,1][l])*broken*
            (1-(chip*corner+.117*dx*dx+(canine?.15*Math.abs(dx):0))*zEase(v,.36,.82));
          const shade=(.286+.714*zEase(v,.04,.68))*(.72+.28*dz)*(1-.21*dx*dx)*(.6+.4*broken);
          const scale=wide*taper*rad;
          return vertex(x+dx*scale+lean*v+twist*dz,y-dir*edge,
            z+dz*rad*(3.11-1.59*v)+dx*wide*(-1.34*s+.25*twist)-.48*v*v,
            b+.82*s,dir*(.52-v)*1.7,c,tone(enamel,shade),3,arch,arch?6:5,u,v);
        },!arch);
      }
    }
    // Tongue shares the mandible's travel. Recess the centre groove,
    // support the tip and keep it behind the lower incisors.
    grid(19,11,(u,v)=>{
      const s=u*2-1,q=v*2-1;
      const x=s*width*(.43+.19*v)*Math.sqrt(Math.max(.01,1-.83*q*q));
      const z=mz-30+q*13;
      const r=1-s*s*.87-q*q*.51;
      return vertex(x,my-height*.559+5.5*r-1.3*Math.exp(-s*s*36)+.28*Math.sin(66*s+q*12),
        z,s,1,q,tone([.146,.025,.035],.29+.56*r),2,1,6,s,-.41);
    },true);
    if(height>=13&&name!=='boss'){
      // Fine wet strands span only one corner, weighted continuously to
      // both jaws. Their anchors follow the gum when the mouth opens.
      for(const [s,radius] of [[.562,.37],[.62,.20]]){
        const x=width*s*Math.sign(skew),z=mz-12.4-19*s*s;
        grid(4,6,(u,v)=>{
          const a=u*TAU,rx=Math.sin(a),rz=Math.cos(a),t=Math.sin(v*Math.PI);
          const r=radius*(1.85-1.24*t);
          return vertex(x+rx*r-1.74*t,mid(x)+lerp(span(x/width,true),-span(x/width,false),v)*.84,z+rz*r-3.9*v,
            rx,.11,rz,[.235,.155,.124],2,v,6,u,-.16);
        },true);
      }
    }
    oval(0,my+height*.34,mz-37,3.2,5.1,2.4,[.053,.005,.006],2);
  }else{
    // The Brute's intact respirator seals the mouth. A flexible valve sits
    // inside the centre vent. Its grille stays fixed to the mask.
    oval(0,my,mz,20,20,4,[.023,.023,.02],8,.23,14,6);
    for(let j=-2;j<=2;j++)oval(0,my+j*5,mz+4,15-j*j,1.3,1.5,[.112,.095,.074],8,0,7,3);
    for(const i of src)index.push(i);
  }
  // A convex, almond-shaped exposed cornea. The two lid margins meet on
  // its surface. Their corners stay fixed during independent partial blinks.
  const lashes=mulberry(8313+ey*47+cx);
  const fringe=[];
  for(const side of [-1,1]){
    const ex=side*sep,ez=(side<0?dl:dr)-.1;
    const injured=(name==='alpha'&&side>0)||(name==='walker_vendor'&&side<0);
    const gap=aperture*(name==='brute'?.849:.819)*(injured?.41:1+.055*side*Math.sign(skew));
    const half=name==='alpha'?14.9:name==='climber'?11.9:13.1;
    const slant=side*(name==='runner'||name==='boss'?2.29:1.21);
    const shape=u=>Math.max(0,1-u*u)**.686;
    // The peak of the upper lid is nasal, the lower margin temporal.
    const arc=u=>slant*u+shape(u)*(.43-.73*u*side);
    const depth=(a,b)=>ez+1.35-5.9*a*a-1.02*b*b-side*2.6*a;
    for(let j=0;j<p.count;j++){
      const dx=(X(j)-ex)/half,dy=(Y(j)-ey-arc(dx))/gap;
      if(Math.abs(dx)>1.7||Math.abs(dy)>4||Math.abs(Z(j)-ez)>20)continue;
      const blend=1-zEase(dx*dx+dy*dy*.72,.78,1.59);
      const back=depth(dx,dy)-2.4;
      p.setZ(j,lerp(p.getZ(j),oz+back*.001,blend));
    }
    grid(20,7,(u,v)=>{
      const a=2*u-1,b=(v*2-1)*shape(a);
      return vertex(ex+a*half,ey+arc(a)+gap*b,depth(a,b),a*.94+side*.19,b*.54,1,
        [side*3.1+a*half*.10,b*gap*.10,injured?1:0],4);
    });
    for(const upper of [-1,1]){
      grid(20,6,(u,v,i,j)=>{
        const a=2*u-1,b=shape(a),y=b*gap;
        const y0=ey+arc(a)+upper*y;
        const out=[-.23,.03,.41,1.31,2.95,4.81,7.15][j],front=[.58,.87,.97,.61,-.76,-2.19,-7.6][j];
        const scale=(.59+.41*b)*(upper>0?.74:1.01)*[.57,1.03,.96,.74,.62,.75,.38][j]
          *(1+.082*Math.sin(17*a*side+name.length+j*.44));
        const c=tone(name==='screamer'?[.27,.173,.157]:name==='climber'?[.085,.042,.032]:[.128,.074,.061],scale);
        // Close the upper lid much further than the lower one. Move the
        // crease with the margin, with no gap opening at full closure.
        const pull=(upper===1?-1.49:.60)*y*(1-v*v);
        return vertex(ex+a*(half+v*1.74),y0+upper*out,depth(a,b)+front,
          a*.52+side*.16,upper*[.24,-.08,-.61,-.44,.11,.57,.81][j],1,c,5,0,5,pull*.001,side*(1+v));
      },upper===-1);
    }
    if(!injured&&name!=='boss'&&name!=='climber'){
      // Broken tufts at the lash line. Match lift all the way to
      // the tip. Do not apply the sleeve/loose-hair wind response.
      tris=fringe;
      const count=name==='walker_vendor'||name==='screamer'?17:11;
      for(let i=0;i<count;i++){
        const a=side*(-.61+1.49*(i+.76*lashes())/count),b=shape(a);
        const len=(1.4+lashes()*1.8)*(.84+.18*side*a)*(count>13?1.15:.81);
        const x=ex+a*half,y=ey+arc(a)+b*gap+.35,z=depth(a,b)+.62;
        const tilt=.4+lashes()*.61,wide=.16+lashes()*.1;
        grid(1,2,(u,v)=>vertex(x+len*side*tilt*v+(u-.5)*wide*2*(1-.86*v),
          y+len*v*(.8*v-.36),z+len*v*(1-.36*v),
          .3*a,-.1-.44*v,1,[.018,.012,.012],5,0,5,-1.48*b*gap*.001,side*2.5));
      }
      tris=index;
    }
    oval(ex-side*(half-.86),ey-1.4,ez-.4,1.65,1.11,1.18,[.132,.025,.021],2);
  }
  tris=fine;
  for(const i of fringe)fine.push(i);
  // Narrow tapered ribbons. Roots are sampled on the scan itself, including
  // temple flyaways. At a distance the original silhouette takes over.
  function ribbon(x,y,z,dx,dy,dz,bow,wide,c,tag=6,bone=neck,partId=5,root=-1){
    // The shader bends with the square of V. A 2 mm beard bristle
    // cannot flutter by the same distance as a 120 mm lock of hair.
    const flex=Math.min(1,Math.abs(dy)/(tag===6?78:54));
    grid(1,dy< -46?5:dy< -9?3:1,(u,t)=>{
      const a=Math.sin(t*Math.PI),b=wide*(1-.91*t)*(2*u-1);
      const i=vertex(x+dx*t+bow*a+b,y+dy*t,z+dz*t+a*1.25,dx*.034+(u-.5)*.84,.21,1,
        tone(c,.54+.54*a),tag,0,partId,u,t*flex,bone);
      if(root>=0)for(let j=0;j<4;j++){
        const k=extra.skinWeight.length-4+j;
        extra.skinIndex[k]=id.getComponent(root,j);
        extra.skinWeight[k]=wt.getComponent(root,j);
      }
      return i;
    },dy<0);
  }
  const long=name==='screamer'||name==='runner'||name==='walker_vendor';
  const hair=long||name==='walker'||name==='spitter';
  const beard=name==='walker'||name==='walker_dock'||name==='spitter';
  // The colour each scan's own hair has, or the loose strands read as straw on black and thread on blond.
  const locks=name==='runner'?[.011,.009,.013]:name==='walker_vendor'?[.062,.046,.03]:[.017,.012,.01];
  for(let j=0;j<p.count;j++){
    const x=X(j),y=Y(j),z=Z(j),ax=Math.abs(x),side=Math.sign(x);
    if(y>ey+16&&y<ey+119&&hair&&n.getZ(j)>-.15){
      // A hood is cloth: nothing grows out of it.
      const cap=y>ey+(long?67:74)&&z>(dl+dr)*.5-105&&name!=='spitter'&&name!=='runner';
      const temple=ax>(name==='runner'?82:69)&&ax<110&&z>dl-110;
      if((cap||temple)&&random()<.26){
        const len=long&&temple?31+117*random():4.5+10*random();
        const short=len<20;
        ribbon(x,y,z,side*(random()*(short?5.7:10)-2),-len,random()*(short?2.7:6)+.9,
          side*(.5+random()*(short?1.21:2.5)),.25+random()*(short?.49:.855),tone(locks,.8+random()*.9));
      }
    }
    if(beard&&y>my-39&&y<my+3&&z>mz-32&&ax<49&&(ax>width+3||y<my-height-6)&&random()<.42)
      ribbon(x,y,z,random()*2-1,-1.2-random()*2.6,1.92,.47,.21,tone(locks,2.1+random()*1.8),6,id.getX(j),part.getX(j),j);
    if(y>ey+7&&y<ey+16&&Math.abs(ax-sep)<16&&z>dl-8&&n.getZ(j)>.4&&name!=='boss'&&name!=='climber'&&random()<.47)
      ribbon(x,y,z,side*4,-1.85,1.3,side*1.55,.65,tone(locks,1.2+random()));
  }
  // Torn jacket hems. The vest fabric here must stay off the arms,
  // including their exposed skin and rolled shirtsleeves.
  if(name!=='climber'&&name!=='boss'){
    const cloth=name==='walker_dock'?[.265,.061,.016]:name==='spitter'?[.18,.15,.033]:
      name==='walker_vendor'?[.115,.073,.045]:[.029,.024,.022];
    let count=0;
    for(let j=0;j<p.count&&count<36;j++){
      const x=X(j),y=Y(j),z=Z(j);
      if(y> -428||y< -627||Math.abs(x)<109||z<15||n.getZ(j)<.2||wt.getX(j)<.82||random()>.124)continue;
      const joint=logical(skel.bones[id.getX(j)].name);
      if(joint.startsWith('elbow')||joint.startsWith('shoulder'))continue;
      const side=Math.sign(x);
      ribbon(x,y+2,z-1,side*(4+random()*9),-15-random()*44,7+random()*7,3*side,
        1.2+random()*5.5,tone(cloth,.7+random()),7,id.getX(j),part.getX(j),j);count++;
    }
  }
  // Each bind pose has a different arm length. Measure two narrow slices
  // under each elbow for the carpus and the shared finger flexion axis.
  // Measured angles (pronation, palm pitch and knuckle flexion) of each
  // open hand under load. The imported arms have different rest rolls
  // on the two sides. Fit to the heel, thumb and outside fingers.
  const support={
    runner:       [[-.903,.138,.389],[-.903,.127,.251]],
    walker:       [[.207,-.623,.788],[.248,-.346,.342]],
    walker_dock:  [[.485,-.323,.817],[.47,-.278,.76]],
    walker_vendor:[[.485,.02,.413],[.464,.032,.364]],
    brute:        [[.526,.334,.213],[.568,.25,.337]]
  }[name];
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
    const separate=name==='runner',arc=separate?(side>0?.709:.814):0;
    const digit=fitDigit(name,side,knuckle);
    const first=skel.bones.length+2+3*hands.length;
    // Palm support along a flattened wrist and curled fingertip.
    // Include the skin weights of the shared knuckle joint.
    const [roll,pitch,flex]=support?.[side>0?1:0]||[0,.321,-.534];
    const rx=side*Math.cos(roll),rz=Math.sin(roll);
    const depth=(x,z)=>x*rx+z*rz;
    const transverse=i=>(p.getZ(i)-wrist.z)*Math.cos(roll)-side*(p.getX(i)-wrist.x)*rz;
    // The two long fingers land at different angles from the torn
    // outer finger and thumb. Ramp influence across the webbing.
    function digitWeight(i){
      if(!separate)return 0;
      const u=transverse(i);
      return zEase(u,-.044,-.037)*(1-zEase(u,.019,.032))*lerp(side>0?.6:.68,1,zEase(u,-.013,-.006));
    }
    const ap=Math.cos(pitch+flex-arc),as=Math.sin(pitch+flex-arc);
    const cp=Math.cos(pitch),sp=Math.sin(pitch),cf=Math.cos(pitch+flex),sf=Math.sin(pitch+flex);
    const base=depth(wrist.x-knuckle.x,wrist.z-knuckle.z)*cp+(knuckle.y-wrist.y)*sp;
    let pad=0;
    for(const i of arm){
      const y=p.getY(i);
      if(y>wrist.y-.033)continue;
      const middle=depth(wrist.x-p.getX(i),wrist.z-p.getZ(i))*cp+(y-wrist.y)*sp;
      const tip=base+depth(knuckle.x-p.getX(i),knuckle.z-p.getZ(i))*cf+(y-knuckle.y)*sf;
      const curl=1-zEase(y,knuckle.y-.035,knuckle.y+.021);
      const centre=base+depth(knuckle.x-p.getX(i),knuckle.z-p.getZ(i))*ap+(y-knuckle.y)*as;
      pad=Math.max(pad,lerp(middle,lerp(tip,centre,digitWeight(i)),curl));
    }
    hands.push({k,bone,w:wrist.clone().sub(offset),f:knuckle.clone().sub(wrist),pad:pad+.003,roll,pitch,flex,arc,digit});
    const nails=[];
    for(const j of arm){
      const y=p.getY(j),roll=1-zEase(y,wrist.y-.046,wrist.y+.049);
      if(roll<=0)continue;
      const curl=1-zEase(y,knuckle.y-.035,knuckle.y+.021);
      const press=digit?digit.weight(p.getX(j),y,p.getZ(j)):digitWeight(j);
      id.setXYZW(j,bone,first,first+1,press?first+2:0);
      wt.setXYZW(j,1-roll,roll*(1-curl),roll*curl*(1-press),roll*curl*press);
      const tendons=Math.cos((p.getZ(j)-wrist.z)*283+side*y*16);
      // Some wrist panels have split normals at the atlas cuts. Give copies
      // of a vertex the same relief so the skin stays watertight.
      const back=(name==='alpha'||name==='walker'&&k==='L')?zEase(side*(p.getX(j)-wrist.x),-.009,.025):Math.max(0,side*n.getX(j));
      p.setX(j,p.getX(j)+side*.0018*tendons*roll*(1-curl)*back);
      if(y<tip+.049&&depth(n.getX(j),n.getZ(j))>.51&&Math.abs(n.getY(j))<.66)nails.push(j);
    }
    // Bind the broken threads after assigning wrist weights. Align
    // them with the sleeve rather than extending a coat panel over
    // the palm. The tape of the outer vest ends well above each cuff.
    const cuff={
      walker:        [957,944,.026,.025,.023],
      walker_dock:   [919,915,.039,.036,.031],
      walker_vendor: [1101,1112,.106,.087,.083],
      alpha:         [818,816,.176,.163,.124],
      spitter:       [935,932,.103,.088,.035]
    }[name];
    if(cuff){
      const seam=cuff[side>0?1:0];
      const loose=mulberry(19293+bone+name.length*35+seam);
      let count=0;
      for(const j of arm){
        if(Math.abs(p.getY(j)*1000-seam)>12||n.getZ(j)<.21||loose()>.36)continue;
        const x=X(j),y=Y(j),z=Z(j),length=4+loose()*12;
        ribbon(x,y,z,n.getX(j)*4.4+loose()*4-2,-length,1.5+4*loose(),side*(1+loose()),
          .28+loose()*.89,tone(cuff.slice(2),.69+loose()*.8),7,bone,part.getX(j),j);
        if(++count>=9)break;
      }
    }
    // Small stained plates on the outward surfaces of separated tips.
    // A fused or gloved hand may have no suitable nail beds.
    if(name==='brute'){
      fitBruteGlove({arm,side,bone,first,wrist,geo,ox,oy,oz,X,Y,Z,extra,vertex,tone,grid,index,fine});
      continue;
    }
    if(name==='alpha')continue;
    const beds=[];
    for(const j of nails.sort((a,b)=>p.getY(a)-p.getY(b))){
      if(beds.some(i=>Math.abs(transverse(j)-transverse(i))<.017)||beds.length===4)continue;
      beds.push(j);
      // Centre the nail on the dorsum, just behind the tapered tip.
      // Orient it in the actual tangent plane, not the bind-pose axes.
      let at=j,score=Infinity;
      for(const i of nails){
        const d=transverse(i)-transverse(j);
        if(Math.abs(d)>.009)continue;
        const cost=Math.abs(Y(i)-Y(j)-7.3)+450*Math.abs(d)+3*Math.abs(n.getY(i));
        if(cost<score){at=i;score=cost}
      }
      const norm=new THREE.Vector3().fromBufferAttribute(n,at).normalize();
      const long=new THREE.Vector3(0,1,0).addScaledVector(norm,-norm.y).normalize();
      const width=new THREE.Vector3().crossVectors(norm,long);
      const sd=new THREE.Vector3(),point=new THREE.Vector3();
      // A narrow crescent at the torn edge catches light.
      grid(6,3,(u,v)=>{
        const a=u*TAU,b=Math.PI*(v-.5),flat=Math.cos(b);
        const tx=Math.sin(a)*flat,ty=Math.sin(b),tz=Math.cos(a)*flat;
        point.set(X(at),Y(at),Z(at)).addScaledVector(norm,tx*1.95-.61)
          .addScaledVector(long,ty*6.23).addScaledVector(width,tz*4.16);
        sd.copy(norm).multiplyScalar(tx/1.95).addScaledVector(long,ty/6.23).addScaledVector(width,tz/4.16);
        const i=vertex(point.x,point.y,point.z,sd.x,sd.y,sd.z,
          tone([.178,.123,.077],ty<-.7?1.46:.88+.16*tz),3,0,part.getX(at),u,v,first+1);
        const index=(i-p.count)*4;
        for(let w=0;w<4;w++){
          extra.skinIndex[index+w]=id.getComponent(at,w);
          extra.skinWeight[index+w]=wt.getComponent(at,w);
        }
        return i;
      });
    }
  }
  const fittings=[];
  fitWardrobe(name,geo,X,Y,Z,extra,vertex,fittings,fine);
  if(name==='brute')fitBreachShell(geo,vertex,fittings,fine);
  for(const i of fittings)index.push(i);
  // Keep the large fittings in the normal full index as the close detail
  // drops away. Distant brutes retain the outline of the removable shell.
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
  for(const {k,bone,w,f,digit} of profile){
    let parent=bone;
    const joints=[['wrist',w],['grip',f],['finger',digit?.joint||new THREE.Vector3()]];
    for(const [label,offset] of joints){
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
  for(const {k,roll,arc,digit} of r.mz.hands){
    const side=k==='R'?1:-1,t=time*2.7+z.seed*2+side;
    const flex=alive?.065*Math.sin(t+.42*Math.sin(.71*t))+.028*Math.sin(t*2.32):0;
    const lag=clamp(z.motion?.turn||0,-3,3)*.019;
    const m=z.motion, free=r.driven&&!hold&&alive ? 1-grab : 0;
    const close=free*(m?.reaching||0)*(z.gaitProfile.lead===side?1:.28);
    const run=free*(z.type==='runner'?m?.run||0:0);
    const trail=run*side*Math.sin((m?.phase||0)*TAU-.32);
    const asymWrist = alive ? Math.sin(z.seed * 11.3 + side * 2.1) * .16 : 0;
    r.B['wrist'+k].quaternion.copy(qEuler(hold?-.14:.08+flex+asymWrist-.19*grab+.128*trail+.135*close,
      -lag+side*(.078+grab*.08+.077*run)+asymWrist*.4,side*(.068+flex-.14*recoil-.15*run+.125*close)));
    const tension=(.466*run+.078*trail)*(1-.87*close);
    // Close around the shoulder after contact. The second hand follows
    // the first, then peels away earlier as the captor loses purchase.
    const contact=z.hitDone&&z.touchPoint&&z.moveName&&!hold&&alive;
    const beat=contact?(z.atkT-z.touchPoint.phase)*z.duration:0;
    const bind=contact&&z.moveName==='snare';
    const catchW=beat>0?zEase(beat,side===z.handSide?.003:.034,bind?.132:.093)*
      (1-zEase(z.atkT,(bind?.792:.672)+(side===z.handSide?.021:-.017),.947)):0;
    if(catchW)addRot(r.B['wrist'+k],-.108*catchW,side*(bind?-.25:.106)*catchW,side*.083*catchW);
    const squeeze=(bind?.448:z.moveName==='maul'?.319:-.128)*catchW;
    const bend=.21+flex+(alive?.09*Math.abs(Math.sin(z.seed*5.7+side)):0)+(hold?.26:.31*grab)+recoil*.085+tension+.34*close+squeeze;
    const grip=r.B['grip'+k].quaternion;
    if(!arc){
      // Part the fingers on the reach. The knuckles close a beat after
      // the palm makes contact. An interrupted grip never finishes.
      const reach=Math.max(grab,close);
      const rest=.216+.084*Math.sin(t*1.044)+.056*Math.sin(t*2.7);
      const hook=contact?(bind?.978:z.moveName==='maul'?.828:.632)*catchW*
        zEase(beat,side===z.handSide?.01:.046,bind?.181:.132):0;
      const load=alive?lerp(rest,.012,reach)+hook+.125*recoil:0;
      grip.copy(qEuler(flex,0,-side*(bend-.169*hook)));
      const joint=r.B['finger'+k],angle=clamp(load,0,1)*digit.limit;
      joint.quaternion.copy(qEuler(0,-side*digit.axis,0))
        .multiply(qEuler(0,0,-side*angle)).multiply(qEuler(0,side*digit.axis,0));
    }
    else {
      grip.copy(qEuler(flex,-side*roll,0)).multiply(qEuler(0,0,-side*bend)).multiply(qEuler(0,side*roll,0));
      r.B['finger'+k].quaternion.copy(qEuler(0,-side*roll,0))
        .multiply(qEuler(0,0,-side*(.054*run+.13*grab+.117*close))).multiply(qEuler(0,side*roll,0));
    }
  }
}

/* Lake woodland. All branches are fixed in world space, including on the
   distant ridges. The reflective camera and the walking player see the same
   silhouette. Use the blossom material's existing alpha and wind path. */
const LAKE_BOUGHS = [];
function lakeSprigAtlas() {
  const canvas=document.createElement('canvas'), c=canvas.getContext('2d');
  canvas.width=2048; canvas.height=1024;
  c.scale(2,2);
  const random=mulberry(617214), r=(a,b)=>a+(b-a)*random();
  const rgb=(R,G,B)=>'rgb('+Math.max(0,Math.min(255,R|0))+','+Math.max(0,Math.min(255,G|0))+','+Math.max(0,Math.min(255,B|0))+')';
  const barkTone=(v,s=1)=>rgb(v*1.12*s,v*.84*s,v*.64*s);
  function stem(x,y,u,v,width,value){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
    c.lineWidth=width;c.strokeStyle=barkTone(value,.92);c.stroke();
    if(width>1.8){
      c.beginPath();c.moveTo(x-.35*width,y);c.lineTo(u-.28*width,v);
      c.lineWidth=width*.34;c.strokeStyle=barkTone(value,1.28);c.stroke();
    }
  }
  // Botanical needle fascicles for black pine, layered feathery scale fronds
  // for Japanese cedar, and serrated veined palmate leaves for Japanese maple.
  // Radiating fine pine needles without a solid background pad preserve genuine
  // needle-tip fringes and real sky slivers even at arm's length.
  function pineFascicle(x,y,a,l,value){
    c.lineCap='round';
    // Tiny woody fascicle sheath at the bud base
    c.fillStyle=barkTone(value*.66,1.05);
    c.beginPath();c.ellipse(x+Math.cos(a)*l*.11,y+Math.sin(a)*l*.11,l*.13,l*.075,a,0,TAU);c.fill();
    // Layer 1: deeper shadowed interior pine needles (cool blue-pine green)
    const backN=15;
    for(let i=0;i<backN;i++){
      const t=i/(backN-1)-.5, b=a+t*2.18+r(-.08,.08);
      const len=l*r(.82,1.22)*(1-t*t*.72);
      const k=value*r(.52,.78);
      const ex=x+Math.cos(b)*len, ey=y+Math.sin(b)*len;
      c.strokeStyle=rgb(k*.58,k*.86,k*.58);
      c.lineWidth=r(1.05,1.55);
      c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke();
    }
    // Layer 2: crisp individual stiff radiating outer pine needles with sky gaps
    const frontN=22;
    for(let i=0;i<frontN;i++){
      const t=i/(frontN-1)-.5, b=a+t*2.32+r(-.06,.06);
      const len=l*r(.88,1.38)*(1-t*t*.68);
      const k=value*r(.76,1.14)*(0.86+0.24*(1-Math.abs(t)*1.2));
      const ex=x+Math.cos(b)*len, ey=y+Math.sin(b)*len;
      const mx=x+Math.cos(b)*len*.56, my=y+Math.sin(b)*len*.56;
      c.strokeStyle=rgb(k*.68,k*.94,k*.56);
      c.lineWidth=r(.82,1.28);
      c.beginPath();c.moveTo(x+Math.cos(b)*l*.08,y+Math.sin(b)*l*.08);
      c.quadraticCurveTo(mx+Math.sin(b)*l*.035,my-Math.cos(b)*l*.035,ex,ey);c.stroke();
      // Subtle waxy sunlit needle-tip glint on outer needles
      if(i%3===0){
        c.strokeStyle=rgb(Math.min(255,k*.96),Math.min(255,k*1.12),k*.64);
        c.lineWidth=.65;
        c.beginPath();c.moveTo(mx,my);c.lineTo(ex,ey);c.stroke();
      }
    }
  }
  function cedarFrond(x,y,a,l,value){
    const ux=Math.cos(a), uy=Math.sin(a);
    c.lineCap='round';
    c.strokeStyle=barkTone(value*.66,1);c.lineWidth=Math.max(.9,l*.058);
    c.beginPath();c.moveTo(x,y);c.lineTo(x+ux*l*.84,y+uy*l*.84);c.stroke();
    const pairs=8;
    for(let i=0;i<pairs;i++){
      const s=(i+.35)/pairs, bx=x+ux*l*s*.86, by=y+uy*l*s*.86;
      const span=l*(1-s*.56)*r(.34,.56);
      for(const side of [-1,1]){
        const b=a+side*r(.44,.88), k=value*(.66+.42*s)*r(.80,1.14);
        const tx=bx+Math.cos(b)*span, ty=by+Math.sin(b)*span;
        c.fillStyle=rgb(k*.62,k*.92,k*.68);
        c.beginPath();
        c.moveTo(bx,by);
        c.quadraticCurveTo(bx+Math.cos(b-.20)*span*.56,by+Math.sin(b-.20)*span*.56,tx,ty);
        c.quadraticCurveTo(bx+Math.cos(b+.20)*span*.56,by+Math.sin(b+.20)*span*.56,bx,by);
        c.fill();
      }
    }
    const tipK=value*1.06;
    c.fillStyle=rgb(tipK*.76,tipK*1.02,tipK*.64);
    c.beginPath();c.ellipse(x+ux*l*.89,y+uy*l*.89,l*.15,l*.075,a,0,TAU);c.fill();
  }
  function mapleLeaf(x,y,a,l,value){
    c.save();c.translate(x,y);c.rotate(a);
    const lobes=7;
    const warm=r(0,1);
    const baseR=value*(.92+.24*warm), baseG=value*(1.05-.09*warm), baseB=value*(.64-.12*warm);
    // Serrated 7-lobed palmate leaf silhouette
    c.beginPath();c.moveTo(0,0);
    for(let i=0;i<lobes;i++){
      const t=i/(lobes-1)-.5, ang=t*2.82;
      const len=l*r(.82,1.15)*(1-t*t*1.58);
      const half=.165*(1-Math.abs(t)*.45);
      const sx1=Math.cos(ang-half)*len*.52, sy1=Math.sin(ang-half)*len*.52;
      const tx=Math.cos(ang)*len, ty=Math.sin(ang)*len;
      const sx2=Math.cos(ang+half)*len*.52, sy2=Math.sin(ang+half)*len*.52;
      const notch=Math.cos(ang+half*1.18)*len*.34, notchY=Math.sin(ang+half*1.18)*len*.34;
      c.lineTo(sx1,sy1);c.lineTo(tx,ty);c.lineTo(sx2,sy2);
      if(i<lobes-1)c.lineTo(notch,notchY);
    }
    c.closePath();
    const grad=c.createRadialGradient(l*.22,0,l*.06,l*.36,0,l*1.05);
    grad.addColorStop(0,rgb(baseR*.74,baseG*.80,baseB*.66));
    grad.addColorStop(.55,rgb(baseR,baseG,baseB));
    grad.addColorStop(1,rgb(Math.min(255,baseR*1.26),Math.min(255,baseG*1.18),baseB*.84));
    c.fillStyle=grad;c.fill();
    // Delicate translucent edge and palmate venation
    c.strokeStyle='rgba(40,60,26,.34)';c.lineWidth=.65;c.stroke();
    c.strokeStyle='rgba(232,245,176,.32)';c.lineWidth=.7;
    for(let i=0;i<lobes;i++){
      const t=i/(lobes-1)-.5, ang=t*2.82, len=l*.86*(1-t*t*1.58);
      c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(ang)*len,Math.sin(ang)*len);c.stroke();
    }
    c.restore();
  }
  function tuft(x,y,a,l,value,kind){
    if(kind===2)mapleLeaf(x,y,a,l,value);
    else if(kind===0)pineFascicle(x,y,a,l,value);
    else cedarFrond(x,y,a,l,value);
  }
  function spray(x,y,a,l,value,kind){
    const u=Math.cos(a),v=Math.sin(a),b=l*.72;
    stem(x,y,x+u*b,y+v*b,l*.052,value*.66);
    const n=kind===2?7:9;
    for(let i=0;i<n;i++){
      const d=i*(.74/n)*l,side=(i%2?1:-1)*r(.12,.25)*l;
      tuft(x+u*d-v*side*.45,y+v*d+u*side*.45,a+Math.sign(side)*r(.28,1.14),
        l*r(.32,.51),value*r(.78,1.15),kind);
    }
    tuft(x+u*b,y+v*b,a,l*.38,value*1.15,kind);
  }
  // Two pine fans (0), two tapering cedar sprays (1) and two maple branches (2).
  for(let tile=0;tile<6;tile++){
    c.save();c.translate(tile%4*256,(tile>>2)*256);
    c.beginPath();c.rect(3,3,250,250);c.clip();
    const kind=tile>=4?2:tile<2?0:1, lean=tile%2?15:-12;
    const axis=t=>128+lean*Math.sin(t*2.12)+5*Math.sin(t*5);
    c.lineCap='round';
    for(let j=0;j<10;j++){
      const t=j*.1;
      stem(axis(t),247-199*t,axis(t+.1),227-199*t,6-4.8*t,98);
    }
    const count=kind===2?19:kind===0?18:24;
    for(let j=0;j<count;j++){
      const t=(j+r(.2,.65))/count,f=(j%2?1:-1),x=axis(t),y=228-t*166;
      const width=kind===0?Math.sin(.5+t*2.38):kind===2?.72+.28*Math.sin(t*4):1-.92*t;
      const dx=f*width*r(41,70),dy=-r(12,32),v=145+72*t+r(-18,22);
      stem(x,y,x+dx,y+dy,2.9-1.31*t,94);
      spray(x+dx*.26,y+dy*.26,-1.57+f*r(.28,1),r(32,51),v*.86,kind);
      spray(x+dx*.86,y+dy*.86,-1.57+f*r(.46,1.33),r(26,40),v*1.04,kind);
    }
    spray(axis(.93),64,-1.57,47,222,kind);
    c.restore();
  }
  // Far trees get two irregular Japanese cedar profiles. Paint layered lateral
  // boughs with sunlit upper tips and shadowed undersides so distant forest
  // ridges retain natural volumetric depth and sky slivers across mip levels.
  for(let k=0;k<2;k++){
    c.save();c.translate(512+256*k,256);
    c.beginPath();c.rect(3,3,250,250);c.clip();
    const axis=t=>128+(k?8:-6)*Math.sin(t*4);
    for(let i=0;i<25;i++)stem(axis(i/25),248-i*9.4,axis((i+1)/25),248-(i+1)*9.4,5-i*.152,110);
    for(let i=0;i<54;i++){
      const t=i/54,side=i%2?1:-1;
      if(i%9===k&&t<.82)continue;
      const x=axis(t),y=204-t*183;
      const reach=(1-t)**(k?.87:.58)*r(61,116);
      const drop=(k?1.1:.71)*(.19*reach+r(4,19));
      const value=112+80*t+r(-26,30);
      stem(x,y,x+side*reach,y+drop,2.8,value*.82);
      for(let j=0;j<=8;j++){
        const s=j/8,dy=y+s*drop+Math.sin(s*3.14)*6;
        const len=r(11,22)*(1-.52*t)*(1.18-.44*s);
        cedarFrond(x+reach*s*side,dy,-1.57+side*r(.05,.86),len,value*r(.88,1.18));
        cedarFrond(x+reach*s*side,dy,1.57-side*.46,len*.68,value*.72);
      }
    }
    cedarFrond(axis(1),26,-1.57,21,220);
    c.restore();
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=8;
  return tex;
}

// A branch runs from the base at the lower centre of its tile up to the
// tip. Fold about the midrib so flat sprays retain volume at grazing angles.
function lakeBough(origin,end,width,azimuth,roll,tile,tint) {
  const dx=Math.cos(azimuth),dz=Math.sin(azimuth),s=Math.sin(roll),c=Math.cos(roll);
  const u=[-dz*c,s,dx*c];
  LAKE_BOUGHS.push({origin,end,u,width,tile,tint});
}
function buildLakeFoliage(){
  if(!LAKE_BOUGHS.length)return;
  const mat=canopyMaterial(lakeSprigAtlas());
  // The generic Ultra normals pass would write solid rectangles into
  // GTAO. Use the same atlas cutoff as the shadow pass for these draws.
  let normals;
  function beforeCanopy(renderer,world) {
    if (!world.overrideMaterial || world.overrideMaterial!==GPOST.pre?.overrideMaterial) return;
    if (!normals) {
      normals=new THREE.NodeMaterial();
      normals.side=THREE.DoubleSide;
      normals.fragmentNode=Fn(()=>{
        Discard(texture(mat.map).a.lessThanEqual(mat.nqAlphaTest));
        return vec4(normalView,1);
      })();
    }
    world.overrideMaterial=normals;
  }
  function afterCanopy(renderer,world) {
    if (normals && world.overrideMaterial===normals) world.overrideMaterial=GPOST.pre.overrideMaterial;
  }
  const cells=new Map();
  for(const b of LAKE_BOUGHS){
    // Four quadrants around the lake avoid tiny cells along the trail.
    // Keep the ridge separate for its longer streaming range and shadows.
    const key=(b.tile>=6?'ridge':'shore')+(b.origin[0]<0?'W':'E')+(b.origin[2]<269?'S':'N');
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(b);
  }
  for(const cards of cells.values()){
    const far=cards[0].tile>=6,verts=cards.length*6;
    const pos=new Float32Array(verts*3),nor=new Float32Array(verts*3),uv=new Float32Array(verts*2);
    const col=new Float32Array(verts*3),q=new Float32Array(verts*2),ix=new Uint32Array(cards.length*12);
    let v=0,i=0;
    for(const b of cards){
      const {origin,end,u,width,tile,tint}=b;
      const tu=tile%4,tv=1-(tile>>2),bend=width*(far?.092:.107);
      const ux=end[0]-origin[0],uy=end[1]-origin[1],uz=end[2]-origin[2];
      const len=Math.hypot(ux,uz)||1;
      const lift=far?.28:.86, nx=far?u[2]:ux/len*.42,nz=far?-u[0]:uz/len*.42;
      const start=v;
      for(let j=0;j<2;j++)for(let k=-1;k<=1;k++,v++){
        // Trim empty upper corners of tapered profiles. Match UV and
        // position so trimming leaves the painted branch undistorted.
        const span=j && far ? .42 : j && tile>=2 && tile<4 ? .73 : 1;
        const d=k*width*.5*span,mid=k===0 && j?bend:0, p=j?end:origin;
        pos[v*3]=p[0]+u[0]*d+mid*nx;
        pos[v*3+1]=p[1]+u[1]*d+mid*lift;
        pos[v*3+2]=p[2]+u[2]*d+mid*nz;
        const n=norm3([nx+u[0]*k*.52,lift+.14*j,nz+u[2]*k*.52]);
        nor.set(n,v*3);
        uv.set([(tu+.50+.485*k*span)/4,(tv+.016+.968*j)/2],v*2);
        const f=(j?1.19:.74)*(k===0?1.07:.97);
        col.set([tint[0]*f,tint[1]*f,tint[2]*f],v*3);
        q[v*2]=.143;
        q[v*2+1]=36;
      }
      for(let k=start;k<start+2;k++){
        ix.set([k,k+1,k+3,k+1,k+4,k+3],i); i+=6;
      }
    }
    const geo=new THREE.BufferGeometry();
    for(const [name,arr,dim] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',col,3],['nqm',q,2]])
      geo.setAttribute(name,new THREE.BufferAttribute(arr,dim));
    geo.setIndex(new THREE.BufferAttribute(ix,1));geo.computeBoundingBox();geo.computeBoundingSphere();
    geo.userData.cullBox=geo.boundingBox;
    const mesh=new THREE.Mesh(geo,mat);
    mesh.onBeforeRender=beforeCanopy;
    mesh.onAfterRender=afterCanopy;
    mesh.name=far?'forest-needles':'garden-boughs';
    mesh.matrixAutoUpdate=false;mesh.castShadow=!far;mesh.receiveShadow=true;
    mesh.userData.streamRadius=far?240:175;
    scene.add(mesh);WORLD_MESHES.push(mesh);fastDrawRegister(mesh);
  }
  LAKE_BOUGHS.length=0;
}

function lakeTint(rgb,value) { return rgb.map(c=>c*value); }
function lakeTip(p,a,length,rise) {
  return [p[0]+Math.cos(a)*length,p[1]+rise,p[2]+Math.sin(a)*length];
}

// Wind-trained black pine. The low leader follows the shore normal while
// the higher forks turn independently into the open space above the water.
function lakePine(g,x,z,s,heading) {
  const R=mulberry(Math.round(x*211+z*361)), bark=[.121,.074,.049];
  const tip=(p,a,d,h)=>lakeTip(p,a,d*s,h*s);
  const wood=(points,radii,n=5)=>g.tube(points,radii.map(v=>s*v),bark,0,12,n,false);
  const lean=.76+.62*R(), twist=R()-.5, height=.93+.16*R();
  const trunk=[[x,-.14*s,z]];
  for(const [d,h,b] of [[.04,.31,0],[.09,.95,-.04],[.41,1.84,.04],[.85,2.63,.08],
    [1.19,3.22,-.05],[1.12,3.81,.06],[1.45,4.49,.21],[1.94,5.14,.12],[2.02,5.64,.01],[2.46,6.17,-.05]]) {
    trunk.push(tip([x,0,z],heading+b+twist*h*.12,d*lean,h*height));
  }
  wood(trunk,[.52,.394,.326,.298,.251,.219,.185,.15,.108,.075,.027],11);
  WORLD.circles.push({x,z,r:.39*s,h:4*s,surface:'wood'});
  for(let j=0;j<7;j++){
    const a=(j+R()*.49)*TAU/7;
    wood([trunk[2],tip(trunk[1],a,.42,-.18),tip(trunk[1],a,.84+R()*.42,-.38)],[.125,.142,.021]);
  }
  const phase=heading+twist*2;
  for(let i=0;i<11;i++){
    const p=trunk[4+Math.floor(i*.6)],a=phase+i*2.39+R()*.65;
    const l=(3.06-.171*i)*(.72+R()*.55)*(1+twist*.42*Math.cos(a-heading)),bend=(R()-.5)*.99;
    const elbow=tip(p,a,l*.36,.12+R()*.36);
    const knee=tip(elbow,a+bend,l*.39,R()*.36-.19);
    const end=tip(knee,a-bend*.4,l*.25,.28+R()*.45);
    const r=.125-.007*i;
    wood([p,elbow,knee,end],[r,r*.76,r*.44,.019],6);
    if(i%2===0){
      const stub=tip(elbow,a+1.3,.35,.12);
      wood([elbow,stub,tip(stub,a+.72,.27,.22)],[.043,.026,.004],4);
    }
    for(let j=-2;j<=2;j++){
      const base=j===0?end:Math.abs(j)===2?elbow:knee;
      const dir=a+j*.66+R()*.4-.2;
      const fork=tip(base,dir,(j?.54:.13)+R()*.37,.13+R()*.44);
      wood([base,tip(base,dir+.25,.24,.09),fork],[.04,.025,.008],4);
      const green=lakeTint([.111,.374,.159],.74+.51*R());
      for(let k=-2;k<=2;k++){
        const az=dir+k*.69+R()*.29;
        lakeBough(fork,tip(fork,az,.49+R()*.68,.11+R()*.31),s*(.74+R()*.63),az,R()*1.14-.57,R()<.5?0:1,green);
      }
    }
  }
}

function lakeMaple(g,{x,z,h,ry}) {
  const R=mulberry(Math.round(x*729+z*411)),bark=[.112,.081,.064];
  const tip=(p,a,d,r)=>lakeTip(p,a,d*h,r*h);
  const wood=(points,radii,n=5)=>g.tube(points,radii.map(v=>v*h),bark,0,12,n,false);
  const root=[x,-.14,z],base=[x,.06*h,z],crotch=tip(base,ry,.021,.206);
  const leader=tip(crotch,ry+.7,.044,.23);
  wood([root,base,crotch,leader],[.078,.055,.04,.022],9);
  for(let i=0;i<10;i++){
    const a=ry+i*2.4+R()*.48, p=i<5?crotch:leader;
    const mid=tip(p,a,.08+R()*.066,.129+R()*.113);
    const top=tip(mid,a+.55*R(),.067+R()*.095,.114+R()*.087);
    wood([p,mid,top],[.023,.016,.006]);
    for(let j=-2;j<=2;j++){
      const b=a+j*.85, start=Math.abs(j)===2?mid:top;
      const node=tip(start,b,.078+R()*.078,.036+R()*.087);
      wood([start,tip(start,b-.3,.053,.032),node],[.008,.005,.001],4);
      const green=lakeTint([.208,.41,.117],.61+R()*.58);
      for(let k=-1;k<=2;k++){
        const dir=b+(k-.5)*1.23;
        lakeBough(node,tip(node,dir,.101+R()*.079,R()*.147-.051),h*(.12+R()*.087),dir,R()*1.5-.75,4+(R()<.5?0:1),green);
      }
    }
  }
}

function lakeCedar(f,x,y,z,h,near) {
  const R=mulberry(Math.round(x*961+z*317)),phase=R()*TAU;
  const green=lakeTint([.106,.321,.253],.68+R()*.61);
  const width=h*(.132+.094*R());
  const lean=h*(near?.048:.098)*R();
  const at=t=>lakeTip([x,y,z],phase,lean*t*t,h*t);
  const bark=[.091,.053,.039];
  if(!near){
    // Paired, uneven, folded profiles stay world-locked in reflections.
    const top=.91+.15*Math.sin(x*.24+z*.16)+.18*R();
    f.tube([at(-.16),at(.67*top)],[.017*h,.005*h],bark,0,12,4,false);
    for(let j=0;j<2;j++)lakeBough(at(-.035),at(top-j*.046),width*(2.56+.61*R()),phase+j*1.53,0,6+(R()<.5?0:1),green);
    return;
  }
  WORLD.circles.push({x,z,r:.021*h,h:h*.72,surface:'wood'});
  f.tube([at(-.043),at(.04),at(.41),at(.76),at(1)],[.032,.021,.015,.009,.001].map(r=>r*h),bark,0,12,8,false);
  const skirt=.29+.185*R();
  for(let i=0;i<39;i++){
    const t=(i+R())/39,level=lerp(skirt,.988,t);
    const a=phase+i*2.4+R()*.42, p=at(level);
    const reach=width*(.68+.59*R())*(1-t**1.4);
    const knee=lakeTip(p,a,reach*.52,-reach*.225);
    const end=lakeTip(knee,a+.14,reach*.48,reach*.062);
    if(i<25)f.tube([p,knee,end],[.004*h,.002*h,.005],bark,0,12,3,false);
    const col=lakeTint(green,.72+.48*R());
    for(let j=-1;j<=1;j++){
      const dir=a+j*.66, start=j?knee:p;
      const len=reach*(j?.59:1.11);
      lakeBough(start,lakeTip(start,dir,len,h*(.009+.029*t)-len*(j?.45:.21)),.16+len*.91,dir,j*.69+R()*.63-.31,2+(R()<.5?0:1),col);
    }
  }
  for(let j=0;j<4;j++)lakeBough(at(.83),lakeTip(at(1.029-j*.028),phase+j*2.4,(.009+j*.009)*h,0),.058*h,phase+j*2.4,0,2+j%2,green);
}

// The simulation keeps its simple hit volumes. After a close hit, find the
// visible face along the same ray. Store short, spatially coherent runs of
// existing triangles so even a scatter shot needs no mesh copies or GPU reads.
const SURFACE_RUN=3*32;
const CONTACTS={cells:new Map(),marks:[],mesh:null,limit:240,seed:0,blocks:0};
function indexContacts(){
  if(WORLD.labGround)return;
  const cells=CONTACTS.cells,indexed=new Map();
  function groupsFor(mesh,id,pose){
    // Furniture, kiosks and the vehicle fleet reuse a single set of local
    // bounds for every placement, just as they share the render buffers.
    const key=mesh.id+':'+id;
    if(indexed.has(key))return indexed.get(key);
    const g=mesh.geometry,p=g.attributes.position?.array,i=g.index?.array;
    if(!p||!i||g.attributes.position.itemSize!==3)return;
    const range=pose&&mesh.isBatchedMesh?mesh.getGeometryRangeAt(id):{indexStart:0,indexCount:i.length};
    const start=range.indexStart,end=start+range.indexCount;
    const blocks=new Float32Array(6*Math.ceil(range.indexCount/SURFACE_RUN));
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(let j=start,k=0;j<end;j+=SURFACE_RUN,k+=6){
      let ax=Infinity,ay=Infinity,az=Infinity,bx=-Infinity,by=-Infinity,bz=-Infinity;
      for(let t=j,stop=Math.min(j+SURFACE_RUN,end);t<stop;t++){
        const l=i[t]*3,u=p[l],v=p[l+1],w=p[l+2];
        if(u<ax)ax=u;if(u>bx)bx=u;
        if(v<ay)ay=v;if(v>by)by=v;
        if(w<az)az=w;if(w>bz)bz=w;
      }
      blocks[k]=ax;blocks[k+1]=ay;blocks[k+2]=az;
      blocks[k+3]=bx;blocks[k+4]=by;blocks[k+5]=bz;
      if(ax<x0)x0=ax;if(bx>x1)x1=bx;
      if(az<z0)z0=az;if(bz>z1)z1=bz;
    }
    const result={p,i,blocks,start,end,x0,x1,z0,z1};
    indexed.set(key,result);CONTACTS.blocks+=blocks.length/6;
    return result;
  }
  function add(mesh,id,pose,kind){
    const source=groupsFor(mesh,id,pose);
    if(!source)return;
    const {p,i,blocks,start,end,x0,x1,z0,z1}=source;
    const yaw=pose?.yaw||0,c=Math.cos(yaw),s=Math.sin(yaw),scale=pose?.scale||1;
    const x=pose?.x||0,y=pose?.y||0,z=pose?.z||0;
    const cx=x+(c*(x0+x1)+s*(z0+z1))*scale*.5,cz=z+(c*(z0+z1)-s*(x0+x1))*scale*.5;
    const rx=(Math.abs(c)*(x1-x0)+Math.abs(s)*(z1-z0))*scale*.5+.45;
    const rz=(Math.abs(c)*(z1-z0)+Math.abs(s)*(x1-x0))*scale*.5+.45;
    const group={p,i,blocks,kind,c,s,scale,x,y,z,start,end,dial:pose?.dial};
    for(let k=Math.floor((cz-rz)/12);k<=Math.floor((cz+rz)/12);k++)
      for(let j=Math.floor((cx-rx)/12);j<=Math.floor((cx+rx)/12);j++){
        const key=k*65536+j;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(group);
      }
  }
  for(const m of WORLD_MESHES)if(/^(near|props|garden|suburbs|glass)-/.test(m.name))
    add(m,0,null,m.name.split('-')[0]);
  for(const p of COMMERCE.placements)if(COMMERCE.batch)add(COMMERCE.batch,p.recipe[0],p,'commerce');
  const wreck={id:'tank-wreck',geometry:MESH.tankWreck};
  for(const t of WORLD.tanks)add(wreck,0,t,'wreck');
  for(const [key,m] of STREET_ASSETS)if(m.batch)for(const p of m.spots)add(m.batch,m.ids[0],p,key);
}
const faceRay=new THREE.Ray(),facePoint=new THREE.Vector3(),faceN=new THREE.Vector3();
const faceTri=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
const verticalRay=[0,-1,0];
function contactSurface(x,y,z,dir,reach=.23){
  const groups=CONTACTS.cells.get(Math.floor(z/12)*65536+Math.floor(x/12));
  if(!groups)return null;
  let closest=2*reach+.0001,found=null;
  const [dx,dy,dz]=dir,[a,b,d]=faceTri;
  for(const g of groups){
    if(g.dial!=null&&WORLD.tanks[g.dial].alive===(g.kind==='wreck'))continue;
    const {p,i,c,s,scale,blocks:t}=g;
    const u=((x-g.x)*c-(z-g.z)*s)/scale,v=(y-g.y)/scale,w=((z-g.z)*c+(x-g.x)*s)/scale;
    const r=reach/scale;
    const rx=Math.abs(dx*c-dz*s)*r+.0001,ry=Math.abs(dy)*r+.0001,rz=Math.abs(dz*c+dx*s)*r+.0001;
    faceRay.direction.set(dx*c-dz*s,dy,dz*c+dx*s);
    faceRay.origin.set(u,v,w).addScaledVector(faceRay.direction,-r);
    for(let k=0,j=g.start;k<t.length;k+=6,j+=SURFACE_RUN){
      if(u<t[k]-rx||u>t[k+3]+rx||w<t[k+2]-rz||w>t[k+5]+rz||v<t[k+1]-ry||v>t[k+4]+ry)continue;
      for(let l=j,stop=Math.min(j+SURFACE_RUN,g.end);l<stop;l+=3){
        a.fromArray(p,i[l]*3);b.fromArray(p,i[l+1]*3);d.fromArray(p,i[l+2]*3);
        if(!faceRay.intersectTriangle(a,b,d,false,facePoint))continue;
        const dist=facePoint.distanceTo(faceRay.origin)*scale;
        if(dist>=closest)continue;
        THREE.Triangle.getNormal(a,b,d,faceN);
        const dot=faceN.dot(faceRay.direction);
        if(Math.abs(dot)<.055)continue;
        if(dot>0)faceN.negate();
        closest=dist;
        const h=dist-reach;
        found={x:x+h*dx,y:y+h*dy,z:z+h*dz,nx:faceN.x*c+faceN.z*s,ny:faceN.y,nz:faceN.z*c-faceN.x*s,kind:g.kind,dial:g.dial};
      }
    }
  }
  return found;
}

// Local relief maps in linear data. Red attenuates the surface underneath,
// green catches light on the raised lip, blue describes the exposed material.
// Tiles 0/1 are the 12 pairs of angled boot lugs and a worn trainer sole.
// The lower band holds chipped masonry, steel, glass and split timber.
function imprintAtlas(){
  const S=192,W=S*4,H=S*2;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d'),rnd=mulberry(14051);
  ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
  const shape=(q,col)=>{
    ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(...q[0]);
    for(let i=1;i<q.length;i++)ctx.lineTo(...q[i]);
    ctx.closePath();ctx.fill();
  };
  function disc(r,rough,shade,dy=0){
    const points=[];
    for(let n=0;n<24;n++){
      const t=TAU*n/24,k=r*(1+rough*(rnd()-.5));
      points.push([Math.cos(t)*k,Math.sin(t)*k+dy]);
    }
    shape(points,shade);
  }
  function cracks(count,radius,strength,stretch){
    for(let n=0;n<count;n++){
      const a=(n+rnd())*TAU/count,len=radius*(.36+.61*rnd());
      let x=0,y=0;
      for(let j=1;j<=8;j++){
        const k=a+(rnd()-.5)*.48,u=x+Math.sin(k)*len/8*stretch,v=y+Math.cos(k)*len/8;
        const w=strength*(1-j*.082);
        for(const [off,col] of [[w*.74,'#2fc1cd'],[0,'#d10000']]){
          ctx.strokeStyle=col;ctx.lineWidth=w;
          ctx.beginPath();ctx.moveTo(x+off,y);ctx.lineTo(u+off,v);ctx.stroke();
        }
        x=u;y=v;
        if(j>3&&rnd()<.22){
          ctx.lineWidth=.78;ctx.strokeStyle='#859fb4';
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.sin(k+.51)*9*stretch,y+Math.cos(k+.51)*9);ctx.stroke();
        }
      }
    }
  }
  for(let tile=0;tile<8;tile++){
    ctx.save();ctx.translate((tile%4+.5)*S,(Math.floor(tile/4)+.5)*S);
    if(tile<4){
      ctx.scale(192/164,192/358);
      // A broad, compressed outline under the hard lugs gives way to
      // broken, partial pads when water transfers onto a dry floor.
      const ink=tile>=2;
      ctx.beginPath();
      ctx.moveTo(-54,-92);ctx.bezierCurveTo(-54,-173,49,-167,55,-93);
      ctx.bezierCurveTo(63,7,44,15,49,95);
      ctx.bezierCurveTo(51,168,-44,168,-49,102);
      ctx.bezierCurveTo(-54,46,-31,15,-49,-31);ctx.closePath();
      ctx.lineWidth=6;ctx.strokeStyle=ink?'#130000':'#3692a4';ctx.stroke();
      ctx.fillStyle=ink?'#0d0000':'#580000';ctx.fill();ctx.clip();
      if(tile%2===0){
        for(let j=0;j<12;j++)for(const s of [-1,1]){
          ctx.save();ctx.translate(s*27,-124+j*22.5);ctx.rotate(-s*.27);
          ctx.fillStyle='#ac4741';ctx.fillRect(-20,-9,40,17);
          ctx.fillStyle=j===6||j===7?'#970000':'#e70000';ctx.fillRect(-19,-6,38,14);
          ctx.fillStyle='#872000';ctx.fillRect(-13+s*3,-6,2,9);
          ctx.restore();
          ctx.fillStyle=ink?'#770000':'#a12516';
          ctx.fillRect(s<0?-59:47,-129+j*22.5,12,j%2?10:14);
        }
      }else{
        for(let j=0;j<19;j++){
          const y=j*15-135;
          if(j===11||j===12)continue;
          for(const sign of [-1,1]){
            const a=sign*(21+Math.sin(j*.63)*6);
            shape([[2*sign,y],[a,y-5],[54*sign,y+2],[54*sign,y+12],[a,y+4],[2*sign,y+9]],'#df0000');
          }
        }
      }
      for(let n=0;n<232;n++){
        const x=rnd()*114-57,y=rnd()*310-150;
        ctx.fillStyle=rnd()<.62?'#510804':'#403533';
        ctx.fillRect(x,y,rnd()*3,rnd()*3);
      }
      if(ink){
        // Gaps in the film, drier across the arch.
        for(let k=0;k<360;k++){
          ctx.fillStyle=k%3?'#130000':'#510000';
          ctx.fillRect(rnd()*120-60,rnd()*300-150,rnd()*4+1,rnd()*7+1);
        }
      }
    }else{
      const glass=tile===6,wood=tile===7,steel=tile===5;
      if(wood)ctx.scale(1,1.17);
      cracks(glass?19:wood?14:steel?5:10,glass?88:wood?72:steel?28:69,glass?1.48:2.37,wood?.23:1);
      for(let n=0;n<(steel?24:67);n++){
        const a=rnd()*TAU,r=(steel?16:25)+rnd()**2*(steel?31:51);
        ctx.save();ctx.translate(Math.cos(a)*r*(wood?.37:1),Math.sin(a)*r);
        disc(.4+3*rnd()**3,.71,n%3?'#b34234':'#598431');ctx.restore();
      }
      if(wood)ctx.scale(.59,1);
      const size=glass?11:steel?17:23;
      disc(size*1.29,.49,glass?'#aaffff':'#878c78',1);
      disc(size,.47,wood?'#c64b2e':'#aa4638',-2);disc(size*.76,.18,'#e10404');
      disc(size*.47,.25,'#fc0000');
    }
    ctx.restore();
  }
  const pixels=ctx.getImageData(0,0,W,H).data;
  for(let i=0;i<pixels.length;i+=4){
    const v=.61+rnd()*.39;
    pixels[i]*=v;pixels[i+1]*=v;pixels[i+2]*=v;
  }
  ctx.putImageData(new ImageData(pixels,W,H),0,0);
  const map=new THREE.CanvasTexture(cv);map.anisotropy=4;
  return map;
}
function buildImprints(){
  const cap=CONTACTS.limit+WORLD.tanks.length,g=PLANE.clone(),map=imprintAtlas();
  g.setAttribute('iPrint',new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(THREE.DynamicDrawUsage));
  const mat=basicGPU({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    blendEquation:THREE.AddEquation,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  mat.outputNode=Fn(()=>{
    const info=attribute('iPrint','vec4');
    const loc=vec2(mix(uv().x,uv().x.oneMinus(),stepT(0,info.w)),uv().y);
    const printWidth=max(fwidth(loc).x,fwidth(loc).y);
    const at=loc.mul(.976).add(.012).add(info.xy).div(vec2(4,2));
    const masks=texture(map,at).rgb.toVar();
    const d=length(positionWorld.sub(cameraPosition));
    const fade=info.z.mul(smoothstep(10,22,d).oneMinus()).toVar();
    If(info.y.lessThan(-.5).and(info.y.greaterThan(-1.5)),()=>{
      // Scorch consumes reflected light instead of laying an opaque
      // disc over the road. Char follows the hot gases out of the pad.
      const p=loc.sub(.5).mul(2),r=length(p).toVar(),u=positionWorld.xz;
      const n=vn(u.mul(.86)).mul(.57).add(vn(u.mul(4.5)).mul(.27))
        .add(vn(u.mul(27)).mul(.16));
      const flow=vn(p.div(max(.03,r)).mul(11)).mul(.21);
      const radial=r.add(n.sub(.5).mul(.428)).add(flow);
      const soot=smoothstep(.34,.937,radial).oneMinus().mul(smoothstep(.16,.44,r))
        .mul(n.mul(-.416).add(1.03));
      masks.assign(vec3(soot,0,0));
      fade.assign(smoothstep(27,41,d).oneMinus().mul(info.z));
    });
    const sky=PRU.ambHi.mul(.43).add(PRU.ambLo.mul(.36)).add(vec3(.008));
    const light=sky.add(PRU.day.mul(.18)).mul(abs(info.w));
    const lit=light.mul(masks.g.mul(.58).add(masks.b.mul(.22)));
    const out=vec4(lit.mul(fade),masks.r.mul(fade)).toVar();
    If(info.y.lessThan(-1.5),()=>{
      // Store the age in the fourth channel of the decal attributes.
      // Vertical hits have a longer apron beneath the centre of impact.
      const age=info.w;
      const p=loc.sub(.5).mul(2).toVar();
      If(info.x.greaterThan(.5),()=>p.y.assign(p.y.mul(1.72).sub(.686)));
      const q=p.add(fract(info.x).mul(27)).toVar();
      const pores=vn(q.mul(38)).toVar();
      const n=vn(q.mul(5)).mul(.54).add(vn(q.mul(13)).mul(.32)).add(pores.mul(.14)).toVar();
      const r=length(p),edge=r.add(n.sub(.5).mul(.686));
      const patch=smoothstep(.36,.445,edge).oneMinus();
      const speck=smoothstep(.649,.72,n).mul(smoothstep(.64,.98,r).oneMinus());
      const wet=max(patch,speck).toVar();
      If(info.x.greaterThan(.5),()=>{
        const along=p.y.negate();
        const lane=p.x.add(n.sub(.5).mul(.093)).mul(6).add(info.x.sub(1).mul(.77));
        const cell=floor(lane);
        const flow=h21(vec2(cell.mul(3.721),info.x.mul(13.7))).toVar();
        const travel=flow.mul(1.63).add(.31);
        const end=travel.mul(smoothstep(.018,flow.mul(.679).add(1.47),age)).add(.183);
        const bead=smoothstep(.016,.071,abs(end.sub(along))).oneMinus();
        const radius=bead.mul(.115).add(flow.mul(.059)).add(.027);
        const trail=smoothstep(radius,radius.add(.086),abs(fract(lane).sub(.357).sub(flow.mul(.329)))).oneMinus();
        wet.assign(max(wet,trail.mul(smoothstep(end,end.add(.036),along).oneMinus())
            .mul(stepT(.124,along)).mul(stepT(abs(cell.add(.5)),1.55))));
      });
      // Bubbles grow under the skin, catch a pin of light and pop.
      // Fade the pores before they get smaller than a screen pixel.
      const bloom=vec2(q.x.mul(24).sub(q.y.mul(10)),q.y.mul(24).add(q.x.mul(10))).add(n.mul(1.16)).toVar();
      const id=floor(bloom);
      const seed=h21(id).toVar(),phase=fract(age.mul(seed.mul(.413).add(.568)).add(seed.mul(6.6)));
      const uv=fract(bloom).sub(.5).add(vec2(h21(id.add(3)),h21(id.add(7))).sub(.5).mul(.429));
      const at=uv.div(phase.mul(seed).mul(.269).add(.081)).toVar(),R=length(at);
      const focus=smoothstep(.0019,.0102,printWidth).oneMinus();
      const live=smoothstep(.013,.27,phase).mul(smoothstep(.96,1,phase).oneMinus()).mul(focus);
      const bubble=smoothstep(.81,1.1,R).oneMinus().mul(live);
      const pearl=smoothstep(.095,.44,length(at.sub(vec2(-.32,.51)))).oneMinus().mul(live);
      const lip=smoothstep(.63,.95,R).mul(smoothstep(.95,1.24,R).oneMinus()).mul(live);
      const film=n.add(pores.sub(.5).mul(.426)).toVar();
      const edgeLight=smoothstep(.292,.399,edge).mul(film.mul(.527).add(.29));
      const body=film.mul(.37).add(.028).add(edgeLight).add(lip.mul(1.07))
        .mul(bubble.mul(.54).oneMinus()).mul(smoothstep(0,5,age).mul(.81).oneMinus());
      const glint=smoothstep(.751,.88,film).mul(.171).mul(focus).add(pearl.mul(.86));
      const tint=vec3(.164,.301,.019).mul(body).add(vec3(.56,.72,.48).mul(glint));
      wet.mulAssign(fade);
      out.assign(vec4(tint.mul(wet),wet.mul(film.mul(.36).add(.426))));
    });
    return out;
  })();
  const mesh=CONTACTS.mesh=new THREE.InstancedMesh(g,mat,cap);
  mesh.name='foot-and-impact-marks';mesh.renderOrder=5;mesh.count=0;
  mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.visible=false;scene.add(mesh);
}

function resetImprints(){
  CONTACTS.marks.length=CONTACTS.seed=0;
  PLAYER.lastSoak=-10;PLAYER.stepSide=0;
  for(const r of stepRings)r.origin.value.set(0,0,-10,0);
}
function imprint(hit,w,h,angle,tile,side,light,opacity,life){
  const {x,y,z,nx,ny,nz}=hit;
  const basis=new THREE.Vector3(nx,ny,nz);
  const rot=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),basis);
  rot.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),angle));
  const m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z).addScaledVector(basis,.002),
    rot,new THREE.Vector3(w,h,1));
  const marks=CONTACTS.marks;
  if(marks.length>=CONTACTS.limit)marks.shift();
  marks.push({m:m.elements,x,y,z,tile,side,light,opacity,dial:hit.dial,start:GAME.time,life});
}
function placeTread(x,y,z,yaw,body,side,inside){
  if(body&&(body.crawl||body.lame||SETTINGS.quality===1))return;
  const actor=body||PLAYER,now=GAME.time;
  const wet=THEME.rain>.2&&!THEME.pr&&WX.wet>.52&&!inside;
  const snow=!inside&&WX.cover>.105;
  if(wet||snow)actor.lastSoak=now;
  const carried=clamp(1-(now-(actor.lastSoak??-10))/2.6,0,1);
  if(!snow&&!wet&&carried<=0)return;
  const at=contactSurface(x,y,z,verticalRay,.068);
  if(!at||at.ny<.96)return;
  const scale=body?clamp(body.scale,.8,1.45):1;
  const dry=inside||(!snow&&!wet);
  const alpha=snow?Math.min(.731,.775*WX.cover):dry?.47*carried:.269*WX.wet;
  imprint(at,.164*scale,.358*scale,yaw,(body?1:0)+(snow?0:2),side,snow?.622:.032,alpha,snow?39:dry?11:3.6);
}
function stepFromBoot(){
  const P=PLAYER;
  if(!P.stepSide)return;
  const f=ARCHER.feet[P.stepSide>0?1:0];
  const x=f.sole[0]-.066*Math.sin(f.yaw),z=f.sole[2]-.066*Math.cos(f.yaw);
  if(Math.abs(f.surface-P.y)<.27)wetStep(x,f.surface,z,f.yaw,null,f.side);
  P.stepSide=0;
}
function impactSite(x,y,z,dir,material,body){
  if(body?.fountain&&material==='water')return {kind:'water',x,y:.992,z,nx:0,ny:1,nz:0};
  if(material==='water'||material==='ice'||(x-PLAYER.x)**2+(z-PLAYER.z)**2>48**2)return null;
  const hit=(body?.laminate&&panelContact(body,x,y,z,dir))||
    contactSurface(x,y,z,dir,y<=.021?.112:.275);
  if(!hit)return null;
  const v=++CONTACTS.seed;
  const glass=hit.kind==='glass',wood=material==='wood',metal=material==='metal';
  const tile=glass?6:wood?7:metal?5:4;
  let size=(glass?.328:wood?.154:metal?.104:.139)*(.93+.17*Math.sin(v*39));
  if(hit.edge)size=Math.min(size,hit.edge*1.77);
  const yaw=wood?.13*Math.sin(v*44):v*2.4;
  imprint(hit,size,size,yaw,tile,v%2===0?-1:1,glass?1.47:metal?.91:.65,.958,78);
  return hit;
}
function syncImprints(){
  const {marks,mesh}=CONTACTS;
  if(!mesh)return;
  let count=0;
  const info=mesh.geometry.attributes.iPrint;
  for(const t of WORLD.tanks)if(!t.alive&&(t.x-PLAYER.x)**2+(t.z-PLAYER.z)**2<46**2){
    t.soot??=M4.trs(M4.create(),t.x,.027,t.z,-Math.PI*.5,t.yaw,0,11.71,10.87,1);
    mesh.instanceMatrix.array.set(t.soot,count*16);
    info.setXYZW(count++,0,-1,.94,0);
  }
  for(let j=marks.length-1;j>=0;j--){
    const q=marks[j],t=GAME.time-q.start;
    if(t>q.life||t<0||q.tile<2&&WX.cover<.041){marks.splice(j,1);continue}
    if((q.x-PLAYER.x)**2+(q.z-PLAYER.z)**2>22**2)continue;
    const depth=q.tile<2?Math.min(1,WX.cover*3.2):1;
    const fade=q.tile<4?1-smooth(t/q.life):Math.min(1,(q.life-t)*.22);
    mesh.instanceMatrix.array.set(q.m,count*16);
    // Canvas y=0 is v=1. The toe of the print faces local -Z.
    info.setXYZW(count++,q.tile%4+(q.tile>=12?.192+.18*Math.sin(q.start*148):0),1-Math.floor(q.tile/4),q.opacity*fade*depth,q.tile>=12?t+.0001:q.side*q.light);
  }
  if(!count&&R3.warming){mesh.instanceMatrix.array.fill(0,0,16);info.setXYZW(0,0,0,0,0);count=1}
  mesh.count=count;mesh.visible=count>0;
  if(count){upRange(info,count*4);upRange(mesh.instanceMatrix,count*16)}
}

// Room coordinates are attached to the five inward-facing shell surfaces.
// Charts share array layers with the existing world data, so sampling them
// doesn't cost another sampler or increase the geometry's vertex stride.
const ROOM_LIGHT={
  version:1,baked:'94e579f',width:836,height:1119,layers:3,plots:[],state:'idle',
  ready:uniform(0),ambient:uniform(new THREE.Vector4()),layout:'',faces:0,
};
function registerRoom(L,type){
  const m=L.M(0,0,0),x=m[12],z=m[14],yaw=Math.atan2(m[8],m[10]);
  const R=ROOM_LIGHT,w=L.W,d=L.D,h=L.RH,i=R.plots.length;
  const room={type,x,z,yaw,w,d,h,surfaces:[]};
  STREET_DETAIL.plots.push(room);
  if(i>=12*R.layers)return null;
  R.plots.push(room);
  const dx=i%3*278,dy=(Math.floor(i/3)%4)*279;
  const add=(at,u,v,n,a,b,width,height)=>{
    const rot=([x,y,z])=>[x*m[0]+z*m[8],y,x*m[2]+z*m[10]];
    const c=rot(at); c[0]+=x;c[2]+=z;
    room.surfaces.push({o:c,u:rot(u),v:rot(v),n:rot(n),a:dx+a,b:dy+b,width,height,layer:Math.floor(i/12)});
  };
  add([-w/2,.06,0],[w,0,0],[0,0,d],[0,1,0],3,3,219,147);
  add([-w/2,h-.1,0],[w,0,0],[0,0,d],[0,-1,0],145,220,128,55);
  add([-w/2,0,d-.06],[w,0,0],[0,h,0],[0,0,-1],3,220,136,55);
  for(const s of [-1,1])
    add([s*(w/2-.06),0,0],[0,0,d],[0,h,0],[-s,0,0],s<0?3:141,156,132,58);
  return room;
}
function markRoomPlane(g,q){
  if(!g||!q)return;
  const t=g.v,along=(i,V)=>((t[i]-q.o[0])*V[0]+(t[i+1]-q.o[1])*V[1]+(t[i+2]-q.o[2])*V[2])/
    (V[0]**2+V[1]**2+V[2]**2);
  let count=0;
  for(let i=t.length-24*11;i<t.length;i+=11){
    if(t[i+3]*q.n[0]+t[i+4]*q.n[1]+t[i+5]*q.n[2]<.99)continue;
    // Shell faces never emit and always have integral material IDs. Reserve
    // negative emission for U plus layer. The fractional material holds V.
    t[i+9]=-4-q.layer-(q.a+.5+clamp(along(i,q.u),0,1)*(q.width-1))/ROOM_LIGHT.width;
    t[i+10]+=(q.b+.5+clamp(along(i,q.v),0,1)*(q.height-1))/ROOM_LIGHT.height*.25;
    count++;
  }
  if(count===4)ROOM_LIGHT.faces++;
}
function roomLayout(){
  let hash=2166136261;
  const key=JSON.stringify([ROOM_LIGHT.version,ROOM_LIGHT.plots],(k,v)=>typeof v==='number'?Math.round(v*1e4)/1e4:v);
  for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619);
  return (hash>>>0).toString(16);
}
// Six overlapping tiles cover the city and suburbs. The original,
// higher-resolution garden bake takes over south of the bridge.
const STREET_LIGHT={
  baked:'dd7e0b79ce-512',width:836,height:1119,layers:6,state:'idle',ready:uniform(0),
};
async function loadLightingLayers(tex,S,base,folder){
  const images=[];
  S.state='loading';
  try{
    await Promise.all(Array.from({length:S.layers},async(_,i)=>{
      const im=new Image();
      im.src='baked/'+folder+'/'+S.baked+(S.single?'':'-'+i)+'.webp';
      await im.decode();
      if(im.width!==S.width||im.height!==S.height)throw Error('Unexpected lightmap size');
      images[i]=im;
    }));
    const c=document.createElement('canvas');c.width=S.width;c.height=S.height;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    for(const [i,im] of images.entries()){
      ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(im,0,0);
      tex.image.data.set(ctx.getImageData(0,0,c.width,c.height).data,(i+base)*c.width*c.height*4);
    }
    if(S===PUBLIC_LIGHT)writeFixtureReflections(tex,base);
    tex.needsUpdate=true;
    S.ready.value=1;S.state='ready';
  }catch(e){
    S.state='unavailable';
    console.warn('Baked lighting unavailable for '+folder+'. Using dynamic lights.',e);
  }
}
async function roomLighting(tex){
  const S=ROOM_LIGHT;
  if(!S.plots.length)return;
  S.layout=roomLayout();
  if(S.layout!==S.baked||!S.baked||tex.image.width!==S.width||tex.image.height!==S.height||S.faces!==S.plots.length*5){
    S.state='unavailable';return;
  }
  return loadLightingLayers(tex,S,2,'shops');
}
function streetLighting(tex){
  if(!ROOM_LIGHT.plots.length)return;
  if(tex.image.width!==STREET_LIGHT.width||tex.image.height!==STREET_LIGHT.height){
    STREET_LIGHT.state='unavailable';return;
  }
  return loadLightingLayers(tex,STREET_LIGHT,2+ROOM_LIGHT.layers,'streets');
}
// Four vertical samples in a single layer of the street texture. The first
// angular moment points to open sky. This places the light on the side of a
// moving face or hand that actually faces the alley mouth or shop window.
const SKY_VOLUME={
  baked:'volume-dd7e0b79ce-512',width:836,height:1119,layers:1,single:true,
  state:'idle',ready:uniform(0),layer:uniform(0)
};
async function loadSkyVolume(tex,layer){
  const S=SKY_VOLUME;
  if(!ROOM_LIGHT.plots.length||tex.image.width!==S.width||tex.image.height!==S.height)return;
  S.layer.value=layer;
  await loadLightingLayers(tex,S,layer,'streets');
  if(S.state!=='ready')return;
  // Keep only the sky probe at eye height after uploading the charts.
  // Reuse the scene measurement for the transition through open arcades
  // where the room test alone cannot distinguish shade from open road.
  const data=tex.image.data,sky=S.sky=new Uint8Array(418*559);
  for(let z=0,n=0;z<559;z++){
    let k=((layer*1119+z)*836+418)*4+2;
    for(let i=0;i<418;i++,k+=4)sky[n++]=data[k];
  }
}
function skyShelter(x,y,z){
  const s=SKY_VOLUME.sky;
  if(!s||SKY_VOLUME.ready.value<.5||y>6.7||z>164)return 0;
  const u=clamp(x+153.5,0,416.999),v=clamp((z+230.5)*4/3-.5,0,557.999);
  const i=u|0,j=v|0,k=i+418*j;
  const b=lerp(lerp(s[k],s[k+1],u-i),lerp(s[k+418],s[k+419],u-i),v-j);
  return smooth((126-b)/71)*smooth((164-z)/12)*smooth((6.7-y)/3.6);
}
function skyVolume(W,N,roomUV,body,held){
  const S=SKY_VOLUME,p=held?cameraPosition:W;
  const near=smoothstep(7.1,9.2,p.y).oneMinus().mul(smoothstep(152,164,p.z).oneMinus());
  const top=body||held?float(1):smoothstep(.13,.91,p.y);
  const weight=near.mul(top).mul(S.ready).toVar();
  If(weight.greaterThan(.001).and(roomUV.z.lessThan(1)),()=>{
    // Pull a wall sample off the facade. Never pull a sample through a
    // body as it turns. The four slices meet without bleeding at tile seams.
    const sampleAt=body||held?p.xz:p.xz.add(N.xz.mul(.415));
    const cell=clampT(sampleAt.add(vec2(154,230.5)).mul(vec2(1,4/3)),
      vec2(.5),vec2(417.5,558.5)).toVar();
    const height=smoothstep(.48,1.64,p.y).add(smoothstep(1.64,3.65,p.y)).add(smoothstep(3.65,6.68,p.y));
    const a=min(floor(height),2).toVar();
    const read=k=>{
      const tile=vec2(fract(k.mul(.5)).mul(836),floor(k.mul(.5)).mul(559));
      return TEXN.occ.sample(cell.add(tile).div(vec2(836,1119))).depth(int(S.layer)).level(0);
    };
    const v=mix(read(a),read(a.add(1)),height.sub(a)).toVar();
    const open=v.b.mul(v.b).mul(1/(.914*.914)).toVar();
    const sun=max(v.a.sub(.46),0);
    const reflected=sun.mul(sun).mul(1/(.539*.539*3.152));
    const angle=clampT(dot(v.rg.sub(.5),N.xz).mul(2.39).add(1),.34,1.9).toVar();
    const blend=weight.mul(held?.76:body?.853:.624);
    // Different suns use different directions. Only the locked afternoon
    // sun can contribute its traced first bounce. The open sky is shared.
    If(PRU.day.greaterThan(.5),()=>{
      const sky=mix(PRU.ambLo,PRU.ambHi,clampT(N.y.mul(.45).add(.585),0,1));
      const floor=body?1.51:held?1.29:.966;
      const diffuse=sky.mul(open.mul(body||held?3.66:2.93).add(floor));
      const masonry=vec3(3.3,2.5,1.65).mul(reflected.mul(2.54).add(.031));
      const radiance=diffuse.add(masonry).mul(angle).mul(NQP.occ.mul(.75).add(.25));
      NQP.gi.assign(mix(NQP.gi,radiance,blend));
    }).Else(()=>{
      // Scale only the hemisphere, preserving local lamps, fire and signs.
      const sky=clampT(open.mul(1.437).add(.672).mul(angle),.36,2.32);
      NQP.skyGain.assign(mix(1,sky,blend));
    });
  });
}
function outdoorBounce(W,N,inRoom,roomUV){
  const {gi,occ,base}=NQP;
  // Offset walls towards the air cell adjoining the material. At ground
  // level the unshifted hit follows the narrow shadow of a wheel or post.
  const p=W.xz.add(N.xz.mul(.31)).add(vec2(152,220)).mul(vec2(6,5.8));
  const stride=vec2(832,1115),grid=floor(p.div(stride)).toVar();
  const enabled=STREET_LIGHT.ready.greaterThan(.5).and(W.y.lessThan(8.72))
    .and(W.y.greaterThan(-.37)).and(roomUV.z.lessThan(1))
    .and(grid.x.greaterThanEqual(0)).and(grid.x.lessThan(3)).and(grid.y.greaterThanEqual(0)).and(grid.y.lessThan(2));
  If(enabled,()=>{
    const uv=p.sub(grid.mul(stride)).add(2).div(vec2(836,1119));
    const index=int(grid.x.add(grid.y.mul(3)).add(2+ROOM_LIGHT.layers));
    const F=TEXN.occ.sample(uv).depth(index).level(0).toVar();
    const open=F.g.mul(F.g),bounce=F.b.mul(F.b).mul(.25),vis=clampT(F.r,.037,1);
    const y=F.a.sub(.482).div(.823);
    const h=W.y.sub(y);
    const ground=smoothstep(.061,.404,abs(h)).oneMinus().mul(smoothstep(.31,.908,N.y));
    const border=smoothstep(153,162,W.z).oneMinus().mul(STREET_LIGHT.ready);
    const blend=smoothstep(1.003,8.712,W.y).oneMinus().mul(border);
    const contact=vis.oneMinus().mul(ground).mul(blend);
    // A sheltered footway can be lit by the wall across the street. Keep
    // this term separate from the contact of an object on that footway.
    const weight=blend.mul(mix(.28,.91,ground));
    occ.assign(mix(occ,open.mul(.652).add(.348).mul(vis.mul(.65).add(.35)),weight));
    base.mulAssign(contact.mul(-.623).add(1));
    If(PRU.day.greaterThan(.5),()=>{
      const normalSky=mix(PRU.ambLo,PRU.ambHi,N.y.mul(.5).add(.5));
      const sky=normalSky.mul(open.mul(2.97).add(1.083));
      const wall=vec3(3.3,2.5,1.65).mul(bounce.mul(1.75).add(.081));
      const fill=sky.add(wall).mul(contact.mul(-.742).add(1));
      // A high horizontal surface has its own horizon. Limit extrapolation
      // above pavement level to avoid projecting a kerb onto a roof.
      const rise=smoothstep(.22,2.77,W.y).mul(smoothstep(.2,.74,N.y));
      const energy=blend.mul(mix(.778,.973,ground)).mul(rise.mul(-.88).add(1));
      gi.assign(mix(gi,fill,energy.mul(inRoom.mul(-.49).add(1))));
    });
  });
}

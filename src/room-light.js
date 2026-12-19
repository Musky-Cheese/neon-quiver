// Room coordinates are attached to the five inward-facing shell surfaces.
// Charts share array layers with the existing world data, so sampling them
// doesn't cost another sampler or increase the geometry's vertex stride.
const ROOM_LIGHT={
  version:1,baked:'e62155ae',width:836,height:1119,layers:3,plots:[],state:'idle',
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
async function roomLighting(tex){
  const S=ROOM_LIGHT;
  if(!S.plots.length)return;
  S.layout=roomLayout();
  if(S.layout!==S.baked||!S.baked||tex.image.width!==S.width||tex.image.height!==S.height||S.faces!==S.plots.length*5){
    S.state='unavailable';return;
  }
  S.state='loading';
  const images=[];
  try{
    for(let i=0;i<S.layers;i++){
      const im=new Image();
      im.src='baked/shops/'+S.baked+'-'+i+'.webp';
      await im.decode();
      if(im.width!==S.width||im.height!==S.height)throw Error('Unexpected shop lightmap size');
      images.push(im);
    }
    const c=document.createElement('canvas');c.width=S.width;c.height=S.height;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    for(const [i,im] of images.entries()){
      ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(im,0,0);
      tex.image.data.set(ctx.getImageData(0,0,c.width,c.height).data,(i+2)*c.width*c.height*4);
    }
    tex.needsUpdate=true;
    S.ready.value=1;S.state='ready';
  }catch(e){
    S.state='unavailable';
    console.warn('Shop lightmaps unavailable. Using dynamic lights.',e);
  }
}

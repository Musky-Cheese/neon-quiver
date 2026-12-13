// Ground navigation, the player and the minimap share the lake outline.
// Keep deep water out of the solid index. Sight, rain and projectiles can
// cross the lake normally. A section of bank is never a grapple anchor.
function sakuraInside(line,x,z){
  let inside=false;
  for(let i=0,j=line.length-1;i<line.length;j=i++){
    const a=line[i],b=line[j];
    if((a[1]>z)!==(b[1]>z) && x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside;
  }
  return inside;
}
function sakuraCrosses(x,z,tx,tz){
  if((z<227&&tz<227)||!SAKURA_DEEP.length)return false;
  const u=tx-x,v=tz-z;
  for(let i=0,j=SAKURA_DEEP.length-1;i<SAKURA_DEEP.length;j=i++){
    const a=SAKURA_DEEP[j],b=SAKURA_DEEP[i],w=b[0]-a[0],h=b[1]-a[1];
    const den=u*h-v*w;
    if(Math.abs(den)<1e-7)continue;
    const f=((a[0]-x)*h-(a[1]-z)*w)/den;
    if(f<0||f>1)continue;
    const t=((a[0]-x)*v-(a[1]-z)*u)/den;
    if(t>=0&&t<=1)return true;
  }
  return false;
}
function sakuraLimit(o,rad){
  if(!SAKURA_DEEP.length)return;
  // Slide along the shoulders of the old garden instead of snapping
  // a walker on the south side of the trees back to the manor.
  if(Math.abs(o.x)>31 && o.z<226)o.z=226;
  o.x=clamp(o.x,-60,60);
  o.z=Math.min(o.z,315);
  if(o.z<229||o.z>309||Math.abs(o.x)>52)return;
  const x=o.x,z=o.z;
  if(!sakuraInside(SAKURA_DEEP,x,z))return;
  let rx=x,rz=z,best=Infinity;
  for(let i=0,j=SAKURA_DEEP.length-1;i<SAKURA_DEEP.length;j=i++){
    const a=SAKURA_DEEP[i],b=SAKURA_DEEP[j],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
    const px=a[0]+t*dx,pz=a[1]+t*dz,d=(px-x)**2+(pz-z)**2;
    if(d<best){rx=px;rz=pz;best=d;}
  }
  const e=Math.min(rad,.045)/Math.sqrt(best||1);
  o.x=rx+(rx-x)*e;o.z=rz+(rz-z)*e;
}
function blockSakuraDeep(B){
  if(!SAKURA_DEEP.length)return;
  for(let z=228;z<=311;z+=NAV.cell)for(let x=-54;x<=54;x+=NAV.cell){
    const k=navIdx(x,z),p=navCenter(k,[0,0]);
    if(sakuraInside(SAKURA_DEEP,p[0],p[1]))B[k]=1;
  }
}
function sakuraMap(ctx,s){
  if(!SAKURA_DEEP.length)return;
  ctx.save();
  ctx.scale(s,s);ctx.translate(-NAV.x0,-NAV.z0);
  ctx.lineJoin=ctx.lineCap='round';
  const path=(points,closed,color,width,fill)=>{
    ctx.beginPath();for(const p of points)ctx.lineTo(p[0],p[1]);
    if(closed)ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  };
  for(const p of [SAKURA_STREAM,SAKURA_POOL,SAKURA_SHORE])path(p,true,'#57909b',.55,'#22566a');
  path(SAKURA_DEEP,true,'#23445c',.45,'#102c46');
  path(SAKURA_TRAIL,true,'#9e8c75',1.18);
  for(const line of SAKURA_LINKS)path(line,false,'#9e8c75',1.18);
  ctx.fillStyle='#8f7f70';ctx.fillRect(3.2,296.5,13.6,9);
  ctx.fillStyle='#cd7452';ctx.fillRect(-1.83,155.6,3.66,5.8);
  ctx.fillStyle='#b0a592';
  for(let i=0;i<13;i++)ctx.fillRect(-3.6-i*1.3,191.6+(i%2?.35:-.35),.83,.8);
  ctx.restore();
}

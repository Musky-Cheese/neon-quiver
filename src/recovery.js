// Retrieval and navigation for the actual shafts still in the world.
// A token moves from flight to an infected to the floor. The quiver
// consumes it in exactly one place, including auto-return at level four.
function looseShaft(a){
  return !!(a.stuck&&a.tok&&!a.tok.done&&(!a.drop||a.drop.done));
}
function stowable(x,y,z,r,top) {
  const p=PLAYER,dx=x-p.x,dz=z-p.z,dy=y-p.y;
  if(dx*dx+dz*dz>r*r||dy< -1||dy>top)return false;
  const eye=p.y+p.eyeH-(p.sink||0);
  // A wall, storefront or elevated walkway can separate two objects
  // at identical map coordinates. Allow a few cm for point embedment.
  const range=Math.hypot(dx,y-eye,dz);
  return range<.3||rayWorld(p.x,eye,p.z,dx,y-eye,dz,range-.173)===null;
}
function trimShafts(active){
  let count=0;
  for(const p of PROJ)if(p.stuck)count++;
  if(count<=60)return -1;
  let k=PROJ.findIndex(p=>p.stuck&&p!==active&&(!p.tok||p.tok.done));
  if(k<0)k=PROJ.findIndex(p=>p.stuck&&p!==active);
  if(k>=0){
    if(PROJ[k].tok)PROJ[k].tok.proj=null;
    PROJ.splice(k,1);
  }
  return k;
}
// Preserve arrows when the body sinks away or the corpse limit is
// reached. Rest both ends on the same surface instead of suspending
// them over the edge of a kerb. Never create another recovery token.
function shedShafts(z){
  if(!z.toks?.length||!z.quiver)return;
  const base=z.floor??0;
  let n=0;
  for(const tok of z.toks){
    if(tok.done||tok.z!==z)continue;
    let x=z.x,y=base+.03,w=z.z,dx=0,dz=1;
    const angle=z.seed*5.41+(n++)*2.4;
    for(let i=0;i<7;i++){
      const r=.19*Math.min(2,n-1),a=angle+i*.842;
      dx=Math.sin(a);dz=Math.cos(a);
      const off=i%2?r:-r;
      x=z.x+dx*.39-dz*off;w=z.z+dz*.39+dx*off;
      const tailX=x-.78*dx,tailZ=w-.78*dz;
      const h=groundAt(x,w,base,.034);
      if(i<6&&(Math.abs(h-base)>.16||Math.abs(h-groundAt(tailX,tailZ,base,.034))>.059||
         rayWorld(tailX,h+.095,tailZ,dx,0,dz,.78)!==null))continue;
      const at=contactSurface(x,h+.05,w,verticalRay,.109);
      y=(at?.ny>.87?Math.max(at.y,h):h)+.022;
      break;
    }
    const arrow={x,y,z:w,type:AT.STD,dir:[dx,0,dz],stuck:true,stuckT:0,tok,
      drop:{spent:true,done:true}};
    tok.z=null;tok.proj=arrow;PROJ.push(arrow);
    trimShafts(arrow);
  }
  z.toks.length=0;z.quiver=0;
  for(let i=z.stuck.length-1;i>=0;i--)if(z.stuck[i].type===AT.STD)z.stuck.splice(i,1);
}
// Holding the full readout key also works while using the minimal HUD.
function showRecovery(){return PLAYER.ammo[0]<PLAYER.quiverMax&&
  (INPUT.keys.KeyM||PLAYER.ammo[0]<=Math.max(5,.23*PLAYER.quiverMax))}
function mapSpent(hx,map){
  if(!showRecovery())return;
  const mark=(x,y,z)=>{
    if(Math.abs(y-PLAYER.y)>2.65||Math.abs(x-PLAYER.x)>69||Math.abs(z-PLAYER.z)>69)return;
    const [u,v]=map(x,z);
    hx.moveTo(u-2,v-1.5);hx.lineTo(u+2,v-1.5);hx.moveTo(u,v-1.5);hx.lineTo(u,v+3);
  };
  hx.beginPath();
  for(const a of PROJ)if(looseShaft(a))mark(a.x,a.y,a.z);
  for(const z of ZOMBIES)if(z.dead&&z.quiver)mark(z.x,z.floor??0,z.z);
  hx.lineWidth=3.4;hx.strokeStyle='#071829';hx.stroke();
  hx.lineWidth=1.5;hx.strokeStyle='#cfecff';hx.stroke();
}
function drawSpentHint(hx,W,H){
  const p=PLAYER,eye=p.y+p.eyeH-(p.sink||0),low=showRecovery();
  if(BOW.state==='drawing'&&BOW.draw>.2&&!INPUT.keys.KeyM)return;
  let best=null,nearest=low?21**2:13**2;
  function consider(x,y,z,count){
    const dx=x-p.x,dz=z-p.z,d=dx*dx+dz*dz;
    if(d>=nearest||y<p.y-1||y>p.y+(p.recoverR>1.5?4:2.6))return;
    const at=toScreen(x,y+.12,z,W,H);
    if(!at||at[0]<32||at[0]>W-32||at[1]<70||at[1]>H-24||
       Math.hypot(at[0]-W*.5,at[1]-H*.5)<46)return;
    const dy=y+.1-eye;
    if(rayWorld(p.x,eye,p.z,dx,dy,dz,Math.hypot(dx,dy,dz)-.16)!==null)return;
    nearest=d;best={at,count};
  }
  for(const a of PROJ)if(looseShaft(a)&&(low||a.drop&&!a.drop.spent))consider(a.x,a.y,a.z,1);
  if(low)for(const z of ZOMBIES)if(z.dead&&z.quiver)consider(z.x,(z.floor??0)+.36,z.z,z.quiver);
  if(!best)return;
  const {at,count}=best;
  hx.save();
  hx.translate(at[0],at[1]);hx.strokeStyle='#101d27';hx.lineWidth=4;
  hx.beginPath();hx.moveTo(-5,-5);hx.lineTo(0,0);hx.lineTo(5,-5);hx.stroke();
  hx.lineWidth=1.5;hx.strokeStyle='#d5f6ff';hx.stroke();
  hx.font='600 10px "IBM Plex Mono", monospace';hx.fillStyle='#deefff';
  hx.textAlign='center';hx.textBaseline='middle';hx.shadowBlur=4;hx.shadowColor='#04050a';
  hx.fillText((count>1?count+' ARROWS':'ARROW')+'  '+Math.round(Math.sqrt(nearest))+' m',0,-14);
  hx.restore();
}

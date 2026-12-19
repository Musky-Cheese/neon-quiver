// A few loose forms left by the evacuation. Keep the pieces in two
// warmed batches. The creases and print turn with the paper in flight.
const WINDFALL={pieces:[],sim:0,carry:0,puff:0,last:-1,sample:0};
function looseMesh(leaf){
  const g=new Geo(),R=mulberry(826113),hull=[];
  const face=(a,b,c,d,ink,back=true)=>{
    const u=b.map((v,i)=>v-a[i]),v=d.map((q,i)=>q-a[i]);
    const n=norm3([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
    g.quad(null,a,b,c,d,n,ink);
    if(back)g.quad(null,d,c,b,a,n.map(x=>-x),ink.map(x=>x*.858));
  };
  if(leaf){
    // Lobed blade, split midrib, two-sided copper edges and a dry stem.
    const halves=[-1,1],outline=[.001,.65,.82,.69,1,.92,.67,.78,.51,.27,.013];
    const pt=(i,side,f=1)=>{
      const u=i/10,d=side*outline[i]*f;
      return [d*.043+u*u*.014,.002+.012*d*d+.008*u*u-.002*Math.sin(7*u),.082-u*.154];
    };
    for(let i=1;i<outline.length;i++){
      for(const s of halves){
        const a=pt(i-1,0),b=pt(i-1,s),c=pt(i,s),d=pt(i,0);
        const tint=.83+.32*R();
        if(s>0)face(a,b,c,d,[.353*tint,.137*tint,.033*tint]);
        else face(a,d,c,b,[.31*tint,.115*tint,.028*tint]);
        hull.push(a,b,c,d);
      }
    }
    const rib=outline.map((_,i)=>pt(i,0));rib.unshift([-.009,.005,.124]);
    const first=g.v.length;
    g.tube(rib,rib.map((_,i)=>.00165-.000097*i),[.512,.278,.066],0,0,4);
    for(let i=first;i<g.v.length;i+=11)hull.push(g.v.slice(i,i+3));
  }else{
    const profile=[[-.149,.022],[-.118,.007],[-.079,.003],[.028,.015],[.109,.002],[.139,.01]];
    const ink=[.053,.048,.04],fill=[.599,.505,.34],accent=[.378,.078,.033];
    const strip=(x0,x1,z0,z1,tint,print=false)=>{
      for(let i=1;i<profile.length;i++){
        const [u,v]=profile[i-1],[w,h]=profile[i];
        const z=Math.max(u,z0),e=Math.min(w,z1);
        if(e<=z)continue;
        const p=(x,t)=>[x,lerp(v,h,(t-u)/(w-u))+.024*x+(print?.00044:0),t];
        const a=p(x0,e),b=p(x1,e),c=p(x1,z),d=p(x0,z);
        face(a,b,c,d,tint,!print);
        if(!print)hull.push(a,b,c,d);
      }
    };
    strip(-.099,.099,-.149,.139,fill);
    strip(-.089,.089,-.133,-.096,accent,true);
    strip(-.086,-.055,-.088,-.079,ink,true);
    strip(-.045,.085,-.088,-.079,ink,true);
    strip(-.086,.086,.071,.079,accent,true);
    for(let j=0;j<2;j++)for(let i=0;i<11;i++){
      const x=-.086+.094*j,z=-.068+i*.012;
      strip(x,x+.037+R()*.041,z,z+.003,ink,true);
    }
    for(let j=0;j<18;j++){
      const x=.012+j*.004;
      strip(x,x+.001+R()*.002,.087,.126,ink,true);
    }
  }
  const mesh=g.build();
  mesh.userData.hull=new Float32Array(hull.flat());
  return mesh;
}
MESH.windLeaf=looseMesh(true);
MESH.windForm=looseMesh(false);

// The square is paved at +2 cm. The grate lip sits just above it. Test
// the occupied volume of each piece, even while it is still on the ground.
function looseClear(x,z,r){
  if(Math.abs(x)+r>39.9||Math.abs(z)+r>39.9||x*x+z*z<(4.23+r)**2)return false;
  const [boxes,circles]=worldCandidates(x-r,x+r,z-r,z+r);
  for(const b of boxes)if(b.y0<.57&&b.y1>.045&&x+r>b.x0&&x-r<b.x1&&z+r>b.z0&&z-r<b.z1)return false;
  for(const c of circles)if((c.y0||0)<.57&&c.h>.045&&(x-c.x)**2+(z-c.z)**2<(c.r+r)**2)return false;
  return true;
}
function looseHeight(x,z){
  for(const d of CIVIC_DRAINS)if(Math.abs(d[0]-x)<.865&&Math.abs(d[1]-z)<.375)return .0395;
  return .0215;
}
function seedWindfall(){
  const s=WINDFALL,R=mulberry(181965);
  s.pieces.length=0;
  if(WORLD.labGround)return;
  for(const [n,[x,z]] of [...CIVIC_DRAINS,[-3,14],[4,14],[-3,-14],[4,-14],
    [-16,32],[28,13],[-29,-28],[8,-35],[-15,-2],[12,-6]].entries()){
    const count=n<8?5+n%3:4;
    for(let i=0;i<count;i++){
      const leaf=i!==0&&(i!==2||n%3!==1),size=.696+R()*.471,r=size*(leaf?.128:.18);
      for(let attempt=0;attempt<15;attempt++){
        const span=R()*R()*1.799+.395,a=R()*TAU;
        const u=x+Math.cos(a)*span,v=z+Math.sin(a)*span;
        if(!looseClear(u,v,r)||s.pieces.some(p=>(p.x-u)**2+(p.z-v)**2<(p.r+r)**2))continue;
        const hue=R(),w=.617+.467*R();
        const col=leaf?[w*(.62+.46*hue),w*(1.447-.794*hue),w*(.43+.74*R())]:
          [w*(.87+.17*hue),w,w*(1.31-.47*hue)];
        const mesh=leaf?MESH.windLeaf:MESH.windForm;
        const yaw=TAU*R();
        s.pieces.push({u,v,x:u,z:v,a:yaw,yaw,leaf,size,r,mesh,col,seed:R()*TAU,
          m:M4.create(),tint:col.slice(),active:false});
        break;
      }
    }
  }
  resetWindfall();
}
function resetWindfall(){
  const s=WINDFALL;
  s.sim=s.carry=s.puff=s.sample=0;s.last=-1;
  for(const p of s.pieces){
    p.active=false;p.x=p.u;p.z=p.v;p.y=p.vx=p.vy=p.vz=p.pitch=p.roll=p.spin=0;
    p.yaw=p.a;p.next=1.7+p.seed*1.53;
  }
}
function stirWindfall(x,y,z,r,power,blast=false){
  const s=WINDFALL;
  if(Math.abs(x)>40+r||Math.abs(z)>40+r||y>r+1||!power)return 0;
  const wet=WX.wet,now=s.sim;
  let moved=0;
  for(const p of s.pieces){
    const dx=p.x-x,dz=p.z-z,d2=dx*dx+dz*dz+(p.y+.05-y)**2;
    if(d2>=r*r||(!blast&&p.active&&p.y>.065))continue;
    if(blast&&!pressureLine(x,y,z,p.x,p.y+.105,p.z))continue;
    const distance=Math.sqrt(d2),a=Math.atan2(dz,dx)+p.seed*.066-.224;
    const k=(1-distance/r)*power*(1-.31*wet)*(1-.669*WX.cover)*(p.leaf?1:.81);
    if(k<.13)continue;
    p.vx=clamp(p.vx*.35+Math.cos(a)*k,-6,6);
    p.vz=clamp(p.vz*.35+Math.sin(a)*k,-6,6);
    p.vy=Math.max(p.vy,Math.min(4.69,k*(.535+p.seed*.049)+.25));
    p.spin=(p.seed<Math.PI?-1:1)*Math.min(17,4.1+2.63*k);
    p.active=true;p.next=now+2.7+p.seed*1.12;moved++;
  }
  return moved;
}

// Each contact is independent of the random stream used for combat. Dry
// foliage is picked up by gusts. Waterlogged paper needs a larger shove.
function scuffWindfall(x,y,z,body){
  if(y>.24||Math.abs(x)>41||Math.abs(z)>41)return;
  const k=body?(body.crawl?.53:1):PLAYER.crouch>.36?.57:BOW.sprintAmt>.53?1.31:1;
  const n=stirWindfall(x,y,z,.71*k,2.93*k);
  const s=WINDFALL;
  if(!n||!AUD.ctx||s.sim-s.last<.27||(x-PLAYER.x)**2+(z-PLAYER.z)**2>30)return;
  const out=AUD.at({x,y:y+.09,z},1.4),gain=Math.min(n,3)*(.0084-.005*WX.wet)*k;
  AUD.burst('bandpass',2750,1140,1.82,.103,gain,out);
  AUD.burst('highpass',1488,3292,1.14,.127,gain*.76,out,AUD.now()+.056);
  s.last=s.sim;
}
function updateWindfall(dt){
  // Constrain the size of each integration step. A single large Euler
  // step at 30 Hz otherwise loses height and underestimates travel.
  if(!(dt>0))return;
  const s=WINDFALL,h=1/120;
  s.carry+=Math.min(dt,.1);
  while(s.carry+1e-10>=h){stepWindfall(s,h);s.carry-=h}
}
function stepWindfall(s,dt){
  s.sim+=dt;
  if(!s.pieces.length)return;
  // Probe a fraction of the resting population. Dormant pieces never
  // query the world index or move merely because the camera turned.
  const air=WX.flowX*WX.flowX+WX.flowZ*WX.flowZ;
  if(s.sim>=s.puff&&Math.abs(PLAYER.x)<59&&Math.abs(PLAYER.z)<59){
    s.puff=s.sim+.134;
    for(let j=0;j<5;j++){
      const p=s.pieces[s.sample++%s.pieces.length];
      if(p.active||s.sim<p.next||(p.x-PLAYER.x)**2+(p.z-PLAYER.z)**2>22*22)continue;
      const level=(.67+.33*Math.cos(s.sim*1.066+p.seed*4.23))*air;
      if(level<(.084+WX.wet*.397+WX.cover*.718)*(p.leaf?1:1.47))continue;
      if(shelteredAt(p.x,.192,p.z))continue;
      p.active=true;p.vx=WX.flowX*1.8;p.vz=WX.flowZ*1.8;
      p.vy=.89+Math.min(1.67,level*1.75);p.spin=5.63*Math.cos(p.seed);
      p.next=s.sim+3.78+p.seed*1.53;
      break;
    }
  }
  const grip=7.18+10.17*WX.wet+4.86*WX.cover;
  for(const p of s.pieces){
    if(!p.active)continue;
    const flying=p.y>.001||p.vy>.04;
    const flutter=Math.sin(p.seed+p.spin+s.sim*12.41);
    const lift=flying?clamp(p.y*4+.24,0,1):0;
    const damping=1-Math.exp(-dt*(flying?2.153:grip));
    p.vx+=((WX.flowX*2.95-WX.flowZ*flutter)*lift-p.vx)*damping;
    p.vz+=((WX.flowZ*2.95+WX.flowX*flutter)*lift-p.vz)*damping;
    p.vy+=(-9.81+lift*(flutter*1.91+air*1.12-p.vy*1.46))*dt;
    const x=p.x+p.vx*dt,z=p.z+p.vz*dt;
    if(looseClear(x,z,p.r)){p.x=x;p.z=z}
    else{
      if(looseClear(x,p.z,p.r))p.x=x;else p.vx*=-.36;
      if(looseClear(p.x,z,p.r))p.z=z;else p.vz*=-.36;
    }
    p.y+=p.vy*dt;
    if(p.y<=0){
      p.y=0;p.vy=p.vy< -1.85?-p.vy*.133:0;
      const collision=flying?.78-.315*WX.wet:1;
      p.vx*=collision;p.vz*=collision;
    }
    p.spin*=Math.exp(-dt*(flying?.936:8.47));
    p.yaw+=p.spin*dt;
    const tilt=clamp(p.y*(p.leaf?12:7),0,1);
    p.pitch=tilt*Math.sin(p.yaw*1.145+s.sim*8.32)*.965;
    p.roll=tilt*flutter*.856;
    if(p.y===0&&!p.vy&&p.vx*p.vx+p.vz*p.vz<.00097&&Math.abs(p.spin)<.124){
      p.vx=p.vz=p.spin=0;p.active=false;
    }
  }
}
function drawWindfall(cam){
  if(Math.abs(cam[0])>65||Math.abs(cam[2])>65||cam[1]>25)return;
  const maxD=SETTINGS.quality===1?16:26;
  for(const p of WINDFALL.pieces){
    const d2=(cam[0]-p.x)**2+(cam[2]-p.z)**2;
    if(d2>maxD*maxD)continue;
    const size=p.size*(1-.86*WX.cover)*(1-smooth((d2/(maxD*maxD)-.68)/.32));
    if(size<.048)continue;
    const m=M4.trs(p.m,p.x,p.y,p.z,p.pitch,p.yaw,p.roll,size,size,size);
    // Support the lowest crease or the stem, not the object's centre.
    const hull=p.mesh.userData.hull;
    let bottom=Infinity;
    for(let i=0;i<hull.length;i+=3)
      bottom=Math.min(bottom,m[1]*hull[i]+m[5]*hull[i+1]+m[9]*hull[i+2]);
    m[13]+=looseHeight(p.x,p.z)-bottom;
    for(let i=0;i<3;i++)p.tint[i]=p.col[i]*(1-WX.wet*.351);
    drawItem(p.mesh,m,p.tint);
  }
}

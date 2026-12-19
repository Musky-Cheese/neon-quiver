// The brood grows through a ruptured utility collar. Four shared meshes
// keep its shell, breathing sacs and port shutters out of the CPU pose path.
const BROOD_PORTS=[.00,1.17,2.48,3.68,5.03].map((yaw,i)=>({
  yaw,s:Math.sin(yaw),c:Math.cos(yaw),y:[1.244,1.145,1.387,1.135,1.327][i]
}));
const BROOD_RADIUS=1.047, BROOD_OPEN=2.18;
function buildHive(){
  let g=new Geo();
  const form=(x,y,z,rx=0,ry=0,rz=0,w=1,h=1,d=1)=>M4.trs(M4.create(),x,y,z,rx,ry,rz,w,h,d);
  const save=name=>{
    const v=g.v;
    for(let i=0;i<v.length;i+=11){
      if(v[i+10]<57)continue;
      const x=v[i],y=v[i+1],z=v[i+2];
      const lobes=.5+.5*Math.sin(41*x+Math.sin(y*18)+z*29)*Math.sin(32*y+21*z);
      const m=clamp(.48+z*3.32,.04,1);
      if(name==='broodPort'){
        const core=(1-zEase(Math.hypot(x,y*.85),.084,.239))*(z>.067?1:.09);
        v[i+9]=v[i+9]>0?(.11+.77*core)*(.43+lobes*.56):0;
      }else if(name==='broodSac'){
        v[i+9]=v[i+9]>0?m*(.18+.54*lobes):0;
      }
      const root=name==='broodRoot';
      const depth=root?clamp((Math.hypot(x,z)-.54)*1.86,.34,1):m*.59+.4;
      const stain=root?clamp(.54+y*.99,.46,1):1;
      const ridge=clamp((v[i+4]+.58)*.78,0,1);
      const rough=v[i+10]===58;
      const relief=(.71+lobes*.39)*depth*stain*(rough?.66+ridge*.59:1);
      for(let k=6;k<=8;k++)v[i+k]*=relief;
    }
    MESH[name]=g.build();g=new Geo();
  };
  const R=mulberry(465825),jitter=()=>R()*2-1;
  const pitch=[.041,.016,.024],skin=[.223,.042,.064],scar=[.268,.101,.084],
    ivory=[.55,.341,.211],marrow=[.247,.084,.07],lip=[.41,.023,.104],
    rind=[.058,.024,.036],iron=[.068,.085,.088],rust=[.234,.101,.048],
    wet=57,shell=58,steel=49;
  const arc=(a,r,y,t=0)=>[Math.sin(a)*r+Math.cos(a)*t,y,Math.cos(a)*r-Math.sin(a)*t];
  // Cast iron seating, split flange and torn warning paint. Spurs of
  // mycelium thread through the fastener holes and follow the kerb.
  g.cyl(form(0,.077,0,0,0,0,2.34,.137,2.34),iron,0,steel,56);
  g.ring(form(0,.148,0),rust,0,steel,1.106,.056,54,7);
  for(let i=0;i<29;i++){
    const a=i*TAU/29;
    if([5,6,11,12,25].includes(i))continue;
    const high=i%9===4;
    const [x,y,z]=arc(a,1.132,.115+(high?.18:0));
    g.rbox(form(x,y,z,high?-.29:0,a,.039*jitter()),.221,high?.474:.153,.132,.021,
      i%4===0?[.425,.215,.047]:iron,0,steel,1);
    const m=arc(a,high?1.156:1.11,y+(high?.236:.093));
    g.cyl(form(...m,0,a,0,.058,.034,.058),iron,0,steel,6);
  }
  for(let i=0;i<29;i++){
    const a=(i+R()*.89)*TAU/29,h=.06+R()*.08,reach=1.51+R()*.84,tip=.24*jitter();
    const pts=[arc(a,.61,.399),arc(a,.992,.32),arc(a,1.222,.187,.06*jitter()),
      arc(a,1.32,.084,tip*.64),arc(a,reach*.924,.041,tip),arc(a,reach,.027,tip+.1*jitter()),
      arc(a,reach+.24,.015,tip+.16*jitter())];
    g.tube(pts,[h,1.13*h,.8*h,.7*h,.29*h,.023,.006],i%3?rind:marrow,0,wet,7);
    if(i%2===1){
      const branch=pts.slice(1,4).concat([arc(a+.19,reach-.31,.028,tip),arc(a+.27,reach-.21,.012,tip)]);
      g.tube(branch,[.061,.046,.032,.021,.002],i%5?scar:lip,i%5?0:3,wet);
    }
    // Ragged mantle, with loose scales embedded in the same broken
    // utility cover. Interrupt its outline at the exposed steel ribs.
    const height=.122+R()*.189,broken=i%9===4||i%7===2;
    const at=broken?.898:.988+.075*Math.sin(5*a+1.1);
    g.blob(form(...arc(a,at,.192),-.37,a,.278*Math.sin(3.42*i)),
      .21,height,broken?.255:.413,.216,i,i%4?pitch:rind,0,shell,13,9);
    if(broken)continue;
    for(let k=0;k<3;k++){
      const q=a+.061*(k-1),r=at+.213+.053*Math.cos(2.39*i+k);
      const x=arc(q-.055,at+.051,.264+height*.89);
      const y=arc(q,r,.214+height*.36);
      const z=arc(q+.044,r+.145,.083);
      g.tube([arc(q-.06,at-.065,.357),x,y,z,arc(q+.077,r+.254,.025)],
        [.006,.024,.036,.016,.002],k===1?marrow:rind,0,shell,6,true,
        [rind,scar,k===1?marrow:pitch,rind,iron]);
    }
  }
  // The sac is mottled in the vertex colours, with a denser specular
  // web on the raised seams. Lobe valleys frame the five active ports.
  g.blob(form(.013,1.035,-.015),1.009,1.059,.989,.092,5,skin,1.61,wet,44,27,1);
  for(let j=0;j<5;j++){
    const port=BROOD_PORTS[j],a=port.yaw+.604;
    g.blob(form(...arc(a,.856,.848),-.226,a,.08*jitter()),.333,.653,.316,.179,j+33,rind,.33,shell,15,12,1);
    const side=j%2?1:-1;
    for(let k=0;k<8;k++){
      const r=.581-k*.045,b=a-.171+.022*k;
      const p=arc(b,r,1.816+.084*jitter());
      g.blob(form(...p,side*.28,b,.18),.167,.242,.143,.1,37*k+j,k%3===0?lip:rind,2.55,wet,9,7,1);
    }
    for(let k=-2;k<=2;k++){
      const d=a+.086*k;
      const r=.054-.009*Math.abs(k);
      const p=[arc(d,1.173,.235),arc(d,1.138,.408,.04*side),arc(d,1.231,.823,.083*side),arc(d,1.206,1.161,.056),
        arc(d,.98,1.49),arc(d,.78,1.772,-.1),arc(d,.486,2.005,-.057),arc(d,.169,2.113,.04)];
      const run=[],radii=[],points=[r*.25,r*1.39,r*1.25,r,r*1.36,r*.92,r*.59,.007];
      for(let p0=0;p0<7;p0++)for(let n=0;n<3;n++){
        const t=n/3,pt=[0,0,0];
        for(let l=0;l<3;l++){
          const a=p[Math.max(0,p0-1)][l],b=p[p0][l],c=p[p0+1][l],d=p[Math.min(7,p0+2)][l];
          pt[l]=.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)+.008*jitter();
        }
        run.push(pt);radii.push(lerp(points[p0],points[p0+1],t)*(1+.143*jitter()));
      }
      run.push(p[7]);radii.push(.006);
      g.tube(run,radii,k===0?ivory:k%2?scar:pitch,0,wet,8);
      if(k%2)for(let i=5;i<17;i+=2)g.blob(form(...run[i]),r*.87,r*.59,r*1.26,.21,i,marrow,0,wet,7,4);
    }
    // Crusted riblets and needle ends follow the flank, tangential to the
    // largest sacs instead of reading as rings of identical spheres.
    for(let k=0;k<7;k++){
      const h=.864+.125*k,rad=1.16-Math.max(0,h-1)*.298;
      const t=a+.03*jitter()+k*.023;
      const q=[arc(t-.25,rad-.19,h-.1),arc(t-.11,rad,h),arc(t,rad+.067,h+.04),arc(t+.16,rad+.035,h+.065),arc(t+.29,rad-.065,h+.193+.21*R())];
      g.tube(q,[.037,.067,.061,.049,.002],scar,0,wet,8,true,[rind,marrow,scar,marrow,ivory]);
    }
    const offset=port.yaw,level=port.y;
    // Ring ridge and the tiny vessels converging on each port.
    for(let k=0;k<3;k++){
      const pts=[],radii=[];
      for(let n=0;n<=28;n++){
        const t=TAU*n/28;
        const r=.303+.043*k+.012*Math.cos(7*t+j);
        pts.push(arc(offset,1.002-k*.047+.018*Math.sin(t*3+j),level+Math.sin(t)*r*1.1,Math.cos(t)*r));
        radii.push(.045+.014*Math.sin(5*t+j)-k*.006);
      }
      g.tube(pts,radii,k===2?lip:k===1?scar:rind,k===2?3.35:0,wet,7,false);
    }
    for(let k=0;k<11;k++){
      const b=offset-.42+.084*k;
      g.tube([arc(b,1.089,.31),arc(b,1.016,.52,.055),arc(b,1.01,.793,.042),
          arc(b,.954,level-.06)], [.019,.013,.008,.004],k%4?marrow:lip,k%4?.21:3.98,wet,5);
    }
  }
  // Asymmetrical crown. Leave a recessed throat at the top.
  for(let j=0;j<14;j++){
    const a=TAU*j/14,r=.59+.103*jitter();
    g.tube([arc(a,r+.18,1.44),arc(a,r+.06,1.742),
      arc(a,r,1.96),arc(a,r-.06,2.08,.067),arc(a,r-.14,2.1+.401*R(),.14)],
      [.093,.162,.119,.053,.005],rind,0,shell,10,true,[rind,pitch,marrow,rind,j%3?scar:ivory]);
  }
  save('broodRoot');

  // Contracting nodules share a local origin. Ridge tubes are attached
  // to this mesh, so the membrane carries them through the breath cycle.
  g.blob(form(0,0,0),.221,.293,.199,.17,428,lip,1.83,wet,18,13,1);
  for(let k=0;k<6;k++){
    const t=(k-2.5)*.056;
    g.tube([[t,-.227,.046],[t+.011,-.151,.139],[t-.012,-.05,.201],[t, .029,.202],
      [t-.034,.151,.132],[t,.189,.002]],[.007,.018,.012,.009,.018,.007],k%3?rind:scar,0,wet);
  }
  save('broodSac');

  // Chitin leaves hinge away from a soft target. Local -Y points
  // from the hinge towards the seam. Roll the lower half by pi.
  g.blob(form(0,-.158,.074,-.201),.309,.22,.127,.082,26,scar,0,shell,23,14);
  for(let i=0;i<11;i++){
    const u=(i-5)/5,w=.055*Math.sqrt(1-.681*u*u);
    const t=.283*u,h=.332-.133*u*u;
    g.tube([[t*.51,.062,-.04],[t*.94,-.05,.13-.05*u*u],
      [t,-.176,.206-.075*u*u],[t*.926,-h+.038,.178],[t*.786,-h-.037*R(),.13]],
      [w*.46,w,w*.938,w*.68,.006],rind,0,wet,8,true,[pitch,rind,i%2?marrow:rind,scar,ivory]);
  }
  save('broodLeaf');

  g.blob(form(0,0,0),.234,.261,.165,.068,17,[.72,.263,.061],.23,59,32,22);
  for(let i=0;i<14;i++){
    const a=i*2.4,r=.041+.147*R();
    g.blob(form(r*Math.sin(a),r*Math.cos(a),.162-.238*r),.04,.056,.044,.07,i,[.482,.059,.034],.55,wet,8,6);
  }
  // A thin amber rim follows the surface round to the hinge line.
  for(let j=0;j<19;j++){
    const a=TAU*j/19,r=.19+.017*Math.sin(5.4*j);
    g.blob(form(Math.sin(a)*r,Math.cos(a)*r*1.07,.081,0,0,-a),.023,.041,.042,.24,j+59,
      j%3?marrow:scar,.175,wet,7,5);
  }
  // Shallow vessels branch across the luminous surface. Keep the
  // centre mostly uncovered, including when the target is oblique.
  for(let i=0;i<13;i++){
    const a=i*TAU/13,r=R()*.054+.052,bend=.054*jitter();
    const radius=[.233,.207,.171,.142,.116,r];
    const q=radius.map((w,j)=>{
      const t=a+Math.sin(i+2*j)*.099+bend*j;
      return [Math.sin(t)*w,1.064*Math.cos(t)*w,.013+.168*Math.sqrt(Math.max(0,1-w*w/.056))];
    });
    g.tube(q,[.012,.008,.006,.004,.002,.0012],i%3?marrow:rind,0,wet,6);
    if(i%4){
      const pts=[q[2]];
      for(let j=1;j<=5;j++){
        const x=q[2][0]+(q[3][0]-q[2][0])*j*.42+.017*j*Math.cos(a);
        const y=q[2][1]+(q[3][1]-q[2][1])*j*.42-.016*j*Math.sin(a);
        pts.push([x,y,.009+.166*Math.sqrt(Math.max(0,1-x*x/.0548-y*y/.068))]);
      }
      g.tube(pts,[.005,.004,.0037,.003,.002,.001],marrow,0,wet,5);
    }
  }
  save('broodPort');
}
buildHive();

function broodOpen(o){return o.spawnT<=BROOD_OPEN||o.chill>0}
function drawHive(o){
  const base=o.base||0,rise=o.flare||0,glass=o.chill>0,open=broodOpen(o);
  const phase=o.t*3.1,beat=Math.sin(phase)+.52*Math.sin(2*phase-1.7);
  const pulse=1+.052*beat;
  const fl=Math.max(0,(o.flash||0)/.12);
  const tone=glass?[.47,.84,1.24]:[1,1,1];
  drawItem(MESH.broodRoot,M4.trs(poolM(),o.x,base,o.z,0,0,0,1,1,1),
    tone,glass?[.014,.141,.226]:[.119,.004,.026],fl*.146);
  for(let i=0;i<BROOD_PORTS.length;i++){
    const {s,c,y,yaw}=BROOD_PORTS[i],at=(r,h,rx,roll,w,d,l)=>
      M4.trs(poolM(),o.x+s*r,base+h,o.z+c*r,rx,yaw,roll,w,d,l);
    // Independent pressure waves reach neighbouring valves a little later.
    const k=1+.092*Math.sin(phase+i*4.79),v=.32+.16*Math.sin(i*3.11+phase);
    const a=yaw+.612;
    drawItem(MESH.broodSac,M4.trs(poolM(),o.x+Math.sin(a)*1.003,base+.692+(i%3)*.234,o.z+Math.cos(a)*1.003,
      0,a,.35*Math.sin(i*3),1.1*k,pulse,k),tone,
      glass?[.047,.28,.64]:[v,.001,v*.395]);
    drawItem(MESH.broodSac,at(1.04,.454,.13,i*.7,1.09,k,.96*k),
      tone,glass?[.04,.16,.46]:[v*.5,.001,v*.53]);
    const lit=open?1.11+.24*beat:.03;
    drawItem(MESH.broodPort,at(BROOD_RADIUS,y,0,i*.64,k,k,pulse),
      open?[1,.98,.87]:[.34,.11,.17],
      glass?[.41,1.53,2.79]:[lit*2.42,lit*1.044,lit*.102],fl*.176);
    for(const side of [-1,1]){
      const h=y+.336*side;
      drawItem(MESH.broodLeaf,at(1.048,h,side*(-.008-1.12*rise-.028*beat*rise),
        side>0?0:Math.PI,1,1,1),tone,null,fl*.159);
    }
  }
}
// First segment entry into the volume, including a point already inside
// the shell. The former closest-point test could resolve after a target
// that stood on the far side of the nest.
function broodEntry(x,y,z,dx,dy,dz,rx,ry,rz){
  x/=rx;y/=ry;z/=rz;dx/=rx;dy/=ry;dz/=rz;
  const b=x*dx+y*dy+z*dz,c=x*x+y*y+z*z-1;
  if(c<=0)return 0;
  if(b>=0)return Infinity;
  const a=dx*dx+dy*dy+dz*dz,d=b*b-a*c;
  if(d<0||a<1e-12)return Infinity;
  const t=(-b-Math.sqrt(d))/a;
  return t<=1?t:Infinity;
}
function objNestHit(start,end,out){
  const o=OBJ.cur;if(o?.type!=='nest')return -1;
  const x=start[0]-o.x,z=start[2]-o.z,y=start[1]-(o.base||0);
  const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2];
  if(Math.abs(x)>1.72+Math.abs(dx)||Math.abs(z)>1.72+Math.abs(dz))return -1;
  let best=broodEntry(x,y-1.03,z,dx,dy,dz,1,1.12,1);
  const collar=broodEntry(x,y-.387,z,dx,dy,dz,1.254,.485,1.254);
  if(collar<best)best=collar;
  out.port=-1;
  const open=broodOpen(o);
  for(let i=0;i<BROOD_PORTS.length;i++){
    const {s,c,y:h}=BROOD_PORTS[i];
    // Work in the local frame of each opening so an oblique shot cannot
    // activate the valve on the far side. Only count its exposed surface.
    const t=broodEntry(x*c-z*s,y-h,x*s+z*c-BROOD_RADIUS,
      dx*c-dz*s,dy,dx*s+dz*c,open?.235:.314,open?.262:.368,open?.173:.182);
    if(t<best){best=t;out.port=open?i:-1}
  }
  return best===Infinity?-1:best;
}
// Dynamic occupation without invalidating the city flood. Turn a pursuer
// tangentially before hard contact so the body cannot pin a line of them.
function avoidHive(z,dx,dz){
  const o=OBJ.cur;
  if(o?.type!=='nest'||z.y>o.base+2.2)return;
  const x=z.x-o.x,w=z.z-o.z,d=x*x+w*w;
  if(d>16||d<.001||x*dx+w*dz>=0)return;
  const side=x*dz-w*dx;
  if(Math.abs(side)>1.55+.28*z.scale)return;
  const spin=Math.abs(side)>.051?Math.sign(side):z.side;
  const k=spin*(1-zEase(d,3.7,16))/Math.sqrt(d);
  _sep[0]-=w*k*1.5;_sep[1]+=x*k*1.5;
}
function blockHive(o,r){
  const h=OBJ.cur;
  if(h?.type!=='nest'||o.y>h.base+2.18||o.y<h.base-1.95)return;
  const x=o.x-h.x,z=o.z-h.z,d=x*x+z*z,reach=r+1.222;
  if(d>=reach*reach)return;
  const f=reach/(Math.sqrt(d)||1);
  o.x=h.x+x*f;o.z=h.z+(d>0?z*f:reach);
}
function hiveStep(o,dt){
  o.flash=Math.max(0,o.flash-dt);
  o.chill=Math.max(0,(o.chill||0)-dt);
  if(!o.chill)o.spawnT-=dt;
  if(o.spawnT<=0){
    o.spawnT=Math.max(3.7,7-.15*GAME.wave);
    o.warned=false;
    // The pair emerges on navigable ground. Never exceed the live cap,
    // intersect a wall, or spawn touching the archer.
    const angle=Math.random()*TAU;
    let count=0;
    for(let j=0;j<16&&count<2&&GAME.aliveCount()<GAME.maxAlive();j++){
      const a=angle+j*2.4,r=j<7?2.37:3.24;
      const x=o.x+Math.cos(a)*r,z=o.z+Math.sin(a)*r;
      if((x-PLAYER.x)**2+(z-PLAYER.z)**2<3.12**2||!navOpen(x,z)||
        Math.abs(groundAt(x,z,o.base,.33)-o.base)>.34||
        rayWorld(o.x,o.y,o.z,x-o.x,0,z-o.z,r)!==null||
        ZOMBIES.some(b=>!b.dead&&(x-b.x)**2+(z-b.z)**2<1.4))continue;
      GAME.spawnExtra(Math.random()<.35?'runner':'walker',x,z);
      burst(x,o.base+.54,z,14,[.42,.022,.164],4,.62,.114,6,1.2,1);
      count++;
    }
    AUD.nestPulse(PLAYER.at(o.x,o.z,o.y),'spawn');
  }
  if(!o.warned&&o.spawnT<=BROOD_OPEN+.16){
    o.warned=true;
    AUD.nestPulse(PLAYER.at(o.x,o.z,o.y),'open');
  }
  const u=o.chill||o.spawnT<BROOD_OPEN+.31;
  o.flare=clamp((o.flare||0)+(u?1:-1)*dt*3.6,0,1);
  if(fxRand()<dt*8*fxBudget()){
    const a=fxRand()*TAU,hot=broodOpen(o);
    if(hot||fxRand()>.61)fxSmoke(o.x+.24*Math.cos(a),o.base+2.01,o.z+.24*Math.sin(a),
      fxRange(-.19,.19),fxRange(.54,.86),fxRange(-.19,.19),.93,.116,.34,
      o.chill?FX_COLD:[.35,.091,.102],.35);
    else emit(o.x+1.19*Math.cos(a),o.base+.28,o.z+1.19*Math.sin(a),fxRange(-.18,.18),fxRange(.4,1.5),fxRange(-.18,.18),
      .8,[.52,.021,.242],.029,0,.2,.73,.57);
  }
}
function strikeHive(o,a,basic,port,x,y,z){
  const cryo=a.type===AT.FROST;
  const crit=port>=0&&broodOpen(o)&&a.power===1;
  if(crit){
    o.spawnT=Math.max(3.7,7-.15*GAME.wave);
    o.warned=false;o.flare=1;
    o.prevented=(o.prevented||0)+1;
    o.chill=0;
    GAME.toast('HIVE INTERRUPTED  ·  3× DAMAGE','#ffca68');
    flashLight(x,y,z,[4.7,1.41,.2],5,.219);
    AUD.nestPulse(PLAYER.at(x,z,y),'break');
  }
  if(cryo){
    // A Cryo shot can pry the ports open even between cycles.
    o.chill=Math.max(o.chill||0,2.35+.35*Math.max(1,upLv('cryo')));
    fxCrystalBurst(x,y,z,17);
  }
  if(a.tok){
    // A shaft embedded in living tissue is spent. The highest recovery
    // tier still owns its return token, without retaining the entire flight.
    a.tok.proj=null;
  }
  objNestDamage(basic*(crit?3:1),x,y,z);
  if(crit)GAME.hitMarker(true,o.hp<=0);
  AUD.hit(crit,PLAYER.at(x,z,y));
}


function broodSite(x,z){
  const floor=groundAt(x,z,.16,.24);
  if(waterAt(x,z)||rayWorld(x,floor+.14,z,0,1,0,2.45)!==null)return false;
  for(let j=0;j<12;j++){
    const a=j*TAU/12,dx=Math.sin(a),dz=Math.cos(a);
    if(rayWorld(x,floor+.74,z,dx,0,dz,1.8)!==null||
       !navOpen(x+dx*2,z+dz*2)||Math.abs(groundAt(x+dx*2,z+dz*2,floor,.04)-floor)>.055)
      return false;
  }
  return true;
}

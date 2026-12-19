// Fixed scenery is folded into the prop chunks. None of these details
// registers a solid, objective, spawn or interactive pickup.
const rescueBars=[];
function evacuation(g,B,board){
  const rand=mulberry(80627),m=M4.create(),metal=[.08,.093,.103],chalk=[.64,.65,.56],
    red=[.43,.019,.013],gold=[.94,.44,.065],blood=[.072,.004,.009];
  const box=(x,y,z,w,h,d,c,a=0)=>g.box(M4.trs(m,x,y,z,0,a,0,w,h,d),c,0,4);
  const shards=(x,z,r)=>{
    for(let j=0;j<14;j++){
      const a=rand()*TAU,t=r*rand(),size=.03+rand()*.117;
      const px=x+Math.cos(a)*t,pz=z+Math.sin(a)*t;
      g.box(M4.trs(m,px,.039,pz,rand()*.19,a,0,size,.009,size*.38),
        j%3?[.18,.36,.39]:[.42,.53,.56],.05,8);
    }
  };
  function kit(x,z,medical){
    const c=medical?red:rand()>.5?gold:[.071,.12,.119];
    if(!placeTransit(medical?'trauma':'kit',x,z,0,.02)){
      g.rbox(M4.trs(m,x,.152,z,0,0,0,1,1,1),.59,.242,.367,.047,c,0,4,2);
      for(const side of [-1,1]){
        box(x+side*.21,.158,z,.041,.256,.383,metal);
        box(x+side*.061,.16,z+.206,.018,.024,.066,chalk);
      }
      box(x,.16,z+.24,.146,.025,.021,metal);
      if(medical){
        box(x,.283,z,.069,.012,.21,chalk);box(x,.284,z,.22,.012,.063,chalk);
      }
    }
    if(medical){
      for(let i=0;i<7;i++){
        const px=x+.48+rand()*.68,pz=z-.31+rand()*.68;
        g.cyl(M4.trs(m,px,.061,pz,0,rand()*3,1.57,.052,.134,.052),chalk,0,4,7);
        box(px,.053,pz-.075,.047,.037,.04,i%2?red:metal);
      }
    }
    for(let i=0;i<9;i++){
      const d=.064+rand()*.17;
      g.cyl(M4.trs(m,x-i*.089,.038,z+rand()*.164,0,i*.62,0,d,.005,d*.46),blood,0,0,9);
    }
  }
  rescueBars.length=0;
  for(const [i,s] of WORLD.carSpots.entries()){
    const {x,z,ry}=s,ap=Math.cos(ry),bp=Math.sin(ry);
    const at=(u,v)=>[x+ap*u+bp*v,z-bp*u+ap*v];
    shards(...at(1.16,-.42),.94);
    if(isCheckpoint(s))continue;
    if(s.kind==='van'&&i%2){
      s.paint=[.49,.52,.48];
      const mounted=transitVehicle(s)==='rescue' && STREET_ASSETS.has('transit-rescue');
      // The light bar housing and livery follow each mesh. Keep the
      // dynamic lenses at the actual bar position, including the tilted van.
      const [a,b]=at(0,mounted?-.293:-.56);
      rescueBars.push({x:a,z:b,ry,mounted});
      kit(...at(1.49,1.2),true);
    }else if(i%3===0)kit(...at(-1.28,.21),false);
    // Loose wiper, a half-detached sill and rust flakes at the wheel arch.
    const [a,b]=at(1.01,.23);
    g.box(M4.trs(m,a,.29,b,.124,ry+.116,.06,.074,.093,2.06),metal,0,4);
    for(let j=0;j<5;j++){
      const [u,v]=at(1.05+rand()*.48,1.37+rand()*.38);
      box(u,.042,v,.104,.014,.064,[.205,.081,.026],rand()*TAU);
    }
  }
  for(const [x,z,med] of [[-104.92,97.4,true],[-109.21,102,true],[-3.46,13.12,true],
    [3.56,-13.13,false],[-2.87,-57,true],[81.74,4.52,false],[-77.2,-4.32,false],
    [202.1,8.61,false],[-.87,-137,true],[162.5,112.5,true],[-6.8,114,false]]){
    kit(x,z,med);shards(x+.5,z+.45,1.18);
  }
  board(-3.4,2.03,12.94,0,2.74,'A3','EVAC CLOSED','LAST BUS DEPARTED   02  17','#ff693c',1.18);
  board(-104,3.51,96.2,Math.PI,4.1,'09','ISOLATION','TRIAGE   /   NO VISITORS','#ff553c',1.13);
  for(const s of [-1,1]){
    box(-104+s*1.66,3.99,96.2,.037,.55,.041,metal);
    // Discarded triage wristbands at the admissions desk.
    for(let i=0;i<6;i++){
      const a=-104+s*(1.32+rand()*1.81);
      box(a,.047,99+rand()*1.2,.19,.007,.039,i%2?gold:red,i*1.42);
    }
  }
}
function warningBars(t){
  for(const a of rescueBars){
    if((a.x-PLAYER.x)**2+(a.z-PLAYER.z)**2>60**2)continue;
    const p=(t*.582+Math.abs(a.x)*.17)%1;
    for(const side of [-1,1]){
      const distance=Math.abs(p-(side<0?.149:.498));
      const k=Math.max(0,1-distance/.161)**2*(.73+.27*Math.sin(t*.88+a.z));
      const c=side<0?[1,.037,.019]:[.025,.224,1];
      const u=side*(a.mounted?.535:.447),x=a.x+u*Math.cos(a.ry),z=a.z-u*Math.sin(a.ry);
      if(!a.mounted){
        drawItem(MESH.box,M4.trs(poolM(),x,2.859,z,0,a.ry,0,.596,.088,.21),c.map(v=>v*.39),c.map(v=>v*(.067+k*2.61)));
      }else if(k>.003){
        drawItem(MESH.box,M4.trs(poolM(),x,2.869,z,0,a.ry,0,.557,.052,.206),c,c.map(v=>v*k*2.11));
      }
      if(k>.022)dynL([x,2.951,z],5,c[0]*k*2.7,c[1]*k*2.7,c[2]*k*2.7);
    }
  }
}

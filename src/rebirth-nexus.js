/* Nexus Biomedical Complex. Services run east to the ambulance road, public
   access faces the Warrens. All heights are measured from the street datum. */
function buildNexus(C) {
  const { B,solid,addSign,setG,getG }=C;
  const M=M4.create(), R=mulberry(73107), pi=Math.PI;
  const enamel=[.57,.64,.63],bone=[.42,.48,.48],alum=[.25,.32,.34],ink=[.029,.05,.067],
    slate=[.07,.115,.135],jade=[.037,.31,.31],sea=[.21,.97,.92],lamp=[.76,1,1],
    rose=[1,.065,.034],ochre=[.94,.48,.09],rubber=[.018,.021,.026],tile=[.21,.28,.29];
  const wall=(x,y,z,w,h,d,c=bone,m=0)=>{
    B(x,y,z,w,h,d,c,0,m);solid(x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2);
  };
  const beam=(x,y,z,u,v,t,w,c,e=0)=>getG().box(M4.align(M,x,y,z,u,v,t,w,w),c,e,4);
  const roll=(x,y,z,d,h,c,e=0,n=12)=>getG().cyl(M4.trs(M,x,y,z,0,0,0,d,h,d),c,e,4,n);
  function panel(x,y,z,w,h,c,e=.55,a=0){
    B(x,y,z,w,h,.046,c,e,0,a);
  }
  function glass(x,y,z,w,h,d){
    WORLD.glass.push({m:M4.trs(M4.create(),x,y,z,0,0,0,w,h,d),c:[.17,.48,.56],inside:z>91.19&&z<140.81});
    solid(x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2);
  }
  const light=(x,y,z,r,c)=>WORLD.lights.push({p:[x,y,z],r,c,shop:true,daylight:y<12?.431:.184});
  function slab(x0,x1,z0,z1,y,c=tile){
    if(x1<=x0||z1<=z0)return;
    const t=.22;
    B((x0+x1)/2,y-t/2,(z0+z1)/2,x1-x0,t,z1-z0,c,0,45);
    WORLD.boxes.push({x0,x1,z0,z1,y0:y-t,y1:y,walkable:true});
  }
  function fixture(x,y,z,on=true,red=false){
    if(on&&typeof STREET_DETAIL!=='undefined')STREET_DETAIL.medLamps.push({x,y,z,red});
    B(x,y,z,2.62,.105,.57,slate,0,4);
    for(const dz of [-.12,.12]) B(x,y-.07,z+dz,2.3,.043,.125,on?(red?rose:lamp):alum,on?1.12:0,43);
    for(const dx of [-1.18,1.18]) B(x+dx,y-.058,z,.08,.06,.53,alum,0,4);
    if(on)light(x,y-.45,z,7.5,red?[1.7,.12,.062]:[.76,1.11,1.27]);
  }
  // Painted aluminum directories and bedside instruments use shared artwork.
  const labels=new Map();
  function board(x,y,z,w,h,yaw,main,sub='',danger=false){
    const id=main+sub+danger;
    if(!labels.has(id)){
      const cv=document.createElement('canvas');cv.width=512;cv.height=128;
      const t=cv.getContext('2d'),col=danger?'#ff704f':'#66f5dd';
      t.fillStyle=danger?'#430c12':'#05282f';t.fillRect(0,0,512,128);
      t.fillStyle=col;t.fillRect(0,0,8,128);t.fillRect(24,17,50,5);
      t.font='bold 24px monospace';t.fillText('N / 7',22,53);
      t.fillStyle='#e8feff';t.font='bold 46px "Quiver Cn", Arial';
      t.fillText(main,104,sub?62:80,390);
      t.fillStyle=col;t.font='bold 24px monospace';t.fillText(sub,105,102,380);
      labels.set(id,canvasTex(cv));
    }
    B(x,y,z,w+.085,h+.085,.11,ink,0,4,yaw);
    addSign(labels.get(id),x+Math.sin(yaw)*.062,y,z+Math.cos(yaw)*.062,yaw,w,h,[1.04,1.04,1.04],0,false);
  }
  function guard(a,b,y,k,alongZ=false){
    const n=Math.ceil((b-a)/2.2);
    const box=(p,h,d,w,c,e=0)=>B(alongZ?k:p,y+h,alongZ?p:k,alongZ?w:d,.057,alongZ?d:w,c,e,4);
    for(let i=0;i<=n;i++){
      const p=a+(b-a)*i/n;
      B(alongZ?k:p,y+.53,alongZ?p:k,.065,1.06,.065,alum,0,4);
    }
    for(const h of [.09,.55,1.08])box((a+b)/2,h,b-a,.085,h===1.08?enamel:alum);
    box((a+b)/2,1,b-a,.047,sea,.43);
    solid(alongZ?k-.05:a,alongZ?k+.05:b,y,y+1.09,alongZ?a:k-.05,alongZ?b:k+.05);
  }
  function stairs(x,z,y){
    const n=21,run=9;
    for(let i=0;i<n;i++){
      const t=z+run*i/n,h=y+.2*(i+1),dz=run/n;
      B(x,h-.11,t+dz/2,4,.22,dz+.002,bone,0,16);
      B(x,h+.005,t+.04,4,.012,.076,i%5?ink:ochre,.12);
      WORLD.boxes.push({x0:x-2,x1:x+2,z0:t,z1:t+dz,y0:h-.22,y1:h,walkable:true});
    }
    for(const s of [-1,1]){
      const a=x+1.94*s;
      beam(a,y+.18,z,a,y+4.38,z+9,.11,slate);
      beam(a,y+1.09,z,a,y+5.29,z+9,.082,alum);
      beam(a,y+1.01,z,a,y+5.21,z+9,.036,sea,.58);
      for(let i=0;i<7;i++){
        let t=i/6;roll(a,y+.62+4.2*t,z+9*t,.06,1,alum);
        solid(a-.04,a+.04,y+t*4.2,y+t*4.2+1.05,z+t*9-.62,z+t*9+.62);
      }
    }
  }
  function asset(name,x,y,z,a,w,h,d){
    const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),u=(w*c+d*s)*.455,v=(d*c+w*s)*.455;
    if(!placeRebirth(name,x,z,a,y))return false;
    solid(x-u,x+u,y,y+h,z-v,z+v);return true;
  }
  // Local display artwork. Each panel is one flat texture inset in the
  // physical bezel. The names and bookings are invented scenery.
  const displays=new Map();
  function terminalScreen(kind){
    if(displays.has(kind))return displays.get(kind);
    const cv=document.createElement('canvas');cv.width=768;cv.height=432;
    const c=cv.getContext('2d'),mint='#4cebc9',white='#f1fbff',navy='#081c2d',muted='#a7c5d4';
    const rect=(x,y,w,h,col,r=0)=>{
      c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
    };
    const text=(str,x,y,size,col=white,align='left',weight=600)=>{
      c.font=weight+' '+size+'px "Segoe UI", Arial, sans-serif';
      c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);
    };
    const line=(points,col,width=4)=>{
      c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';
      c.beginPath();points.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v));c.stroke();
    };
    const bg=c.createLinearGradient(0,0,750,410);
    bg.addColorStop(0,'#143949');bg.addColorStop(.68,navy);bg.addColorStop(1,'#062739');
    rect(0,0,768,432,bg);
    // Hospital cross, wordmark and session indicator.
    rect(32,29,36,12,mint,3);rect(44,17,12,36,mint,3);
    text('NEXUS',82,34,29,white,'left',750);
    rect(196,21,2,29,'#416477');
    text(kind===2?'Staff portal':'Patient services',217,35,24,muted);
    c.strokeStyle=mint;c.lineWidth=4;c.beginPath();c.arc(555,29,7,Math.PI,0);c.stroke();
    rect(543,31,24,17,mint,4);rect(553,36,4,7,navy,2);
    text('Secure session',735,35,22,muted,'right');
    rect(0,68,768,2,'#2b4c5b');
    if(kind===2){
      // The upstairs workstations are on the staff side of the hospital.
      rect(311,105,146,96,mint,13);rect(311,125,146,15,navy);
      rect(328,159,33,25,navy,4);rect(376,161,60,6,navy);rect(376,175,35,6,navy);
      text('Staff access',384,259,51,white,'center',700);
      text('Scan your badge to sign in',384,317,32,muted,'center');
      rect(270,374,228,4,mint,2);
    }else{
      const [patient,time,service,room]=kind===0?
        ['Mira Chen','10:30 AM','Radiology','Room 012']:
        ['Eli Park','11:15 AM','Cardiology','Room 015'];
      text('Appointment check-in',30,114,48,white,'left',700);
      // Printed visit slip with a calendar tab, visit details and room.
      rect(30,161,708,142,'#bddae0',15);
      rect(53,182,100,100,'#e0f5f4',11);rect(53,182,100,37,'#075850',[11,11,0,0]);
      text('JUN',103,200,24,white,'center',700);text('14',103,248,47,navy,'center',700);
      text(patient,178,207,44,navy,'left',750);text(service,179,258,33,'#123a47','left',700);
      rect(486,185,3,94,'#77a5b1');
      text(time,712,207,40,navy,'right',750);text(room,712,258,32,'#123a47','right',700);
      rect(30,330,181,74,'#3b6475',12);rect(33,333,175,68,'#102a3b',10);
      text('Not you?',120,366,27,white,'center');
      rect(233,330,505,74,mint,12);
      text('Confirm check-in',461,365,34,'#052329','center',700);
      line([[663,367],[698,367],[685,354]],navy,5);line([[698,367],[685,380]],navy,5);
    }
    const tex=canvasTex(cv);tex.colorSpace=THREE.SRGBColorSpace;
    displays.set(kind,tex);return tex;
  }
  function workstation(x,y,z,kind){
    const g=getG(),shell=[.033,.047,.063],keys=[.103,.134,.159];
    const part=(u,h,v,w,t,d,c,m=4,e=0)=>B(x+u,y+h,z+v,w,t,d,c,e,m);
    // The screen and its stand also stop arrows, hooks and a high step.
    solid(x-.4055,x+.4055,y+1.171,y+1.657,z-.036,z+.032,'metal');
    solid(x-.042,x+.042,y+.95,y+1.366,z+.038,z+.096,'metal');
    // Low-profile foot, neck and hinge. The display faces the north aisle.
    part(0,.964,.053,.335,.025,.232,shell);
    part(0,.979,.053,.302,.008,.196,slate);
    part(0,1.166,.067,.084,.384,.058,slate);
    part(0,1.368,.046,.197,.137,.075,ink);
    g.rbox(pT(M,x,y+1.414,z),.811,.486,.063,.018,shell,0,4,2);
    part(0,1.418,-.032,.789,.451,.006,rubber);
    WORLD.signs.push({tex:terminalScreen(kind),
      m:M4.trs(M4.create(),x,y+1.418,z-.0365,0,pi,0,.776,.4365,1),
      col:[1.24,1.24,1.24],mode:0,seed:.5,add:false});
    part(-.36,1.184,-.032,.024,.004,.003,sea,0,.86);
    part(0,1.185,-.032,.053,.006,.003,alum);
    for(let i=0;i<12;i++)part(-.286+i*.052,1.57,.033,.031,.006,.005,rubber);
    g.tube([[x+.052,y+1.286,z+.043],[x+.08,y+1.117,z+.111],
      [x+.114,y+.981,z+.195],[x+.21,y+.953,z+.253]],[.006,.006,.006,.006],rubber,0,4,6);
    // Separate key rows and a space bar, with a little wear across the keys.
    part(.022,.964,-.265,.455,.023,.158,ink);
    const caps=Array.from({length:8},()=>keys.map(v=>v*(.69+R()*.52)));
    // Key widths are in units of the 29 mm pitch. Each row spans 15 units.
    const rows=[
      [...Array(13).fill(1),2],[1.5,...Array(12).fill(1),1.5],
      [1.75,...Array(11).fill(1),2.25],[2.25,...Array(10).fill(1),2.75],
      [1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25]
    ];
    for(const [r,row] of rows.entries()){
      let edge=.022+.029*7.5;
      for(const [i,width] of row.entries()){
        const pitch=width*.029,enter=r===2&&i===row.length-1;
        part(edge-pitch/2,.979,-.209-r*.028,pitch-.004,.012,.023,enter?jade:caps[(i+3*r)%8]);
        edge-=pitch;
      }
    }
    part(-.316,.954,-.266,.157,.006,.208,rubber);
    g.rbox(pT(M,x-.316,y+.977,z-.264),.07,.041,.116,.019,slate,0,4,2);
    part(-.316,.997,-.241,.009,.009,.026,ink);
  }
  function desk(x,y,z,w,entry=0){
    // Both admissions stations share one unbroken worktop. Keep the
    // clinical benches clear of climbing hands where equipment sits.
    B(x,y+.44,z,w,.88,.86,slate,0,4);
    if(!entry){
      B(x,y+.915,z,w+.08,.07,.96,bone,0,4);
      WORLD.boxes.push({x0:x-w/2-.04,x1:x+w/2+.04,y0:y,y1:y+.95,
        z0:z-.48,z1:z+.48,surface:'metal',gripHalfX:0});
    }
    if(!entry)for(let i=0;i<Math.floor(w/.72);i++){
      const a=x-w/2+.37+i*.72;
      B(a,y+.45,z-.44,.68,.73,.036,alum,0,4);B(a,y+.68,z-.475,.33,.042,.045,enamel,0,4);
    }
    if(typeof STREET_DETAIL!=='undefined')STREET_DETAIL.desks.push([x,y,z,w,entry]);
    workstation(x+entry*.45,y,z,y>0?2:x<-104?0:1);
    const tray=entry?entry*1.687:w*.33;
    for(let i=0;i<5;i++)B(x+tray,y+.96+.007*i,z-(entry?.152:.08),.22,.009,.31,enamel,0,0,R()*.45);
  }
  function vital(x,y,z,on){
    roll(x,y+.83,z,.045,1.64,alum);
    B(x,y+1.69,z,.55,.4,.17,ink,0,4);
    B(x,y+1.69,z+.095,.46,.33,.056,alum,0,4);
    for(let k=0;k<5;k++) B(x-.124,y+1.62+k*.026,z+.127,.115,.011,.014,rubber);
    B(x+.12,y+1.73,z+.129,.134,.096,.02,enamel);
    beam(x,y+1.65,z+.15,x,y+.8,z+.11,.057,alum);
    beam(x,y+1.51,z,x+.39,y+.91,z-.28,.018,rubber);
    panel(x,y+1.69,z-.09,.48,.332,rubber,0);
    if(!on)return;
    let last=0;
    for(let i=0;i<23;i++){
      const h=[0,0,.008,.012,.003,-.017,.115,-.08,.012,0,0][i%11];
      beam(x-.22+i*.017,y+1.71+last,z-.116,x-.203+i*.017,y+1.71+h,z-.116,.009,sea,1.25);last=h;
    }
    panel(x+.164,y+1.59,z-.115,.081,.021,ochre,.89);
  }
  function bed(x,y,z,flipped=false){
    if(!asset('gurney',x,y,z,flipped?pi:0,1.04,1.46,2.23)){
      wall(x,y+.77,z,1,.24,2.13,enamel);
      B(x,y+.96,z+.72,.8,.21,.49,tile);
      for(const i of [-1,1])for(const j of [-1,1])roll(x+.41*i,y+.36,z+.8*j,.065,.72,alum);
    }
    if(typeof STREET_DETAIL!=='undefined')STREET_DETAIL.beds.push([x,y,z,flipped]);
    vital(x-1.01,y,z+.67,!flipped);
    for(const turn of [-1,1]) {
      const u=x+turn*.46;
      B(u,y+1.16,z+.18,.046,.05,.91,alum,0,4);
      for(const dz of [-.26,.58])B(u,y+1.025,z+dz,.035,.29,.04,alum,0,4);
    }
    const a=x+.84;
    roll(a,y+1.07,z+.61,.032,2.14,alum);roll(a,y+.08,z+.61,.38,.056,ink);
    B(a,y+2.14,z+.61,.4,.024,.024,alum);
    B(a-.15,y+1.95,z+.61,.149,.28,.074,enamel);
    B(a-.15,y+1.91,z+.61,.151,.087,.076,jade);
    beam(a-.15,y+1.81,z+.61,x+.51,y+.9,z+.34,.013,alum);
  }
  function seats(x,z,n){
    const w=n*.77;
    B(x,.36,z,w,.08,.16,alum,0,4);
    for(const s of [-1,1]){
      B(x+s*(w/2-.25),.2,z,.08,.4,.12,alum,0,4);
      B(x+s*(w/2-.25),.04,z,.17,.055,.65,ink);
    }
    for(let i=0;i<n;i++){
      const a=x-w/2+.38+i*.77;
      B(a,.46,z,.67,.09,.61,jade);
      getG().box(M4.trs(M,a,.74,z+.31,.15,0,0,.66,.54,.09),i%3?jade:slate,0,4);
      B(a-.35,.65,z,.041,.045,.5,alum,0,4);B(a-.35,.53,z+.18,.04,.25,.05,alum,0,4);
    }
    solid(x-w/2,x+w/2,0,.96,z-.31,z+.36);
  }
  setG('near');
  // Walled service yard with a through street, retaining walls and drop-off.
  B(-100,-.042,104,78,.121,94,slate,0,3);
  B(-91,-.04,49,14,.121,26,slate,0,3);
  wall(-139.2,3.8,104,1,7.6,94,alum,16);wall(-100,3.8,150.5,79,7.6,1,alum,16);
  wall(-118.5,3.8,58,41,7.6,1,alum,16);wall(-72.6,3.8,58,22.8,7.6,1,alum,16);
  wall(-63,3,84,1,6,52,alum,16);wall(-63,3,136,1,6,30,alum,16);
  B(-62,.026,116,26,.01,10,slate,0,3);
  for(let i=0;i<14;i++){
    B(-71,.033,65+i*5,.105,.016,2.6,enamel);
    if(i<9)B(-69+i*2,.045,116,1.15,.018,.103,ochre);
  }
  for(const x of [-97,-85])for(let z=38;z<73;z+=6)B(x,.035,z,.145,.025,4.2,enamel);
  for(const x of [-132,-126,-120,-114,-94,-88,-82,-76])B(x,.039,83,.085,.017,9,ochre);
  for(let i=0;i<12;i++)B(-109.5+i, .043,79,.58,.018,4,enamel);
  for(const x of [-137.3,-65])for(let z=65;z<149;z+=14){
    roll(x,3.1,z,.17,6.2,alum);B(x,6.2,z,2.18,.23,.32,ink,0,4);
    B(x,6.06,z,2,.046,.26,lamp,1.5);light(x,5.64,z,10,[.56,.97,1.2]);
    solid(x-.15,x+.15,0,6.2,z-.15,z+.15);
  }
  setG('props');
  for(const [x,z,a] of [[-121,83,pi],[-89,85,.12],[-72,106,-.08]]){
    asset('ambulance',x,.02,z,a,2.21,2.82,5.84);
    light(x,3.22,z,6,[.14,.34,1.68]);
  }
  asset('chair',-99.3,.022,85.6,-2, .69,1.05,1.08);
  asset('scooter',-67,.025,123,pi,.73,1.25,2.05);
  // Approach canopy with a trussed glass fanlight and suspended box sign.
  for(const x of [-115,-93]){
    roll(x,2.72,81,.45,5.44,alum);solid(x-.23,x+.23,0,5.5,80.77,81.23);
    for(const s of [-1,1])beam(x,3.2,81,x+2*s,5.44,81,.17,bone);
    for(let i=0;i<3;i++)roll(x,.6+i*.22,81,.46,.118,ochre,.17);
  }
  WORLD.indoor.push({x0:-118,x1:-90,z0:80,z1:91,y1:5.6});
  B(-104,5.55,85.5,28,.36,11,slate,0,4);
  for(let i=0;i<18;i++) B(-117.6+1.6*i,5.32,85.5,.07,.14,11,alum,0,4);
  for(const z of [81,86,89])for(const x of [-112,-104,-96])fixture(x,5.16,z,true,z===81);
  board(-104,5.38,79.85,11,2.28,pi,'NEXUS','BIOMEDICAL COMPLEX');
  board(-81,3.21,90.46,6.7,1.18,pi,'EMERGENCY','24 H   /   ENTRANCE 02',true);
  for(const x of [-111,-109,-99,-97]){roll(x,.45,84,.22,.91,alum);roll(x,.84,84,.23,.12,sea,.65);solid(x-.12,x+.12,0,.91,83.88,84.12)}
  // Continuous bands of slab, split at the atrium and at actual stair openings.
  setG('near');
  WORLD.indoor.push({x0:-131,x1:-77,z0:91,z1:141,y1:12.6});
  B(-104,-.06,116,54,.18,50,tile,0,45);
  for(let l=1;l<=3;l++){
    const y=l*4.2,za=[103,119,130][l-1],zb=za+9;
    const cuts=[...new Set([91,96,109,za,zb,141])].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i],open=a>=za&&b<=zb,voided=l<3&&a>=96&&b<=109;
      const left=open?-124:-131, right=open?-84:-77;
      if(open){slab(-131,-128,a,b,y);slab(-80,-77,a,b,y)}
      if(voided){
        slab(left,-111,a,b,y);slab(-97,right,a,b,y);
      }else slab(left,right,a,b,y);
    }
    if(l<3){
      for(const z of [96,109])guard(-111,-97,y,z);
      for(const x of [-111,-97])guard(96,109,y,x,true);
    }
    for(const x of [-126,-82]){
      stairs(x,za,y-4.2);
      // Guard only the open upper end. A solid at the low end blocks the climb.
      guard(x-2,x+2,y,za);
      for(const s of [-2,2])guard(za,zb,y,x+s,true);
    }
  }
  // Each floor has a central public spine and a narrower route behind the rooms.
  // Curtain-wall end bays, painted crash rails, split sliding doors and transoms.
  for(let l=0;l<3;l++){
    const y=4.2*l, accent=l===2?rose:sea;
    for(const z of [91,141]){
      const front=z===91;
      for(let j=0;j<18;j++){
        const x=-129.5+j*3;
        if(!l&&(front?(Math.abs(x+104)<3||Math.abs(x+81.5)<2):Math.abs(x+104)<3))continue;
        wall(x,y+.48,z,3,.96,.27,front?bone:alum,4);
        wall(x,y+3.48,z,3,1,.28,ink,4);
        glass(x,y+1.97,z,2.97,2.02,.09);
        for(const d of [-1.46,0])B(x+d,y+1.97,z,.084,2.05,.21,alum,0,4);
        B(x,y+.96,z,3,.086,.35,slate,0,4);
        B(x,y+1.37,z,3,.08,.125,jade);
        if(j%3===1)B(x,y+3.41,z,2.67,.048,.33,accent,.46);
      }
    }
    for(const x of [-131,-77]){
      for(const [a,b] of l===0?[[91,113],[119,141]]:[[91,141]]){
        wall(x,y+1.995,(a+b)/2,.32,3.99,b-a,bone,16);
        for(const h of [.24,1.05,3.15])B(x,y+h,(a+b)/2,.39,h===3.15?.49:.12,b-a,h===3.15?jade:alum,0,4);
      }
    }
    for(const x of [-122,-113,-95,-86]){
      for(const z of [95,110,122,138]){
        wall(x,y+2,z,.61,4,.61,alum,16);
        B(x,y+1.45,z,.63,.41,.63,jade);
        for(const s of [-1,1])B(x+s*.31,y+1.98,z,.043,2.68,.11,accent,.42);
        B(x,y+.19,z,.69,.38,.69,slate,0,4);
      }
    }
    // Precast partitions with pass-throughs. Keep both stair spines independent.
    const divide=(x,a,b)=>{
      const z=(a+b)/2,d=b-a;
      wall(x,y+1.99,z,.22,3.98,d,bone);
      B(x,y+.28,z,.27,.5,d,slate);B(x,y+1.02,z,.29,.14,d,alum,0,4);
      for(let k=a+.1;k<b;k+=1.25)B(x,y+1.96,k,.229,3.91,.021,slate,0,4);
      for(const side of [-1,1]){
        const u=x+.145*side;
        B(u,y+1.79,a+.51,.047,.45,.34,slate,0,4);
        B(u+side*.033,y+1.84,a+.51,.025,.17,.222,accent,.5);
        for(const dz of [-.06,.06])B(u+side*.032,y+1.65,a+.51+dz,.022,.047,.067,enamel);
      }
      B(x,y+3.15,z,.26,.27,d,l===2?ink:jade);
      for(const k of [a,b])B(x,y+1.4,k,.38,2.8,.09,slate,0,4);
    };
    for(const x of [-121,-113,-95,-87]){
      for(const [a,b] of [[91,97],[101,107],[111,113],[120,124],[128,133],[137,141]])divide(x,a,b);
      for(const z of [99,109,126,135]){
        B(x,y+3.38,z,.32,1.22,4,alum,0,4);
        B(x,y+2.82,z,.37,.069,3.66,accent,.68);
      }
    }
    for(const x of [-117,-91]){
      for(const z of [103,120,132]){
        wall(x,y+.64,z,7.85,1.28,.18,alum);
        glass(x,y+2.08,z,7.85,1.61,.085);
        wall(x,y+3.44,z,7.85,1.11,.18,slate);
        for(const d of [-2,0,2])B(x+d,y+2.06,z,.055,1.63,.14,alum,0,4);
      }
    }
    for(const x of [-126,-117,-110,-98,-91,-82]){
      for(const z of [94,105,116,125,136]){
        if((x===-126||x===-82)&&Math.abs(z-107-l*16)<5)continue;
        if((x===-110||x===-98)&&z===105&&l!==2)continue;
        const outage=l===2&&z>118&&x!==-98;
        fixture(x,y+3.83,z,!outage&&R()>.13,l===2?x<-110||z>118:x===-82&&z<106);
      }
    }
    for(const x of [-110,-98]){
      for(const z of [112,116,120,124,128,132,136,140]){
        B(x,y+.041,z,.093,.012,3.92,l===2?ochre:jade,.21);
        B(x+.17,y+.041,z,.036,.012,3.92,enamel);
      }
    }
    for(const x of [-117,-91]){
      board(x,y+3.35,102.84,3.75,.87,pi,l===0?(x<-100?'TRIAGE':'RADIOLOGY'):l===1?'SURGERY':'OBSERVATION',l===2?'CARD ACCESS ONLY':'PATIENT TRANSFER',l===2);
    }
    board(-104,y+3.31,119.8,4.8,1,pi,['EMERGENCY','PATIENT WARDS','ISOLATION'][l],['01   /   WEST STAIRS','02   /   WARDS  11-18','03   /   SEAL FAILED'][l],l===2);
    for(const x of [-126,-82]) board(x,y+3.3,94,3.18,.74,pi,l===2?'ROOF ACCESS':'STAIRS   '+(l+2),'EXIT    /    ↑');
  }
  setG('props');
  // Public atrium. A suspended sculpture of luminous ECG traces winds past
  // the gallery, visible through the facade as the player approaches.
  for(let k=0;k<3;k++){
    const r=2.15+k*.66,h=6.7+k*1.44;
    for(let i=0;i<32;i++){
      const a=2*pi*i/32,b=a+pi/16;
      const lift=t=>.48*Math.sin(2*t+k)+.14*Math.sin(5*t);
      const x=-104+Math.sin(a)*r,z=102+Math.cos(a)*r;
      beam(x,h+lift(a),z,-104+Math.sin(b)*r,h+lift(b),102+Math.cos(b)*r,.072,k===1?lamp:sea,.94);
      if(i%8===0)beam(x,h+lift(a),z,x,12.4,z,.019,alum);
    }
  }
  light(-104,6.1,102,12,[.28,1.41,1.53]);
  for(const k of [-1,1]){
    desk(-104+3*k,0,104,5.95,k);
    const x=-104+k*4.927;
    solid(x-.048,x+.048,.95,2.19,103.979,104.075,'metal');
    solid(x-.524,x+.524,2.177,3.261,103.889,104.078,'metal');
    // Two suspension rods rise through the centre of the ECG rings.
    const u=-104+k*1.46;
    roll(u,8.506,103.22,.03,7.788,alum);
    for(const y of [4.69,12.31])roll(u,y,103.22,.097,.164,slate);
  }
  B(-104,.915,104,12.03,.07,.96,bone,0,4);
  WORLD.boxes.push({x0:-110.015,x1:-97.985,y0:0,y1:.95,z0:103.52,z1:104.48,
    surface:'metal',gripHalfX:2.64});
  B(-104,.45,103.568,11.8,.78,.092,jade,0,4);
  B(-104,.78,103.52,11.8,.043,.036,sea,.74);
  board(-104,4.16,103.22,3.5,.8,pi,'ADMISSIONS','←   SELF CHECK-IN   →');
  solid(-105.862,-102.138,3.717,4.662,103.11,103.394,'metal');
  solid(-106.028,-101.972,3.444,3.717,103.314,103.576,'metal');
  for(const x of [-117,-91])for(const z of [95.3,97])seats(x,z,5);
  for(const [x,z,yaw] of [[-108.5,99,-.59],[-99.4,110,2.39],[-88,98,1.1],[-128,116,-1.3]])
    asset('chair',x,.03,z,yaw,.69,1.05,1.08);
  for(const z of [93.3,98.6])fixture(-104,12.23,z);
  for(const x of [-112,-96])fixture(x,3.83,99);
  light(-104,3.46,97,10,[.77,1.06,1.21]);
  // Recovery bays, linen rails and integrated wall panels.
  for(const l of [0,1]){
    const y=4.2*l;
    for(const x of [-117,-91])for(const zz of [121,133]){
      for(const dx of [-2,2]){
        bed(x+dx,y+.03,zz+3.12,dx>0&&l===1);
        B(x+dx,y+1.67,zz+.16,2.58,.42,.17,enamel,0,4);
        for(let k=-2;k<=2;k++)roll(x+dx+k*.31,y+1.75,zz+.282,.12,.21,k===1?ochre:alum);
      }
      B(x,y+3.68,zz+2.6,.065,.11,5,alum,0,4);
      // The hanging divider is draped on this track by detailNexus.
      if(typeof STREET_DETAIL!=='undefined')STREET_DETAIL.curtains.push([x,y,zz]);
      solid(x-.08,x+.08,y+1.01,y+3.6,zz+.34,zz+1.95);
    }
  }
  bed(-118,.03,107);bed(-116,.03,112,true);
  desk(-117,0,119,6.5);desk(-91,0,119,6.5);
  desk(-118,4.2,101.8,5.72);desk(-91,4.2,101.8,5.72);
  for(const [x,y,z,a] of [[-91,.03,107,0],[-91,8.4,107,0],[-117,8.4,128,pi]]){
    asset('scanner',x,y,z,a,2.55,2.34,3.42);
    light(x,y+1.5,z+1.45,4,[.041,.87,1.2]);
  }
  // Articulated surgical lamps. Recessed LED lenses, boom and real pedestal.
  for(const x of [-117,-91]){
    const z=110,y=4.2;
    roll(x,y+.012,z,1.175,.023,ink,0,24);
    roll(x,y+.045,z,1.055,.062,rubber,0,24);
    roll(x,y+.47,z,.55,.94,alum);roll(x,y+.13,z,1,.2,slate);
    wall(x,y+.99,z,.93,.21,2.31,slate,4);
    for(let k=-1;k<=1;k++)getG().rbox(pT(M,x,y+1.16+(k>0?.087:0),z+k*.76,0,k>0?-.235:0),.89,.135,.731,.048,jade,0,15,2);
    for(const s of [-1,1]){
      B(x+s*.49,y+1.05,z,.048,.04,2.13,alum,0,4);
      for(let i=-2;i<=2;i++){
        B(x+s*.472,y+.984,z+i*.46,.074,.135,.077,enamel,0,4);
        B(x+s*.515,y+.992,z+i*.46,.026,.06,.027,ink,0,4);
      }
      B(x+s*.736,y+1.14,z+.21,.45,.099,.296,slate,0,4);
      beam(x+s*.32,y+.87,z+.21,x+s*.72,y+1.09,z+.21,.061,alum);
    }
    const u=x+2.2;
    for(const dx of [-.38,.38])for(const dz of [-.29,.29]){
      roll(u+dx,y+.48,z+dz,.042,.82,alum);
      roll(u+dx,y+.079,z+dz,.116,.139,rubber);
    }
    for(const h of [.27,.87])B(u,y+h,z,.87,.067,.67,alum,0,4);
    solid(u-.41,u+.41,y,y+.94,z-.31,z+.31);
    B(u,y+.92,z,.67,.031,.49,bone,0,4);
    for(let i=0;i<5;i++)roll(u-.25+.124*i,y+1.013,z+.096,.077,.16,i%2?jade:enamel);
    B(u+.09,y+.958,z-.135,.37,.038,.142,sea,.13,15);
    for(const s of [-1,1]){
      const u=x+1.31*s,t=z+.52*s;
      beam(x,y+3.85,z,u,y+3.53,t,.118,enamel);
      roll(u,y+3.19,t,.127,.72,alum);roll(u,y+2.8,t,.85,.15,enamel,0,20);
      for(let i=0;i<7;i++){
        const a=i*pi/3;
        roll(u+(i===6?0:.247*Math.cos(a)),y+2.713,t+(i===6?0:.247*Math.sin(a)),.175,.04,lamp,1.63,8);
      }
    }
    light(x,y+2.3,z,4.6,[1.27,1.78,1.71]);vital(x-1.51,y,z,true);
    desk(x,y,119,5.8);
  }
  // Broken containment gallery. Clear center, sealed ends and a breached pod.
  for(let i=0;i<6;i++){
    const x=-104+(i%2?4:-4),z=124+Math.floor(i/2)*6,y=8.4, broken=i===2;
    const led=broken?rose:sea;
    for(const h of [.04,.31,3.39,3.73]){
      roll(x,y+h,z,2.64,.085,alum,0,24);
      for(let j=0;j<12;j++){
        const a=j*pi/6;
        B(x+1.278*Math.sin(a),y+h,z+1.278*Math.cos(a),.145,.13,.116,ink,0,4,a);
      }
    }
    for(const dz of [-.42,.42]){
      const side=x<-104?-1:1;
      beam(x,y+3.69,z+dz,x+side*4.9,y+3.69,z+dz,.126,alum);
      beam(x+side*4.84,y+3.69,z+dz,x+side*4.84,y+.14,z+dz,.14,alum);
    }
    B(x,y+.013,z-1.55,2.6,.024,.33,ink,0,4);
    for(let j=0;j<20;j++)B(x-1.21+j*.128,y+.027,z-1.55,.058,.017,.31,alum,0,4);
    for(const h of [.19,3.51]){
      roll(x,y+h,z,2.51,.38,slate,0,22);
      roll(x,y+h+(h<1?.18:-.18),z,2.42,.082,led,.96,22);
    }
    if(!broken)solid(x-1.04,x+1.04,y,y+3.7,z-1.04,z+1.04);
    for(let j=0;j<12;j++){
      const a=j*pi/6;
      if(broken&&Math.cos(a)<-.1)continue;
      const u=x+1.07*Math.sin(a),v=z+1.07*Math.cos(a);
      WORLD.glass.push({m:M4.trs(M4.create(),u,y+1.84,v,0,a,0,.567,2.97,.032),c:[.12,.41,.43]});
      if(j%3===0){roll(u,y+1.86,v,.11,3,alum);B(u,y+1.96,v,.115,2.61,.047,led,.66,0,a)}
    }
    if(broken){
      for(let k=0;k<38;k++) B(x+R()*2.5-1.25,y+.02,z-R()*2,.11+R()*.165,.03,.139,tile,.1,4,R()*pi);
      board(x,y+1.43,z+1,1.7,.42,pi,'TRANSFER 07','00:13   /   NO SIGNAL',true);
      for(let k=0;k<4;k++){
        const a=x-.6+k*.29;
        getG().tube([[a,y+3.52,z],[a,y+2.93,z-.3],[a+.16,y+2.43,z-.53],[a+.11,y+1.92+R()*.47,z-.43]],[.044,.041,.034,.029],k%2?rubber:ochre,0,4,6);
      }
      B(x+1.25,y+.214,z-2.33,1.48,.416,.77,bone,0,4,.24);
      for(let j=0;j<5;j++)B(x+.88+j*.15,y+.429,z-2.33,.051,.02,.41,slate,0,4,.24);
    }else{
      for(let j=-2;j<=2;j++)beam(x+j*.19,y+3.37,z,x+j*.09,y+1.13+R()*.42,z+.18,.023,rubber);
    }
    light(x,y+1.4,z-1.2,5,broken?[1.9,.068,.025]:[.1,.87,.88]);
  }
  for(const x of [-117,-91]){
    for(const z of [101.6,119,140]){
      desk(x,8.4,z,6.8);
      // Countertop test equipment, with a recessed bay and an open sample tray.
      const u=x+1.96;
      B(u,9.414,z,1.22,.13,.77,rubber,0,4);
      for(const s of [-1,1])B(u+s*.535,9.811,z,.138,.756,.77,enamel,0,4);
      B(u,9.77,z+.322,.977,.68,.117,slate,0,4);
      B(u,10.15,z,1.23,.274,.787,bone,0,4);
      B(u,10.133,z-.397,.873,.126,.026,ink);
      for(let j=0;j<6;j++)B(u-.34+j*.093,10.136,z-.414,.065,.045,.016,j%5?sea:ochre,.84);
      B(u,9.494,z-.193,.87,.057,.63,alum,0,4);
      for(let j=0;j<5;j++)roll(u-.3+j*.152,9.616,z-.27,.103,.184,j===2?ochre:jade,.11);
      for(let i=0;i<10;i++){
        const u=x-2.85+i*.18,h=R()*.2+.15;
        roll(u,9.35+h/2,z,.101,h,i%3?alum:jade,.08,7);
        roll(u,9.36+h,z,.093,.037,i%4?enamel:ochre,0,7);
      }
    }
  }
  for(let i=0;i<34;i++)B(-103+R()*4-2,.043,95+R()*7,.18,.008,.26,i%6?bone:jade,0,0,R()*pi);
  // Crown and helipad, accessible via both rear stairwells.
  setG('near');
  for(const x of [-117,-91]){
    const h=x===-117?42:29;
    wall(x,12.6+h/2,99,16,h,13,slate,1.1);
    for(const s of [-1,1])B(x+7.91*s,12.6+h/2,99,1,h,14.2,bone,0,16);
    for(let k=0;k<Math.floor(h/3.35);k++){
      B(x,13.12+k*3.35,98.93,16.83,.36,13.54,alum,0,4);
      if(k%3===2)B(x,13.37+k*3.35,92.17,15,.13,.19,sea,.62);
    }
    B(x,12.6+h,99,17,.97,14,alum,0,4);B(x,13.3+h,99,17.24,.19,14.14,sea,.82);
    for(let j=0;j<3;j++)B(x-4+j*4,14+h,99,3,2.3,6,slate,0,4);
    for(const [w,b] of [[1.45,5.87],[5.87,1.45]])B(x,9+h,91.74,w,b,.33,sea,1.12);
  }
  for(const x of [-131,-77])guard(91,141,12.6,x,true);
  for(const z of [91,141])guard(-131,-77,12.6,z);
  roll(-104,12.63,124,23.8,.06,slate,0,48);
  roll(-104,12.668,124,20.7,.025,ochre,.17,48);roll(-104,12.685,124,19.85,.028,ink,0,48);
  for(const x of [-107,-101])B(x,12.704,124,1.36,.027,9,enamel,.23);
  B(-104,12.704,124,6,.027,1.33,enamel,.23);
  for(let j=0;j<16;j++)roll(-104+11.42*Math.cos(j*pi/8),12.73,124+11.42*Math.sin(j*pi/8),.32,.14,sea,1.21);
  setG('props');
  WORLD.supplies.push({kind:'terminal',x:-132.5,z:90,ry:pi,d:'nexus'},
    {kind:'cache',x:-112,z:138.5,d:'nexus'},{kind:'cache',x:-78.5,z:96,d:'nexus'});
}

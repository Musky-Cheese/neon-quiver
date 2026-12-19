/* Sector 7 Central.
 * Coordinates in metres. The station, Metro and elevated line use the same
 * train sections. Local +X follows the track, Y starts at the boarding sill.
 * All geometry goes through the city's static spatial batches and materials.
 */
const CENTRAL = (() => {
  const half = Math.PI / 2, both = [-1, 1];
  const ink = [.017,.025,.039], seal = [.012,.015,.022], frame = [.082,.127,.158],
    steel = [.32,.365,.38], pale = [.62,.64,.6], stone = [.25,.26,.25],
    teal = [.018,.31,.32], ochre = [.64,.258,.043], red = [.64,.058,.033],
    ice = [.6,.88,1], gold = [1,.48,.068], white = [1,.88,.63], stop = [1,.035,.016];

  // Compose a small rigid part in local space. Only orthogonal rotations are
  // allowed for pieces with a collision proxy (the world uses AABBs).
  function kit(g, ox=0, oy=0, oz=0, angle=0) {
    const basis = M4.trs(M4.create(),ox,oy,oz,0,angle,0,1,1,1);
    const a = M4.create(), m = M4.create();
    const point = (x,y,z) => M4.pt(basis,x,y,z,[]);
    const tr = (x,y,z,w=1,h=1,d=1,ry=0,rx=0,rz=0) =>
      M4.mul(m,basis,M4.trs(a,x,y,z,rx,ry,rz,w,h,d));
    const box = (x,y,z,w,h,d,c=frame,mat=4,e=0,ry=0,rx=0,rz=0) =>
      g.box(tr(x,y,z,w,h,d,ry,rx,rz),c,e,mat);
    const bevel = (x,y,z,w,h,d,r,c,mat=4,rx=0) =>
      g.rbox(tr(x,y,z,1,1,1,0,rx),w,h,d,r,c,0,mat,1);
    const cyl = (x,y,z,d,h,c,rx=0,rz=0,n=10,e=0,mat=4) =>
      g.cyl(tr(x,y,z,d,h,d,0,rx,rz),c,e,mat,n);
    const beam = (u,v,w,c=frame,d=w,e=0) =>
      g.box(M4.mul(m,basis,M4.align(a,...u,...v,w,d)),c,e,4);
    const section = (x,y,z,len,path,c,mat=4,ry=half) =>
      g.extrude(tr(x,y,z,1,1,1,ry),path,len,c,0,mat);
    const glass = (x,y,z,w,h,d,ry=0,rx=0,rz=0,inside=false) =>
      WORLD.glass.push({ m:tr(x,y,z,w,h,d,ry,rx,rz).slice(), c:[.11,.25,.3],inside });
    const light = (x,y,z,r,c,daylight) => WORLD.lights.push({p:point(x,y,z),r,c,shop:true,daylight});
    function block(x,y,z,w,h,d,walkable=false) {
      const [x0,y0,z0] = point(x-w/2,y-h/2,z-d/2), [x1,y1,z1] = point(x+w/2,y+h/2,z+d/2);
      const b = {x0:Math.min(x0,x1),x1:Math.max(x0,x1),y0,y1,z0:Math.min(z0,z1),z1:Math.max(z0,z1)};
      if (walkable) b.walkable = true;
      WORLD.boxes.push(b);
      return b;
    }
    const panel = (x,y,z,ry,w,h,key,k=1,rx=0) => {
      WORLD.signs.push({tex:graphic(key),m:tr(x,y,z,w,h,1,ry,rx).slice(),
        col:[k,k,k],mode:0,seed:87.4,add:false});
    };
    return {box,bevel,cyl,beam,section,glass,light,block,panel,point};
  }

  // Art is local, cached by face, and shares the 512 x 128 non-additive atlas.
  // The station clock, departure boards and abandoned tickets all agree on
  // the last service before evacuation, 23:17.
  const plates = new Map();
  function graphic(key) {
    if (plates.has(key)) return plates.get(key);
    const cv = document.createElement('canvas'); cv.width=512; cv.height=128;
    const c = cv.getContext('2d');
    const dark='#06141c', frost='#ddf4eb', blue='#51e5f3', orange='#ffc454', danger='#ff7051';
    function rect(x,y,w,h,col) { c.fillStyle=col; c.fillRect(x,y,w,h); }
    function label(str,x,y,size,col,max=504) {
      c.fillStyle=col; c.font='700 '+size+'px "Quiver Cn",sans-serif'; c.fillText(str,x,y,max);
    }
    rect(0,0,512,128,dark);
    if (key==='disruption') {
      rect(0,0,512,25,'#64281e');
      label('SERVICE UPDATE   /   CENTRAL',10,18,19,frost);
      label('23:17',446,18,19,orange);
      label('FLOOD   /   LINE 3',12,71,43,danger);
      label('Use the east footbridge',13,101,26,frost);
      label('Keep clear of the lower tunnels',13,123,21,orange);
      for(let i=0;i<8;i++) rect(420+i*11,36,5,39,danger);
      for(let i=1;i<128;i+=3) rect(0,i,512,1,'rgba(0,0,0,.22)');
    } else if (key==='depart' || key==='signal') {
      rect(0,0,512,24,'#134051');
      label(key==='depart'?'DEPARTURES   /   LOCAL + RAPID':'OPERATIONS   /   SOUTH CUT',10,18,19,frost);
      label('23:17',446,18,19,orange);
      const names = key==='depart'?['Port Seven','Sakura','Warrens','Port Seven']:['Power','Points','Brake line','Crossing'];
      names.forEach((name,i)=>{
        const v = 47+24*i;
        rect(0,v-19,512,21,i%2?'#16282c':'#0e2128');
        label('0'+(1+i),10,v-2,20,orange); label('23:'+[17,22,31,45][i],64,v-2,20,frost);
        label(name.toUpperCase(),160,v-2,20,frost);
        label((key==='signal'?['OFFLINE','LOCKED','FAULT','CLEAR']:['BOARDING','HELD','CANCELLED','CANCELLED'])[i],370,v-2,19,i===0?blue:danger);
      });
      for (let k=1;k<128;k+=3) rect(0,k,512,1,'rgba(0,0,0,.22)');
    } else if (key==='route') {
      label('S7   /   CENTRAL',12,30,26,frost); label('LOCAL     03',381,30,24,orange);
      rect(24,61,461,9,orange);
      ['Sakura','West','Central','Freight','Port'].forEach((s,i)=>{
        const x=27+i*113;
        if (i===2) rect(x-18,48,36,35,danger);
        c.fillStyle=frost; c.beginPath(); c.arc(x,65,12,0,TAU); c.fill();
        rect(x-4,61,8,8,dark); label(s,Math.max(x-25,5),115,23,frost,92);
      });
    } else if (key==='crew' || key==='evac') {
      const emergency=key==='evac', color=emergency?danger:blue;
      rect(0,0,128,128,color);
      label(emergency?'!':'S7',emergency?47:12,97,91,dark,101);
      label(emergency?'EVACUATE':'TRANSIT',142,60,49,frost,353);
      label(emergency?'LEAVE BAGS ON BOARD':'CENTRAL  /  FLEET 307',143,105,31,color,356);
    } else if (key==='fare') {
      label('S7   /   SINGLE FARE',12,23,21,frost); rect(342,0,170,128,'#113d49');
      rect(14,35,121,37,'#07586b'); rect(142,35,190,37,'#224452');
      rect(14,79,318,41,'#17313d');
      label('LOCAL',23,61,22,frost); label('TRANSFER',151,61,22,frost);
      label('Destination    /   Port Seven',22,106,22,orange);
      label('TAP TO PAY',355,30,23,blue);label('320',367,102,63,frost);
    } else {
      const [code,title,sub] = key.split('|');
      const col = code==='M3'? '#ff6491' : ['S7','01','02','i'].includes(code)?blue:orange;
      rect(0,0,103,128,col); rect(103,0,409,5,col);
      label(code,11,92,78,dark,83);label(title,120,sub?69:92,sub?57:77,frost,379);
      if (sub) label(sub,121,109,30,col,374);
    }
    const tex = canvasTex(cv); plates.set(key,tex); return tex;
  }

  function board(k,x,y,z,ry,w,key,hang=0) {
    const h=w/4;
    k.box(x,y,z,w+.14,h+.14,.16,seal,4,0,ry);
    if (hang) for (const s of both) k.box(x+s*w*.36*Math.cos(ry),y+(h+hang)/2,z-s*w*.36*Math.sin(ry),.055,hang,.055);
    k.panel(x+.086*Math.sin(ry),y,z+.086*Math.cos(ry),ry,w,h,key,1.03);
  }

  // Wheels, axle boxes, spring pack and brake yoke. The low-floor units
  // have a shallow running gear envelope below the continuous passenger deck.
  function bogie(k,x,rail,freight) {
    const {box,cyl} = k, r=freight?.34:.139, y=rail+r, scale=freight?1:.46;
    box(x,y+.04*scale,0,2.4,.18*scale,1.34,ink);
    for (const s of both) {
      const z=s*.72;
      for (const t of both) {
        const p=x+t*.82;
        cyl(p,y,z,r*2,.18,steel,half,0,12);
        cyl(p,y,z+s*.11,r*1.55,.075,ink,half);
        cyl(p,y,z+s*.38,r*.79,.24,steel,half,0,8);
      }
      box(x,y+.04*scale,s,2.15,.125*scale,.13,frame);
      box(x,y+.15*scale,s,.82,.13*scale,.21,ink);
      for(const dx of [-.28,.28]) box(x+dx,y,s*1.07,.12,.27*scale,.13,steel);
    }
  }

  // The cab narrows towards the crown. Join successive rings of the
  // windscreen and nose with facet normals instead of applying a black decal.
  function cab(k,g,dir,stripe,code,high) {
    const {box,cyl,beam,point,panel,light,glass} = k;
    const contour = [[-.1,1.39,1.12],[.14,1.5,1.42],[.52,1.59,1.58],[.8,1.59,1.55],
      [.98,1.55,1.48],[2.12,1.39,.96],[2.38,1.28,.83],[2.58,1.1,.5],[2.7,.78,.24]];
    const row = ([y,w,d]) => [[0,-w],[d*.72,-w],[d*.94,-w*.82],[d,-w*.62],
      [d,w*.62],[d*.94,w*.82],[d*.72,w],[0,w]].map(([a,b])=>point(dir*(7.23+a),y,b));
    const rings=contour.map(row);
    for (let i=1;i<rings.length;i++) {
      const upper=rings[i], lower=rings[i-1];
      for (let j=0;j<7;j++) {
        if(!high && i===5 && j===3) continue;  // opening for the laminated front pane
        const a=lower[j], b=lower[j+1], c=upper[j+1], d=upper[j];
        const u=b.map((v,n)=>(v-a[n])*(-dir)),v=d.map((w,n)=>w-a[n]);
        const normal=norm3([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
        const wind=i===5 && j!==1 && j!==5;
        const color=wind?[.095,.21,.285]:i===2?stripe:i===3||i===4||i===5||i===6?ink:i===1?frame:pale;
        if(dir>0) g.quad(null,a,d,c,b,normal,color,wind?.1:0,wind?10:11);
        else g.quad(null,a,b,c,d,normal,color,wind?.1:0,wind?10:11);
      }
    }
    box(dir*7.34,2.68,0,.28,.055,1.57,pale,11);
    box(dir*7.22,1.26,0,.16,2.6,2.96,frame);
    if(!high) {
      // A real cab behind the raked glass. The end bulkhead keeps the
      // driver compartment separate from the public gangway.
      glass(dir*8.444,1.551,0,.027,1.276,1.988,0,0,dir*.428);
      box(dir*7.748,1.884,0,.946,.087,2.12,ink,15);
      box(dir*7.443,1.331,-.336,.169,.832,.632,seal,15);
      box(dir*7.458,1.771,-.336,.19,.278,.538,teal,15);
      box(dir*7.958,.945,0,.949,.287,2.018,frame);
      box(dir*7.919,1.207,.227,.179,.277,.528,ink);
      box(dir*8.028,1.226,.227,.019,.117,.373,ice,0,.345);
      for(const side of both) {
        beam([dir*8.729,.978,side*.956],[dir*8.214,2.151,side*.841],.072,seal);
        beam([dir*8.511,.966,side*1.305],[dir*8.009,2.161,side*1.142],.045,frame);
      }
      light(dir*7.843,1.634,0,1.886,[.171,.428,.478]);
    }
    box(dir*7.125,1.09,0,.05,2.18,1.02,ink,15);
    box(dir*7.09,1.55,0,.035,.93,.84,seal,10);
    box(dir*7.02,.65,-.42,.09,.055,.14,steel);
    box(dir*8.165,2.24,0,.075,.32,1.58,ink,4,0,0,0,dir*.44);
    panel(dir*8.205,2.27,0,dir*half,1.49,.253,code,.95,-.44);
    beam([dir*8.74,.92,0],[dir*8.19,2.18,0],.045,seal);
    box(dir*8.768,.921,0,.056,.074,1.94,seal);
    box(dir*8.819,.374,0,.056,.153,.689,ink);
    panel(dir*8.854,.365,0,dir*half,.619,.127,'crew',.56);
    for (const s of both) {
      beam([dir*8.759,.927,s*.278],[dir*8.488,1.559,s*.488],.035,seal);
      beam([dir*8.623,1.281,s*.361],[dir*8.38,1.777,s*.622],.025,seal);
      cyl(dir*8.796,.93,s*.278,.067,.049,steel,0,half,8);
      box(dir*8.72,.69,s*1.037,.08,.21,.65,ink,4,0,-dir*s*.42);
      box(dir*8.76,.71,s*1.037,.06,.094,.56,dir>0?white:stop,0,1.95,-dir*s*.42);
      cyl(dir*8.63,.42,s*1.16,.137,.09,dir>0?white:stop,0,half,10,1.1);
      beam([dir*8.612,.127,s*.409],[dir*8.452,-.021,s*1.106],.145,frame);
      beam([dir*8.725,.293,s*.682],[dir*8.599,.256,s*1.08],.062,ink);
      cyl(dir*8.816,.087,s*.253,.172,.359,frame,0,half,9);
      beam([dir*8.76,.111,s*.371],[dir*8.56,-.161,s*.566],.058,seal);
      beam([dir*8.56,-.161,s*.566],[dir*8.388,.042,s*.818],.058,seal);
    }
    box(dir*8.62,.105,0,.82,.22,.43,ink);
    box(dir*8.98,.105,0,.18,.243,.318,steel);
    box(dir*9.05,.1,0,.13,.168,.19,seal);
    cyl(dir*9.13,.101,0,.115,.158,frame,0,half,8);
    if (!high) light(dir*9.54,.74,0,4.5,dir>0?[1.17,.88,.58]:[.98,.055,.03]);
  }

  // The S7 is viewed across the plaza, from below and from a moving cable.
  // Use a recessed, lit saloon and real glazing. The silhouettes belong in the
  // same static cell as the underframe, including the guide rollers and bus.
  function skyCoach(k,index,lit,stripe){
    const {box,cyl,beam,panel}=k;
    for(const d of both){
      const u=d*5.61;
      box(u,-.393,0,1.975,.538,2.532,ink);
      box(u,-.361,0,2.31,.271,2.397,frame);
      box(u,-.205,0,2.821,.128,2.616,steel);
      for(const s of both){
        const z=s*1.339;
        for(const i of both){
          const a=u+i*.686;
          cyl(a,-.547,z,.319,.289,seal,0,0,9);
          box(a,-.44,z,.452,.15,.276,steel);
          box(a,-.419,z+.107*s,.172,.116,.194,frame);
          cyl(a,-.401,z+.208*s,.092,.035,stone,half,0,7);
        }
        box(u,-.264,z,1.281,.192,.083,ink);
        box(u,-.243,z+.044*s,1.066,.048,.035,stone);
        box(d*2.736,1.459,s*1.523,.931,1.168,.14,pale,11);
        box(d*2.553,1.469,s*1.606,.447,.973,.079,ink,10);
        // A small route box in the opposite corner of each door bay.
        box(d*6.471,2.058,s*1.631,1.301,.243,.041,ink);
        if(s===d)panel(d*6.471,2.058,s*1.657,s<0?Math.PI:0,1.199,.188,'S7|SKY LINE',lit?1.16:.28);
        for(const j of both){
          const leaf=d*4.5+j*.618;
          box(leaf,1.403,s*1.629,.845,1.035,.027,seal);
          box(leaf,1.386,s*1.657,.755,.93,.017,lit?[.137,.235,.283]:ink,10,lit?.35:0);
          box(leaf,.337,s*1.628,1.19,.078,.034,pale,4);
        }
        box(d*4.5,1.021,s*1.62,.049,2.04,.054,seal,15);
        box(d*4.5,2.189,s*1.651,.34,.083,.058,lit?ice:stop,0,lit?.68:.271);
        box(d*4.5,-.035,s*1.634,2.551,.083,.17,steel);
        box(d*2.789,.39,s*1.65,.543,.26,.049,frame);
        for(let j=0;j<3;j++)box(d*2.789,.308+j*.079,s*1.678,.5,.039,.018,ink);
      }
      box(0,-.056,d*1.53,14.529,.19,.192,ink);
      box(0,-.089,d*1.634,14.471,.057,.041,steel);
      box(0,-.346,d*1.129,7.939,.341,.237,frame);
      for(let j=-3;j<=3;j++){
        box(j*1.137,-.371,d*1.263,.945,.267,.044,ink);
        box(j*1.137,-.452,d*1.286,.921,.071,.027,stone);
      }
      box(0,1.486,d*1.61,4.593,.045,.043,steel);
      box(0,.911,d*1.627,4.61,.086,.092,seal,15);
      box(0,2.086,d*1.586,4.58,.111,.034,ink);
      panel(1.449*d,1.819,d*1.61,d<0?Math.PI:0,.975,.151,index===1?'evac':'route',lit?.543:.171);
      // Lower the smoked blind in one section. Its position and the
      // abandoned service card vary between cars.
      const blind=index===1?.432:index===3?.299:.126;
      box((index%2?-1:1)*1.504,1.977-blind/2,d*1.465,1.377,blind,.024,frame,15);
      box((index%2?-1:1)*1.504,1.974-blind,d*1.465,1.39,.027,.046,steel);
      box(-.683*d,1.511,d*1.562,.125,.186,.021,ochre);
      for(let i=0;i<3;i++)box(-.683*d,1.516-i*.026,d*1.58,.084,.012,.018,ink);
      box(0,1.941,d*.867,5.49,.045,.04,steel);
      box(0,.504,d*1.202,4.411,.569,.321,ink);
      box(0,.811,d*1.202,4.38,.117,.334,stripe,15);
      for(let j=-3;j<=3;j++){
        const x=j*.653+.09*Math.sin(index*1.792+j);
        box(x,1.837,d*.867,.027,.214,.029,seal);
        box(x,1.724,d*.867,.127,.035,.043,ochre);
        if(j%3===0)cyl(x-.14,1.118,d*.858,.056,2.2,steel,0,0,6);
      }
      const bulb=index%2?white:[.732,.927,1];
      box(0,2.186,d*.769,5.824,.15,.557,lit?bulb:steel,0,lit?.87:0);
      for(let j=-1;j<=1;j++){
        const on=lit&&(j!==-1||index!==1);
        box(j*1.707,2.102,d*.836,1.514,.084,.156,on?bulb:stone,0,on?2.15:0);
      }
      box(0,2.037,d*1.446,4.484,.139,.063,lit?bulb:stone,0,lit?.433:0);
    }
    box(0,2.253,0,14.481,.089,2.762,lit?[.565,.583,.55]:frame,0,lit?.902:0);
    for(const d of both){
      beam([d*2.61,2.861,-.68],[d*3.141,3.486,-.68],.074);
      beam([d*2.61,2.861,.68],[d*3.141,3.486,.68],.074);
      box(d*3.143,3.483,0,.152,.092,1.62,ink);
    }
  }
  function coach(g,x,y,z,angle,index,n,line) {
    const k=kit(g,x,y,z,angle), {box,beam,cyl,glass,section,block,panel,light}=k;
    const mono=line===0, metro=line===3, lit=mono?index!==2:metro?index===1:line===1 || index!==0;
    if(!mono&&typeof STREET_DETAIL!=='undefined')STREET_DETAIL.coaches.push({x,y,z,angle,index,line,lit});
    const stripe=metro?[.6,.028,.142]:line===1?teal:red;
    const code=metro?'M3|WEST':mono?'S7|SKY LINE':line===1?'01|PORT SEVEN':'02|SAKURA';
    const nose=index===0?-1:index===n-1?1:0;
    // A welded arch over a continuous aisle. The bottom lip doubles as the
    // door track. Air conditioner, radiator bank and a folded pantograph above.
    section(0,0,0,14.5,[[-1.61,2.28],[1.61,2.28],[1.61,2.41],[1.49,2.56],[1.22,2.69],[.86,2.74],[-.86,2.74],[-1.22,2.69],[-1.49,2.56],[-1.61,2.41]],pale,11);
    box(0,-.086,0,14.54,.172,3.18,frame);
    box(0,.004,0,14.51,.011,2.96,[.137,.154,.153],mono?15:42);
    box(0,2.78,0,7,.17,1.92,ink);
    section(0,0,0,6.85,[[-.86,2.85],[.86,2.85],[.68,3.07],[-.68,3.07]],steel);
    for(let j=0;j<8;j++) box(j*.68-2.38,3.079,0,.33,.023,1.14,frame);
    if (!mono) {
      for(const t of both) bogie(k,t*5.94,metro?-.38:-.31,false);
      if(index===1) {
        for(const s of both) {
          beam([4,2.76,s*.49],[5.82,3.12,s*.49],.05);
          beam([5.82,3.12,s*.49],[4.54,3.58,s*.49],.05,steel);
        }
        box(4.54,3.58,0,.23,.09,1.93,ink);
      }
      block(0,-y/2,0,15,y,3.23,true);
      block(0,2.505,0,14.5,.45,3.18);
      if (nose) block(nose*7.98,1.14,0,1.83,2.82,2.98);
    }else{
      box(0,-.37,0,13.8,.62,1.99,frame);
      skyCoach(k,index,lit,stripe);
    }

    for(const s of both) {
      const side=s*1.53;
      box(0,2.24,side,14.5,.16,.16,stripe,11);
      box(0,2.34,s*1.615,14.51,.058,.022,lit?ice:steel,0,lit?.46:0);
      box(0,2.04,s*1.42,14.39,.23,.12,frame);
      // Cast-in waist rail, sash and three individually recessed windows.
      box(0,.44,side,6.48,.89,.16,pale,11);
      box(0,.355,s*1.62,6.48,.292,.03,stripe,11);
      box(0,.142,s*1.617,6.48,.048,.027,steel);
      box(0,.925,side,6.48,.09,.21,ink);
      box(0,2.06,side,6.48,.2,.16,ink);
      for(const j of [-1,0,1]) {
        const u=j*1.51;
        glass(u,1.465,s*1.51,1.43,1.01,.028);
        box(u,1.753,s*1.534,1.41,.034,.046,steel);
        if(j!==1) box(u+.755,1.465,side,.091,1.015,.16,ink);
      }
      if(!mono) {
        // Seats occupy the two marginal strips. The centre 2.25 m stays
        // entirely clear for a 1.5 m nav cell and two .35 m clearance pads.
        const seat=index%2?[.053,.123,.184]:[.013,.173,.187];
        box(0,.215,s*1.329,4.488,.391,.333,frame);
        box(0,.105,s*1.265,4.452,.194,.229,ink);
        k.bevel(0,.442,s*1.283,4.49,.129,.444,.058,seat,41);
        k.bevel(0,.707,s*1.405,4.48,.489,.137,.064,seat,41,s*.165);
        box(0,.313,s*1.159,4.467,.04,.024,steel);
        box(0,.419,s*1.057,4.379,.018,.022,teal,0,.219);
        // Individual seat backs, textile piping and the priority end bay.
        for(let j=0;j<8;j++) {
          const u=(j-3.5)*.553;
          box(u,.727,s*1.327,.521,.369,.029,j===0&&s>0?ochre:seat,41,0,0,s*.165);
          box(u,.887,s*1.339,.485,.031,.032,j===0&&s>0?gold:steel,15);
        }
        for (let j=-3;j<=3;j++) {
          box(j*.553,.506,s*1.287,.013,.009,.36,ink,15);
          if(j%2===0) {
            const u=j*.604;
            box(u,1.977,s*.889,.041,.228,.014,seal,15);
            // Radiused grab handles with a wide lower grip.
            const loop=[[0,1.866],[.029,1.855],[.073,1.774],[.075,1.757],[.069,1.747],[.048,1.741],
              [-.048,1.741],[-.069,1.747],[-.075,1.757],[-.073,1.774],[-.029,1.855],[0,1.866]];
            g.tube(loop.map(([dx,h])=>k.point(u+dx,h,s*.89)),loop.map(([,h])=>h<=1.748?.016:.012),gold,0,15,8);
          }
        }
        box(0,2.094,s*.89,5.62,.044,.044,steel);
        box(0,1.887,s*1.31,4.58,.042,.317,frame);
        block(0,1.045,s*1.376,6.47,2.102,.507);
        for(const t of both) {
          const u=t*2.275;
          glass(u,.99,s*1.23,.036,1.012,.36,0,0,0,true);
          cyl(u,1.141,s*1.027,.058,2.29,steel,0,0,7);
          for (const h of [.041,2.236]) cyl(u,h,s*1.027,.123,.083,frame,0,0,7);
          beam([u,2.11,s*1.027],[u,2.11,s*.874],.044);
          cyl(u,1.17,s*1.027,.081,.328,gold,0,0,12,0,15);
          box(u,.784,s*1.233,.036,.056,.414,ochre);
          beam([u,.652,s*1.028],[u,.652,s*1.427],.042,steel);
          box(u,2.139,s*1.318,.048,.392,.083,steel);
          box(t*3.179,.602,s*1.624,.043,1.19,.031,ink);
          panel(t*2.742,.646,s*1.615,s<0?Math.PI:0,.683,.164,'crew',.47);
          box(t*2.713,1.461,side,.942,1.075,.163,frame);
          box(t*2.72,1.451,s*1.623,.791,.914,.037,ink,10);
          // The suspended destination displays sit on the inside of the
          // lintel. A route diagram can be read from the bench opposite.
          panel(t*4.5,2.053,s*1.353,s>0?Math.PI:0,1.53,.223,'route',lit?.9:.29);
        }
      }
      for(const t of both) {
        const u=t*4.5;
        box(t*6.51,1.065,side,1.502,2.19,.16,pale,11);
        box(t*6.51,.355,s*1.62,1.502,.292,.03,stripe,11);
        box(t*6.51,1.51,s*1.628,.86,.91,.03,ink,10);
        box(u,-.007,side,2.55,.036,.242,ochre);
        if (!mono) {
          block(t*6.615,1.045,s*1.376,1.77,2.102,.507);
          box(t*6.54,.194,s*1.315,1.46,.38,.32,frame);
          box(t*6.51,1.411,s*1.439,.921,.699,.046,ink,15);
          panel(t*6.51,1.485,s*1.408,s>0?Math.PI:0,.842,.358,index===1?'evac':'route',.731);
          box(t*6.51,1.193,s*1.397,.518,.061,.068,lit?ice:steel,0,.33);
          for (const j of both) {
            // Sliding leaves retract into half-height pockets, their leading
            // seals and yellow grab strips visible at both jambs.
            const p=u+j*1.407;
            box(p,1.066,s*1.61,.309,2.16,.092,stripe,11);
            box(p,1.417,s*1.663,.204,.944,.021,ink,10);
            box(p-j*.145,1.086,s*1.541,.047,2.16,.245,ink,15);
            box(p-j*.174,1.043,s*1.513,.023,1.446,.083,gold,0,.24);
          }
          box(u,2.235,s*1.622,.39,.06,.056,lit?ice:stop,0,lit?.71:.38);
          panel(t*6.513,2.061,s*1.636,s<0?Math.PI:0,1.165,.229,code,lit?.8:.2);
          // Stainless threshold, stepped out of the standing water on Line 3.
          if(metro) {
            box(u,-.331,s*1.866,2.45,.219,.54,steel);
            block(u,-.33,s*1.866,2.45,.22,.54,true);
            box(u,-.219,s*2.094,2.45,.015,.069,ochre);
          }
        } else {
          for(const j of both) {
            box(u+j*.618,1.064,s*1.528,1.186,2.18,.16,stripe,11);
          }
        }
      }
      if(!mono) {
        box(0,2.266,s*.57,13.79,.054,.247,ink);
        for (const t of [-1,0,1]) box(t*4.386,2.232,s*.57,4.16,.025,.132,lit?white:steel,43,lit?.945:0);
        box(0,.014,s*.91,14.4,.01,.041,ochre,0,.25);
        box(0,2.257,s*.251,14.293,.061,.034,steel);
      }
    }
    if(!mono) {
      for (const u of [-5,0,5]) {
        box(u,2.253,0,1.344,.07,.409,frame);
        for(let j=-4;j<=4;j++) box(u+.138*j,2.211,0,.067,.023,.356,ink);
        box(u,.012,0,.018,.007,1.865,steel);
      }
      const r=mulberry(718+index+line*41);
      for(let j=0;j<9;j++) {
        const u=r()*12-6, v=r()*1.708-.854;
        box(u,.022+j*.0005,v,.144,.004,.079,j%4?stone:ochre,0,.036,r()*Math.PI);
      }
      if(index===1) {
        k.bevel(-1.117,.618,1.234,.414,.226,.263,.078,metro?ochre:line===1?seal:red,15);
        beam([-1.29,.68,1.243],[-1.1,.86,1.244],.035,seal);
        beam([-.934,.68,1.244],[-1.1,.86,1.244],.035,seal);
        cyl(-.517,.074,1.023,.119,.293,steel,half,0,8);
        cyl(-.517,.074,.877,.064,.056,red,half,0,8);
        panel(0,1.496,1.49,Math.PI,.802,.231,'evac',.589);
      }
    }
    if(nose) cab(k,g,nose,stripe,code,mono);
    if(index<n-1) {
      // Continuous concertina gangways. No solid end caps between cars.
      box(7.5,-.058,0,.53,.127,2.75,steel);
      box(7.5,2.388,0,.54,.31,2.94,seal);
      for (const s of both) {
        box(7.5,1.12,s*1.404,.56,2.28,.249,seal,15);
        for(let j=0;j<4;j++) box(7.302+j*.132,1.14,s*1.401,.068,2.334,.365,frame,15);
      }
    }
    if(!mono) {
      if(lit) for(const u of [-4.5,0,4.5]) light(u,1.936,0,4.7,line===1?[.94,.88,.68]:[.741,.841,.938],.377);
      else light(-4.5,1.975,0,4.5,[.64,.065,.023],.243);
    }
  }
  function train(g,x,y,z,line,count) {
    const angle=line===3?-half:0;
    for(let i=0;i<count;i++) {
      const u=(i-(count-1)/2)*15;
      coach(g,x+Math.cos(angle)*u,y,z-Math.sin(angle)*u,angle,i,count,line);
    }
    if(line===3) WORLD.indoor.push({x0:x-1.62,x1:x+1.62,z0:z-count*7.5,z1:z+count*7.5,y1:y+2.32});
  }

  function wagon(g,x,z,kind,containers,dir=1) {
    const k=kit(g,x,0,z,dir===1?0:Math.PI), {box,cyl,section,beam,light,panel,block}=k;
    bogie(k,-4.69,.27,true); bogie(k,4.69,.27,true);
    box(0,.85,0,13.23,.345,2.22,ink);
    box(0,1.017,0,13.49,.106,2.96,steel);
    for(const s of both) {
      box(0,.819,s*1.353,13.21,.281,.14,frame);
      for(let j=-3;j<=3;j++) box(j*2,.835,s*1.43,.456,.087,.022,gold,0,.38);
      box(s*6.93,.802,0,.69,.22,.319,ink);
      box(s*7.187,.85,0,.278,.274,.46,steel);
      for(const d of both) cyl(s*6.79,.853,d*.938,.318,.369,frame,0,half);
    }
    block(0,.533,0,13.48,1.07,2.93);
    if(kind==='loco') {
      // Offset switcher cab, long engine bonnet, oil cooler and side decks.
      section(-1.55,0,0,9.51,[[-.977,1.06],[.977,1.06],[.977,3.53],[.749,3.77],[-.749,3.77],[-.977,3.53]],ochre,11);
      section(0,0,0,2.874,[[2.13,1.066],[6.59,1.066],[6.59,1.692],[6.26,2.373],[5.779,3.849],[5.565,4.11],[2.13,4.11]],ochre,11,0);
      section(0,0,0,2.912,[[2.42,2.42],[6.279,2.42],[5.85,3.767],[2.42,3.767]],ink,10,0);
      box(4,4.177,0,4.15,.167,3.13,frame);
      for (const s of both) {
        box(4.366,3.116,s*1.469,.135,1.35,.11,steel);
        // Raked windscreen, perimeter gasket, paired wipers and brow visor.
        box(6.13,3.093,s*.716,1.198,1.181,.09,[.079,.169,.206],10,.16,half,-.312);
        box(6.192,3.093,s*.716,1.012,.968,.04,[.074,.146,.175],10,.113,half,-.312);
        box(6.057,3.029,s*1.369,.132,1.366,.129,steel,4,0,0,0,.329);
        beam([6.401,2.596,s*.408],[6.171,3.304,s*.873],.047,seal);
        beam([6.317,2.871,s*.637],[6.128,3.435,s*.99],.039,ink);
        box(6.011,3.796,s*.723,.393,.097,1.344,frame);
        box(6.574,1.917,s*1.162,.157,.264,.049,frame,4,0,0,0,.448);
        box(6.626,1.976,s*1.161,.122,.089,.054,steel);
        box(6.552,1.436,s*.916,.126,.558,.623,ink);
        for(const h of [1.336,1.563]) cyl(6.639,h,s*.917,.161,.187,h>1.5?white:gold,0,half,10,1.48);
        box(4.46,2.04,s*1.46,3.71,.31,.067,pale,11);
        panel(4.45,2.021,s*1.51,s>0?0:Math.PI,1.48,.295,'F4|EL 908',.745);
        box(-1.761,2.663,s*.998,8.55,1.443,.137,ink);
        for(let j=0;j<17;j++) box(-5.76+j*.464,2.67,s*1.078,.157,1.399,.045,steel,8);
        for(let j=0;j<6;j++) box(-5.975+j*1.54,1.701,s*1.4,.048,1.24,.048,gold);
        for(const h of [1.694,2.283]) box(-2.116,h,s*1.4,7.83,.05,.048,gold);
        for(let j=0;j<3;j++) box(1.607,.625+j*.183,s*1.437,.78,.047,.28,steel);
        box(5.525,.523,s*1.088,1.96,.24,.255,seal);
        beam([6.78,.456,s*.176],[6.196,.456,s*1.39],.512,red,.226);
        beam([6.79,.214,s*.177],[6.196,.214,s*1.39],.096,ink,.229);
        beam([6.793,.696,s*.177],[6.196,.696,s*1.39],.068,steel,.228);
        for(let i=0;i<3;i++) {
          const u=6.796-i*.171,v=s*(.409+i*.359);
          box(u,.446,v,.105,.407,.132,white,4,0,-s*.445,0,-s*.361);
        }
        beam([6.591,1.468,s*.465],[6.802,.632,s*.638],.06,seal);
        cyl(6.722,.729,s*.635,.139,.163,frame,0,half,9);
      }
      box(6.067,3.024,0,.146,1.488,.19,frame,4,0,0,0,.316);
      box(6.509,2.185,0,.094,.477,1.38,ink,4,0,0,0,.46);
      panel(6.57,2.208,0,half,1.229,.362,'F4|EL 908',.78,-.46);
      box(6.632,1.476,0,.102,.527,1.059,ink);
      for (let i=0;i<4;i++) box(6.677,1.294+i*.113,0,.123,.048,1.134,steel);
      box(4.786,4.469,0,1.237,.488,1.494,ink,8);
      for (const s of both) cyl(5.391,4.47,s*.324,.241,.326,white,0,half,10,1.458);
      for(const dx of [-4.77,-2.75,-.73]) {
        cyl(dx,3.828,0,1.32,.143,ink,0,0,14);
        for(let j=-2;j<3;j++) box(dx+j*.19,3.916,0,.075,.044,.974,steel);
      }
      cyl(1.14,3.996,0,.503,.592,frame);cyl(1.14,4.324,0,.666,.115,seal);
      light(7.657,1.42,0,7,[1.05,.803,.495]);
      block(4.38,2.645,0,4.3,3.16,2.93); block(-2.089,2.424,0,8.48,2.736,2.131);
    } else if(kind==='tank') {
      cyl(0,2.456,0,2.49,11.45,[.427,.489,.453],0,half,16,0,11);
      for (const t of both) {
        cyl(t*5.675,2.456,0,2.166,.624,frame,0,half,16);
        for(const dx of [1.02,4.641,5.548]) cyl(t*dx,2.456,0,2.554,.166,ochre,0,half,16);
        box(0,2.436,t*1.259,11.379,.149,.041,red,11);
        box(2.924,2.484,t*1.31,.684,.684,.067,ochre,4,0,0,0,Math.PI/4);
        for(const side of both) box(side*.277,2.523,t*1.382,.044,2.938,.053,steel);
        for(let j=0;j<10;j++) box(0,1.159+j*.287,t*1.382,.568,.037,.066,steel);
        box(0,4.546,t*.537,3.26,.047,.06,ochre);
        for(const p of [-1.6,0,1.6]) box(p,4.078,t*.537,.046,1.044,.047,ochre);
      }
      box(0,3.734,0,3.289,.132,1.2,frame);
      cyl(0,3.892,0,.559,.338,frame);cyl(0,4.073,0,.703,.083,steel);
      block(0,2.445,0,11.938,2.652,2.538);
    } else if (kind==='pipe') {
      for (const t of both) {
        for (const dx of [-4,0,4]) box(dx,2.026,t*1.296,.136,2.019,.148,ochre,8);
        cyl(0,1.647,t*.576,1.14,11.528,steel,0,half,12,0,8);
      }
      cyl(0,2.649,0,1.143,11.528,steel,0,half,12,0,8);
      for(const t of both) for(const dz of [-.576,0,.576]) cyl(t*5.759,dz===0?2.649:1.647,dz,.953,.022,seal,0,half,12);
      block(0,2.114,0,11.53,2.111,2.36);
    } else {
      for (const t of both) containers(x+t*3.129,z,true,1,1.07);
    }
  }

  // The F4 sheds have their own long elevations. Behind the bend the side
  // walls belong to Dock plots, whose main doors face away from the railway.
  function freightWorks(g) {
    const k=kit(g),{box,beam,cyl,light}=k;
    const signal=(x,z,ry)=>{
      const a=kit(g,x,0,z,ry);
      a.cyl(0,.36,0,.48,.72,frame);
      for(const y of [1,1.21,4.86])a.cyl(0,y,0,.32,.12,ochre);
      a.box(0,5.82,.18,.694,1.481,.302,ink);
      for(let j=0;j<3;j++){
        const y=6.18-j*.39;
        a.cyl(0,y,.39,.314,.174,seal,half);
        a.cyl(0,y,.486,.233,.028,j?frame:stop,half,0,10,j?0:1.57);
        a.box(0,y+.17,.52,.365,.039,.37,frame);
      }
      a.box(.254,1.59,0,.311,.617,.365,steel,8);
    };
    for(const x of [50,96,142,182])signal(x,-107,0);
    signal(203,-80,-half);
    for(const s of both){
      const z=-100+7.955*s;
      const a=kit(g,45,0,z,s>0?Math.PI:0);
      for(const y of [.58,5.92,8.57])a.box(0,y,.086,25.87,.383,.29,frame);
      for(let i=-2;i<=2;i++){
        const u=i*5.035;
        a.box(u,3.2,.057,4.75,4.93,.123,ink,8);
        for(let j=0;j<7;j++)a.box(u,1.13+j*.684,.161,4.671,.057,.098,steel);
        for(const d of both)a.box(u+d*2.421,3.22,.146,.12,6.33,.285,ochre);
        a.box(u,7.203,.11,4.76,1.897,.243,frame,10);
        for(let j=-2;j<=2;j++)a.box(u+j*.91,7.204,.262,.074,1.972,.187,steel);
        if(i%2===0){
          a.box(u,5.612,.549,3.122,.176,1.069,frame);
          a.box(u,5.492,.819,2.453,.081,.213,white,4,.766);
          a.light(u,4.82,1.35,10.6,[1.025,.733,.37]);
        }
      }
      board(a,0,4.268,.271,0,3.38,'F4|DISPATCH|INTERLOCK  /  07');
      // Insulators and triangular supports tie the existing contact wires to their girders.
      for(const x of [68,95,111,137,163,187]){
        beam([x,5.091,z-s*.314],[x,7.14,z-s*2.61],.134,ochre);
        box(x,6.171,z-s*.512,.269,2.567,.214,frame);
        for(let i=0;i<4;i++)box(x,7.33,-100+s*(1.93+i*1.55),.327,1.43,.104,steel);
      }
    }
    // The outside of the bend carries a maintenance gallery and a customs plate.
    const wall=(x,z,ry,w)=>{
      const a=kit(g,x,0,z,ry), span=w/2;
      a.box(0,.684,.086,w,1.36,.194,stone,16);
      a.box(0,1.26,.187,w,.158,.107,ochre);
      a.box(0,6.25,.36,w,.316,.86,frame);
      for(const h of [6.72,7.15])a.box(0,h,.714,w,.056,.055,steel);
      const count=Math.floor(w/4),size=w/count;
      for(let j=0;j<count;j++){
        const u=-span+size*(j+.5);
        a.box(u,3.563,.122,size-.337,3.83,.217,seal,8);
        a.box(u,4.752,.239,size-.53,1.07,.112,teal,10);
        for(let i=-2;i<=2;i++)a.box(u+i*size*.166,4.76,.342,.054,1.212,.12,steel);
        for(let i=0;i<4;i++)a.box(u,2.21+i*.39,.272,size-.699,.079,.09,frame);
        a.box(u-size*.471,3.17,.17,.194,6.27,.376,steel);
        a.box(u,6.77,.717,.058,.859,.055,steel);
        a.beam([u,5.43,.22],[u,6.142,.789],.086,ochre);
        if(j%2===0){
          a.box(u,5.94,.441,2.4,.127,.61,ink);
          a.box(u,5.848,.609,2.21,.07,.208,ice,4,.729);
          a.light(u,5.27,1.26,9.7,[.457,.94,1.14]);
        }
      }
      for(const y of [7.73,8.16])a.cyl(0,y,.26,.282,w,steel,0,half,7);
      board(a,0,3.175,.467,0,3.624,'D8|PORT SEVEN|CUSTOMS  /  BONDED');
    };
    wall(190.02,-71.98,half,39.81);
    wall(205.98,-61.04,-half,25.82);
    for(const z of [-87.3,-65.5]){
      for(const y of [7.49,9.14])box(198,y,z,16.12,.3,.34,frame);
      for(let i=0;i<10;i++)beam([190+i*1.6,7.53+(i%2)*1.6,z],[191.6+i*1.6,9.13-(i%2)*1.6,z],.141,ochre);
      for(const s of both)beam([198+s*7.84,5.04,z],[198+s*5.11,7.49,z],.208,steel);
      board(k,198,6.296,z,Math.PI,4.62,z< -70?'F4|PORT SEVEN|BONDED AREA':'F4|STOP AHEAD|END OF TRACK',.62);
      light(198,5.26,z,11,[1.195,.672,.294]);
    }
    // Replace the monolithic end stop with paired hydraulic rams, bump pads
    // and a footplate on the rail centres. The existing block stays in districts.
    box(198,.512,-51,3.116,.978,.517,frame,8);
    box(198,1.067,-51,3.218,.221,.548,ochre);
    for(let i=-5;i<=5;i++)box(198+i*.273,1.07,-51.284,.131,.211,.043,ink,4,0,0,0,-.36);
    for(const s of both){
      const x=198+s*.72;
      box(x,.24,-51.67,.289,.203,1.59,steel);
      beam([x,.229,-52.31],[x,.837,-51.159],.135,ochre);
      cyl(x,.823,-51.349,.326,.491,steel,half);
      cyl(x,.823,-51.622,.478,.138,seal,half);
      box(198+s*1.345,1.293,-51,.189,.237,.197,ink);
      cyl(198+s*1.345,1.303,-51.11,.129,.05,stop,half,0,9,1.31);
    }
    for(const s of both)box(198+s*3.287,.043,-72,.113,.022,38.92,ochre,15);
  }

  function freightClerestory(k,w,bay,variant) {
    const {box,beam}=k;
    const accent=bay?ochre:variant===1?teal:steel;
    box(0,9.358,.103,w-.22,2.008,.23,ink,8);
    const n=Math.max(3,Math.floor(w/2.3)), step=(w-.64)/n;
    for(let i=0;i<n;i++){
      const u=(i-(n-1)*.5)*step;
      const active=(i+variant*2)%5<2;
      box(u,9.418,.247,step-.153,1.407,.114,active?(variant?ice:white):frame,10,active?.24:0);
      box(u,9.405,.348,.064,1.627,.153,steel);
    }
    for(const y of [8.39,10.417])box(0,y,.35,w-.158,.151,.78,accent);
    box(0,9.51,.346,w-.41,.079,.13,frame);
    for(const d of both)beam([d*(w*.5-.58),10.14,.27],[d*(w*.5-.58),10.39,.708],.08,steel);
    if(bay){
      // Clear the projecting capital. Two brackets meet the shutter lintels.
      for (const s of both)box(s*1.558,5.29,.397,.114,.642,.776,frame);
      board(k,0,5.316,.826,0,4.306,'F4|TRACTION|STAFF ONLY');
      // Conduits turn down into the two switchgear banks at the back.
      for(const s of both){
        const xWall=s*(w*.5-.49),u=s*w*.246;
        for (const y of [2.19,2.485]){
          k.cyl(xWall,y,-8,.129,15.74,y<2.3?ochre:steel,half,0,8);
          for (let i=0;i<6;i++){
            const z=-2.18-i*2.61;
            box(xWall+s*.062,y,z,.172,.111,.107,frame);
            k.cyl(xWall,y,z,.194,.116,frame,half,0,8);
          }
        }
        for (const t of both){
          const a=u+t*w*.113;
          beam([a,5.9,-14.71],[a,4.71,-15.714],.129,steel);
          box(a,5.882,-15.321,.218,.179,1.33,frame);
        }
        for (let j=0;j<4;j++){
          const z=-3.55-j*2.62;
          box(xWall+s*.093,1.169,z,.108,1.522,2.126,frame,8);
          for (const y of [.516,1.809])box(xWall+s*.031,y,z,.044,.088,2.16,steel);
          for (let i=0;i<6;i++)box(xWall,1.075,z+(i-2.5)*.311,.076,.784,.049,steel);
        }
        box(u,2.27,-15.91,w*.422,4.54,.132,frame,8);
        for(let j=0;j<5;j++){
          const x=u+(j-2)*w*.081;
          box(x,2.274,-15.788,w*.076,4.27,.155,steel);
          box(x,2.69,-15.691,w*.06,.603,.053,ink);
          box(x,2.84,-15.646,.261,.115,.055,j===3?red:ice,4,.614);
          for(let i=0;i<5;i++)box(x,.547+i*.135,-15.701,w*.061,.049,.061,frame);
        }
        box(u,4.65,-15.693,w*.422,.18,.59,ink);
        box(u,4.541,-15.474,w*.328,.062,.117,white,4,.78);
      }
      k.light(0,4.1,-14.124,9.1,[.831,1.039,1.194]);
    }
  }

  function freight(g,containers) {
    freightWorks(g);
    wagon(g,72,-100,'loco',containers,-1);
    wagon(g,124,-100,'tank');
    wagon(g,160,-100,'cargo',containers);
    // The siding curves away from the main line towards the loading doors.
    const {beam,box,block}=kit(g);
    for(const s of both) {
      beam([77,.202,-100+s*.72],[90,.202,-104+s*.72],.109,steel,.141);
      box(99,.202,-104+s*.72,18,.141,.107,steel);
    }
    for(let i=0;i<32;i++) box(78+i*.935,.076,-100-4*Math.min(1,(1+i*.935)/13),.26,.118,2.654,frame,13);
    wagon(g,98,-104,'pipe');
    box(108,.722,-104,.488,1.415,3.088,ochre,8);
    block(108,.722,-104,.488,1.415,3.088);
    // Rub rails, fastener plates and painted fouling marks along the service walk.
    for(const s of both) {
      box(111,.144,-100+s*.72,157.91,.045,.197,ink);
      box(111,.038,-100+s*3.295,157.91,.028,.153,ochre);
      for(let i=0;i<51;i++) {
        const u=34+i*3;
        box(u,.066,-100+s*3.657,1.416,.051,.208,ink,8);
        box(u,.169,-100+s*.72,.3,.062,.436,frame);
      }
    }
  }

  function fareGate(k,x,z,closed,accent) {
    const {box,cyl,beam,glass,section,block}=k;
    // Extruded chassis with chamfered knees. The reader and display are
    // reachable from the adjacent lane, with a full-width assisted lane.
    section(x,0,z,.344,[[-.96,.126],[-.771,.02],[.761,.02],[.93,.148],[.93,.711],[.756,.968],[-.747,.968],[-.96,.788]],steel);
    box(x,.111,z,.368,.148,1.749,ink,15);
    box(x,.621,z,.361,.507,1.451,frame);
    box(x,.956,z,.39,.063,1.566,ink,15);
    box(x,.795,z,.37,.111,1.659,accent,11,.187);
    for(const s of both) {
      box(x,.891,z+s*.831,.354,.041,.327,seal,15,0,0,s*.807);
      cyl(x,.99,z+s*.507,.243,.026,closed?stop:ice,0,0,12,.748);
      cyl(x,1.006,z+s*.507,.178,.014,ink,0,0,12);
      for(const t of both) box(x+t*.043,1.016,z+s*.507,.019,.009,.064,pale,0,.439);
      box(x,.544,z+s*.951,.257,.283,.06,ink,10);
      for(const t of both) beam([x+.075*t,closed?.461:.501,z+s*.987],[x+(closed?-.075*t:0),.617,z+s*.987],.028,closed?stop:[.024,.94,.539],.02,.741);
      box(x,.811,z+s*.25,.207,.417,.063,frame);
      box(x,.993,z+s*.246,.167,.099,.076,ink,15);
      box(x,1.008,z+s*.291,.116,.049,.018,closed?stop:ice,0,.573);
    }
    box(x,.363,z,.369,.05,1.432,steel);
    for(const d of both) {
      box(x+d*.185,.577,z,.016,.339,1.211,ink);
      box(x+d*.196,.579,z,.016,.301,1.144,frame);
      box(x+d*.204,.57,z-.425,.021,.123,.156,steel);
      for(let i=0;i<4;i++) box(x+d*.205,.57,z+.231+i*.067,.021,.146,.03,seal);
      box(x,.298,z+d*.944,.162,.043,.029,seal);
      box(x,.182,z+d*.932,.263,.057,.033,steel);
    }
    block(x,.508,z,.39,1.016,1.911);
    if(closed) {
      glass(x+.75,.72,z,1.179,.762,.034);
      box(x+.75,.747,z,1.155,.093,.043,red,11,.325);
      block(x+.75,.536,z,1.154,1.072,.05);
    } else {
      glass(x+.195,.698,z,.045,.611,.684);
      box(x+.212,.994,z,.056,.039,.66,steel);
    }
  }

  function metroGates(g) {
    const k=kit(g);
    // Emergency walkway on the surviving bridge. Bolted edge trusses and
    // sheared girders on the other span follow its actual slope.
    const {box,beam,light}=k;
    for(const z of [-80.16,-71.84]){
      box(-110,8.95,z,51.98,.123,.391,steel);
      box(-110,7.53,z,51.98,.297,.378,frame);
      for(let i=0;i<17;i++){
        const x=-134.5+i*3.04;
        box(x,8.177,z,.196,1.329,.441,steel);
        box(x,8.28,z,.222,.336,.47,i%3===0?ochre:pale,4,.221);
      }
    }
    for(let i=0;i<8;i++){
      const x=-132+i*6.3;
      box(x,6.82,-76,.23,.31,7.95,frame);
      box(x,6.64,-76,.44,.101,7.95,steel);
      if(i%2===0){
        box(x,6.55,-76,.239,.113,2.29,white,4,.711);
        light(x,5.96,-76,9,[.43,.761,.84]);
      }
    }
    const angle=Math.atan2(-6.05,16),len=Math.hypot(16,6.05);
    for(const z of [-123.71,-116.29]){
      for(const t of [-.28,.38,1.04])
        box(-118,3.575+t,z,len,.12,.403,t>0?steel:frame,4,0,0,0,angle);
      for(let j=0;j<=8;j++){
        const x=-126+j*2,y=6.6-j*6.05/8;
        box(x,y+.45,z,.169,1.182,.433,frame,4,0,0,0,angle);
        box(x,y+.787,z,.282,.215,.477,j%3?ochre:white,4,.34,0,0,angle);
      }
      for(let i=0;i<4;i++){
        const a=-109.86+i*.26;
        beam([a,.66,z],[a+.223,.98+i*.056,z+.043*i],.051,ochre);
      }
    }
    for(const x of [-127.5,-99.25]){
      box(x,3.061,-135.69,5.95,5.34,.095,ink,8);
      for(let i=0;i<11;i++)box(x,.459+i*.46,-135.589,5.94,.073,.144,frame);
      for(const s of both){
        box(x+s*2.899,2.96,-135.49,.207,5.853,.279,steel);
        box(x+s*2.899,2.25,-135.317,.124,2.31,.062,stop,4,.529);
      }
      board(k,x,2.38,-135.34,0,3.5,'M3|FLOOD GATE|LOCKED  /  23:17');
      light(x,3.1,-133.96,8.74,[.92,.224,.165]);
    }
    // The approach beyond the enclosed yard tunnel is an open trench.
    for(const s of both){
      const z=-100+s*7.87;
      for(const y of [1.12,4.269,4.637])box(-71,y,z,25.94,.166,.211,y>4?steel:ochre);
      for(let i=0;i<6;i++){
        const x=-82.4+i*4.54;
        box(x,2.923,z-s*.148,.292,5.85,.325,frame);
        box(x,2.37,z-s*.331,.313,1.17,.115,ice,4,.43);
        box(x,5.45,z-s*.385,.537,.215,.807,steel);
        if(i%2===0)light(x,4.82,z-s*.93,9.64,[.36,.743,.881]);
      }
      box(-71,.036,-100+s*4.37,25.75,.019,.172,ochre,15);
    }
    for(const x of [-82.4,-59.7]){
      box(x,5.93,-100,.566,.315,15.93,frame);
      for(const z of [-106.7,-93.3])box(x,5.974,z,.669,.481,.503,ochre);
      for(const z of [-104,-96])box(x,5.737,z,.351,.105,3.134,ice,4,.726);
    }

    for(const x of [-96.25,-94.75,-93.25,-89.5,-88,-86.5]) fareGate(k,x,-49,x===-96.25,NEON.mag);
    board(k,-91.3,3.437,-49,0,3.872,'M3|WEST|SOUTH ENTRANCE',1.47);
    for(const x of [-92.36,-90.49]) k.box(x,.031,-45,.126,.012,25.32,ochre,0,.22);
    // Silt and paper caught on the island lip mark the actual water height.
    const rand=mulberry(30779);
    for(const s of both) {
      const edge=-113+s*8;
      k.box(edge+s*.014,.087,-98,.032,.141,59.93,[.028,.065,.055],16);
      for(const z of [-117,-99.3,-91,-79.29]) {
        for(let i=0;i<9;i++) {
          const u=edge+s*(.15+rand()**2*3.14),v=z+rand()*2.732;
          k.box(u,.047+i*.0006,v,.121+rand()*.197,.011,.147,i%3?stone:ochre,0,.093,rand()*3.14);
        }
        k.cyl(edge+s*1.293,.047,z+.67,.138,.387,steel,half,0,8);
        k.cyl(edge+s*1.293,.047,z+.462,.068,.052,red,half,0,8);
      }
    }
  }

  function ticketBank(g,x,z,ry) {
    const k=kit(g,x,0,z,ry), {box,block,panel,bevel,light}=k;
    for(let j=-1;j<=1;j++) {
      const u=j*1.22;
      bevel(u,1.045,0,1.163,2.077,.783,.083,frame);
      box(u,.56,.412,1.092,.875,.084,steel);
      box(u,.697,.484,.685,.197,.076,ink,15);
      box(u,.714,.533,.625,.075,.027,seal,15);
      box(u,.684,.591,.693,.037,.25,steel);
      box(u,1.459,.427,1.046,.692,.096,seal,15,0,0,-.121);
      panel(u,1.489,.485,0,.925,.464,'fare',j===-1?.076:.843,-.121);
      box(u,1.013,.563,1.087,.194,.331,frame);
      box(u-.221,1.119,.601,.409,.024,.127,ink,15);
      box(u+.33,1.134,.615,.181,.044,.14,teal,0,.668);
      box(u,1.929,.438,.789,.084,.081,j===-1?stop:ice,0,.647);
    }
    box(0,2.196,0,3.895,.201,1.514,teal);
    block(0,1.07,.121,3.625,2.14,1.123);
    board(k,0,2.636,.264,0,3.197,'07|TICKETS|CASH   /   TRANSIT CARD');
    light(.773,1.826,1.363,4.711,[.11,.479,.682]);
  }

  function support(k,x,z,h,trim=teal) {
    const {cyl,box,block}=k;
    cyl(x,h/2,z,.651,h,stone,0,0,8,0,16);
    cyl(x,.337,z,.866,.67,frame,0,0,8);
    cyl(x,1.923,z,.677,1.011,trim,0,0,8);
    for(const b of [.648,1.402,2.428,h-.43]) cyl(x,b,z,.743,.087,steel,0,0,8);
    box(x,h-.192,z,1.21,.384,1.21);
    block(x,h/2,z,.715,h,.715);
  }
  function seatRow(g,x,y,z,angle,trim=teal) {
    const {box,block,section}=kit(g,x,y,z,angle);
    box(0,.309,0,3.385,.138,.163,steel);
    for(const s of both) {
      box(s*1.18,.177,0,.173,.353,.544,frame);
      box(s*1.18,.053,.029,.309,.106,.647,ink);
    }
    for(let i=-2;i<=2;i++){
      const u=i*.677;
      section(u,0,0,.649,[[-.358,.414],[-.258,.354],[.192,.354],[.196,.447],[-.326,.499]],trim,15);
      box(u,.718,-.259,.646,.729,.099,trim,15,0,0,-.186);
      box(u,.985,-.245,.389,.032,.022,steel);
      box(u,.457,.344,.543,.056,.031,steel);
      box(u,.742,-.212,.544,.332,.052,frame,15,0,0,-.186);
      box(u,.764,-.176,.443,.044,.017,steel,4,0,0,-.187);
    }
    for(const u of [-1.68,-.34,1.68]){
      box(u,.54,-.212,.039,.294,.057,steel);
      box(u,.679,.009,.062,.046,.539,steel);
    }
    block(0,.507,0,3.42,1.014,.698);
  }

  function baggage(k,x,y,z,broken=false) {
    const {box,bevel,cyl,block}=k;
    const h=broken?.329:.704, w=broken?.692:.465;
    bevel(x,y+h/2+.065,z,w,h,.341,.081,broken?red:teal,15);
    for(const t of both) {
      box(x+t*w*.26,y+h/2+.066,z,.024,h,.36,ink,15);
      cyl(x+t*w*.366,y+.061,z,.111,.245,seal,half,0,7);
      box(x+t*.099,y+h+.202,z,.017,.313,.031,steel);
    }
    box(x,y+h+.357,z,.258,.044,.061,ink,15);
    box(x-.06,y+h*.674,z+.181,.127,.07,.014,white,0);
    if(!broken) block(x,y+.394,z,w,.788,.348);
  }

  function roof(k,x,z,w,d,y) {
    k.box(x,y+.17,z,w,.34,d,frame,8);
    k.block(x,y+.17,z,w,.34,d);
    WORLD.indoor.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y1:y});
  }

  function clock(k,x,y,z) {
    const {cyl,beam,box}=k;
    cyl(x,y,z,2.6,.337,frame,half,0,32);
    cyl(x,y,z+.178,2.416,.077,white,half,0,32,.58,0);
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      box(x+Math.sin(a)*1.016,y+Math.cos(a)*1.016,z+.223,.066,i%3?.132:.265,.026,ink,4,0,0,0,-a);
    }
    beam([x,y,z+.25],[x-.223,y+.624,z+.25],.094,ink,.025);
    beam([x,y,z+.27],[x+.846,y-.181,z+.27],.057,ink,.026);
    cyl(x,y,z+.307,.183,.069,red,half,0,12);
  }

  function entrance(g) {
    const k=kit(g), {box,beam,light,block,glass,panel}=k;
    // The covered approach steps out from the old tower colonnade.
    roof(k,0,-69.26,11.42,10.41,4.627);
    for(const s of both) {
      support(k,s*5,-66.5,4.629);
      support(k,s*5,-73,4.629);
      box(s*4.992,4.255,-69.249,.316,.48,10.466,teal);
      for(const z of [-66.5,-73]) for(const t of both) beam([s*5,3.251,z],[s*5,4.444,z+t*1.242],.179,steel);
      box(s*2.763,4.393,-69.337,.232,.091,9.838,white,0,.734);
      for(let n=0;n<3;n++) box(s*(1.482+n*.086),.036,-74.452,.046,.027,22.745,ochre,0,.318);
    }
    for(let j=0;j<10;j++) box(0,4.531,-64.287-j*1.065,10.927,.143,.202,steel);
    box(0,4.816,-64.017,11.56,.192,.18,teal);
    board(k,0,4.731,-63.824,0,7.758,'S7|CENTRAL|RAILWAY   /   SOUTH GATE');
    for (const z of [-67.2,-73]) light(0,4.02,z,9,[1.29,.958,.54]);

    // Ticket hall. An assisted lane in the middle stays passable to a horde
    // even if the narrower readers are unavailable.
    box(0,.015,-83.512,64,.02,18.966,[.183,.196,.214],21);
    roof(k,0,-83.545,64,19.09,6.885);
    for(const z of [-75.2,-82.865,-91.45]) {
      box(0,6.672,z,63.72,.395,.396);
      for(const x of [-25,-15.5,-7.57,7.57,15.5,25]){
        support(k,x,z,6.546);
        for (const s of both) beam([x,4.924,z],[x+s*2.354,6.516,z],.206,steel,.324);
      }
    }
    for(const x of [-27,-19,-11,-4,0,4,11,19,27]) {
      box(x,6.295,-83.587,.47,.174,18.326,ink);
      for(let j=0;j<3;j++) box(x,6.181,-77.34-6.24*j,.271,.075,4.933,x===-19&&j===1?steel:ice,0,.715);
      for(const z of [-78.289,-88.722]) light(x,5.837,z,11.2,x===-19?[.619,.076,.025]:[1.13,1.491,1.536]);
    }
    for(const s of both) {
      ticketBank(g,s*11.28,-76.112,Math.PI);
      ticketBank(g,s*30.786,-85.655,-s*half);
      seatRow(g,s*21,0,-87.4,0);
      seatRow(g,s*21,0,-88.247,Math.PI);
      box(s*15.423,.517,-86,15.357,1.027,.157,frame);
      block(s*15.423,.517,-86,15.357,1.027,.157);
      for(let i=0;i<7;i++) {
        const u=s*(8.881+i*2.197);
        glass(u,1.646,-86,2.148,1.233,.046);
        box(u-s*1.089,1.614,-86,.044,1.284,.128,steel);
      }
      box(s*15.423,2.278,-86,15.366,.095,.156,teal);
      box(s*15.423,.945,-86,15.352,.063,.173,ice,0,.568);
    }
    for(const x of [-6.25,-4.75,-3.25,-1.75,1.75,3.25,4.75,6.25]) fareGate(k,x,-86,x===3.25,teal);
    for (const x of [-1.355,1.355]) box(x,.032,-90.061,.179,.012,8.186,ochre,0,.43);
    for (let j=0;j<5;j++) box(0,.041,-84.624+j*.09,12.986,.02,.037,gold,0,.24);
    board(k,0,4.11,-85.951,0,6.928,'01|PLATFORMS|LOCAL   /   RAPID    ↑',1.791);
    board(k,-11.461,3.386,-85.959,0,4.692,'M3|←  METRO|WEST   /   WARRENS',2.579);
    board(k,20.982,3.36,-85.948,0,4.44,'F4|FREIGHT  →|SERVICE ACCESS',2.609);
    light(0,3.618,-84.97,7.887,[.257,.866,1.16]);
    light(-4.5,2.829,-85.75,6.788,[.167,.664,.854]);
    baggage(k,-5.229,0,-82.899,true);
    const r=mulberry(2317);
    for (let j=0;j<28;j++) {
      const x=-4.236+4.846*r(), z=-81.65+(r()-.5)*4.86;
      box(x,.056+j*.00048,z,.141,.004,.082,j%4?white:red,0,.082,r()*Math.PI);
    }

    // Curved information counter with a disconnected terminal, queue rails
    // and a map on a freestanding backboard.
    const X=11.88,Z=-82.917;
    for(let j=-3;j<=3;j++) {
      const a=j*.368, x=X+Math.sin(a)*2.038, z=Z+Math.cos(a)*2.038;
      box(x,.584,z,.879,1.1,.626,teal,11,0,a);
      box(x,1.126,z,.938,.084,.816,steel,4,0,a);
      box(x,.187,z,.881,.044,.656,ice,0,.48,a);
    }
    block(X,.567,Z+1.193,4.361,1.125,2.372);
    for(const x of [X-1,X+.591]) {
      box(x,1.366,Z+1.695,.095,.401,.119,frame);
      box(x,1.627,Z+1.695,.72,.428,.094,ink);
      panel(x,1.622,Z+1.753,0,.658,.349,'signal',x<X?.09:.578);
    }
    board(k,X,2.719,Z+.26,0,3.224,'i|INFORMATION|CITY TRANSIT',3.308);
  }

  // Tapered lattice ribs made from a parabola. The glazed centre slot lets
  // the skyline continue above the clock, interrupted by catenary ropes.
  function arcade(k,x,z,span,length,n,rotated=false) {
    const {box,beam,glass,light}=k;
    const p=(u,y,v)=>[x+(rotated?v:u),y,z+(rotated?u:v)];
    const width=span/2, rise=width*.355, H=rotated?10.034:7.618;
    const arch=t=>H+(1-t*t)*rise;
    for(const s of both) {
      const at=(u,y,v,w,h,d,c,mat=4,e=0)=>box(...p(u,y,v),rotated?d:w,h,rotated?w:d,c,mat,e);
      at(s*width,H,0,.555,.634,length,frame);
      at(s*width*.602,arch(.602)+.086,0,.314,.265,length,steel);
      at(s*width*.268,arch(.268)+.086,0,.299,.295,length,steel);
      for(let j=0;j<4;j++) {
        const a=j/4,b=(j+1)/4,u=s*(a+b)*width/2, dy=arch(b)-arch(a);
        const w=Math.hypot(width/4,dy), slope=s*Math.atan2(dy,width/4);
        const c=p(u,(arch(a)+arch(b))/2+.298,0);
        const size=[rotated?length:w+.084,.19,rotated?w+.084:length,0,rotated?-slope:0,rotated?0:slope];
        if(j===0) glass(...c,...size);
        else box(...c,...size.slice(0,3),j===3?frame:ink,8,0,...size.slice(3));
      }
      for(let j=0;j<=n;j++) {
        const v=length*(j/n-.5);
        const [px,,pz]=p(s*width,0,v);
        const clear=rotated && Math.abs(v)<.1;
        if(!clear) support(k,px,pz,H);
        for(let i=0;i<8;i++) {
          const a=i/8,b=(i+1)/8;
          const pos=(t,h)=>p(s*t*width,arch(t)-h,v);
          beam(pos(a,0),pos(b,0),.319,steel,.36);
          beam(pos(a,1.28),pos(b,1.28),.162,teal,.244);
          beam(pos(a,i%2?0:1.28),pos(b,i%2?1.28:0),.124,frame,.143);
        }
        if(!clear) beam(p(s*width,H-2.87,v),p(s*width*.75,arch(.75)-1.31,v),.206,frame,.241);
        if(j<n) {
          const mid=v+length/n/2, h=H-1.227;
          at(s*width*.574,h,mid,.558,.195,length/n*.8,frame);
          at(s*width*.574,h-.124,mid,.286,.067,length/n*.74,white,0,.734);
          for(const sign of both) beam(p(s*width*.574,h+.05,mid+sign*length/n*.364),p(s*width*.574,arch(.574),mid+sign*length/n*.364),.052);
          light(...p(s*width*.574,h-.664,mid),16.183,[1.505,1.224,.724]);
        }
      }
    }
    beam(p(0,arch(0)-.57,-length/2),p(0,arch(0)-.57,length/2),.52,frame);
    WORLD.indoor.push({x0:x-(rotated?length:span)/2,x1:x+(rotated?length:span)/2,
      z0:z-(rotated?span:length)/2,z1:z+(rotated?span:length)/2,y1:H+rise});
  }

  function yard(g,containers) {
    const k=kit(g), {box,beam,cyl,light,block,panel}=k;
    entrance(g);
    // Gated level crossing on the through line. A stalled switcher stands
    // short of the pedestrian route; both outbound paths remain unobstructed.
    for(let j=-34;j<=35;j++) box(j*.906,.071,-100,.248,.12,2.67,[.119,.078,.052],13);
    for(const s of both) {
      box(0,.157,-100+s*.72,64,.08,.21,frame);
      box(0,.215,-100+s*.72,64,.11,.098,steel);
      box(0,.041,-100+s*3.294,64,.029,.14,ochre);
    }
    wagon(g,19.365,-100,'loco',containers,-1);
    box(0,.126,-100,13.471,.232,4.79,[.149,.174,.176],16);
    block(0,.121,-100,13.471,.242,4.79,true);
    for (const s of both) {
      box(0,.254,-100+s*1.389,13.44,.028,.11,ochre);
      for(let i=-5;i<=5;i++) box(i*1.1,.039,-100+s*2.94,.53,.035,1.032,pale,0,.079);
      for(const t of both) {
        const x=s*7.644,z=-100+t*2.998;
        cyl(x,1.388,z,.167,2.78,steel);
        block(x,1.388,z,.231,2.78,.231);
        box(x,.577,z,.637,1.089,.718,ochre,8);
        box(x,1.412,z,.91,.349,.117,seal);
        panel(x,1.414,z+t*.066,t===1?0:Math.PI,.866,.272,'F4|LINE OFF',.812);
        for (const d of both) {
          box(x,2.782,z,1.541,.184,.126,pale,4,0,0,0,d*.696);
          cyl(x+.219*d,2.134,z,.386,.357,ink,half);
          cyl(x+.219*d,2.134,z+.196,.226,.061,stop,half,0,10,d*t>0?1.355:0);
        }
        beam([x,.868,z],[x+s*.439,5.223,z],.112,pale,.093);
        for(let i=0;i<6;i++) box(x+s*(.06+i*.065),1.48+i*.648,z,.126,.277,.112,red,4,0,0,0,-s*.102);
        light(x,2.318,z+.456,5,[.771,.081,.036]);
      }
    }
    box(0,.017,-122.486,64,.021,31.03,[.212,.198,.189],21);
    arcade(k,0,-122.5,42,30,4);
    for(const s of both) {
      seatRow(g,s*7,0,-113,0);
      seatRow(g,s*7,0,-113.838,Math.PI);
      seatRow(g,s*7,0,-128.4,0);
      seatRow(g,s*7,0,-129.238,Math.PI);
      ticketBank(g,s*30.98,-120.5,-s*half);
      box(s*25.981,5.325,-122.55,10.26,.41,30.89,frame,8);
      for (const z of [-108,-115,-122,-129,-136]) {
        box(s*25.864,4.989,z,8.855,.091,.251,ice,0,.645);
        box(s*25.864,5.077,z,9.811,.114,.334,steel);
        light(s*25.864,4.514,z,10,[.537,.953,1.218]);
      }
      for (let j=0;j<3;j++) box(s*(1.435+j*.09),.041,-120.886,.046,.015,28.137,gold,0,.247);
      // Frame and independent suspension for the split-flap displays.
      box(s*6.278,5.087,-116.512,8.16,3.088,.401,ink);
      panel(s*6.278,5.087,-116.291,0,7.855,2.818,s<0?'disruption':'depart',.914);
      for(const dx of [-3.735,3.735]) beam([s*6.278+dx,6.53,-116.502],[s*6.278+dx,13.193,-116.502],.089);
      box(s*6.278,3.522,-116.513,8.244,.092,.393,ochre);
      beam([s*.479,6.82,-116.51],[s*.479,14.366,-116.51],.089);
      light(s*6.221,3.073,-115.787,8.33,[.26,.551,.684]);
    }
    clock(k,0,5.899,-116.51);
    light(0,5.667,-115.863,12,[1.257,.967,.685]);
    for(const z of [-108,-122.5,-135]) light(0,6.29,z,13,[.65,1.066,1.23]);
    baggage(k,4.35,0,-112.72);
    baggage(k,4.764,0,-112.054,true);
    baggage(k,-9.326,0,-128.196);
    WORLD.supplies.push({kind:'terminal',x:-22,z:-79,ry:.4,d:'yard'},
      {kind:'cache',x:25,z:-104,d:'yard'},{kind:'cache',x:-12,z:-133,d:'yard'});
  }

  function footbridge(g,x,escalator) {
    const k=kit(g), {box,block,beam,light}=k;
    const y=5.4, w=escalator?4.49:4.03, near=-126.7, far=-177.5;
    const length=near-far, mid=(near+far)/2;
    box(x,y-.212,mid,w,.424,length,stone,16);
    block(x,y-.212,mid,w,.424,length,true);
    for(const s of both) {
      const u=x+s*(w/2-.04);
      box(u,y-.173,mid,.15,.596,length,teal);
      box(u,y+.96,mid,.111,.117,length,steel);
      box(u,y+.45,mid,.064,.071,length,frame);
      block(u,y+.501,mid,.117,1.009,length);
      for(let j=0;j<=20;j++) box(u,y+.488,near-length*j/20,.074,.977,.074,frame);
    }
    for(const z of [-133.5,-143.65,-156.25,-169.55,-176.987]) {
      for(const s of both) {
        const u=x+s*(w/2-.47);
        support(k,u,z,4.949);
        beam([u,3.247,z],[x,4.926,z],.176);
      }
      box(x,4.802,z,2.227,.106,.396,frame);
      box(x,4.737,z,1.996,.047,.144,white,0,.728);
      light(x,4.493,z,8,[.931,.82,.711]);
    }
    // Each tread is a walk surface in its own right. Longitudinal flights
    // leave the freight crossing clear even with both escalators stalled.
    for(const s of both) {
      const top=s===1?near:far, run=11.7, n=30;
      for(let i=0;i<n;i++) {
        const h=(n-i)*y/n, z=top+s*run*(i+.5)/n;
        box(x,h/2,z,w,h,run/n,escalator?frame:stone,escalator?4:16);
        block(x,h/2,z,w,h,run/n,true);
        box(x,h+.008,z+s*(run/n*.5-.031),w-.167,.018,.041,gold,0,.448);
        if(escalator) for(const d of both) box(x+d*(w/2-.124),h+.011,z,.037,.024,run/n,gold,0,.36);
      }
      for(const d of escalator?[-1,0,1]:both) {
        const u=x+d*(w/2-.074);
        beam([u,y+.939,top],[u,.939,top+s*run],.115,escalator?seal:steel);
        beam([u,y+.637,top],[u,.637,top+s*run],.06,escalator?ice:steel,.075,escalator?.694:0);
        if(escalator) beam([u,y+.327,top],[u,.327,top+s*run],.185,frame,.899);
        for(let j=0;j<n;j+=3) {
          const h=y*(1-(j+1.5)/n), z=top+s*run*(j+1.5)/n;
          if(!escalator) box(u,h+.418,z,.06,1.159,.06,steel);
          block(u,h+.426,z,.108,1.143,3*run/n);
        }
      }
      box(x,.043,top+s*(run+.277),w,.03,.541,steel);
      if(escalator) for(const d of [-1,0,1]) {
        const u=x+d*(w/2-.074);
        box(u,.525,top+s*(run+.129),.214,.989,.469,frame);
        box(u,.696,top+s*(run+.377),.126,.151,.032,stop,0,.716);
      }
    }
  }

  function platform(k,z0,z1) {
    const {box,block}=k, mid=(z0+z1)/2, d=z1-z0;
    box(0,.217,mid,73.98,.446,d,[.244,.264,.265],29);
    block(0,.22,mid,74,.44,d,true);
    for(const s of both) {
      // Continuous intermediate courses avoid one-way traps on the rails.
      box(s*37.426,.113,mid,.861,.214,d,stone,16);
      block(s*37.426,.11,mid,.861,.22,d,true);
      const edge=mid+s*d/2;
      box(0,.113,edge+s*.354,74,.214,.706,stone,16);
      block(0,.11,edge+s*.354,74,.22,.706,true);
      box(0,.337,edge-s*.033,73.99,.214,.079,steel);
      box(0,.451,edge-s*.083,73.99,.019,.153,pale,0,.198);
      box(0,.451,edge-s*.501,73.99,.018,.364,ochre,0,.319);
      for(let i=-24;i<=24;i++) box(i*1.5,.466,edge-s*.501,.092,.022,.353,gold,0,.237);
    }
  }

  function track(k,z,lower=false) {
    const {box,block,light,cyl}=k;
    const h=lower?.13:.27;
    for(let i=-61;i<=61;i++) box(i*.964,lower?.043:.07,z,.252,lower?.061:.115,2.473,[.097,.072,.061],13);
    for(const s of both) {
      box(0,h*.55,z+s*.72,120,.061,.163,frame);
      box(0,h-.044,z+s*.72,120,.088,.092,steel);
      const x=s*59.882;
      // Recessed shutters and conduit sheaves where the tracks continue
      // under the city retaining wall.
      box(x,3,z,.13,6,5.379,ink,8);
      for(let i=0;i<12;i++) box(x-s*.107,.23+i*.451,z,.078,.073,5.332,frame);
      for(const d of both) {
        box(x-s*.256,3.12,z+d*2.83,.571,6.24,.454,steel,16);
        box(x-s*.311,1.226,z+d*2.83,.57,.515,.463,ochre);
      }
      box(x-s*.225,6.227,z,.604,.479,6.18,frame);
      box(x-s*.51,5.819,z,.133,.124,3.067,gold,0,.75);
      const p=x-s*4.33;
      cyl(p,1.629,z+2.719,.176,3.26,steel);
      box(p,3.392,z+2.719,.311,1.241,.544,ink);
      for (const i of [-1,0,1]) cyl(p-s*.184,3.392+i*.364,z+2.719,.244,.156,i===1?stop:frame,0,half,10,i===1?1.7:0);
      block(p,1.971,z+2.719,.34,3.942,.484);
      light(p-s*.473,3.644,z+2.719,7.33,[1.278,.115,.036]);
    }
  }

  function workshop(g,x,office) {
    const k=kit(g,x,0,-205),{box,block,panel,glass,light,cyl}=k;
    const w=28;
    for (const s of both) {
      box(s*w/2,2.53,-1,.365,5.06,9.32,stone,16);
      block(s*w/2,2.53,-1,.365,5.06,9.32);
      box(s*9.377,.58,7,9.21,1.16,.286,frame);
      block(s*9.377,2.377,7,9.21,4.754,.286);
      glass(s*9.377,2.237,7,9.21,2.386,.038);
      for (let j=0;j<6;j++) box(s*(4.811+j*1.821),2.286,7,.082,2.533,.179,steel);
      box(s*9.377,4.249,7,9.34,1.565,.337,stone,16);
      box(s*9.377,1.285,7,9.24,.087,.361,office?teal:ochre);
      box(s*5.111,4.936,0,3.369,.068,.25,ice,0,.763);
      box(s*9.198,4.936,-5.396,3.369,.068,.25,white,0,.76);
      light(s*5.111,4.366,0,11,office?[.576,1.062,1.13]:[1.144,.748,.416]);
      light(s*10.02,3.437,-5.447,8,[.713,.778,.837]);
      box(s*13.498,1.039,-2,.904,2.078,6.248,frame);
      block(s*13.498,1.039,-2,.904,2.078,6.248);
      for(let j=0;j<7;j++) {
        const z=-4.52+j*.869;
        box(s*13.046,1.072,z,.067,1.897,.805,steel);
        box(s*12.989,1.193,z,.091,.059,.181,ink);
      }
    }
    box(0,4.377,7,9.533,1.346,.286,ink);
    board(k,0,4.419,7.253,0,4.844,office?'S7|RAIL CONTROL|STAFF ACCESS':'F4|WORKSHOP|TRACTION    /    REPAIR');
    if(office) {
      box(0,2.757,-8.666,15.417,4.445,.494,ink);
      panel(0,2.762,-8.4,0,14.946,3.761,'route',.83);
      for (const s of both) for (const z of [-4,.988]) {
        const u=s*4.676;
        box(u,.482,z,6.07,.964,1.144,steel);
        block(u,.836,z,6.07,1.672,1.144);
        for(let i=-1;i<=1;i++) {
          const v=u+i*1.84;
          box(v,1.413,z-.351,1.591,.839,.17,ink,15);
          panel(v,1.416,z-.258,0,1.486,.724,'signal',s*i===1?.067:.785);
          box(v,.996,z+.188,.778,.064,.291,ink,15);
          box(v,.523,z+1.07,.619,.099,.491,teal,15);
          box(v,.782,z+1.267,.629,.481,.105,teal,15);
          cyl(v,.243,z+1.077,.113,.482,steel);
        }
      }
      light(0,2.212,-7.583,9,[.156,.627,.871]);
    } else {
      for (const s of both) {
        const u=s*7.415;
        box(u,.461,-4.188,7.091,.924,2.083,red,8);
        block(u,.89,-4.188,7.091,1.78,2.083);
        box(u,.991,-4.188,7.311,.157,2.189,steel);
        for(let j=0;j<6;j++) {
          const p=u+j-2.5;
          box(p,.497,-3.086,.904,.749,.072,frame);
          for(let i=0;i<3;i++) box(p,.34+.183*i,-3.018,.647,.058,.072,steel);
          cyl(p,1.213,-4.281,.443,.284,frame,0,0,9);
        }
        for(let j=0;j<3;j++) {
          cyl(u+j*1.204-1.22,.596,1.739,1.19,.381,frame,half,0,14);
          cyl(u+j*1.204-1.22,.596,1.739,.662,.539,steel,half,0,12);
        }
        block(u,.597,1.74,3.623,1.194,.63);
      }
    }
  }

  function station(g,containers) {
    const k=kit(g), {box,block,beam,light,glass}=k;
    // The new 120 x 76 m apron wraps the old 64 m throat. Its perimeter
    // closes on both of the existing industrial blocks at z = -138.
    box(0,-.098,-176,120,.232,76,[.092,.1,.107],16);
    box(0,7,-218,124,14,8,stone,16);
    block(0,7,-218,124,14,8);
    for(const s of both) {
      box(s*46,7,-136,28,14,4,stone,16);
      block(s*46,7,-136,28,14,4);
      box(s*63,6,-176,6,12,76,stone,16);
      block(s*63,6,-176,6,12,76);
      for(const z of [-143.6,-156.25,-173,-185,-198,-212]) {
        box(s*59.51,5.8,z,.981,11.6,1.41,frame);
        block(s*59.51,5.8,z,.981,11.6,1.41);
        beam([s*59.393,7.38,z],[s*56.24,11.621,z],.356,steel);
        box(s*57.68,11.6,z,4.772,.313,.326,steel);
        box(s*56.65,11.36,z,2.132,.153,.259,white,0,1.152);
        light(s*56.526,10.788,z,17.815,[1.617,1.182,.681]);
      }
      box(s*59.34,8.592,-176,.718,.682,76,frame);
      for(const y of [7.525,7.935,11.833]) box(s*59.421,y,-176,.318,.224,76,ochre,8);
      for(const z of [-144,-169,-187,-209]) {
        const h=24+Math.abs(z%13)*2.437;
        box(s*68,h/2+11,z,16,h,18,ink,1.2);
        box(s*68,h+11,z,16.583,.72,18.282,frame);
        box(s*68,h+13,z,9.5,3.34,12.75,stone,8);
      }
      for(const z of [-141.491,-156.25,-170.835]) {
        seatRow(g,s*8,.44,z,0,z===-156.25?ochre:teal);
        seatRow(g,s*8,.44,z-.881,Math.PI,z===-156.25?ochre:teal);
        light(s*8,4.117,z,8.994,[.431,.896,1.062]);
        box(s*8,4.532,z,3.42,.128,.376,frame);
        box(s*8,4.448,z,3.26,.069,.196,ice,43,.771);
        for(const t of both) box(s*8+t*1.38,8.947,z,.029,8.846,.029,steel);
      }
    }
    arcade(k,0,-156.5,37,104,10,true);
    platform(k,-147.054,-135.723);
    platform(k,-162.054,-150.446);
    platform(k,-177.112,-165.446);
    for(const z of [-148.75,-163.75]) {
      track(k,z,true);
      for(const x of [-47,-29,-.25,27,46]) {
        const a=z===-148.75;
        box(x,4.685,z+3.387,4.856,.162,.342,frame);
        box(x,4.555,z+3.387,4.624,.072,.21,ice,43,.843);
        light(x,4.278,z+3.571,11.513,[.891,1.258,1.53],.543);
        for(const d of both) box(x+d*1.905,8.113,z+3.387,.046,6.823,.046,steel);
        if(Math.abs(x)<40) board(k,x,4.037,z+3.406,0,3.834,a?'01|PORT SEVEN|TRACK 1   /   LOCAL':'02|SAKURA|TRACK 2   /   RAPID',.132);
      }
      // Contact wire, dropper and insulator suspension over each train.
      box(0,4.087,z,118,.033,.044,ochre);
      for (let i=-5;i<=5;i++) {
        box(i*10.4,9.094,z,.047,10.015,.052,steel);
        box(i*10.4,4.391,z,.141,.281,.141,ink);
      }
    }
    train(g,-.25,.44,-148.75,1,3);
    train(g,-7.75,.44,-163.75,2,2);
    footbridge(g,-15.25,false);
    footbridge(g,15.25,true);
    baggage(k,2.649,.44,-143.718);
    baggage(k,-4.14,.44,-154.128,true);
    baggage(k,-23.278,.44,-156.053);
    for (const s of both) {
      board(k,s*45,4.244,-157.72,s===1?-half:half,4.011,'07|PLATFORMS|SOUTH   /   EXIT',5.862);
      ticketBank(g,s*41,-139.11,Math.PI);
      // Dispatch windows in the old retaining wall, opposite the tracks.
      for(let i=0;i<5;i++) {
        const x=s*(34.443+i*5.129);
        box(x,4.271,-138.151,4.477,2.146,.316,ink,10);
        box(x,3.162,-138.377,4.744,.217,.675,steel);
        box(x,5.22,-138.341,4.231,.078,.039,i%3?white:frame,0,i%3?.62:0);
        box(x,4.196,-138.344,.061,2.007,.091,steel);
      }
    }

    // Maintenance apron, west signal cabin, east traction shop and the
    // stranded consignments left waiting under the overhead travelling crane.
    track(k,-191);
    wagon(g,-34,-191,'tank');
    wagon(g,-19.62,-191,'cargo',containers);
    wagon(g,26,-191,'pipe');
    for(const x of [-26,26]) {
      roof(k,x,-205.876,29.14,16.22,5.036);
      workshop(g,x,x<0);
      box(x,9.622,-218,30.935,6.276,9.944,frame,1.2);
      box(x,27,-229,27.931,39,14.013,frame,1.4);
    }
    for(const x of [-45,45]) for(const z of [-194.3,-187.7]) {
      box(x,5.25,z,.851,10.5,.907,ochre,8);
      block(x,5.25,z,.851,10.5,.907);
      for(const dir of both) beam([x,7.7,z],[x+dir*3,10.518,z],.297,steel,.334);
    }
    for(const z of [-194.3,-187.7]) {
      for (const y of [10.706,12.339]) box(0,y,z,94,.46,.62,ochre,8);
      for(let j=-18;j<18;j++) beam([j*2.524,10.759+(j&1)*1.579,z],[(j+1)*2.524,10.759+((j+1)&1)*1.579,z],.23,steel,.22);
      for(const x of [-37,-17,3,23,43]) {
        box(x,10.368,z,2.077,.175,.268,ice,0,1.219);
        light(x,9.939,z,17.502,[.993,1.288,1.504]);
      }
    }
    box(5.28,12.677,-191,6.234,.761,7.788,frame,8);
    for(const s of both) {
      box(5.28+s*2.433,12.265,-191,.185,.239,6.684,ochre);
      for(const t of both) beam([5.28+s*2.086,12.359,-191+t*1.571],[5.28+s*2.619,5.941,-191+t*.938],.054);
      box(5.28+s*2.62,5.757,-191,.351,.469,2.397,ochre);
    }
    box(5.28,5.826,-191,5.743,.351,.458,ochre,8);
    WORLD.supplies.push({kind:'terminal',x:-49,z:-155,ry:half,d:'station'},
      {kind:'cache',x:45,z:-183,d:'station'}, {kind:'cache',x:-21,z:-201,d:'station'});
  }

  // Concrete service recesses and weathered steel maintenance hatches on
  // the rail cut. Local +Z is out of the wall and towards the track.
  function railWall(g,x,z,ry,w,bay) {
    if(w<.99) return;
    const k=kit(g,x,0,z,ry), {box,block,beam,light,cyl,panel}=k;
    const yard=Math.abs(x)<34, dark=x>107&&x<148;
    const varId=Math.abs(Math.floor(x*2.36+z*1.19))%3;
    const span=w/2;
    box(0,6.625,.356,w,.52,.679,frame);
    for(const h of [7.26,7.736]) cyl(0,h,.346,.276,w,h<7.5?steel:ochre,0,half,7);
    if(w<5.5)return;
    if(!yard)freightClerestory(k,w,bay,varId);
    for(const d of both) {
      const u=d*(span-.222);
      box(u,5.3,.221,.332,10.6,.506,frame);
      box(u,2.5,.504,.386,5,.096,steel,8);
      beam([u,4.74,.406],[u,6.47,1.806],.137);
      box(u,6.453,1.214,.188,.182,2.053,steel);
      block(u,2.5,.261,.388,5,.578);
    }
    if(bay) {
      // The player can cut around the central transformer on either side
      // and return to the line through the adjacent portal.
      box(0,.004,-8.011,w,.028,16.054,[.1,.117,.119],16);
      for(const s of both) {
        const u=s*(span-.177);
        box(u,3,-8.015,.352,6,16.063,stone,16);
        block(u,3,-8.015,.352,6,16.063);
        box(u-s*.192,1.7,-8.011,.057,.289,16.062,ochre);
        for(let i=0;i<6;i++) box(u-s*.328,4.21,-2.18-i*2.61,.34,2.544,.277,frame);
        box(s*w*.25,5.251,-.06,span-.418,1.424,.238,steel,8);
        box(s*w*.25,4.516,-.032,span-.372,.131,.355,ochre);
        box(s*w*.25,5.904,-8.475,.32,.167,14.367,frame);
        for(const v of [-3.59,-12.137]) {
          box(s*w*.25,5.731,v,.182,.136,4.669,ice,43,.78);
          light(s*w*.25,5.102,v,10.67,dark?[.985,.244,.071]:[.457,1.164,1.328],.605);
        }
        box(s*w*.25,.031,-7.944,.14,.025,14.719,ochre);
        for(let j=0;j<5;j++) box(s*1.416,1.286,-6.802-j*.834,.435,2.561,.273,steel,8);
      }
      support(k,0,0,6.014,ochre);
      box(0,1.421,-8.34,2.977,2.842,4.719,frame,8);
      block(0,1.421,-8.34,3.224,2.842,4.719);
      box(0,2.893,-8.34,3.315,.193,5.133,steel);
      for (const u of [-.871,0,.871]) {
        cyl(u,3.623,-8.341,.28,1.238,steel);
        for(let j=0;j<5;j++) cyl(u,3.14+j*.186,-8.341,.544,.088,ink);
      }
      board(k,0,3.907,-5.839,0,3.118,'F4|TRACTION|POWER OFF',1.76);
      panel(0,2.035,-5.936,0,2.171,.941,'signal',.651);
    } else {
      const color=yard?teal:varId===1?ochre:frame;
      box(0,.642,.112,w,1.284,.259,stone,16);
      box(0,1.164,.256,w-.21,.114,.183,color);
      cyl(-span+.788,3.193,.428,.254,6.386,steel,0,0,7);
      for(const h of [.377,1.777,4.188]) cyl(-span+.788,h,.428,.348,.126,frame,0,0,7);
      if(varId===1 || yard) {
        box(0,2.398,.223,w*.568,4.791,.207,ink,8);
        for(let j=0;j<10;j++) box(0,.356+j*.454,.352,w*.56,.038,.052,steel);
        for(const d of both) box(d*w*.293,2.41,.351,.162,4.763,.25,frame);
      } else {
        // Radiator bank or an inset glazed inspection window.
        box(0,3.429,.243,w*.736,3.236,.306,ink,varId?10:8);
        for(let j=-3;j<=3;j++) box(j*w*.098,3.425,.456,.084,3.326,.155,steel);
        for(let j=0;j<(varId?1:6);j++) box(0,2.549+j*.391,.532,w*.74,.072,.071,frame);
        if(varId&&!dark)box(0,4.782,.437,w*.719,.078,.051,ice,0,.493);
      }
      const on=yard||(!dark&&varId!==2);
      box(0,5.572,.612,w*.568,.238,1.218,frame);
      box(0,5.406,.937,w*.332,.103,.194,on?white:ink,0,on?.767:0);
      if(on)light(0,4.899,1.523,10.621,varId?[1.39,.811,.346]:[.476,.885,1.12]);
    }
  }
  return {yard,station,metroGates,train,freight,railWall};
})();

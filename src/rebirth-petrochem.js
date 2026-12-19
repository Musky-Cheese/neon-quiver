/* Petrochem 7. The yard and its skyline share one set of industrial fittings.
   Large shells use the city's static lighting. Repeated machinery, consoles and
   the ten removable day tanks share the existing near/far geometry batch. */
const PC7 = {
  slab:[.124,.118,.109],
  ink:[.034,.046,.056], steel:[.26,.32,.34], zinc:[.59,.63,.62], chalk:[.71,.68,.55],
  red:[.64,.066,.024], blue:[.033,.23,.25], gold:[.94,.45,.042],
  amber:[1,.46,.11], ice:[.24,.88,.94], lamp:[.89,.94,1]
};

// Fixed artwork, shared between all stations. All numbers are fictional.
function petroDisplay(key) {
  const cv=document.createElement('canvas'), c=cv.getContext('2d');
  const plot=['network','history','levels','dispatch'].includes(key);
  cv.width=plot?1024:768; cv.height=plot?512:192;
  const white='#edf5f2', dark='#0a1821', teal='#44e5d4', gold='#ffb43a', red='#ff704c', dim='#81aab6';
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
  const line=(pts,col,w=3)=>{
    c.beginPath(); for(const p of pts)c.lineTo(...p);
    c.lineWidth=w;c.strokeStyle=col;c.stroke();
  };
  const text=(s,x,y,size,col=white,max=980,mono=false)=>{
    c.fillStyle=col;c.font='bold '+size+'px '+(mono?'Consolas, monospace':'Arial, sans-serif');
    c.fillText(s,x,y,max);
  };
  const logo=(x,y,s,col)=>{
    for(let i=0;i<3;i++)line([[x+s*i*.27,y+s],[x+s*(.5+i*.27),y]],col,s*.19);
  };
  rect(0,0,cv.width,cv.height,dark);
  if(plot){
    const idx=['network','history','levels','dispatch'].indexOf(key);
    rect(0,0,1024,76,'#193945');logo(25,20,32,teal);
    text(['PROCESS OVERVIEW','TREND HISTORY','STORAGE LEVELS','MARINE DISPATCH'][idx],86,52,36);
    text('PC7   /   0'+(idx+1)+'    02:17',695,50,26,teal,305,true);
    for(let x=24;x<=1000;x+=32)rect(x,96,1,340,'#1b343e');
    for(let y=96;y<=436;y+=28)rect(24,y,976,1,'#1b343e');
    if(idx===0){
      for(const [i,color] of [teal,gold,dim].entries()){
        const y=135+i*112;
        line([[70,y],[236,y],[236,266],[437,266]],color,7);
        rect(42,y-31,138,62,'#102934');rect(42,y-30,6,60,color);
        text(['T-101','T-102','PIER 7'][i],63,y+10,29,color);
        line([[548,266],[660,266],[660,y],[928,y]],color,6);
        rect(746,y-32,195,64,'#214350');text(['LINE 01','HOLD','RETURN'][i],767,y+10,27,color);
        for(const x of [285,675])rect(x,y-6,13,13,color);
      }
      rect(368,142,232,248,'#17434a');rect(377,151,214,230,'#0c242e');
      for(let i=0;i<6;i++)rect(398,351-i*17,172,11,i<4?teal:dim);
      text('UNIT  07',399,204,36);text('62.8 %',399,249,32,teal);
    }else if(idx===1){
      for(let i=0;i<3;i++){
        const col=[teal,gold,red][i];
        line(Array.from({length:161},(_,j)=>[43+j*4.4,174+i*89+Math.sin(j*.083+i)*37+Math.cos(j*.26)*11+pHash(j,i)*21]),col,5);
        text(['FLOW','RETURN','LOAD'][i],790,151+i*106,23,dim);text(['86.2','45.3','28.0'][i],790,207+i*106,53,col);
      }
    }else if(idx===2){
      [.68,.82,.34,.57,.12,.49].forEach((v,i)=>{
        const x=46+160*i,col=i===4?red:i===1?gold:teal;
        text('T-'+(101+i),x,145,28);rect(x,165,110,191,'#1e3942');
        for(let j=0;j<Math.round(16*v);j++)rect(x+6,340-11*j,98,8,col);
        text(Math.round(v*100)+'%',x,412,42,col);
      });
    }else{
      ['NAMI   /   07','KOBE   /   16','SOL    /   09','YUNA   /   22','TOKI   /   04'].forEach((s,i)=>{
        const y=150+i*64;rect(37,y-31,13,28,i===1?gold:teal);text(s,78,y,29,white,290,true);
        text('BERTH   0'+(i+1),390,y,27,dim);
        text(i===1?'ON HOLD':'MOORED',650,y,27,i===1?gold:teal);text('0'+(i+2)+':15',884,y,26);
      });
    }
    rect(0,453,1024,59,'#15343e');rect(24,475,14,14,teal);
    text('NIGHT SHIFT     /     LOCAL',56,493,24,white);text('02    UNREAD EVENTS',698,493,24,gold);
  }else if(key.startsWith('HAZ|')){
    const first=key.includes('DANGER'),chalk='#e6dac0',ochre='#d63814';
    rect(0,0,768,192,chalk);
    rect(0,0,181,192,ochre);
    line([[91,16],[163,96],[91,175],[18,96],[91,16]],chalk,7);
    text('!',71,134,107,chalk);
    rect(181,0,587,59,dark);
    text(first?'D-201   —   D-210':'ROAD LOADING',202,40,29,chalk,295,true);
    text('PC  /  7',575,40,27,gold,173,true);
    text(key.slice(4),203,145,74,dark,537);
    for(let i=0;i<22;i++)rect(201+i*25,164,17,9,ochre);
    // Chips at the clamp holes and mineral streaks along the frame.
    for(const u of [13,753])for(const v of [14,178]){
      rect(u-3,v,5,Math.min(192-v,38),'#6d360e40');
      rect(u-5,v-5,10,10,'#5c4835');rect(u-4,v-4,8,3,'#909083');
    }
    for(let i=0;i<176;i++)rect(768*pHash(i,513),191*pHash(i,349),1+4*pHash(i,67),2,'#35110446');
  }else if(key.startsWith('D-')){
    rect(0,0,768,192,'#e8e3c9');rect(0,0,192,192,'#ed531b');
    line([[95,21],[174,96],[95,171],[17,96],[95,21]],dark,9);
    text('!',79,137,113,dark);
    text(key,214,120,111,dark,327);text('PETROCHEM   /   07',220,162,29,dark,320);
    for(let j=0;j<46;j++)rect(562+j*4,43,pHash(j,22)*4,94,dark);
    text('DAY TANK',565,166,24,dark);
  }else{
    const parts=key.split('|'), color=parts[2]==='cold'?teal:gold;
    rect(0,0,151,192,color);logo(22,51,88,dark);
    text(parts[0],179,110,94,white,562);text(parts[1]||'PETROCHEM    /    07',185,163,32,color,553,true);
    rect(181,126,553,3,'#365561');
  }
  const tex=canvasTex(cv);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}

function petroKit(g) {
  const kit=commerceKit(g), {box,bar,tube,lathe,m}=kit;
  const {ink,steel,zinc,gold,amber}=PC7;
  const band=(x,y,z,r,h,c,mat=4,n=32,e=0)=>
    g.lathe(pT(m,x,y,z),[[r,-h/2],[r,h/2]],c,e,mat,n,false,false);
  const rim=(x,y,z,r,thick,c=steel,n=32,rx=0)=>
    g.ring(pT(m,x,y,z,0,rx),c,0,4,r,thick,n,5);
  const rail=(x,y,z,u,v,n,col=gold)=>{
    for(const t of [.52,1.02])bar([x,y+t,z],[u,y+t,v],.051,col);
    for(let i=0;i<=n;i++)box(x+(u-x)*i/n,y+.51,z+(v-z)*i/n,.058,1.07,.058,col,4);
  };
  const arc=(x,y,z,r,n,lit=false)=>{
    for(let j=0;j<n;j++){
      const a=j*TAU/n;
      box(x+Math.cos(a)*r,y+.53,z+Math.sin(a)*r,.061,1.09,.061,gold,4,0,-a);
      if(lit && j%4===0)box(x+Math.cos(a)*r,y+1.11,z+Math.sin(a)*r,.17,.14,.17,amber,0,2);
    }
    for(const h of [.49,1.04])rim(x,y+h,z,r,.036,gold,n*2);
  };
  const beacon=(x,y,z)=>{
    lathe(x,y,z,[[.18,0],[.18,.1],[.11,.13],[.11,.32]],ink,4);
    lathe(x,y,z,[[.115,.3],[.115,.48],[.07,.53]],[1,.057,.016],0,10,4);
    WORLD.halos.push({p:[x,y+.44,z],s:1.6,c:[.92,.064,.017]});
  };
  const brace=(x,y,z,w,d,h)=>{
    for(const i of [-1,1])bar([x+i*w/2,y,z+i*d/2],[x-i*w/2,y+h,z-i*d/2],.117,steel);
  };
  return {...kit,band,rim,rail,arc,beacon,brace};
}

// A tank is a single batched shell, with a simpler silhouette at distance.
// Its attached plates must retire and return on exactly the same frame.
function syncTankModels(){
  const batch=COMMERCE.batch;
  if(!batch)return;
  for(const t of WORLD.tanks){
    if(t.visible===t.alive)continue;
    batch.setVisibleAt(t.model.id,t.alive);
    t.visible=t.alive;
    SIGNS_DIRTY=true;REFL_CACHE.valid=false;
  }
}



function dayTank(g,coarse){
  const {ink,steel,zinc,chalk,red,blue,gold,amber}=PC7;
  const {box,tube,lathe,band,rim,cylinder}=petroKit(g);
  const n=coarse?16:40;
  lathe(0,0,0,[[1.48,.27],[1.54,.4],[1.54,.58],[1.49,.67],[1.49,4.02],[1.46,4.23],
    [1.32,4.41],[.99,4.57],[.52,4.65],[.01,4.67]],chalk,8,n);
  band(0,3.59,0,1.502,.73,red,11,n);
  band(0,.77,0,1.514,.24,blue,11,n);
  band(0,1.025,0,1.504,.093,gold,11,n,.12);
  for(const y of [.46,3.21,3.98])rim(0,y,0,1.505,.041,steel,n);
  lathe(0,4.62,0,[[.46,0],[.46,.1],[.51,.12],[.51,.18]],steel,4,n);
  cylinder(-.5,4.8,0,.139,.4,ink,4);
  for(const s of [-1,1]){
    box(0,2.69,s*1.52,1.49,.45,.13,ink,4);
    box(-1.59,2.66,s*.255,.056,4.66,.065,gold,4);
    cylinder(0,1.77,s*1.5,.8,.19,ink,4,0,Math.PI/2,n);
    cylinder(0,1.77,s*1.6,.625,.061,steel,4,0,Math.PI/2,n);
  }
  if(coarse)return;
  for(const y of [1.21,2.26,3.075])rim(0,y,0,1.493,.014,zinc,n);
  for(let i=0;i<12;i++){
    const a=TAU*i/12,X=Math.cos(a),Z=Math.sin(a);
    box(X*1.517,.46,Z*1.517,.21,.4,.16,steel,4,0,-a);
    cylinder(X*1.63,.355,Z*1.63,.103,.11,zinc,4,0,0,6);
    cylinder(X*.405,4.827,Z*.405,.046,.074,gold,4,0,0,6);
    for(const s of [-1,1])cylinder(X*.342,1.77+Z*.342,s*1.611,.055,.07,zinc,4,0,Math.PI/2,6);
  }
  for(const s of [-1,1]){
    for(const y of [.61,2.16,3.98])box(-1.51,y,.255*s,.22,.072,.055,steel,4);
    tube([[-1.59,4.9,s*.255],[-1.57,5.03,s*.255],[-1.49,5.09,s*.255],[-1.32,5.09,s*.255],[-1.2,4.99,s*.255],[-1.2,4.41,s*.255]],.036,gold);
    for(const y of [1.71,3.73])box(.91,y,s*1.26,.24,.09,.27,ink,4);
    cylinder(.91,2.72,s*1.28,.092,2.34,zinc,4);
    for(let j=0;j<10;j++)box(.94,1.69+j*.209,s*1.324,.113,.023,.056,j===7?red:ink,4);
    for(const y of [3.34,3.84])band(0,y,0,1.51,.023,chalk,0,n);
  }
  for(let j=0;j<14;j++)box(-1.586,.57+j*.303,0,.058,.047,.539,zinc,4);
  for(const y of [2.65,3.61,4.56]){
    const pts=Array.from({length:13},(_,i)=>[-1.48-.383*Math.sin(i*Math.PI/12),y,.386*Math.cos(i*Math.PI/12)]);
    tube(pts,.026,gold);
  }
  for(const a of [.67,1.57,2.47])box(-1.48-.383*Math.sin(a),3.61,.386*Math.cos(a),.036,1.94,.038,gold,4);
  tube([[.73,4.53,0],[.73,4.86,0],[.8,4.96,0],[1.42,4.96,0],[1.58,4.83,0],[1.58,4.64,0],[1.58,.32,0]],.098,steel,4,0,10);
  for(const y of [.66,1.13,2.87,4.32])cylinder(1.58,y,0,.29,.094,zinc,4);
  cylinder(1.58,1.91,0,.314,.283,red,11);
  cylinder(1.58,1.91,.168,.096,.28,steel,4,0,Math.PI/2);
  rim(1.58,1.91,.32,.195,.029,red,20,Math.PI/2);
  for(let i=0;i<3;i++)box(1.58,1.91,.32,.379,.023,.021,red,4,0,0,0,i*Math.PI/3);
  for(let j=0;j<10;j++)box((j-4.5)*.084,3.58,1.5,.043,.27,.015,chalk,0,.074,0,0,-.42);
}

// Safety stencils conform to the yard. Each is one flush, upward-facing
// quad. Its finish reuses the slab's joints, grit, water and worn patches.
function yardStencil(g,x,z,w,d,c=PC7.gold,yaw=0){
  const s=Math.sin(yaw),a=Math.cos(yaw);
  const y=x>=114&&x<=166&&z>=72&&z<=97?.0166:.0146;
  const v=(u,k)=>[x+(u*w*a+k*d*s)*.5,y,z+(k*d*a-u*w*s)*.5];
  g.quad(null,v(-1,1),v(1,1),v(1,-1),v(-1,-1),[0,1,0],c,0,3.375);
}

// Plant-wide detail. Signs sit on backed panels so they read from either
// end of the haul road without an additive billboard blooming through snow.
function petroPlant(C) {
  const {solid,getG}=C, pi=Math.PI,Q=pi/2;
  const {ink,steel,zinc,chalk,red,blue,gold,amber,ice,lamp}=PC7;
  const {box,bar,tube,cylinder,rim,lathe,band,rail,arc,beacon,brace}=petroKit(getG());
  const textures=new Map();
  function sign(key,x,y,z,yaw,w,h,k=1,tank=null){
    if(!textures.has(key))textures.set(key,petroDisplay(key));
    WORLD.signs.push({tex:textures.get(key),m:M4.trs(M4.create(),x,y,z,0,yaw,0,w,h,1),
      col:[k,k,k],mode:0,seed:.5,add:false,tank});
  }
  const spill=(x,y,z,r,c)=>WORLD.lights.push({p:[x,y,z],r,c,shop:true});
  const warm=[1.83,.76,.27],cool=[.31,1.15,1.42];
  const tanks=[[118,104],[124.5,106],[131,104],[166,127.5],[166,135.5],[175,105],[181.5,105.5],[218,78],[216,104],[190,139]];
  for(const [i,[x,z]] of tanks.entries()){
    const yaw=[.37,-.28,-.54,-.85,.42,.17,-.38,-1.02,-.86,.38][i];
    lathe(x,0,z,[[1.94,0],[1.94,.18],[1.86,.29]],steel,16,32);
    rim(x,.194,z,1.9,.031,gold);
    cylinder(x,.94,z,2.86,1.29,[.039,.026,.021],8,0,0,20);
    const circle={x,z,r:1.6,h:4.5,dial:WORLD.tanks.length}, model=commerceInstance('pc7-day',x,0,z,yaw,g=>dayTank(g,false),60,g=>dayTank(g,true));
    const t={...circle,circle,model,yaw,dialX:Math.sin(yaw),dialZ:Math.cos(yaw),cooled:0,visible:true,alive:true,fuse:0,cook:null,burnT:0,deadWave:-99};
    model.dial=t.dial;
    WORLD.circles.push(circle); WORLD.tanks.push(t);
    // Amber maintenance lights mark each pad at road level.
    for(const side of [-1,1]){
      const a=yaw+side*1.025;
      box(x+1.832*Math.sin(a),.324,z+1.832*Math.cos(a),.338,.087,.119,amber,0,1.51,a);
    }
    spill(x+3.3*Math.sin(yaw),2.35,z+3.3*Math.cos(yaw),6.4,i%3?[1.14,.63,.28]:[.36,.77,.89]);
    for(const a of [yaw,pi+yaw])sign('D-'+(201+i),x+Math.sin(a)*1.594,2.69,z+Math.cos(a)*1.594,a,1.39,.348,.69,t);
    band(x,.053,z,2.05,.064,ink,4);
    for(const a of [0,pi]){
      yardStencil(getG(),x,z+Math.cos(a)*2.14,4.36,.081);
      yardStencil(getG(),x+Math.cos(a)*2.14,z,.081,4.2);
    }
  }

  // Field machinery. The fallback keeps the same base, footprint and access.
  function skid(x,z,a){
    const turn=Math.abs(Math.sin(a))>.5,w=turn?.69:1.09,d=turn?1.09:.69;
    box(x,.118,z,w*2,.236,d*2,steel,16);
    if(!placeStreetAsset('pump',x,z,a,.236)){
      box(x,.35,z,w*1.9,.21,d*1.9,ink,4);
      cylinder(x,.93,z,.94,1.39,blue,4,0,Q,16);
      cylinder(x,1.4,z,.36,.75,red,4);
      rim(x,1.8,z,.27,.047,red);
    }
    solid(x-w,x+w,0,1.82,z-d,z+d);
    for(const s of [-1,1])box(x+s*w*.96,.22,z,.063,.065,d*2,gold,4);
    spill(x-1,2.53,z+1,5,[1.24,.76,.41]);
  }
  for(const p of [[133,93,0],[146,93,pi],[172.4,89,Q],[195,86,-Q],[218.8,90,-Q],[218.8,98,-Q],[180,140,pi]])skid(...p);
  return {sign,spill,warm,cool};
}



// Each storage vessel has a continuous helical stair. Its angle advances by
// the tread length divided by the actual radius, even on the far tank farm.
function petroStorage(C,plant,x,z,r,h,id,far=false){
  const {sign,spill,warm,cool}=plant;
  const {ink,steel,zinc,chalk,red,blue,gold,amber,ice}=PC7;
  const {box,bar,tube,lathe,cylinder,band,rim,arc,beacon}=petroKit(C.getG());
  const n=far?36:56,a0=far?Math.PI:0,face=far?-1:1;
  const color=id%2?blue:red;
  lathe(x,0,z,[[r+.34,0],[r+.34,.32],[r+.25,.46],[r,.46],[r,.67,steel],[r,1.13],[r,h-.16],[r-.055,h],[r-.36,h+.18],
    [r*.7,h+.69],[r*.15,h+1.23],[.1,h+1.26]],chalk,8,n);
  band(x,h*.756,z,r+.029,h*.168,color,11,n);
  band(x,h*.862,z,r+.034,.092,color,11,n);
  band(x,.828,z,r+.045,.52,ink,8,n);
  for(const y of [.5,1.19,h*.328,h*.53,h*.66,h*.94])rim(x,y,z,r+.014,.045,steel,n);
  for(let i=0;i<n;i++){
    const a=i*TAU/n,X=Math.sin(a),Z=Math.cos(a);
    if(i%2===0){
      box(x+X*(r+.01),h*.52,z+Z*(r+.01),.043,h*.893,.044,steel,4,0,a);
      box(x+X*(r+.16),.49,z+Z*(r+.16),.18,.39,.28,steel,4,0,a);
      bar([x+X*(r-.21),h+.14,z+Z*(r-.21)],[x+X,h+1.31,z+Z],.061,steel);
    }
    if(i%4===0)bar([x+X*r,h-.88,z+Z*r],[x+X*(r+.55),h,z+Z*(r+.55)],.15,steel);
  }
  band(x,h-.055,z,r+.57,.24,ink,4,n);
  // Walkway deck at the eaves and a lit double-height guardrail.
  lathe(x,h,z,[[r+.57,0],[r+.57,.055],[r-.21,.055]],steel,4,n);
  arc(x,h+.035,z,r+.48,n/2,true);
  cylinder(x,h+1.39,z,1.35,.38,steel,4,0,0,14);
  beacon(x,h+1.57,z);
  const count=Math.ceil((h-.25)/.192),start=a0-2.42;
  const point=(i,d,y)=>{
    const a=start+i*.323/(r+.63);
    return [x+Math.sin(a)*(r+d),.26+i*(h-.26)/count+y,z+Math.cos(a)*(r+d)];
  };
  for(let i=0;i<=count;i++){
    const a=start+i*.323/(r+.63);
    box(...point(i,.945,-.047),.435,.096,1.81,steel,4,0,a);
    box(...point(i,1.82,.009),.39,.069,.061,gold,4,0,a);
    if(i%4===0||i===count)bar(point(i,1.8,-.046),point(i,1.8,1.05),.062,gold);
    if(i%8===0)bar(point(i,1.8,-.11),point(i,-.02,-.88),.11,steel);
    // Short overlapping pads follow the curve without blocking the space
    // under the flight. Only the two vessels inside the fence are accessible.
    if(!far)for(const offset of [.29,.635,.98,1.3,1.62]){
      const [cx,cy,cz]=point(i,offset,0);
      WORLD.boxes.push({x0:cx-.261,x1:cx+.261,y0:cy-.114,y1:cy,z0:cz-.261,z1:cz+.261,walkable:true});
    }
  }
  for(const [d,y,th,col] of [[1.8,.54,.036,gold],[1.8,1.05,.046,gold],[1.74,-.177,.105,ink],[.16,-.177,.104,ink]]){
    tube(Array.from({length:count+1},(_,i)=>point(i,d,y)),th,col);
  }
  const width=r*.628;
  box(x,h*.756,z+face*(r+.09),width+.23,width*.27+.12,.17,ink,4);
  sign('T-'+id+'|PETROCHEM  /  STORAGE',x,h*.756,z+face*(r+.19),a0,width,width*.25,far?.78:1.06);
  for(const off of [-.37,.37]){
    const xx=x+off*width;
    box(xx,h*.756,z+face*(r-.064),.116,.147,.55,steel,4);
    box(xx,h*.756+width*.155,z+face*(r+.24),.62,.049,.13,amber,0,1.44);
  }
  // Two side risers with short-radius elbows and coupling collars.
  for(const [j,a] of [a0+.83,a0+.94].entries()){
    const p=(d,y)=>[x+Math.sin(a)*(r+d),y,z+Math.cos(a)*(r+d)];
    tube([p(-.14,1.17),p(.81,1.17),p(1.12,1.3),p(1.24,1.58),p(1.24,h+.46),p(1.11,h+.74),p(.87,h+.84),p(-1.45,h+.84),p(-1.68,h+.65),p(-1.68,h+.2)],j?.128:.209,j?red:zinc,4,0,10);
    for(let i=2;i<h;i+=2.5){
      cylinder(...p(1.24,i),j?.4:.59,.145,steel,4);
      bar(p(0,i),p(1.28,i),.134,steel);
    }
  }
  for(const s of [-1,1]){
    const a=a0+s*1.4;
    spill(x+(r+2.15)*Math.sin(a),3.5,z+(r+2.15)*Math.cos(a),11,s<0?cool:warm);
  }
  spill(x,5,z+face*(r+3.26),13,id%2?cool:warm);
  if(!far){
    WORLD.circles.push({x,z,r:r+.05,h});
    // Overlap the landing with broad walkable strips across the shallow cap.
    for(let i=-10;i<=10;i++){
      const dx=i*.71,dz=Math.sqrt((r+.38)**2-dx**2);
      WORLD.boxes.push({x0:x+dx-.36,x1:x+dx+.36,y0:h-.14,y1:h+.068,z0:z-dz,z1:z+dz,walkable:true});
    }
    for(let i=1;i<=8;i++){
      const d=r-.79*i;
      WORLD.boxes.push({x0:x-d,x1:x+d,y0:h,y1:h+.158*i,z0:z-d,z1:z+d,walkable:true});
    }
    for(const a of [.83,.94])WORLD.circles.push({x:x+Math.sin(a)*(r+1.2),z:z+Math.cos(a)*(r+1.2),r:.23,h});
    cylinder(x,1.54,z+r,1.53,.33,ink,4,0,Math.PI/2,20);
    cylinder(x,1.54,z+r+.19,1.19,.17,zinc,4,0,Math.PI/2,20);
    for(let i=0;i<14;i++)cylinder(x+.661*Math.cos(i*TAU/14),1.54+.661*Math.sin(i*TAU/14),z+r+.207,.094,.125,gold,4,0,Math.PI/2,6);
  }
}

function petroSkyline(C){
  const {box,bar,arc,band,rim,brace,beacon}=petroKit(C.getG());
  const {steel,zinc,red,ink,amber}=PC7;
  for(const [x,z] of [[128,212],[204,206]]){
    for(const [y,r] of [[8,15.95],[17,14.02],[24,12.65],[33,11.88],[41,12.48],[45.95,13.32]])rim(x,y,z,r,.144,steel,48);
    band(x,44.26,z,13.2,2.02,red,8,48);
    arc(x,46,z,13.23,32,true);
    for(let j=0;j<32;j++){
      const a=j*TAU/32;
      bar([x+18.2*Math.sin(a),0,z+18.2*Math.cos(a)],[x+16.04*Math.sin(a+.126),8,z+16.04*Math.cos(a+.126)],.43,steel);
      if(j%4===0)beacon(x+13.23*Math.sin(a),47,z+13.23*Math.cos(a));
    }
  }
  for(const s of [-1,1]){
    for(const t of [-1,1])box(172+s*1.74,19,158+t*1.74,.16,38,.16,zinc,4);
    for(let y=0;y<38;y+=3.8){
      brace(172+s*1.74,y,158,0,3.48,3.8);brace(172,y,158+s*1.74,3.48,0,3.8);
      box(172+s*1.74,y,158,.13,.16,3.61,red,4);
      box(172,y,158+s*1.74,3.61,.16,.13,red,4);
    }
  }
  for(const y of [15.2,26.6,38]){
    box(172,y,158,4.68,.21,4.68,ink,4);
    for(const s of [-1,1])box(172,y,158+s*2.35,3.87,.09,.11,amber,0,1.34);
  }
}

function petroControl(C,plant){
  const {solid,getG}=C,{sign,spill,warm,cool}=plant;
  const g=getG(),{box,bar,tube,cylinder,lathe,rim,rail,beacon,m}=petroKit(g);
  const {ink,steel,zinc,chalk,red,blue,gold,amber,ice,lamp}=PC7;
  const Q=Math.PI/2,pi=Math.PI;
  const wall=(x,z,w,d,h=4.52,y=0,c=steel,mat=8)=>{
    box(x,y+h/2,z,w,h,d,c,mat);solid(x-w/2,x+w/2,y,y+h,z-d/2,z+d/2);
  };
  const pane=(x,z,w,d)=>{
    WORLD.glass.push({m:M4.trs(M4.create(),x,2.124,z,0,0,0,w,2.09,d),c:[.12,.31,.34]});
    solid(x-w/2,x+w/2,1,3.2,z-d/2,z+d/2);
  };
  // Continuous threshold, independent west and north entries. Keep a clear
  // loop both in front of and behind the desks, including the corner turn.
  box(220.5,.045,134,11,.09,16,[.109,.137,.151],16);
  WORLD.boxes.push({x0:215,x1:226,y0:0,y1:.09,z0:126,z1:142,walkable:true});
  wall(220.5,134,11.46,16.49,.32,4.5,ink,4);
  WORLD.indoor.push({x0:215,x1:226,z0:126,z1:142,y1:4.5});
  wall(225.84,134,.32,16);wall(220.5,141.84,11,.32);
  wall(217.45,126.16,4.9,.32);wall(224.55,126.16,2.9,.32);
  wall(221.5,126.16,3.2,.32,1.48,3.04,blue);
  wall(215.17,126.56,.34,1.12);wall(215.17,128.61,.34,3,1.48,3.04,blue);
  wall(215.17,136.06,.34,11.88,1.11,0,steel,16);
  wall(215.17,136.06,.34,11.88,1.36,3.16,blue);
  for(let i=0;i<5;i++){
    const z=130.22+2.885*i;
    wall(215.14,z,.48,.19,3.2,0,ink,4);
    box(214.889,2.15,z,.034,2.48,.084,zinc,4);
    if(i<4)pane(215.15,z+1.4425,.038,2.75);
  }
  for(const y of [.36,1.05,3.18])box(215.1,y,136.06,.658,.112,11.92,ink,4);
  for(const z of [127.13,130.09,141.86]){
    box(214.87,2.29,z,.38,4.56,.3,zinc,4);
    box(214.654,1.61,z,.058,2.72,.118,amber,0,1.31);
  }
  // The canopy carries recessed lamps, tie rods and a deep enamel fascia.
  box(214.07,3.39,134,2.27,.177,16.14,ink,4);
  box(212.936,3.427,134,.103,.37,16.22,blue,11);
  box(212.876,3.293,134,.024,.045,16.19,ice,0,1.56);
  for(const z of [126.42,129.92,133.75,137.63,141.58]){
    bar([214.95,4.34,z],[213.04,3.51,z],.078,zinc);
    box(214.03,3.276,z,2.12,.107,.115,steel,4);
  }
  for(const z of [128.55,131.83,135.61,139.6]){
    box(213.81,3.265,z,.37,.092,1.48,steel,4);
    box(213.81,3.204,z,.26,.036,1.36,lamp,0,2);
  }
  box(214.97,5.064,134,.46,.72,16.8,blue,8);
  box(220.5,5.064,125.82,11.5,.72,.41,blue,8);
  for(const y of [4.78,5.46]){
    box(214.74,y,134,.19,.11,16.8,zinc,4);
    box(220.44,y,125.591,11.56,.11,.22,zinc,4);
  }
  box(214.63,4.777,131.54,.344,2.134,8.087,ink,4);
  sign('CONTROL  07|PETROCHEM   /   OPERATIONS|cold',214.447,4.777,131.54,-Q,7.88,1.97,1.13);
  box(221.5,3.834,125.943,4.37,1.179,.189,ink,4);
  sign('CONTROL  07|NORTH ENTRY|cold',221.5,3.834,125.839,pi,4.23,1.057);
  for(let i=0;i<15;i++)box(214.69,4.16,136.52+i*.31,.135,.87,.095,zinc,4,0,-.39);
  for(const z of [127,130.23,141.87]){
    cylinder(213.47,.59,z,.172,1.18,gold,11);
    cylinder(213.47,.94,z,.178,.159,ink,4);
    cylinder(213.47,1.16,z,.191,.062,amber,0,.83);
    WORLD.circles.push({x:213.47,z,r:.113,h:1.22});
  }
  box(215.79,1.47,126.88,.081,2.72,1.032,blue,11,0,-.81);
  for(const z of [130.66,136.64,140.65])spill(213.43,2.82,z,7,z===130.66?warm:cool);
  // Fan housings, aerial, roof walk and a line of exposed utility conduits.
  rail(215.39,4.91,126.4,215.39,141.63,8);
  rail(215.39,4.91,126.4,225.55,126.4,6);
  for(const z of [133,137.1]){
    box(219,5.68,z,3.7,1.61,3.18,steel,8);
    for(let i=0;i<10;i++)box(217.105,5.025+i*.145,z,.114,.064,2.916,ink,4,0,0,0,-.48);
    for(const x of [218.16,219.84]){cylinder(x,6.51,z,1.3,.108,ink,4);rim(x,6.59,z,.65,.036,zinc);}
    tube([[220.72,6,z],[222,6,z],[222.32,5.84,z],[222.38,4.64,z]],.27,zinc);
  }
  cylinder(222.34,9.1,130,.157,8.52,zinc,4);
  for(const y of [8.33,10.21,11.21,12.42])box(222.34,y,130,.086,.086,1.22,steel,4);
  for(const s of [-1,1])bar([222.34,11,130],[218,4.8,130+s*3.15],.028,steel);
  beacon(222.34,13.36,130);
  for(const j of [0,1,2])tube([[215.1,.78,141.28+j*.19],[214.34,.78,141.28+j*.19],[214.2,.63,141.28+j*.19],[214.2,.03,141.28+j*.19]],.063,steel);

  // Acoustic ceiling, cable trays, recessed strip lights and tiled floor.
  for(let i=0;i<11;i++)box(215.5+i,.094,134,.013,.007,15.57,ink);
  for(let i=0;i<15;i++)box(220.5,.094,127+i,10.43,.007,.013,ink);
  for(let i=0;i<10;i++){
    const z=126.805+1.6*i;
    box(220.5,4.436,z,10.68,.108,1.571,steel,8);
    box(220.5,4.29,z-.781,10.49,.192,.117,ink,4);
    if(i%2===0)for(const x of [217.26,222.67]){
      box(x,4.13,z,.68,.186,1.306,ink,4);
      for(const s of [-1,1])box(x+s*.143,4.022,z,.217,.028,1.232,lamp,0,1.73);
    }
  }
  for(const x of [216.5,219.11,219.41,224.58]){
    cylinder(x,3.989,134,.172,15.65,x===219.11?red:zinc,4,0,Q);
    for(let j=0;j<5;j++)cylinder(x,3.989,127.14+j*3.2,.21,.093,ink,4,0,Q);
  }
  for(const x of [217.49,223.04])for(const z of [128.24,133.62,139.1])
    spill(x,3.79,z,6.87,[.86,1.18,1.32]);
  for(const z of [129.8,138.49])box(220.76,.103,z,6.61,.01,.084,gold);
  // Wall of displays with a continuous illuminated console rail below.
  box(225.45,2.14,134,.421,3.586,11.21,ink,4);
  for(const [key,z] of [['network',131.31],['levels',136.69]]){
    sign(key,225.221,2.32,z,-Q,5.226,2.613,1.23);
    box(225.1,.86,z,.661,.141,5.24,steel,4);
    box(224.752,.819,z,.047,.034,5.145,ice,0,1.45);
    spill(224.41,1.98,z,5.88,cool);
  }
  solid(224.73,225.79,0,4,128.39,139.61);
  for(const z of [127.55,140.49]){
    wall(225.21,z,.975,1.369,3.592,.09,ink,4);
    for(let i=0;i<17;i++){
      const y=.353+i*.187;
      box(224.695,y,z,.069,.154,1.245,steel,8);
      for(let j=0;j<5;j++)box(224.65,y,z+.469-j*.07,.02,.04,.037,(i+j)%4?ice:amber,0,1.4);
      box(224.657,y,z-.2,.032,.092,.61,ink,4);
    }
  }

  // Paired wraparound desks, grounded swivel chairs and shift clutter.
  for(const [i,z] of [131.835,136.165].entries()){
    const x=221.08;
    wall(x,z,1.068,3.642,.794,.09,ink,8);
    box(x,.91,z,1.32,.128,3.81,steel,4);
    box(x-.663,.878,z,.031,.049,3.756,blue,0,.51);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        box(x-.549,.242+.207*j,z+s*1.33,.058,.184,.71,steel,4);
        box(x-.59,.294+.207*j,z+s*1.33,.036,.027,.242,zinc,4);
      }
    }
    for(const [j,key] of (i?['dispatch','network','levels']:['levels','history','network']).entries()){
      const a=(j-1)*.255,u=x+.22-Math.abs(j-1)*.141,v=z+(j-1)*1.078;
      box(u,1.004,v,.389,.05,.504,ink,4);
      box(u+.086,1.287,v,.071,.579,.113,steel,4);
      box(u,1.49,v,.087,.598,1.084,ink,4,0,a);
      sign(key,u-.05*Math.cos(a),1.49,v+.05*Math.sin(a),-Q+a,1.025,.512,1.26);
    }
    spill(220.52,1.85,z,3.7,[.42,1.29,1.41]);
    for(const s of [-1,1]){
      const v=z+s*1.246;
      box(x-.36,1.028,v,.428,.115,.676,ink,4);
      for(let j=0;j<6;j++)for(let k=0;k<3;k++)
        box(x-.51+k*.131,1.114,v-.253+j*.098,.073,.051,.061,[ice,zinc,amber,red][(j+k)%4],4,k===1?.6:.02);
    }
    box(x-.414,.994,z,.269,.047,.748,ink);
    for(let j=0;j<13;j++)for(let k=0;k<4;k++)
      box(x-.491+k*.052,1.028,z-.314+j*.051,.041,.029,.042,j===12?blue:steel,4);
    g.rbox(pT(m,x-.403,1.027,z+.53),.145,.081,.095,.032,ink,0,4,2);
    lathe(x-.441,.983,z-.642,[[.062,0],[.082,.19],[.076,.19],[.071,.162]],chalk,0,14);
    cylinder(x-.441,1.15,z-.642,.139,.013,[.044,.018,.01]);
    const u=219.65,v=z+(i?.39:-.12);
    WORLD.circles.push({x:u,z:v,r:.42,h:1.29});
    cylinder(u,.342,v,.123,.493,zinc,4);
    for(let j=0;j<5;j++){
      const a=j*TAU/5,X=u+.35*Math.sin(a),Z=v+.35*Math.cos(a);
      bar([u,.193,v],[X,.143,Z],.047,steel);cylinder(X,.147,Z,.088,.105,ink,4);
    }
    g.rbox(pT(m,u,.619,v),.611,.133,.652,.054,blue,0,15,2);
    g.rbox(pT(m,u-.31,.961,v,0,0,.13),.152,.721,.589,.071,ink,0,15,2);
    box(u-.394,.995,v,.053,.39,.43,steel,8,0,0,0,.13);
    for(const s of [-1,1]){
      box(u,.719,v+s*.331,.061,.344,.068,steel,4);
      box(u-.013,.899,v+s*.331,.419,.079,.083,ink,4);
    }
  }
  // Lockers, notice board and the interior door returns.
  for(let j=0;j<6;j++){
    const x=216.24+j*.65;
    wall(x,141.286,.64,.625,2.31,.09,blue);
    box(x,1.251,140.958,.564,2.16,.042,steel,11);
    box(x+.194,1.14,140.909,.037,.257,.076,ink,4);
    for(let k=0;k<5;k++)box(x,2.032+k*.042,140.93,.34,.017,.031,ink);
    box(x,1.87,140.924,.15,.059,.024,chalk);
  }
  box(221.98,1.921,141.58,3.17,1.61,.11,ink,4);
  for(let i=0;i<11;i++){
    const x=220.793+(i%6)*.458,y=2.24-Math.floor(i/6)*.662;
    box(x,y,141.507,.381,.514,.016,i%4?chalk:gold,0,0,0,0,pHash(x,y)*.18-.09);
    for(let j=0;j<6;j++)box(x,y+.154-j*.056,141.493,.28,.012,.008,ink);
  }
  box(217.72,2.31,126.42,3.48,1.82,.151,ink,4);
  sign('dispatch',217.72,2.31,126.506,0,3.38,1.69,1.24);
  sign('EXIT|WEST  /  YARD|cold',215.357,3.508,128.61,Q,2.21,.552);
  sign('EXIT|NORTH  /  PIER|cold',221.5,3.508,126.334,0,2.21,.552);
}



function petroYard(C,plant){
  const {sign,spill,warm,cool}=plant,{getG,solid}=C;
  const {ink,steel,zinc,chalk,red,blue,gold,amber,ice,lamp}=PC7;
  const {box,bar,tube,cylinder,rim,lathe,band,rail,arc,beacon,brace,m}=petroKit(getG());
  const Q=Math.PI/2,pi=Math.PI;
  const paint=(...args)=>yardStencil(getG(),...args);
  // Road paint, rain channels with slotted covers, striped pedestrian crossings.
  for(const z of [110.83,121.17]){
    paint(153.67,z,93,.114,chalk);
    for(let i=0;i<15;i++){
      const x=110.5+i*6.1;
      box(x,.026,z+.294,5.97,.027,.305,ink,4);
      for(let k=0;k<31;k++)box(x-2.91+k*.193,.046,z+.294,.061,.021,.278,steel,4);
    }
  }
  for(const x of [200.76,211.24]){
    paint(x,75.76,.119,68.33,chalk);
    paint(x,132.24,.119,21.65,chalk);
  }
  for(const [x,z,w,d] of [[138,84,42,21],[186,131.72,16,14],[212.86,134.96,3.12,16],[217.87,93.9,8,17],[144,133,30,16],[172.6,138.7,5,7]]){
    for(const s of [-1,1]){paint(x,z+s*d/2,w,.098);paint(x+s*w/2,z,.098,d);}
  }
  for(const x of [127,161,198.32,211.98]){
    for(let i=0;i<13;i++)paint(x,131.83+i*.741,1.162,.209,gold,-.83);
  }
  for(const [x,z] of [[186,99.5],[150,104],[196,131],[210,123],[120,130],[214,73]]){
    cylinder(x,.044,z,1.31,.036,ink,4,0,0,24);rim(x,.072,z,.638,.034,zinc,22);
    for(let j=-4;j<=4;j++)box(x+j*.13,.07,z,.047,.028,Math.sqrt(.356-j*j*.0169)*2,steel,4);
  }

  // Checkpoint, backlit lane numbers, and an industrial glazed dispatch booth.
  for(const s of [-1,1]){
    const z=116+s*5.4;
    box(106,.66,z,.82,1.32,.82,steel,16);
    for(let i=0;i<5;i++)box(106,1.43+i*.394,z,.53,.199,.53,i%2?gold:ink,4);
    bar([106,4.73,z],[106,6.92,z-2.1*s],.16,zinc);
    box(105.701,5.421,z,.087,2.45,.16,amber,0,1.4);
    box(106,6.74,116+s*2.6,.56,.144,1.86,lamp,0,2);
    beacon(106,7.42,z);
  }
  for(const z of [111.19,120.81]){
    for(let j=0;j<7;j++){
      const x=63.7+j*6.11;
      box(x,.242,z,5.79,.45,.294,steel,16);
      box(x,.472,z,5.772,.052,.335,ink,4);
      box(x,.374,z,.826,.063,.303,amber,0,1.35);
    }
    solid(60.65,103.34,0,.48,z-.15,z+.15);
  }
  spill(105.1,6.18,116,10,warm);
  for(const x of [109.29,110.8,112.31])box(x,1.812,123.036,.082,1.482,.076,ink,4);
  for(const z of [123.11,123.96,125.19,126.08])box(109.221,1.812,z,.079,1.482,.082,ink,4);
  for(const y of [1.07,2.52]){
    box(109.184,y,124.6,.213,.086,3.354,steel,4);
    box(110.8,y,122.967,3.42,.086,.21,steel,4);
  }
  box(110.8,1.798,123.061,2.977,1.351,.054,blue,10,.41);
  box(110.8,3.463,124.6,3.12,.904,.26,ink,4);
  sign('GATE  1|YARD  /  ACCESS',110.8,3.463,124.461,pi,3,.75);
  for(const z of [123.66,125.53])box(109.06,2.66,z,.298,.053,1.11,ice,0,1.7);

  // Rack trusses, unions, under-deck lamps. The five runs turn down into
  // paired concrete service pits instead of ending in space at either end.
  for(let i=0;i<=10;i++){
    const x=112+8*i;
    for(const z of [107.4,109.6]){
      box(x,.316,z,.544,.632,.535,steel,16);
      for(let j=0;j<5;j++)box(x,.77+j*.215,z,.326,.139,.326,j%2?ink:gold,4);
      for(const s of [-1,1])if(i>0&&i<10)bar([x,3.11,z],[x+s*1.591,4.71,z],.135,steel);
    }
    if(i<10)brace(x+4,4.92,109.74,8,0,1.75);
    box(x,4.49,108.52,.56,.242,1.74,ink,4);
    box(x,4.337,108.52,.412,.054,1.55,amber,0,2);
    for(const [y,z,d] of [[5.2,107.8,1.02],[5.2,109.3,.614],[7.2,108,.821],[7.15,109,.73]]){
      getG().cyl(M4.trs(m,x+.46,y,z,0,0,Q,d,.15,d),steel,0,4,10);
    }
  }
  for(const [x,s] of [[112,-1],[196,1]]){
    box(x+s*1.008,.206,108.47,1.793,.412,3.61,steel,16);
    const cx=x+s*1.306;
    solid(cx-.64,cx+.64,0,7.27,106.99,109.96);
    for(const [y,z,r,c] of [[5.2,107.8,.45,zinc],[5.2,108.7,.3,blue],[5.15,109.3,.25,red],[7.2,108,.35,steel],[7.15,109,.3,blue]]){
      const d=y>6?1.478:.642;
      tube([[x-.12*s,y,z],[x+s*(d-.44),y,z],[x+s*(d-.145),y-.109,z],[x+s*d,y-.41,z],[x+s*d,.363,z]],r,c,4,0,10);
      for(const h of [1.11,3.47])cylinder(x+d*s,h,z,2*r+.106,.153,ink,4);
    }
    spill(cx,3.82,110.88,8,cool);
  }
  for(const x of [147.84,152.16]){
    for(let j=0;j<4;j++)brace(x,6.84,110+j*4,0,4,1.58);
    box(x,8.46,116,.135,.155,16.23,steel,4);
    for(let j=0;j<5;j++)box(x,7.65,108+j*4,.136,1.65,.135,gold,4);
    for(const z of [110.61,121.37]){
      box(x,6.404,z,.32,.154,1.861,amber,0,1.62);
      for(const s of [-1,1])bar([x,4.716,z],[x,6.64,z+s*1.91],.152,steel);
    }
  }
  for(const [x,r,c] of [[148.8,.4,zinc],[150,.3,blue],[151.1,.35,red]]){
    tube([[x,7.2,123.83],[x,7.2,125],[x,7.09,125.44],[x,6.79,125.7],[x,6.54,125.72]],r,c,4,0,10);
  }
  for(const x of [148,152]){
    const a=x===148?-Q:Q;
    box(x,7.62,116,.477,1.664,5.832,ink,4);
    sign(x===148?'CONTROL  07|EAST   /   PIER SEVEN':'STORAGE|WEST   /   GATE 01',x+Math.sign(a)*.251,7.62,116,a,5.699,1.425,1.07);
  }

  // The process hall's two high crossings tie back into its service deck.
  // Raised above the road rack, their return legs sit clear of the tank pads.
  for(const x of [171,196.2]){
    for(const z of [98,105.5,124.2]){
      if(z!==98){
        box(x,4.234,z,.296,8.468,.296,steel,4);
        box(x,.516,z,.642,1.032,.642,ink,16);
        for(const y of [.71,1.22,1.73])box(x,y,z,.67,.168,.67,gold,4);
        solid(x-.335,x+.335,0,8.6,z-.335,z+.335);
      }
      box(x,8.43,z,2.56,.255,.39,gold,4);
      for(const s of [-1,1])bar([x,6.81,z],[x+s*1.164,8.37,z],.141,zinc);
    }
    for(const s of [-1,1]){
      const X=x+s*1.123;
      for(const y of [8.36,9.62])box(X,y,111,.111,.193,29,steel,4);
      for(let j=0;j<8;j++)brace(X,8.4,98.321+j*3.625,0,3.625,1.224);
    }
    for(let j=0;j<3;j++){
      const X=x+(j-1)*.641;
      tube([[X,10.21,95.8],[X,9.21,95.8],[X,8.866,96.1],[X,8.769,96.64],
        [X,8.769,125.62],[X,8.62,126.14],[X,8.15,126.37],[X,.38,126.37]],.24,[red,zinc,blue][j],4,0,10);
      for(let y=1;y<8;y+=2.96)cylinder(X,y,126.37,.599,.167,steel,4);
    }
    box(x,.303,126.37,2.46,.606,1.32,steel,16);
    solid(x-1.13,x+1.13,0,8.784,125.971,126.767);
    for(const z of [100,107,114,121,125.48]){
      box(x,8.34,z,2.34,.184,.363,ink,4);
      box(x,8.22,z,1.877,.079,.217,amber,0,1.751);
    }
    spill(x,6,114,10,warm);
    spill(x,3.46,124.42,7,cool);
    solid(x-1.2,x+1.2,8.27,9.72,96.45,125.59);
  }

  // Process columns and exchanger bank.
  for(const [x,z,r,h] of [[176,80,2,34],[186,76.5,1.4,26],[193,89,1.7,30]]){
    for(let y=6;y<h-2;y+=6){
      band(x,y-.076,z,r+.74,.196,steel,4,24);
      arc(x,y,z,r+.71,12,true);
      for(let j=0;j<8;j++){
        const a=j*TAU/8;
        bar([x+r*Math.sin(a),y-1,z+r*Math.cos(a)],[x+(r+.72)*Math.sin(a),y,z+(r+.72)*Math.cos(a)],.133,steel);
      }
      lathe(x,y,z,[[r+.75,-.064],[r+.75,.036],[r,.036]],steel,4,24);
    }
    for(let i=1;i<h*2;i++)box(x+r+.136,i*.5,z,.063,.046,1.21,zinc,4);
    band(x,h-2,z,r+.025,1.55,red,11,24);
    for(const s of [-1,1]){
      const X=x+s*(r+1.087);
      tube([[x,h+.31,z],[x,h+1.41,z],[x+s*.59,h+1.89,z],[X-s*.536,h+1.89,z],[X,h+1.341,z],[X,1.13,z],[X-s*.35,.71,z],[x,.71,z]],.194,s>0?zinc:blue,4,0,10);
      for(let y=1.36;y<h;y+=3.14)cylinder(X,y,z,.527,.161,steel,4);
      WORLD.circles.push({x:X,z,r:.221,h});
    }
    box(x,3.32,z+r+.065,2.788,.766,.108,ink,4);
    sign('UNIT '+(x===176?'01':x===186?'02':'03')+'|PETROCHEM    /    07',x,3.32,z+r+.128,0,2.704,.676);
    spill(x,3.92,z+r+2.098,12,warm);
  }
  for(const x of [171,197])for(let i=0;i<4;i++)for(const y of [5,10])brace(x,y,75.25+i*6.5,0,6.5,5);
  for(const z of [72,98])for(let i=0;i<4;i++)brace(174.25+i*6.5,10,z,6.5,0,5);
  rail(171,10.15,98,197,98,14);
  for(const [x,z] of [[179,93.5],[188,95]]){
    for(const off of [-3.832,-2.459,2.459,3.832]){
      getG().cyl(M4.trs(m,x+off,1.5,z,0,0,Q,2.137,.16,2.137),blue,0,4,20);
    }
    for(const s of [-1,1]){
      getG().sphere(M4.trs(m,x+s*3.97,1.5,z,0,0,0,.839,2,2),steel,0,4,16,7);
      tube([[x+s*2.96,1.55,z],[x+s*2.96,3,z],[x+s*2.96,3.31,z-.338],[x+s*2.96,3.31,z-2.1],[x+s*2.96,3,z-2.41],[x+s*2.96,.08,z-2.41]],.151,red,4,0,9);
      WORLD.circles.push({x:x+s*2.96,z:z-2.41,r:.151,h:3.26});
    }
    box(x,1.47,z+.971,2.853,.234,.119,gold,11);
    spill(x,2.38,z+2.323,7,cool);
  }
  petroCargo(C,plant);
}



function petroCargo(C,plant){
  const {sign,spill,warm,cool}=plant,{getG,solid}=C;
  const {ink,steel,zinc,chalk,red,blue,gold,amber,ice,lamp}=PC7;
  const {box,bar,tube,cylinder,rim,rail,beacon,m}=petroKit(getG());
  const Q=Math.PI/2,pi=Math.PI;
  // Reusable caged transit totes and drums on slatted pallets.
  function pallet(g,drums){
    const {box,lathe,rim,cylinder,m}=petroKit(g),oak=[.43,.25,.114];
    for(const z of [-.526,0,.526])box(0,.078,z,1.99,.145,.132,oak,8);
    for(let j=0;j<10;j++)box(-.923+j*.205,.173,0,.173,.059,1.268,oak,8);
    if(drums){
      for(const x of [-.657,0,.657])for(const z of [-.31,.31]){
        lathe(x,.202,z,[[.273,0],[.298,.032],[.298,.847],[.276,.883]],x===0?red:blue,11,14);
        for(const y of [.236,.503,.853,1.072])rim(x,y,z,.296,.016,zinc,14);
        cylinder(x+.126,1.09,z,.096,.043,ink,4);
        box(x,.673,z+Math.sign(z)*.297,.187,.146,.023,chalk);
      }
    }else{
      for(const x of [-.495,.495]){
        g.rbox(pT(m,x,.742,0),.917,1.065,1.13,.089,chalk,0,11,2);
        cylinder(x,1.317,0,.262,.086,red,11);
        for(const s of [-1,1]){
          for(let i=0;i<5;i++){
            box(x-.433+i*.217,.744,s*.575,.031,1.079,.031,steel,4);
            box(x+s*.464,.744,-.549+i*.275,.031,1.079,.031,steel,4);
            box(x,.213+i*.262,s*.574,.955,.035,.034,steel,4);
            box(x+s*.47,.213+i*.262,0,.034,.035,1.143,steel,4);
          }
          box(x,.838,s*.599,.554,.327,.02,ink,4);
          box(x,.863,s*.613,.478,.16,.02,gold);
          for(let j=0;j<10;j++)box(x-.215+j*.034,.74,s*.612,.017,.052,.023,zinc);
        }
      }
    }
  }
  for(const [x,z,double] of [[170.5,140.5,true],[213,70,false],[193.74,126.7,false],[179,128,true],[118.8,139,true],[123,139,false],[219.31,111,false],[116.5,81,true]]){
    for(let i=0;i<=(double?1:0);i++){
      const drums=double?i===1:!!(Math.floor(x)%2);
      commerceInstance(drums?'pc7-drums':'pc7-cage',x,i*1.361,z,0,g=>pallet(g,drums),52,g=>{
        const {box}=commerceKit(g);
        box(0,.68,0,1.95,1.33,1.19,drums?blue:chalk,8);
        box(0,.814,0,1.966,.18,1.23,steel,4);
      });
    }
    solid(x-1,x+1,0,double?2.46:1.34,z-.633,z+.633);
  }
  if(placeStreetAsset('forklift',174.7,137,.04))solid(174,175.4,0,2.27,135.01,138.99);
  // Loading canopy, fill gantries and service reels.
  for(const [i,x] of [137,151].entries()){
    box(x,5.357,124.313,5.042,1.36,.277,ink,4);
    sign('BAY  0'+(i+1)+'|ROAD    /    LOADING',x,5.357,124.157,pi,4.884,1.221);
    box(x,6.12,124.82,.171,.523,.16,steel,4);
    spill(x,4.52,123.99,8,warm);
    for(const s of [-1,1])bar([x+s*7,4.49,125.5],[x+s*4.85,6.386,125.5],.209,steel);
    for(const z of [126.6,131.8,134.2,139.4])box(x,6.24,z,13.76,.183,.169,steel,4);
    tube([[x,1.77,133],[x,5.21,133],[x,5.65,132.7],[x,5.65,129.42],[x,5.249,128.99],[x,3.59,128.99]],.123,red);
    tube([[x+.77,.15,133],[x+.77,5.33,133],[x+.77,5.681,133.46],[x+.77,5.681,137.66],[x+.77,5.349,138],[x+.77,3.35,138]],.122,steel);
  }
  for(const x of [130,144,158])for(const z of [125.5,140.5]){
    box(x,.63,z,.691,1.26,.691,steel,16);
    for(let j=0;j<6;j++)box(x,.281+j*.173,z,.7,.121,.7,j%2?ink:gold,4);
    box(x,4.16,z,.5,1.44,.482,blue,11);
    box(x,4.16,z-.25,.111,1.241,.041,ice,0,1.08);
  }
  for(const [x,z,s] of [[143,128,1],[145,138,-1]]){
    const X=t=>x+t*s;
    box(X(6.31),3.04,z,2.58,.184,2.72,red,11);
    box(X(7.57),1.305,z,.091,.619,1.369,ink,4);
    for(let j=0;j<5;j++)box(X(7.625),1.088+.109*j,z,.042,.043,1.288,steel,4);
    box(X(7.582),.789,z,.182,.276,2.63,steel,4);
    for(const t of [-1,1]){
      const Z=d=>z+t*d;
      box(X(6.442),2.221,Z(1.258),1.81,.813,.039,blue,10);
      box(X(6.639),2.221,Z(1.296),.076,.844,.031,ink,4);
      box(X(5.828),1.58,Z(1.267),.399,.075,.073,zinc,4);
      box(X(7.633),1.224,Z(.985),.083,.221,.431,lamp,0,s>0?.738:.18);
      box(X(7.273),2.21,Z(1.469),.195,.476,.212,ink,4);
      box(X(7.273),2.408,Z(1.329),.092,.054,.445,steel,4);
      box(X(6.084),.644,Z(1.246),2.664,.163,.24,steel,4);
      for(const off of [-5,-3.6,1,6]){
        cylinder(X(off),.5,Z(1.289),.621,.069,steel,4,0,Q,14);
        cylinder(X(off),.5,Z(1.335),.265,.069,ink,4,0,Q,10);
      }
      getG().sphere(M4.trs(m,X(-1.2+t*4.93),2.2,z,0,0,0,1.094,2.481,2.481),chalk,0,11,18,8);
      box(X(-1.211),2.27,Z(1.299),3.69,.982,.104,ink,4);
      sign('PETROCHEM|ROAD FLEET   /   07',X(-1.211),2.27,Z(1.361),t>0?0:pi,3.56,.89,.73);
    }
    for(const off of [-5.8,-4.22,1.86,3.51]){
      getG().cyl(M4.trs(m,X(off),2.2,z,0,0,Q,2.559,.142,2.559),steel,0,4,24);
      cylinder(X(off),3.477,z,.556,.147,ink,4);
    }
    box(X(-1.149),3.554,z,9.613,.106,.519,steel,4);
    rail(X(-5.73),3.565,z+.279,X(3.52),z+.279,6);
  }

  // Waterfront. A once featureless hull gets frames, service sponsons, deck
  // equipment, a bridge, mooring lines, and a luminous pilothouse.
  for(let i=0;i<13;i++){
    const z=83.99+i*4;
    box(230.388,3.58,z,.149,6.19,.092,steel,4);
    if(i%2===0){
      const cap=i===6?2.87:4.256;
      box(230.29,(cap+.092)/2,z,.449,cap-.092,.742,ink,15);
      for(const y of [1.37,cap-.54])box(230.28,y,z,.493,.186,.787,steel,4);
    }
    if(i%3===0){
      box(230.154,6.415,z,.696,.531,.393,steel,4);
      box(230.029,6.117,z,.399,.106,.378,amber,0,2.27);
      spill(229.586,5.57,z,9,warm);
    }
  }
  for(const y of [1.04,6.57])box(230.393,y,108,.288,.253,52,red,11);
  box(230.288,4.36,110,.27,2.436,9.463,ink,4);
  sign('NAMI   07|PORT SEVEN  /  22018',230.139,4.36,110,-Q,9.245,2.311,.88);
  rail(230.477,7.094,82.166,230.477,133.78,31);
  for(const y of [9.52,12.49,15.48]){
    box(230.946,y,129,.196,1.379,6.477,blue,11);
    for(let j=0;j<6;j++)box(230.827,y,126.273+j*1.073,.106,.779,.842,j%3?ice:amber,0,y>14?.89:.256);
    box(230.683,y-.977,129,.856,.107,6.895,steel,4);
    rail(230.26,y-.915,125.692,230.26,132.34,4);
  }
  for(const z of [88,100]){
    cylinder(224.6,4.12,z,1.223,1.173,steel,4);
    tube([[222,.79,z],[222,3.67,z],[222.44,4.11,z],[224.19,4.11,z],[225.013,4.57,z],[227.991,8.65,z],[228.732,8.893,z],[233.74,7.491,z]],.174,red,4,0,10);
    for(let j=0;j<6;j++)box(224.6,.49+j*.451,z,1.126,.163,1.126,j%2?gold:ink,4);
    beacon(228.42,8.879,z);spill(222,4,z,8,cool);
  }
  // Lines turn around the bollard then rise under tension through the
  // ship's fairleads. Keep the central line clear of the painted name.
  for(const [z,to] of [[90,85.42],[120,116.25],[130,126.2]]){
    const cord=[.342,.301,.236];
    for(const y of [.437,.558])rim(227.2,y,z,.299,.058,cord,18);
    cylinder(227.2,.681,z,.797,.119,steel,4);
    cylinder(227.2,.766,z,.747,.063,ink,4);
    box(230.256,6.884,to,.614,.591,1.327,ink,4);
    for(const s of [-1,1])cylinder(229.999,6.914,to+s*.351,.247,.456,zinc,4);
    for(const y of [6.707,7.128])box(229.969,y,to,.294,.097,1.024,steel,4);
    const pts=[];
    for(let j=0;j<=10;j++){
      const t=j/10;
      pts.push([227.4+t*2.69,.578+6.314*t-.63*t*(1-t),z-.236+(to-z+.236)*t]);
    }
    tube(pts,.074,cord,4,0,9);
  }
}

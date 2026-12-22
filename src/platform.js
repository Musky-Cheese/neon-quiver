// A laminated route plate uses different negatives on the two faces
// so the arrow still points east when read from the plaza.
function platformPrint(code,reverse){
  const shut=code==='A3',cv=document.createElement('canvas');
  cv.width=1024;cv.height=256;
  const g=cv.getContext('2d'),random=mulberry(shut?93489:31443);
  g.scale(2,2);
  function fill(x,y,w,h,c){
    g.fillStyle=c;g.fillRect(x,y,w,h);
  }
  function line(points,c,r=1){
    g.strokeStyle=c;g.lineWidth=r;g.beginPath();
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.stroke();
  }
  function text(x,y,value,c,size,width,align='left'){
    g.fillStyle=c;g.font='700 '+size+'px "Quiver Cn",sans-serif';
    g.textAlign=align;g.fillText(value,x,y,width);
  }
  const base=shut?'#160f0c':'#0b181d',codeInk=shut?'#170e09':'#081317';
  const paper=shut?'#fff2d8':'#f4fffa',ink=shut?'#ffa327':'#8ce0d4';
  const strip=g.createLinearGradient(0,0,0,127);
  strip.addColorStop(0,shut?'#200f08':'#09242c');strip.addColorStop(1,base);
  fill(0,0,512,128,strip);
  fill(0,0,109,128,ink);
  fill(114,0,398,6,ink);
  text(55,84,code,codeInk,81,91,'center');
  fill(21,93,67,1.7,codeInk);
  text(55,111,shut?'NIGHT BUS':'SECTOR',codeInk,15,67,'center');
  if(shut){
    text(128,65,'EVAC CLOSED',paper,59,330);
    text(129,107,'LAST BUS DEPARTED',ink,30,234);
    fill(382,79,85,33,ink);text(425,106,'02:17',base,30,71,'center');
    for(let i=0;i<4;i++)line([[478,52-i*11+11],[489,41-i*11+11]],ink,6);
  }else{
    text(129,66,'SHELTER',paper,61,247);
    text(130,107,'EVACUATED','#ffc875',31,179);
    // Full-height running figure and lintel, with a separate arrow.
    g.save();g.translate(reverse?880:0,0);if(reverse)g.scale(-1,1);
    fill(384,25,59,80,ink);
    g.lineCap=g.lineJoin='round';
    line([[391,84],[404,84],[411,65],[423,73],[431,93]],codeInk,7);
    line([[411,65],[418,50]],codeInk,10.6);
    line([[395,62],[402,49],[417,49],[426,60],[437,56]],codeInk,5.8);
    g.beginPath();g.arc(423,37,5.8,0,TAU);g.fillStyle=codeInk;g.fill();
    g.lineCap='square';g.lineJoin='miter';
    line([[456,67],[486,67]],paper,7.5);
    line([[473,52],[488,67],[473,82]],paper,7.5);
    g.restore();
  }
  // Toner variation, abrasion and vertical bleed under the gasket.
  const grime=g.createLinearGradient(0,0,0,128);
  for(const [p,c] of [[0,'#050404eb'],[.064,'#05061260'],[.21,'#1410110c'],
    [.66,'#33312203'],[.91,'#01041216'],[1,'#040509bf']])grime.addColorStop(p,c);
  fill(0,0,512,128,grime);
  for(let i=0;i<225;i++){
    const x=random()*512,y=random()**2*122;
    const a=.25+random()**3*1.36;
    g.globalAlpha=.32+random()*.66;
    fill(x,0,a,y,random()<.65?'#03040422':'#e4ffee0e');
    fill(x,y,a,.25+a,'#c1ffff30');
  }
  for(let i=0;i<7600;i++){
    const x=random()*512,y=random()*128;
    g.globalAlpha=.13*random()+(y<5||y>122?.41:0);
    fill(x,y,.33+random()*.89,.25+random()*.6,random()<.65?'#001111':'#90cfcf');
  }
  g.globalAlpha=1;
  if(!shut){
    // Radial cracks and small chips confined to the corner.
    const x=505,y=12;
    for(let i=0;i<7;i++){
      const a=1.68+i*.364+random()*.35;
      const dx=Math.cos(a),dy=Math.sin(a),pts=[[x,y]];
      const size=Math.floor(2+random()*4.6);
      for(let k=1;k<=size;k++){
        const j=(random()-.5)*4;
        pts.push([x+k*dx*7+dy*j,y+k*dy*7-dx*j]);
      }
      line(pts,'#020406c9',1.57);line(pts,'#ddf9ffa7',.67);
      if(size>4){
        const [u,v]=pts[4];line([[u,v],[u+dy*8+dx*5,v-dx*12]],'#c6eaf885',.53);
      }
    }
  }
  return canvasTex(cv);
}
// A canopy can take an arrow or support someone above it. Keep the
// gaps under the route plates and between the two posts open to shots.
function shelterSolid(x,y,z,w,h,d,walkable=false){
  const part={x0:x-w*.5,x1:x+w*.5,y0:y-h*.5,y1:y+h*.5,z0:z-d*.5,z1:z+d*.5,
    surface:'metal',walkable};
  WORLD.boxes.push(part);
  return part;
}
function platformConsole(p,broken){
  const C=FERRIC,hot=broken?C.amber:C.cyan;
  // Route sheets printed on both sides. A recessed intercom next to
  // the map has a hood, a perforated speaker grille and a guarded switch.
  const x=broken?-.442:.488,y=broken?1.368:1.534;
  p.box(x,y,.286,.619,.662,.094,C.hull,4);
  p.box(x,y,.34,.585,.631,.027,C.tin,4);
  p.box(x,y+.33,.318,.655,.039,.211,C.grey,4,0,.078);
  for(const side of [-1,1]){
    p.box(x+side*.31,y,.309,.027,.618,.121,C.grey,4);
    p.label(x,y,side>0?.358:.231,.549,.581,'city-transit-'+(broken?1:0),c=>transitMap(c,broken),.429,side>0?0:Math.PI);
  }
  p.box(0,y,.275,1.666,.044,.052,C.hull,4);
  const q=p.at(-.755*Math.sign(x),1.385,.385);
  q.round(0,0,0,.226,.434,.172,.023,C.grey,4);
  q.box(0,.032,.085,.207,.399,.019,C.hull,4);
  q.box(0,.236,.081,.247,.036,.14,C.grey,4,0,.091);
  q.box(0,.134,.101,.168,.108,.018,C.black);
  for(let j=-2;j<=2;j++)q.box(0,.133+j*.019,.112,.129,.007,.004,C.zinc,4);
  q.box(0,.048,.104,.087,.018,.012,hot,0,0,0,0,.53);
  q.post(0,-.061,.112,.068,.023,C.tin,4,14,Math.PI/2);
  q.post(0,-.061,.131,.054,.027,C.red,4,22,Math.PI/2,0,.256);
  q.ring(0,-.061,.119,.072,.009,C.grey,4,18,Math.PI/2);
  q.post(0,-.061,.146,.043,.006,C.red,0,18,Math.PI/2,0,.53);
  for(const u of [-1,1]){
    q.box(u*.087,-.059,.124,.009,.151,.058,C.zinc,4);
    q.box(u*.086,.128,.108,.012,.104,.013,C.grey,4);
    for(const y of [-.161,.191])
      q.post(u*.084,y,.099,.007,.009,C.tin,4,6,Math.PI/2);
  }
  q.label(0,-.163,.097,.108,.034,'platform-call',g=>{
    g.fillStyle='#0a1516';g.fillRect(0,0,512,512);
    g.fillStyle='#eeefe7';g.font='700 397px "Quiver Cn",sans-serif';
    g.textAlign='center';g.fillText('CALL',256,405,475);
  },.782);
}
function platformContacts(g,x,z,broken){
  platformConsole(new Site(x,0,z,z<0?Math.PI:0,'structure',g),broken);
  const s=Math.sign(z);
  const add=(u,y,v,w,h,d,top=false)=>shelterSolid(x+u,y,z+s*v,w,h,d,top);
  for(const u of [-.82,.82]){
    add(u,1.47,.27,.12,2.9,.153);
    add(u,2.86,0,.11,.16,2.05,true);
  }
  // Gap between the three missing panels on A3. The end trusses
  // and both light rails remain above the two open sides.
  if(broken){
    add(-1.19,2.98,0,.683,.082,2.04,true);
    add(.85,2.98,0,1.365,.082,2.04,true);
  }else add(0,2.98,0,3.06,.082,2.04,true);
  add(0,2.92,.99,3.16,.44,.167,true);
  add(0,2.817,-.89,2.8,.092,.084,true);
  const mapX=(broken?-.442:.488)*s;
  const y=broken?1.368:1.534;
  add(mapX,y,.2945,.65,.668,.127).laminate={w:.549,h:.581};
  add(0,y,.275,1.666,.044,.052);
  add(-.755*Math.sign(mapX),1.385,.394,.226,.434,.192).handset=s;
}
// A direct hit on the red call switch briefly carries farther than
// ordinary metal. Its dead line can turn an idle listener's head.
// It cannot interrupt pursuit or route a pack like a rescue siren.
function callBox(box,x,y,z){
  const s=box.handset,px=(box.x0+box.x1)*.5;
  if(Math.abs(z-(s>0?box.z1:box.z0))>.001||
    (x-px)**2+(y-1.324)**2>.062**2||
    (box.started===GAME.startT&&GAME.time<box.ready))return false;
  box.started=GAME.startT;box.ready=GAME.time+1.17;
  AUD.busyLine(PLAYER.at(px,z,1.391));
  flashLight(px,1.437,z+s*.154,[1.64,.25,.061],1.14,.262);
  return true;
}
// The laminate is an instanced print over an opaque shell. Resolve
// hits against the printed face, leaving edge strikes on the bezel.
function panelContact(b,x,y,z,dir){
  const side=dir[2]<0?1:-1;
  if(Math.abs(z-(side>0?b.z1:b.z0))>.001||Math.abs(dir[2])<.055)return null;
  const edge=Math.min(b.laminate.w*.5-Math.abs(x-(b.x0+b.x1)*.5),
    b.laminate.h*.5-Math.abs(y-(b.y0+b.y1)*.5));
  if(edge<.013)return null;
  return {x,y,z,nx:0,ny:0,nz:side,kind:'glass',edge};
}
function platformBoard(g,panels,x,y,z,w,code,brightness){
  const C=FERRIC,h=w/4;
  const q=new Site(x,y,z,0,'structure',g);
  q.round(0,0,0,w+.121,h+.116,.29,.038,C.hull,4);
  shelterSolid(x,y,z,w+.119,h+.116,.3).laminate={w,h};
  for(const s of [-1,1]){
    const k=code+(s<0&&code!=='A3'?'B':'F');
    if(!panels.has(k))panels.set(k,platformPrint(code,s<0));
    const p=q.at(0,0,s*.077,s<0?Math.PI:0);
    WORLD.signs.push({tex:panels.get(k),m:p.matrix(0,0,.073,w,h,1).slice(),
      col:[brightness,brightness,brightness],mode:2,seed:60.5,add:false});
    for(const v of [-1,1]){
      // Rolled weather seal and hanging brackets.
      const end=v*(w*.5+.018),edge=v*(h*.5+.021);
      p.box(0,edge,.071,w+.033,.052,.028,C.rubber,15);
      p.box(end,0,.071,.043,h+.091,.029,C.rubber,15);
      p.box(0,edge+v*.007,.081,w+.023,.019,.013,C.grey,4);
      p.box(end+v*.009,0,.082,.021,h+.081,.014,C.grey,4);
      p.box(end,0,.086,.046,.108,.015,C.tin,4);
      for(const u of [-1,1]){
        p.post(end,.032*u,.099,.008,.014,C.dark,4,6,Math.PI/2);
        p.post(v*(w*.5-.039),u*(h*.5-.038),.076,.014,.009,C.hull,4,10,Math.PI/2);
        p.post(v*(w*.5-.039),u*(h*.5-.038),.082,.008,.006,C.tin,4,6,Math.PI/2);
      }
      for(let i=0;i<7;i++){
        const t=(i-3)*(w*.133);
        p.post(t,edge,.093,.005,.011,C.zinc,4,6,Math.PI/2);
      }
    }
    const off=s*.82;
    q.box(off,0,0,.193,h+.137,.036,C.grey,4);
    for(let i=0;i<7;i++)q.box(s*(.6+i*.032),-h*.5-.058,0,.017,.008,.089,C.black,15);
    q.box(s*(w*.5+.06),0,0,.019,h-.082,.25,C.grey,4);
    for(const u of [-1,1]){
      const b=q.at(s*(w*.5+.065),0,.083*u,s*Math.PI/2);
      b.box(0,0,0,.033,h-.073,.015,C.dark,15);
      b.box(0,.022,.006,.027,h-.129,.023,C.hull,4);
      for(const k of [-1,1])b.post(0,k*(h*.5-.077),.021,.009,.009,C.zinc,4,6,Math.PI/2);
    }
    q.box(s*(w*.5+.073),0,0,.007,h-.142,.053,C.black,15);
    q.box(s*(w*.5+.079),0,0,.008,.158,.027,code==='A3'?C.amber:C.cyan,0,0,0,0,.46);
  }
}

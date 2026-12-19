// Shop-specific fixtures. The main profiles affect Full Neon. The renderer fades a
// fixture between the forward and clustered pools, so use the same gain in both.
const SHOP_LIGHT = {
  memory:   { fixture:.83, bounce:.12, canopy:.5, sign:.8, spill:.26, daylight:.46 },
  hotel:    { fixture:.76, bounce:.13, canopy:.45, sign:.82, spill:.27, daylight:.54 },
  karaoke:  { fixture:.82, bounce:.14, canopy:.46, sign:.88, spill:.32, daylight:.52 },
  tattoo:   { fixture:.78, bounce:.14, canopy:.46, sign:.86, spill:.21, daylight:.61 },
  diner:    { fixture:.75, bounce:.11, canopy:.51, sign:.83, spill:.22, daylight:.42 },
  cyberdoc: { fixture:.78, bounce:.12, canopy:.47, sign:.8, spill:.31, daylight:.52 },
  hardware: { fixture:.72, bounce:.09, canopy:.51, sign:.85, spill:.27, daylight:.5 },
  clinic:   { fixture:.74, bounce:.1, canopy:.47, sign:.81, spill:.21, daylight:.44 },
  volt:     { fixture:.73, bounce:.08, canopy:.49, sign:.71, spill:.16, daylight:.41 },
  lucky:    { fixture:.69, bounce:.08, canopy:.49, sign:.74, spill:.13, daylight:.45 },
  grocer:   { fixture:.77, bounce:.13, canopy:.53, sign:.83, spill:.29, daylight:.42 },
  herbal:   { fixture:.82, bounce:.16, canopy:.55, sign:.82, spill:.32, daylight:.47 },
  pawn:    { daylight:.39, fixture:.87, bounce:.17, canopy:.49, sign:.78, spill:.46 },
  conbini: { daylight:.57, fixture:.77, bounce:.11, canopy:.43, sign:.76, spill:.33 },
  ramen:   { daylight:.53, fixture:.87, bounce:.24, canopy:.47, sign:.79, spill:.39 },
  bar:     { daylight:.27, fixture:.84, bounce:.13, canopy:.51, sign:.91, spill:.29 },
  kiosk:   { fixture:.79, bounce:.12, canopy:.67, sign:.85, spill:.27 },
};
function shopGain(theme,source,key) {
  // Printed pump dials and fascia lettering still have contrast in daylight.
  if (theme.pr && source.print && key==='sign') return 4.8;
  if (theme.pr && source.store==='kiosk' && key==='sign') return 3.4;
  if (theme !== THEMES.neon) return 1;
  const profile=SHOP_LIGHT[source.room || source.store || source.canopy];
  if (!profile) return 1;
  return source.canopy ? (key==='bounce' ? .28 : profile.canopy) : profile[key];
}
function fixtureColour(theme, lamp) {
  if (!lamp.shop) return lamp.kind==='fountain' ? theme.fountain : lamp.c;
  // Covered bays can keep their fixtures on in the daylight look.
  const room=lamp.room ? SHOP_LIGHT[lamp.room] : null;
  const daylight=lamp.daylight??room?.daylight;
  const k=theme.pr && daylight!=null ? daylight :
    Math.max(room?theme.practical:0,theme.shop*shopGain(theme,lamp,'fixture'));
  // A warm practical has a broad spectrum, even in a heavily coloured room.
  const white=room?.fixture && theme!==THEMES.neon ? .125 : 0;
  const neutral=(lamp.c[0]+lamp.c[1]+lamp.c[2])/3;
  return [lerp(lamp.c[0],neutral,white)*k,lerp(lamp.c[1],neutral,white)*k,lerp(lamp.c[2],neutral,white)*k];
}

// Opaque enamel keeps the tower behind each sign from shining through the
// lettering. The game supplies the glow in HDR. No second baked halo.
const SHOP_MAPS = new Map();
function shopPanel(type, title) {
  const key=type+' / '+title;
  if (SHOP_MAPS.has(key)) return SHOP_MAPS.get(key);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const c=canvas.getContext('2d'), gold='#ffbb61', ice='#95f4ff', red='#ff7252';
  const accent=type==='pawn'?gold:type==='conbini'?ice:red;
  const line=(a,b,x,y,width=3,col=accent)=>{
    c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke();
  };
  const label=(s,x,y,px,col='#fff0d5',align='left')=>{
    c.font='700 '+px+'px "Quiver Cn", sans-serif';c.textAlign=align;
    c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y);
  };
  c.fillStyle='#10141c';c.fillRect(0,0,512,128);
  c.strokeStyle='#424758';c.lineWidth=3;c.strokeRect(3,3,506,122);
  if(type==='passage'){
    line(8,10,504,10,5,gold);line(8,118,504,118,5,gold);
    label(title,256,53,61,'#ffe5af','center');
    label('ENTRANCE    /    INSIDE',256,95,24,ice,'center');
  }else if(type==='kiosk'){
    // The angled bars continue across the fascia and dispenser cabinets.
    c.fillStyle='#08292e';c.fillRect(0,0,512,128);
    for(let i=0;i<3;i++)line(23+i*25,99,55+i*25,29,17,i===2?'#ff9840':'#59ecd3');
    c.translate(118,0);c.transform(1,0,-.14,1,0,0);
    c.textBaseline='middle';c.font='italic 900 86px Arial, sans-serif';
    c.fillStyle='#fff9de';c.fillText('ARC',0,69,177);
    c.font='bold 78px "Quiver Cn", sans-serif';c.fillStyle='#60f5d8';
    c.fillText(title,192,69,197);
  } else if(type==='dispenser'){
    c.fillStyle='#07191c';c.fillRect(0,0,512,128);
    c.fillStyle='#fb973c';c.fillRect(4,4,120,120);
    label(title,64,71,88,'#151e22','center');
    line(147,64,494,64,3,'#28504e');
    label('SALE',151,36,35,'#6adbc8');label('LITRES',151,98,35,'#6adbc8');
    c.textAlign='right';c.fillStyle='#defff5';c.font='bold 55px monospace';
    c.fillText('0.00',484,36);c.fillText('0.000',484,98);
  } else if(type==='drinks'){
    c.fillStyle='#0b3036';c.fillRect(0,0,512,128);
    for (let i=0;i<3;i++) {
      const a=i*Math.PI/3, x=33*Math.cos(a),y=33*Math.sin(a);
      line(63-x,64-y,63+x,64+y,8,'#6ee8d6');
    }
    label('COLD DRINKS',122,69,64,'#d5fff7');
  } else if(type==='conbini'){
    c.fillStyle='#123334';c.fillRect(9,9,494,110);
    line(20,16,492,16,4,'#52ffa0');line(20,112,492,112,4,'#52ffa0');
    segText(c,title,252,64,66,{color:ice,core:'#c9fffc',glow:0,slant:.08,track:.52,weight:.089,align:'center',ghostColor:'rgba(140,255,240,.035)'});
    for(const x of [22,455])for(let j=0;j<3;j++)line(x+j*10,77,x+j*10+12,51,4,'#5fe1ab');
  } else if(type==='pawn') {
    c.strokeStyle=gold;c.strokeRect(13,13,486,102);
    c.strokeRect(37,43,42,42);c.fillStyle=gold;c.fillRect(47,53,22,22);
    for(let j=0;j<4;j++)for(const s of [-1,1]){
      const t=j*10-15;
      line(58+t,64+s*21,58+t,64+s*30);line(58+s*21,64+t,58+s*30,64+t);
    }
    label(title,287,67,63,'#ffdc95','center');
  } else if(type==='ramen') {
    c.fillStyle='#2a171d';c.fillRect(9,9,494,110);
    for(let j=0;j<3;j++){
      const x=68+18*j;c.strokeStyle='#ffcb92';c.lineWidth=4;c.beginPath();c.moveTo(x,52);
      c.bezierCurveTo(x+13,38,x-9,35,x+3,20);c.stroke();
    }
    c.beginPath();c.arc(86,60,40,0,Math.PI);c.fillStyle=red;c.fill();
    line(43,63,129,63,6,'#ffcc8b');line(68,102,104,102,6);
    label(title,278,69,92,'#ffdeb2','center');
    for(let j=0;j<6;j++)line(422,36+j*12,474,36+j*12,4,j%2?red:'#a83229');
  } else if (type==='radio') {
    const pink='#ff62a0';
    for(let j=0;j<38;j++){
      const x=23+12.6*j,h=3+11*Math.pow(Math.sin(.72*j)*Math.cos(.29*j),2);
      line(x,101-h,x,101+h,5,j>25?ice:pink);
    }
    label('SYNTH',29,49,68,pink);label('FM',221,50,60,ice);
    line(319,21,319,72,3,'#873867');label('91.7',343,50,61,'#ffdfca');
  } else if (type==='coffee') {
    c.fillStyle='#132021';c.fillRect(9,9,494,110);
    for(const [i,drink] of ['ESPRESSO','CORTADO','COLD BREW'].entries()){
      const x=90+i*166;
      label(drink,x,39,26,gold,'center');
      label(['03','04','06'][i],x,86,43,'#fff2c9','center');
      if(i)line(x-83,20,x-83,108,2,'#556254');
    }
  } else if (type==='menu') {
    label('BROTH   /   NOODLES',19,23,26,gold);
    line(20,43,490,43,2,gold);
    for (const [i,s] of ['01     SHIO             12','02     SHOYU         15','03     MISO              18'].entries())
      label(s,21,60+25*i,22);
    label('EXTRAS',310,60,22,gold);label('EGG   +2     /     NORI   +1',310,91,18);
  } else {
    line(12,12,500,12,4,gold);line(12,116,500,116,4,gold);
    label(title,256,55,57,'#ffcb7e','center');
    label('SYSTEMS     /     REPAIR    +    TRADE',256,94,20,ice,'center');
  }
  const tex=canvasTex(canvas);SHOP_MAPS.set(key,tex);return tex;
}
function shopBoard(L,a,d,y,w,map,store){
  // Local +d points into the room. Rotate 180 degrees to face the visitor.
  WORLD.signs.push({tex:map,m:L.MS(a,d,y,Math.PI,w,w/4,1).slice(),col:[.91,.91,.91],
    mode:0,seed:42.65,add:false,store});
}

function ramenCounter(L,K){
  const {W,D,RH,Sl}=L, iron=[.083,.064,.06], steel=[.33,.35,.36],wood=[.31,.127,.053];
  const d=D-2.4;
  K.box(0,d,.55,W-2,.7,1.1,wood,0,13);
  for(let x=1.1-W/2;x<W/2-1;x+=.22) K.box(x,d-.36,.55,.167,.031,.91,[.206,.082,.031],0,13);
  K.box(0,d-.37,.154,W-2,.042,.077,iron,0,4);
  K.rb(0,d,1.13,W-1.8,.9,.06,.02,[.4,.24,.12],0,13);

  const rim=[.82,.69,.51], lacquer=[.24,.04,.013];
  let n=0;
  for(let a=1.6-W/2;a<W/2-1.4;a+=1.3){
    K.cyl(a,d-1,.066,.26,.012,[.044,.024,.02],0,13,12);
    K.stool(a,d-1,.68,lacquer);
    K.cyl(a,d-1,.32,.126,.022,steel,0,4);
    if(n++%3===2)continue;
    K.box(a,d,1.165,.49,.35,.009,iron,0,13);
    K.lat(a,d,1.17,[[.054,0],[.059,.02],[.109,.061],[.148,.127,rim],[.14,.134,rim],[.122,.091,rim]],lacquer,0,15,14);
    K.cyl(a,d,1.273,.129,.012,[.53,.17,.038],.05,15,14);
    K.cyl(a+.046,d,1.283,.044,.014,rim,0,15);
    K.cyl(a+.046,d,1.294,.023,.01,[.95,.41,.036],0,15);
    for(let j=0;j<4;j++)K.cyl(a-.065+j*.018,d-.04+.023*(j%2),1.285,.013,.013,[.12,.38,.046],0,15,6);
    for(const u of [0,.023]) K.tube(a-.17,d-.05+u,1.309,a+.175,d-.08+u,1.309,.0058,[.69,.41,.15]);
  }
  K.box(0,D-.61,.6,W-1.9,1.06,1.08,iron,0,4);
  K.box(0,D-.61,1.15,W-1.85,1.12,.056,steel,0,4);
  for(let a=-2.7;a<=2.7;a+=1.35){
    K.lat(a,D-.66,1.18,[[.21,0],[.247,.04],[.25,.35],[.264,.36],[.264,.39],[.238,.39],[.238,.28]],steel,0,4,14);
    for(const s of [-1,1])K.rb(a+s*.28,D-.66,1.46,.114,.073,.043,.017,iron,0,4);
    K.cyl(a,D-.66,1.468,.235,.013,[.29,.085,.025],0,15,12);
    K.tube(a,D-.66,1.48,a+.14,D-.55,1.84,.016,iron);
  }
  K.box(0,D-.72,3.49,W-1,1.25,.41,[.14,.14,.16],0,4);
  for(let a=1-W/2;a<W/2-.9;a+=.15)K.box(a,D-1.36,3.49,.097,.034,.26,iron,0,4);
  K.box(0,D-1.347,3.29,W-1.15,.04,.042,[.86,.53,.2],.67,0);
  shopBoard(L,0,D-.135,2.59,4.76,shopPanel('menu','MENU'),'ramen');
  // Alternating paper and cane rings. A short dark cord anchors each fixture.
  for(let a=1.2-W/2;a<W/2-.69;a+=1.69){
    const drop=.04*Math.sin(a*3), y=2.53+drop;
    K.cyl(a,2.48,(RH+y+.7)/2,.011,RH-y-.7,iron,0,4,5);
    const p=[[.108,0,iron,0],[.11,.055,iron,0]];
    for(let i=0;i<19;i++){
      const f=i/18,r=.113+.102*Math.sin(Math.PI*f)**.6;
      p.push([r,.061+.576*f,i%2?[1,.29,.067]:[.57,.092,.024],i%2?1.73:.96]);
    }
    p.push([.113,.64,iron,0],[.113,.704,iron,0]); K.lat(a,2.48,y,p,iron,0,15,12);
    K.cyl(a,2.48,y-.047,.014,.094,iron,0,4,5);
  }
  // Pleated indigo noren, stitched hem. Cloth slack (material 35) is
  // interpolated per vertex and held at zero along the hanging rail.
  K.tube(-1.67,-.135,3.23,1.67,-.135,3.23,.027,wood);
  for(let j=0;j<5;j++){
    const x0=(j-2)*.586-.278;
    for(let k=0;k<8;k++)for(const [top,bottom,c] of [[0,.77,[.116,.042,.064]],[.77,.81,rim],[.81,.87,[.41,.058,.034]]]){
      const point=(i,h)=>[x0+i*.0695,3.22-h-.014*Math.sin(i*1.5+j)*h,.032*Math.cos(i*1.46+j)+h*.062];
      const pts=[point(k,top),point(k+1,top),point(k+1,bottom),point(k,bottom)];
      for(const face of [1,-1]){
        const order=face===1?[0,1,2,3]:[3,2,1,0];
        const first=L.g.n;
        for(const idx of order)L.g._vert(L.M(0,-.13,0),...pts[idx],0,0,-face,c,idx<2?top:bottom,35);
        L.g.i.push(first,first+1,first+2,first,first+2,first+3);
      }
    }
  }
}

function pawnBench(L,K){
  const {W,D,Sl}=L, iron=[.053,.065,.079], grey=[.22,.229,.234],copper=[.51,.229,.066],pcb=[.021,.17,.118], led=[.19,.86,.72];
  const cd=D-2.6,w=W-3;
  K.box(0,cd,.43,w,.7,.8,iron,0,4);
  K.box(0,cd,1.075,w,.7,.052,grey,0,4);
  K.box(0,cd,.866,w,.66,.04,grey,0,4);
  for(let i=0;i<7;i++){
    const a=w*((i+.5)/7-.5);
    K.box(a,cd-.35,.476,w/7-.036,.019,.54,[.083,.14,.154],0,4);
    K.box(a,cd-.367,.674,.25,.018,.021,grey,0,4);
    K.box(a,cd,.964,.32,.24,.092,i%2?pcb:iron,0,15);
    K.box(a,cd-.124,.965,.18,.014,.026,led,.52,0);
  }
  for(let i=0;i<=7;i++)K.box(w*(i/7-.5),cd-.34,.965,.032,.02,.224,iron,0,4);
  K.box(0,cd-.35,1.04,w,.02,.019,led,.67,0);
  Sl(-w/2,w/2,cd-.35,cd+.35,0,1.1);
  for(const s of [-1,1]){
    const a=s*(W/2-.4);
    for(const t of [.87,3.4,D-.87])K.box(a+s*.23,t,1.58,.057,.043,3.09,grey,0,4);
    for(let row=0;row<4;row++){
      const y=.4+.8*row;
      K.box(a,D/2,y,.6,D-1.5,.05,iron,0,4);
      K.box(a-s*.297,D/2,y,.012,D-1.5,.025,copper,0,4);
      for(let j=0;j<8;j++){
        const d=1.26+j*.753,kind=(j+row*3+(s>0?1:0))%5,base=y+.026;
        if(kind===0){
          K.box(a,d,base+.023,.29,.32,.046,grey,0,4);
          K.box(a,d,base+.108,.04,.064,.156,iron,0,4);
          K.rb(a,d,base+.324,.115,.574,.372,.032,iron,0,15);
          K.box(a-s*.061,d,base+.324,.014,.52,.303,[.056,.16,.202],.27,0);
          for(let i=0;i<3;i++)K.box(a-s*.07,d+s*i*.039,base+.38-i*.05,.006,.29-i*.076,.016,led,.69,0);
        }else if(kind===1){
          K.box(a,d,base+.19,.1,.467,.38,pcb,0,15);
          for(let i=0;i<4;i++)K.box(a-s*.061,d-.15+i*.096,base+.223,.025,.07,.16,iron,0,4);
          for(let i=0;i<9;i++)K.box(a-s*.057,d-.176+i*.044,base+.043,.016,.021,.068,copper,0,4);
          K.tube(a-s*.087,d-.2,base+.36,a-s*.091,d+.2,base+.36,.009,led,.51);
        }else if(kind===2){
          K.rb(a,d,base+.139,.33,.4,.274,.031,grey,0,4);
          K.cyl(a-s*.185,d,base+.14,.116,.075,iron,0,4,10,0,0,Math.PI/2);
          K.cyl(a-s*.233,d,base+.14,.077,.033,[.075,.16,.25],.28,10,10,0,0,Math.PI/2);
          K.box(a,d+.091,base+.29,.12,.12,.034,iron,0,15);
        }else if(kind===3){
          for(const u of [0,.12]){
            K.rb(a,d,base+.056+u,.36,.51,.109,.013,iron,0,4);
            K.box(a-s*.184,d,base+.06+u,.012,.43,.036,grey,0,4);
            for(let i=0;i<3;i++)K.box(a-s*.192,d-.15+i*.057,base+.06+u,.01,.028,.018,led,.64,0);
          }
        }
      }
    }
    Sl(s*(W/2-.7),s*W/2,.8,D-.6,0,3.2);
  }
  K.box(0,D-.48,1.04,W-3,.81,.1,grey,0,4);
  for(const a of [-2.3,0,2.3]){
    K.box(a,D-.48,.55,.63,.71,.93,iron,0,4);
    K.box(a,D-.51,1.28,.075,.065,.38,grey,0,4);
    K.screen(a,D-.49,1.54,1.04,.49,[.067,.29,.31],0,.58);
    for(let i=0;i<6;i++)K.box(a-.33+i*.126,D-.529,1.5+.036*(i%2),.093,.016,.127+.047*(i%3),led,.56,0);
    for(let j=0;j<2;j++)for(let k=0;k<8;k++){
      const point=t=>[a+.42+.115*Math.sin(t*.7854),D-.57-j*.02,1.28+.143*Math.cos(t*.7854)];
      K.tube(...point(k),...point(k+1),.011,j?copper:iron);
    }
  }
  shopBoard(L,0,D-.233,3.53,3.77,shopPanel('bench','CHIP LAB'),'pawn');
}

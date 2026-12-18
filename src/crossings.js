// Dress the seams between districts in the street batch, after layout and ads.
// All dimensions are metres. Keep the corridors, hook targets and cover intact.
function dressCrossings({B, bar, wire, board, pool}) {
  const steel=[.168,.208,.225], iron=[.063,.079,.094], seal=[.019,.026,.032],
    orange=[.71,.234,.047], yellow=[.88,.54,.088], pale=[.66,.646,.54],
    blue=[.037,.22,.245], ice=[.49,.91,1], sodium=[1,.61,.29], red=[1,.083,.027],
    both=[-1,1], half=Math.PI/2;
  const metal=(x,y,z,w,h,d,c=iron,e=0,ry=0)=>B(x,y,z,w,h,d,c,e,4,ry);
  const line=(x,z,w,d,c,ry=0,y=.027)=>B(x,y,z,w,.009,d,c,0,15,ry);

  // Route 7. Continuous edge channels, crash rails and expansion joints.
  // The deck itself is in the longer-range suburban mesh.
  for(const s of both){
    const z=80+s*6.8;
    metal(0,6.63,z+s*.25,135.92,.26,.22,iron);
    metal(0,7.38,z+s*.25,135.92,.116,.22,steel);
    metal(0,8.12,z-s*.32,135.88,.23,.09,steel);
    for(let x=-64;x<=64;x+=4){
      metal(x,8.04,z-s*.235,.133,.65,.15);
      metal(x,7.99,z+s*.219,.78,.146,.05,x%12?steel:yellow,x%12?0:.37);
      if(x%12===0){
        metal(x,6.99,z+s*.213,.185,.62,.075);
        metal(x,7.563,80+s*3.22,.18,.013,6.37,seal);
      }
    }
    for(const lane of [6.08,.1])line(0,80+s*lane,135.89,.113,lane>1?pale:yellow,0,7.548);
    for(let x=-64;x<=64;x+=8)line(x,80+s*3.09,3.4,.114,pale,0,7.548);
    // Suspended service conduits run across the avenue, clear of the beams.
    for(const [h,d,c] of [[.16,2.22,orange],[.11,2.47,steel],[.09,2.65,steel]])
      metal(0,6.14,80+s*d,121,h,h,c);
    for(let x=-60;x<=60;x+=4){
      metal(x,6,80+s*2.43,.104,.087,.87);
      for(const a of [2.06,2.8])metal(x,6.217,80+s*a,.048,.55,.05);
    }
    for(let x=-60;x<=60;x+=12){
      if(!x)continue;
      const p=80+s*4;
      metal(x,5.46,p,1.4,.38,1.44,steel);
      B(x,.58,p,1.324,1.16,1.324,iron,0,16);
      for(const h of [.36,.83])metal(x,h,p,1.34,.164,1.34,yellow,.09);
      for(const d of both)bar([x,4.63,p+d*.61],[x,5.77,p+d*1.38],.18,steel);
      if(Math.abs(x)===12){
        for(const dx of [-.39,.39])metal(x+dx,3.05,p+s*.66,.069,3.37,.084,steel);
        metal(x,2.47,p+s*.717,.92,1.45,.127,blue);
        for(let i=0;i<3;i++)metal(x,2.02+i*.35,p+s*.799,.65,.13,.058,pale,.26);
        metal(x,4.41,p+s*.83,1.08,.23,.414);
        metal(x,4.316,p+s*.96,.9,.083,.192,ice,.76);
        pool(x,3.94,p+s*1.13,[.28,.71,.83],7.3);
      }
    }
    // Closed service lanes use an open welded screen instead of a solid slab.
    const mid=s*36.2;
    for(let j=0;j<=8;j++)metal(mid,1.07+j*.29,80,54.38,.028,.036,steel);
    for(let j=0;j<=17;j++){
      const x=s*(9+j*3.2);
      if(j<17)for(let m=1;m<8;m++)metal(x+s*m*.4,2.23,80,.028,2.35,.033,steel);
      if(j<17 && j%3===0)bar([x,1.01,80],[x+s*3.18,3.4,80],.075,iron);
    }
    for(const d of both)board(s*10.55,2.12,80+d*.094,0,2.53,'07','CLOSED','DECONTAMINATION','#ffa32e',1.25);
    // Clearance boards hang outside the deck fascia. Paired cool work lights
    // separate the gate from the original sodium lights in the middle.
    const u=80+s*7.2;
    for(const dx of [-4.73,-2.7,2.7,4.73]){
      metal(dx,6.48,u,.129,2.01,.185,steel);
      metal(dx,7.36,u-s*.17,.129,.148,.51);
    }
    metal(0,5.54,u,9.63,.19,.24,steel);
    board(0,6.59,u+s*.133,0,6.77,'S7',s<0?'SOUTH GATE':'SECTOR 7',
      s<0?'RESIDENCES    /    SAKURA    ↑':'PLAZA    /    CENTRAL    ↑','#69dbcd',1.85);
    for(let i=-11;i<=11;i++)metal(i*.4,5.57,u+s*.144,.399,.157,.062,i%2?seal:yellow,.08);
    for(const d of both){
      const x=d*4.19;
      metal(x,5.29,u,.61,.34,.27);
      for(const t of both)bar([x+t*.16,5.19,u+s*.15],[x-t*.16,5.39,u+s*.15],.058,red,.77);
      for(const o of [-.63,.63])metal(x+o,6.13,80+s*5.97,.057,.73,.065);
      metal(x,5.74,80+s*5.97,1.65,.147,.57);
      metal(x,5.66,80+s*5.97,1.42,.052,.308,ice,1.02);
      pool(x,5.14,80+s*5.97,[.52,.95,1.14],9.1);
      line(d*2.645,80+s*3,.123,4.65,yellow);
      for(let j=0;j<4;j++)line(d*4.26,80+s*(1.53+j*1.03),2.33,.168,pale,d*s*.29);
    }
    line(0,80+s*6.53,5.49,.24,pale);
    for(const dx of [-1.38,1.38]){
      metal(dx,6.18,80+s*3.5,.079,.654,.074);
    }
    metal(0,5.85,80+s*3.5,2.88,.136,.49);
  }
  for(const z of [75,80,85]) {
    metal(0,5.856,z,130,.11,1.19,iron);
    for(let x=-60;x<64;x+=3)metal(x,6.163,z,.113,.61,1.01,steel);
  }

  // West transfer and the blocked end of the second residential street. Stop
  // all panels at the original 11 m opening into the Nexus service yard.
  for(const [a,b] of [[88,110],[121,151]]){
    const l=b-a,mid=(a+b)*.5;
    for(const h of [.39,4.88,5.59])metal(-62.435,h,mid,.178,.202,l,steel);
    for(let z=a+.4;z<b;z+=3.6){
      metal(-62.406,2.54,z,.224,4.9,.288);
      B(-62.448,1.31,z+.048,.134,1.74,.49,blue,0,8);
      if(z+3.4<b){
        metal(-62.401,5.23,z+1.85,.114,.34,3.13,blue);
        for(const y of [6.35,6.71])metal(-63,y,z+1.8,.054,.064,3.65,iron);
      }
      metal(-63,6.37,z,.096,.82,.095);
    }
  }
  for(const z of [108,123,142]){
    metal(-62.352,3.18,z,.328,2.68,4.49);
    for(let j=0;j<8;j++)metal(-62.15,2.05+j*.18,z,.16,.092,3.98,steel);
    board(-62.084,3.94,z,half,3.92,'N7',z===142?'ISOLATION':'NEXUS',
      z===142?'SEALED  /  NO ACCESS':'AMBULANCE     '+(z===108?'←':'→')+'    116','#82ffdf',1.5);
    metal(-62.09,4.62,z,.69,.16,4.58);
    metal(-61.87,4.52,z,.142,.068,3.49,ice,.74);
    pool(-61.39,4.19,z,[.44,.83,.81],7.45);
  }
  for(const z of [109.76,121.24]){
    metal(-63,4.1,z,1.15,8.2,.54,iron);
    for(const h of [1,1.68,2.36])metal(-63,h,z,1.185,.37,.59,yellow,.18);
  }
  metal(-63,7.31,115.5,.6,1.59,11.5,iron);
  board(-62.54,7.28,115.5,half,5.83,'N7','EMERGENCY','BIOMEDICAL COMPLEX','#72f4ce',1.79);
  metal(-63,6.45,115.5,.28,.097,10.9,ice,.77);
  for(const s of both){
    for(const z of [116,142]){
      for(let x=10;x<56;x+=3.6){
        line(s*x,z,1.67,.102,pale,0,.047);
        for(const d of both)line(s*x,z+d*2.18,3.42,.059,steel,0,.042);
      }
      for(let i=-3;i<=3;i++)line(s*7.26,z+i*.663,2.3,.327,pale,0,.055);
    }
  }

  // Two passages with different section profiles. Coordinate u follows the
  // corridor. v runs from the centre to the wall. No geometry in the lanes.
  for(const tiled of [true,false]){
    const width=tiled?6.895:7.895,roof=tiled?5.3:6.1, band=tiled?[.61,.048,.176]:orange;
    const p=(u,y,v)=>tiled?[-91+v,y,-45+u]:[-45+u,y,-100+v];
    const box=(u,y,v,l,h,d,c,e=0,mat=4)=>B(...p(u,y,v),tiled?d:l,h,tiled?l:d,c,e,mat);
    for(const s of both){
      const v=width*s;
      box(0,.22,v-s*.046,25.96,.427,.105,iron,0,16);
      box(0,roof-.22,v-s*.31,25.9,.37,.55,seal);
      // Pipe saddles, emergency cable tray and colour coded return.
      for(const [offset,size,c] of [[.32,.2,steel],[.63,.147,band],[.895,.102,pale]])
        box(0,roof-.57,v-s*offset,25.98,size,size,c);
      box(0,roof-.73,v-s*.62,25.95,.067,1.08,iron);
      box(0,.043,v-s*.68,25.98,.032,.39,seal);
      for(const d of [-.16,0,.16])box(0,.061,v-s*(.68+d),25.98,.019,.035,steel);
      box(0,.052,v-s*1.14,25.92,.014,.075,tiled?blue:yellow,.16,15);
      for(let j=0;j<=6;j++){
        const u=(j-3)*4.19;
        box(u,roof*.5,v-s*.07,.29,roof,.167,steel);
        box(u,1.24,v-s*.169,.312,1.83,.086,blue);
        box(u,1.53,v-s*.226,.175,.614,.046,tiled?ice:sodium,.69);
        box(u,roof-.38,v-s*1.13,.09,.79,.1,iron);
        if(s===1)box(u,roof-.091,0,.21,.17,width*2-.15,iron);
        bar(p(u,roof-1.58,v-s*.121),p(u,roof-.15,v-s*1.84),.151,steel);
        if(j===6)continue;
        const a=u+2.095;
        if(tiled){
          box(a,1.08,v-s*.045,3.86,1.41,.082,[.266,.32,.31],0,21);
          for(let t=-2;t<=2;t++)box(a+t*.73,3.19,v-s*.02,.021,1.81,.04,steel);
        } else {
          box(a,2.465,v-s*.046,3.86,2.99,.078,j%3?iron:steel,0,8);
          for(let t=0;t<3;t++)box(a,1.35+t*.17,v-s*.137,3.51,.065,.115,steel);
          for(const d of both)box(a+d*1.79,2.55,v-s*.106,.1,2.91,.1,orange);
        }
        if((j+(s>0?1:0))%3===0){
          const title=tiled?'LINE 3':'PUMP '+(j+1);
          board(...p(a,tiled?3.13:2.62,v-s*.226),tiled?-s*half:(s>0?Math.PI:0),3.23,
            tiled?'L3':'07',title,tiled?'SECTOR 7 WEST   /   NO SERVICE':'DRAINAGE  •  HIGH VOLTAGE',tiled?'#ff7897':'#ffad54',1.62);
        }
      }
      for(const u of [-9,-3,3,9]){
        const lateral=s*(width-2.45);
        box(u,roof-.236,lateral,3.14,.146,.398,steel);
        for(const t of both)box(u+t*1.26,roof-.086,lateral,.081,.19,.15,iron);
        box(u,roof-.323,lateral,2.84,.059,.214,tiled?ice:sodium,.72);
        if((u>0)===(s>0)||Math.abs(u)>5)
          pool(...p(u,roof-.66,lateral),tiled?[.35,.75,.84]:[.88,.568,.272],8.8);
      }
    }
    if(!tiled){
      // Recessed emergency studs trace the dry path between the pump rooms.
      for(const v of [-2.67,2.67]){
        for(let u=-12;u<=12;u+=2){
          box(u,.033,v,.48,.018,.132,iron);
          box(u,.049,v,.28,.016,.074,ice,1.79);
        }
        for(const u of [-8.38,0]){
          wire(p(u,roof-.69,v*2.56),p(u+8.38,roof-.69,v*2.56),.68,.042,seal);
        }
      }
      for(const u of [-5,5]){
        box(u,roof-.179,0,.67,.35,3.49,iron);
        for(const v of [-.89,.89])box(u,roof-.385,v,.274,.068,1.37,ice,1.54);
        pool(...p(u,roof-.97,0),[.75,1.49,1.68],10.5);
      }
    }
    for(const s of both){
      const u=s*10.09;
      for(const v of [-1.72,1.72])box(u,roof-.498,v,.073,1.02,.073,steel);
      board(...p(u,roof-1.219,0),tiled?0:half,4.35,tiled?'L3':'07',
        tiled?(s>0?'WARRENS':'PLATFORM 03'):(s>0?'RAIL YARD':'METRO'),
        tiled?(s>0?'TICKET HALL   /   EXIT':'SECTOR 7 WEST   /   LINE 3'):'SERVICE PASSAGE   /   4.0 M',tiled?'#ff679e':'#ffb44e',1.93);
    }
  }
}

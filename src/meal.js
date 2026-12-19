// The same local frame is used by the counter, furniture and collision.
// Recipes and place settings are deterministic. They do not consume a
// single roll from the city, level or combat random streams.
const MEAL_PLANS=[
  ['cleared','miso','spill','jacket','shoyu'],
  ['shoyu','cleared','jacket','miso','empty','cleared','empty'],
  ['empty','shoyu','cleared','spill','miso','empty','shoyu']
];
function noodleRoom(x){return x<0?0:x<100?1:2}
function noodleSeat(id,n,a,d){
  const order=MEAL_PLANS[id][n]||'empty';
  const x=a+Math.sin(n*3.71+id)*.058,z=d-1.067+Math.cos(n*1.75-id)*.126;
  return {order,x,z,fallen:order==='spill'};
}
function ramenSeats(L,K,d){
  const {W}=L,id=noodleRoom(L.M(0,0,0)[12]);
  const metal=[.249,.261,.264],edge=[.074,.036,.031],rubber=[.026,.021,.018];
  for(let n=0,a=1.6-W/2;a<W/2-1.4;n++,a+=1.3){
    const {x,z,fallen,order}=noodleSeat(id,n,a,d);
    const tint=order==='jacket'?[.126,.025,.018]:id===2?[.113,.055,.031]:
      [.233+.038*Math.cos(n),.039+.007*Math.sin(n*5),.016];
    if(!fallen){
      K.cyl(x,z,.0615,.207,.003,rubber,0,15,20);
      K.stool(x,z,.68,tint);
      K.cyl(x,z,.32,.123,.018,metal,0,4,20);
      K.cyl(x,z,.335,.048,.013,edge,0,4,12);
      const [cx,cz]=L.wp(x,z);
      WORLD.circles.push({x:cx,z:cz,r:.204,h:.763,surface:'metal',stool:true});
      continue;
    }
    // Both rims touch the floor. The larger cushion lifts the axis
    // 30 mm above the base over the 630 mm stem.
    const q=new Site(0,0,0,0,'',L.g,L.M(x,z,.243,.776,-Math.PI/2+.0469).slice());
    q.lathe(0,0,0,[[.181,0],[.183,.016],[.171,.03],[.107,.037],
      [.058,.053,metal],[.034,.081],[.029,.512,metal],[.059,.567],[.127,.596]],edge,4,20);
    q.post(0,-.002,0,.139,.005,rubber,15,18);
    q.post(0,.265,0,.123,.018,metal,4,18);
    q.post(0,.282,0,.046,.017,rubber,4,12);
    q.lathe(0,0,0,[[.193,.59,edge],[.203,.617,metal],[.211,.63,edge],
      [.211,.649],[.205,.667],[.189,.688],[.104,.697]],tint,15,24);
    q.ring(0,.666,0,.205,.0034,edge,15,22);
    for(const angle of [0,2.094,4.188]){
      q.post(Math.sin(angle)*.097,-.007,Math.cos(angle)*.097,.012,.007,metal,4,6);
    }
    const [cx,,cz]=q.pt(0,.637,0);
    WORLD.circles.push({x:cx,z:cz,r:.166,h:.479,surface:'metal',stool:true,fallen:true});
  }
}

function mealOval(q,x,y,z,w,h,d,c,mat=15,n=11){
  q.g.sphere(q.matrix(x,y,z,w,h,d),c,0,mat,n,5);
}
// A strip where the lacquer is worn thin and a real foot under the bowl.
function stoneware(q,c,lip,inside,depth=1){
  q.lathe(0,0,0,[[.052,0],[.055,.007],[.055,.014],[.063,.019],
    [.088,.03],[.113,.057],[.133,.089],[.144,.12],[.146,.127,lip],[.145,.131,lip],
    [.141,.132,lip],[.138,.128,inside],[.128,.093,inside],[.109,.062,inside],
    [.083,.041,inside],[.044,.029,inside]],c,15,depth===1?26:18);
  q.ring(0,.116,0,.143,.002,lip,15,24);
  q.ring(0,.105,0,.139,.00165,lip,15,24);
  q.ring(0,.015,0,.057,.0021,[.117,.079,.048],15,20);
}
function dinnerSticks(q,x,z,y,yaw,tilt,apart=.018){
  for(let i=0;i<2;i++){
    const p=q.at(x,y,z+i*apart,yaw+i*.025,0,tilt);
    p.beam([-.134,0,0],[.131,0,0],.0052,.0052,[.597,.341,.129],13);
    p.box(.087,0,0,.089,.0064,.0064,[.172,.023,.011],15);
    for(const a of [.059,.067])p.box(a,0,0,.003,.0069,.0069,[.78,.417,.119],4);
  }
}

// Thin noodle loops disappear into the broth. Each garnish has a volume
// and rests on the neighbouring ingredients or the inner wall.
function finishSoup(q,miso,R){
  const broth=miso?[.389,.121,.021]:[.174,.047,.009];
  const soup=miso?.096:.074;
  const ivory=[.752,.649,.438];
  q.post(0,soup-.003,0,miso?.129:.117,.006,broth,11,28);
  q.ring(0,soup,0,miso?.128:.116,.0019,[.494,.181,.035],11,28);
  const garnish=q.at(0,soup,0,miso?.072:-.844);
  for(let j=0;j<(miso?12:7);j++){
    const points=[],offset=R()*TAU,phase=R()*TAU;
    for(let i=0;i<=20;i++){
      const t=i/20,a=t*6.58+phase,r=.032+j*.0052+.011*Math.sin(6*a+offset);
      const x=r*Math.sin(a),z=r*Math.cos(a);
      const y=.003+.006*Math.sin(3*a+j*.85)+.0019*Math.cos(9*a)-.025*(2*t-1)**8;
      points.push([x,y,z]);
    }
    garnish.wire(points,.00169+R()*.00052,[.592+R()*.19,.385+R()*.083,.116],0,4);
  }
  const egg=garnish.at(.064,.004,-.038,.29,-.137,-.132);
  mealOval(egg,0,-.003,0,.072,.041,.086,[.592,.322,.109]);
  mealOval(egg,0,.008,0,.065,.025,.079,ivory,15,14);
  mealOval(egg,-.003,.017,.004,.043,.013,.047,[.959,.273,.016],11,14);
  mealOval(egg,-.005,.022,.005,.028,.004,.032,[.85,.178,.006],11,12);
  if(miso){
    // Rolled pork with a caramelised rim and a spiral of fat.
    const pork=garnish.at(-.063,.006,.045,.438,.088,.215);
    pork.post(0,0,0,.042,.012,[.187,.034,.011],15,17);
    pork.post(0,.006,0,.038,.005,[.513,.217,.099],0,17);
    const fold=[];
    for(let j=0;j<24;j++){
      const a=j*.46,r=.007+j*.00127;
      fold.push([Math.sin(a)*r,.008+.0016*Math.sin(j*1.7),Math.cos(a)*r]);
    }
    pork.wire(fold,.0023,[.647,.401,.224],15,5);
  }
  // White and green scallion rings, glistening oil droplets, torn nori.
  for(let i=0;i<16;i++){
    const x=-.021+R()*.101,z=.013+R()*.064;
    garnish.ring(x,.005+R()*.009,z,.0039+R()*.0034,.00179,
      i%3===1?[.293,.468,.082]:[.056,.165,.023],15,7,.35*R(),R()*.826);
  }
  for(let i=0;i<23;i++){
    const a=R()*TAU,k=.074+.035*R();
    garnish.post(Math.sin(a)*k,.00092,Math.cos(a)*k,.0013+R()*.0039,.0012,
      i%2?[.637,.227,.025]:[.107,.039,.004],11,7);
  }
  for(let j=0;j<(miso?2:1);j++){
    const sheet=garnish.at(.008+j*.038,.014,.088,.173+j*.172,.32,.22-j*.321);
    let last;
    for(let i=0;i<7;i++){
      const x=i*.0083-.024,z=Math.sin(i*2)*.002;
      const b=[x,-.031,z-.005],t=[x,.056-R()*.009,z+.006];
      if(last)sheet.quad(last[0],b,t,last[1],[.015,.034+R()*.023,.014],15,0,true);
      last=[b,t];
    }
  }
  if(miso){
    const spoon=garnish.at(-.056,.009,-.048,-.56);
    mealOval(spoon,0,-.003,0,.041,.014,.058,[.177,.019,.009]);
    mealOval(spoon,0,.003,0,.035,.004,.051,[.381,.081,.022],11);
    spoon.wire([[0,0,-.021],[0,.016,-.059],[0,.053,-.107],[0,.068,-.139]],
      .0063,[.149,.011,.004],15,7);
  }
}
function mealPaper(ctx){
  const ink='#332824';
  ctx.fillStyle='#e6d6af';ctx.fillRect(0,0,512,512);
  ctx.fillStyle=ink;ctx.textAlign='center';
  ctx.font='bold 56px "Quiver Cn",sans-serif';ctx.fillText('RAMEN 07',256,69);
  ctx.font='bold 28px monospace';ctx.fillText('PLAZA   /   21:46',256,117);
  ctx.fillRect(47,138,418,4);
  ctx.font='bold 34px monospace';ctx.fillText('MISO          18',256,196);ctx.fillText('EGG            2',256,239);
  ctx.fillRect(47,273,418,3);ctx.font='bold 44px monospace';ctx.fillText('TOTAL      20',256,331);
  for(let i=0;i<57;i++)ctx.fillRect(57+i*7,394,Math.sin(i*13.6)>0?5:2,66);
  ctx.translate(325,364);ctx.rotate(-.229);ctx.fillStyle='#963211';ctx.font='bold 51px sans-serif';
  ctx.fillText('PAID',0,0);ctx.strokeStyle='#973211';ctx.lineWidth=6;ctx.strokeRect(-72,-50,144,61);
}
function mealWarning(ctx){
  const color='#ffac45';
  ctx.fillStyle='#131b20';ctx.fillRect(0,0,512,512);
  ctx.fillStyle=color;ctx.fillRect(0,47,512,101);ctx.fillStyle='#121615';
  ctx.font='bold 67px "Quiver Cn",sans-serif';ctx.textAlign='center';ctx.fillText('CITY ALERT',256,119,467);
  ctx.fillStyle='#f7f3ec';ctx.font='bold 54px "Quiver Cn",sans-serif';ctx.fillText('EVACUATE',256,241);ctx.fillText('SECTOR 7',256,297);
  ctx.font='bold 31px monospace';ctx.fillStyle=color;ctx.fillText('SOUTH GATE CLOSED',256,381,491);
  ctx.fillStyle='#d0dfe4';ctx.font='bold 25px monospace';ctx.fillText('21:47   /   EMERGENCY',256,451);
  ctx.lineWidth=2;ctx.strokeStyle='rgba(168,200,210,.61)';
  for(const [x,y] of [[340,13],[369,178],[405,7],[282,60],[120,151]]){
    ctx.beginPath();ctx.moveTo(499,21);ctx.lineTo(445,72);ctx.lineTo(x+17,y*.67+34);ctx.lineTo(x,y);ctx.stroke();
  }
}
function mealPhone(q){
  const c=FERRIC;
  const p=q.at(-.325,.006,-.25,.254);
  p.round(0,0,0,.092,.012,.177,.005,c.grey,4);
  p.round(0,.0056,0,.089,.004,.176,.0019,c.black,15);
  p.label(0,.00812,0,.081,.149,'plaza-evac',mealWarning,.77,Math.PI,-Math.PI/2);
  p.box(0,.0084,.079,.025,.0008,.003,c.grey,4);
  p.box(-.046,.0003,.03,.002,.003,.024,c.tin,4);
  p.box(.046,.0003,.045,.002,.003,.018,c.grey,4);
}
function mealTicket(q){
  const paper=q.at(.229,.001,-.264,-.357);
  paper.box(0,0,0,.102,.0014,.158,[.59,.507,.377],15);
  paper.label(0,.0012,0,.101,.157,'order-receipt',mealPaper,.54,Math.PI,-Math.PI/2);
  for(let i=0;i<6;i++)paper.box(-.023+.008*i,.001,-.078,.006,.001,.007,[.632,.543,.403],15);
}

// Draw an uneven feathered edge without decals, alpha sorting or an
// additional transparent pass. The darker ring is the drying tide mark.
function brothPatch(q,x,y,z,w,d,R,tea=false){
  const c=tea?[.095,.037,.011]:[.239,.071,.009],n=w<.035?8:44;
  const root=q.at(x,y,z).root,g=q.g;
  const base=g.n,phase=R()*TAU;
  g._vert(root,0,.00063,0,0,1,0,c,0,11);
  for(let j=0;j<=n;j++){
    const a=TAU*j/n,k=1+.13*Math.cos(5*a+phase)+.058*Math.cos(8*a+phase*.7);
    const sx=k*w*Math.cos(a),sz=k*d*Math.sin(a);
    g._vert(root,sx*.82,.0006,sz*.82,0,1,0,c,0,11);
    g._vert(root,sx,0,sz,0,1,0,[.152,.042,.008],0,11);
    if(j){
      const i=base+j*2+1;
      g.i.push(base,i,i-2,i,i+1,i-1,i,i-1,i-2);
    }
  }
}
function abandonedSoup(q,R){
  const c=FERRIC,spill=[.224,.063,.008],ivory=[.701,.621,.42];
  const bowl=q.at(-.071,.0805,.076,-.238,-1.113);
  brothPatch(q,-.053,.00087,-.031,.213,.209,R);
  brothPatch(q,.042,.00108,-.236,.166,.173,R);
  brothPatch(q,.017,.00127,-.366,.094,.058,R);
  for(let i=0;i<34;i++){
    const side=i%2?1:-1;
    brothPatch(q,(.167+R()*.18)*side,.00093,-.358+R()*.456,.003+.013*R(),.002+.014*R(),R);
  }
  stoneware(bowl,[.108,.017,.013],c.gold,ivory);
  const splash=bowl.at(0,.03,-.015);
  brothPatch(splash,.011,0,-.004,.032,.017,R);
  for(const s of [-1,1])bowl.wire([[.01,.03,-.016],[.017*s,.033,-.056],[.018*s,.05,-.091],
    [.016*s,.082,-.122],[.023*s,.124,-.136]],.0019,spill,11,5);
  // Conform to the mitred front edge. The overhang breaks the run,
  // leaving the front of the cabinet dry below it.
  for(const a of [-.047,-.021,.005,.03,.037,.058]){
    const r=.0012+R()*.0029,t=.005+R()*.025;
    q.g.tube([[a-.006,.0008,-.365],[a,.0008,-.421],[a+.003,-.003,-.439],
      [a+.005,-.012,-.449],[a+.004,-.028,-.45],[a-.001,-.03-t,-.449]]
      .map(v=>q.pt(...v)),[r*2,r*1.72,r*1.28,r*1.41,r*.78,r*.49],spill,0,11,6);
    mealOval(q,a-.001,-.031-t,-.449,r*1.8,r*2.76,r*2.2,spill,11,7);
  }
  const wet=q.at(0,-1.098,-.537);
  brothPatch(wet,.031,0,-.063,.185,.139,R);
  for(let i=0;i<21;i++){
    const a=i*2.4,s=.162+R()*.16;
    brothPatch(wet,.026+Math.sin(a)*s,.0003,Math.cos(a)*s*.69-.094,
      .003+R()*.019,.003+R()*.014,R);
  }
  for(let i=0;i<11;i++){
    const pts=[],length=.15+R()*.172,phase=R()*TAU;
    for(let j=0;j<=14;j++){
      const t=j/14,y=.004+.007*Math.sin(phase+t*7)**2+.017*(1-t)**7;
      pts.push([-.067+.015*i+.042*Math.sin(phase+t*11.7),y,-.049-t*length+.043*Math.cos(phase+t*16)]);
    }
    q.wire(pts,.0023,[.629,.365+R()*.101,.167],0,5);
  }
  for(let i=0;i<9;i++)q.ring(-.14+R()*.279,.0047,-.125-R()*.218,.006,.002,
    [.11,.231,.027],15,7,.04,.1);
  dinnerSticks(q,.26,-.187,.0044,1.017,0,.056);
  mealOval(q,-.189,.007,-.181,.061,.021,.074,ivory);
  mealOval(q,-.195,.016,-.18,.041,.012,.045,[.856,.182,.005],11);
}

// A rain jacket slipped off the rear of one stool. The hem hangs down
// under gravity, the centre rests on the cushion and the sleeves turn
// around it. Both sides are visible at the stitched edge.
function wetJacket(q){
  const shell=[.041,.083,.107],lining=[.014,.025,.031];
  const profile=[[.171,.789],[.151,.809],[.08,.814],[.024,.806],
    [-.058,.807],[-.119,.804],[-.177,.789],[-.21,.769],
    [-.227,.685],[-.23,.573],[-.219,.539],[-.206,.495],
    [-.195,.476],[-.186,.431],[-.174,.283],[-.172,.236]];
  const c=FERRIC,prev=[];
  for(let j=0;j<profile.length;j++){
    const [z,y]=profile[j],row=[],hang=zEase(j,5,12);
    for(let i=0;i<=22;i++){
      const s=i/11-1,t=Math.sin(s*8.64-j*.212)+.47*Math.cos(16*s+j*.12);
      const x=s*(.135+.03*hang)+.034*hang-.021*Math.cos(j*.38);
      const sag=.05*s*s+.012*Math.sin(s*5.98);
      const width=Math.min(1,Math.abs(x)/.19),wrap=Math.sqrt(1-.57*width*width);
      const v=[x,y+(.0095-.004*hang)*t-(.16+.84*hang)*sag,
        z*(j>4?wrap:1)+.014*t*hang];
      row.push(v);
      if(!i||!j)continue;
      const color=j===15||j===4||i===1||i===22?lining:
        j===11||j===13?c.tin:j===12?c.gold:shell.map(a=>a*(.83+.097*t));
      q.quad(prev[i-1],prev[i],v,row[i-1],color,j===11||j===13?4:15,0,true);
    }
    prev.length=0;prev.push(...row);
  }
  for(const side of [-1,1]){
    const pts=[[.042,.797,.107],[.129,.776,.051],[.181,.735,-.02],[.201,.66,-.064],
      [.194,.57,-.118],[.189,.53,-.156],[.177,.44,-.163],[.16,.415,-.164]];
    q.g.tube(pts.map(([x,y,z])=>q.pt(x*side,y,z)),[.033,.049,.052,.057,.051,.048,.046,.041],shell,0,15,8);
    q.post(side*.161,.406,-.163,.043,.036,lining,15,9,.17,side*-.27);
    q.post(side*.167,.422,-.165,.044,.008,c.tin,4,9,.17,side*-.27);
  }
  q.wire([[-.069,.807,.074],[0,.836,.138],[.068,.808,.082]],.019,lining,15,9);
  q.wire([[-.034,.812,.047],[-.006,.82,-.055],[.001,.802,-.164],[.011,.777,-.212],
    [.019,.674,-.222],[.015,.597,-.228],[.021,.549,-.216]],.0032,c.zinc,4,6);
  q.round(.017,.574,-.228,.012,.028,.009,.0028,c.tin,4);
}

function setNoodleCounter(hands,shop){
  const id=noodleRoom(shop.x),half=shop.w/2,d=shop.d-2.4,c=FERRIC;
  const R=mulberry(48630+id*833);
  const ivory=[.649,.581,.436],wax=[.115,.048,.019],tray=[.048,.024,.017],rim=[.33,.047,.012];
  for(let a=1.6-half,n=0;a<half-1.4;a+=1.3,n++){
    const {order,x,z}=noodleSeat(id,n,a,d);
    const q=hands.at(a,1.16,d);
    if(order!=='empty'&&order!=='cleared'&&!(n>4&&id===2)){
      const set=q.at(.473,0,.157,.03*Math.sin(145*n));
      set.round(0,.006,0,.261,.012,.142,.005,tray,13);
      set.box(0,.017,-.067,.26,.019,.007,c.dark,13);
      const bottle=set.at(.018,.012,0,-.26+.4*R());
      bottle.lathe(0,0,0,[[.046,0],[.046,.012],[.035,.098],[.027,.115],
        [.019,.129],[.019,.148]],c.dark,10,14);
      bottle.post(0,.146,0,.027,.021,n%2?rim:c.black,11,12);
      bottle.post(0,.157,0,.012,.002,c.gold,4,10);
      bottle.wire([[0,.152,0],[.029,.149,.009],[.033,.143,.012]],.008,rim,15,6);
      bottle.post(0,.052,0,.044,.038,[.491,.329,.156],15,12);
      bottle.post(0,.062,0,.045,.008,rim,15,12);
      set.post(-.071,.065,0,.031,.103,[.422,.087,.021],11,12);
      set.post(-.071,.116,0,.033,.015,c.tin,4,12);
      for(let i=0;i<4;i++)set.post(-.071+.013*Math.sin(i*1.57),.124,.013*Math.cos(i*1.57),.004,.002,c.hull,15,6);
      if(n%2){
        set.round(.092,.057,0,.052,.089,.057,.006,c.copper,13);
        for(let i=0;i<13;i++)set.post(.09+.032*R()-.014,.111,.035*R()-.02,.0019,.04+R()*.026,ivory,15,4,.11*R(),.078-.16*R());
      }
    }
    if(order==='empty'||order==='cleared'){
      if(order==='cleared'){
        const r=q.at(-.042,.001,.088,.2-R()*.4);
        cafeCup(r,0,0,0,2+(n%3),ivory,1);
        r.ring(0,.082,0,.122,.0018,rim,15,17);
        r.ring(0,.117,0,.122,.0017,rim,15,17);
        cafeCup(r,.197,0,-.042,1,c.navy);
        r.box(.08,.004,-.241,.194,.007,.027,c.paper,15,-.157);
        r.box(.133,.008,-.231,.029,.002,.03,c.red,15,-.157);
      }else{
        q.ring(-.051,.001,.051,.049,.0012,wax,15,18);
        q.ring(.11,.0013,-.137,.036,.0017,wax,15,15);
      }
      continue;
    }
    if(order==='spill'){abandonedSoup(q,R);continue}
    if(order==='jacket'){
      wetJacket(hands.at(x,0,z,.074));
      const bag=q.at(-.138,.001,.008,.147);
      bag.round(0,.126,0,.214,.252,.146,.007,[.439,.284,.122],15);
      bag.box(0,.25,0,.221,.017,.149,[.557,.351,.157],15);
      bag.box(0,.251,0,.208,.018,.136,wax,15);
      for(const sign of [-1,1]){
        const p=sign*.044;
        bag.wire([[-.066,.25,p],[-.057,.341,p],[0,.362,p],[.061,.338,p],[.066,.25,p]],.0047,c.dark,15,5);
      }
      bag.post(0,.137,-.074,.053,.002,c.red,15,17,Math.PI/2);
      for(let j=0;j<3;j++)bag.wire([[.019*j-.025,.15,-.077],[.019*j-.015,.156,-.077],[.019*j-.018,.166,-.077]],.002,c.chalk);
      bag.box(0,.125,-.078,.062,.006,.002,ivory,15);
      bag.wire([[-.026,.117,-.078],[-.016,.102,-.078],[.016,.102,-.078],[.026,.117,-.078]],.003,ivory);
      cafeCup(q,.174,0,-.081,1,c.navy);
      mealTicket(q);
      continue;
    }
    const miso=order==='miso',place=q.at(0,0,.002,miso?-.059:.172);
    place.round(0,.006,0,.471,.012,.334,.005,tray,13);
    for(const s of [-1,1]){
      place.box(0,.014,.164*s,.471,.006,.006,rim,15);
      place.box(s*.232,.014,0,.006,.006,.324,rim,15);
    }
    const bowl=place.at(miso?.01:-.017,.012,.006);
    place.post(miso?.01:-.017,.0123,.006,.061,.00069,[.027,.009,.003],15,21);
    stoneware(bowl,miso?[.132,.021,.009]:[.026,.081,.109],miso?c.gold:ivory,ivory);
    finishSoup(bowl,miso,R);
    if(miso){
      mealPhone(q);mealTicket(q);
      place.beam([-.177,.016,-.148],[-.203,.016,.104],.005,.005,[.59,.353,.134],13);
      place.beam([-.194,.016,-.15],[-.216,.016,.123],.005,.005,[.63,.383,.144],13);
    }else{
      dinnerSticks(place,-.017,-.082,.149,.016,0);
      place.box(.018,.005,-.251,.191,.009,.068,c.chalk,15,-.094);
    }
    cafeCup(q,-.322,0,.016,1,miso?c.navy:c.chalk);
    q.post(-.322,.069,.016,.04,.004,[.149,.058,.011],11,15);
    q.ring(-.322,.082,.016,.049,.0021,c.gold,4,14);
    const jar=q.at(.316,0,-.085);
    jar.lathe(0,0,0,[[.041,0],[.048,.008],[.051,.104],[.053,.113,c.gold],[.054,.122]],c.dark,15,15);
    for(let j=0;j<(miso?8:6);j++)
      jar.post(R()*.049-.024,.165,R()*.047-.024,.0042,.214+R()*.032,j%3?c.copper:c.tin,13,6,R()*.119-.059,R()*.147-.07);
  }
}

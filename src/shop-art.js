// Face artwork for the walk-in shops. Short, wide signs share the existing
// 512 x 128 atlas. Larger illustrations share a single 512 x 256 array.
// Everything is drawn once on load, including the frozen displays.
const ROOM_PRINTS = new Map();
function roomPrint(key) {
  if(ROOM_PRINTS.has(key))return ROOM_PRINTS.get(key);
  const cv=document.createElement('canvas'), c=cv.getContext('2d');
  cv.width=512;cv.height=['orbit','lumber','ink','produce','herbs','archive'].includes(key)?128:256;
  const bone='#ffeac6',amber='#ffa943',night='#0e141c',mint='#64ecd5',red='#f3563f';
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const text=(str,x,y,px,col=bone,align='left',max=480)=>{
    c.font='700 '+px+'px "Quiver Cn", sans-serif';c.fillStyle=col;
    c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y,max);
  };
  const disc=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=col;c.fill()};
  const stroke=(points,w,col)=>{
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.lineWidth=w;c.strokeStyle=col;c.stroke();
  };
  const oval=(x,y,a,b,angle,col,w=3)=>{
    c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);
    c.strokeStyle=col;c.lineWidth=w;c.stroke();
  };
  rect(0,0,512,256,night);
  if(key==='archive'){
    rect(0,0,512,128,'#121320');
    for(let j=0;j<9;j++)oval(65,65,34,14,j*.35,j%2?mint:'#d386ed',2);
    text('MEMORY    /    07',126,49,49,'#e0edff');
    text('ARCHIVE       •       OFFLINE',129,95,23,'#d386ed');
    for(let i=0;i<6;i++)rect(401+13*i,86,8,19,i<2?mint:'#3d435b');
  }else if(key==='orbit'){
    rect(0,0,512,128,'#17181a');
    for(const y of [7,118])rect(9,y,494,2,'#b08d62');
    disc(75,63,34,'#ecb86a');disc(81,58,29,'#191a1d');
    oval(75,64,64,12,-.46,bone,3);
    text('H O T E L',153,37,24,'#efb76f');
    text('O R B I T',149,83,61,bone,'left',307);
    for(const x of [440,458,476])stroke([[x,36],[x+7,65],[x,92],[x-7,65],[x,36]],2,amber);
  }else if(key==='song'||key==='sky'){
    const bg=c.createLinearGradient(0,0,0,256);
    bg.addColorStop(0,'#091134');bg.addColorStop(.53,'#702571');bg.addColorStop(1,'#160e28');
    rect(0,0,512,256,bg);disc(361,109,69,'#fc6981');
    for(let i=0;i<10;i++)rect(290,82+i*9,142,1+i*.32,'#87285e');
    const r=mulberry(8954);
    for(let i=0;i<43;i++){
      const x=i*12,y=86+Math.floor(r()*82);
      rect(x,y,13,178,'#130f2b');
      for(let k=y+7;k<177;k+=9)if(r()>.49)rect(x+3,k,6,2,'#45b2d9');
    }
    rect(0,177,512,79,'#100e24');
    for(let i=0;i<20;i++){
      const t=i/20;
      stroke([[256,177],[i*61-346,256]],1.6,'#632867');
      rect(0,177+t*t*82,512,1,'#501658');
    }
    text(key==='song'?'KARAOKE    /    07':'VOLT    /    SIGNAL',19,25,21,'#86dce9');
    text(key==='song'?'MIDNIGHT RUN':'SYNTH CITY',19,66,42);
    for(let i=0;i<57;i++)rect(23+i*8.25,211,5,-5-Math.sin(i*.73)**4*22,i<33?mint:'#e469bf');
    rect(22,224,466,3,'#a6458e');rect(22,224,270,3,bone);disc(292,225,6,bone);
    text('02  17',22,242,14);text('03  58',487,242,14,bone,'right');
  }else if(key==='vitals'||key==='scan'){
    const scan=key==='scan';
    rect(0,0,512,38,'#1b393f');text(scan?'CLONE   /   RECOVERY':'NEURAL   /   DIAGNOSTICS',14,21,23,mint);
    text('23:17',493,21,23,bone,'right');
    for(let x=12;x<356;x+=16)rect(x,48,1,186,'#22414c');
    for(let y=51;y<238;y+=16)rect(12,y,342,1,'#22414c');
    for(let i=0;i<3;i++){
      const y=84+i*62,col=[mint,'#62bdf9',amber][i];
      const wave=[];
      for(let x=0;x<337;x++){
        const a=x%86;
        wave.push([14+x,y+(a>38&&a<58?Math.sin(a*.46)*Math.exp(-((a-48)**2)/42)*28:Math.sin(x*.14+i)*4)]);
      }
      stroke(wave,3,col);
      text(['PULSE','OXYGEN','TEMP'][i],385,y-19,15,col);
      text(['078','98%','36.9'][i],383,y+9,37,bone);
    }
  }else if(key==='lumber'){
    rect(0,0,512,128,'#20272b');rect(12,12,104,104,amber);
    for(let i=0;i<3;i++)rect(30,29+i*28,66,15,night);
    text('TIMBER   +   TOOLS',134,48,42,bone,'left',358);
    text('03      /      CUT TO SIZE',135,93,23,amber);
    for(let j=0;j<20;j++)rect(362+j*7,107,3,j%5?-12:-24,bone);
  }else if(key==='ink'){
    rect(0,0,512,128,'#1c1315');
    text('INK   +   STEEL',256,55,62,bone,'center',362);
    text('PRIVATE     •     STUDIO     07',256,101,18,'#ff855e','center');
    for(const x of [48,464]){
      disc(x,62,27,red);oval(x,62,12,33,.6,night,6);
      stroke([[x-37,62],[x+37,62]],3,bone);
    }
  }else if(key.startsWith('flash')){
    // A pair of framed flash sheets, drawn with mirrored wings and petals.
    const light=key==='flash-a',paper=light?'#e1ba85':'#19181e',ink=light?'#27191b':'#f8cb80';
    rect(0,0,512,256,paper);
    c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(8,8,496,240);
    for(const [x,moth] of [[136,light],[376,!light]]){
      c.save();c.translate(x,123);
      if(moth){
        disc(0,-17,73,red);
        for(const side of [-1,1]){
          c.save();c.scale(side,1);
          c.beginPath();c.moveTo(4,-10);c.bezierCurveTo(84,-99,134,-77,83,-7);
          c.lineTo(53,15);c.bezierCurveTo(83,78,20,86,6,13);
          c.closePath();c.fillStyle=ink;c.fill();c.strokeStyle=paper;c.stroke();
          for(let i=0;i<3;i++)oval(53,-19,43-i*10,16-i*4,-.48,paper,3);
          disc(35,39,12,paper);disc(35,39,7,red);
          stroke([[4,-19],[12,-52],[36,-77]],4,ink);
          c.restore();
        }
        oval(0,12,9,48,0,ink,6);
      }else{
        for(let j=0;j<9;j++){
          c.rotate(Math.PI*2/9);
          stroke([[-17,-44],[0,-96],[17,-44]],6,ink);
          disc(0,-63,5,red);
        }
        disc(0,0,59,red);
        for(let i=0;i<8;i++){
          c.rotate(1.79);oval(0,-22,39-i*3,32-i*3,.54,ink,5);
        }
      }
      c.restore();
    }
    text('F L A S H     /     '+(light?'01':'02'),256,227,15,ink,'center');
  }else if(key==='menu'){
    rect(0,0,512,256,'#321a19');
    rect(0,0,512,59,'#bc3020');text('KAIJU    NOODLE',19,32,38);text('OPEN   25H',493,32,19,bone,'right');
    for(let j=0;j<3;j++){
      const x=89+j*167;
      disc(x,131,57,bone);disc(x,131,50,['#c36328','#c5924a','#952f17'][j]);
      for(let i=0;i<7;i++)oval(x+Math.sin(i)*16,131,28,10,i*.84,'#ffc466',3);
      disc(x-18,115,16,bone);disc(x-18,115,8,amber);
      for(let i=0;i<6;i++)disc(x+11+(i%3)*10,143+(i%2)*11,5,'#5a872d');
      text(['MISO    650','SHIO    750','FIRE    880'][j],x,222,23,bone,'center');
    }
  }else if(key==='reels'){
    rect(0,0,512,256,'#3b1520');text('LUCKY   88',256,45,56,amber,'center');
    for(let i=0;i<3;i++){
      rect(28+i*156,92,141,142,bone);
      text(['7','8','7'][i],98+i*156,170,131,i===1?night:red,'center');
    }
  }else{
    const herbal=key==='herbs';rect(0,0,512,128,herbal?'#20302c':'#2e2620');
    for(let j=0;j<3;j++)oval(66,66,16,46,(j-1)*.66,herbal?mint:amber,5);
    text(herbal?'APOTHECARY':'FRESH MARKET',135,50,46);
    text(herbal?'TEA     /     ROOTS     /     TONICS':'SECTOR   7    •    DAILY   PRODUCE',136,96,21,herbal?mint:amber);
  }
  const tex=canvasTex(cv);ROOM_PRINTS.set(key,tex);return tex;
}

// The face is just in front of its backing. Angle is measured from the
// entrance-facing normal. Positive angles turn towards the -a wall.
function roomFace(L,store,key,a,d,y,w,h,turn=0,gain=1) {
  WORLD.signs.push({tex:roomPrint(key),m:L.MS(a,d,y,Math.PI+turn,w,h,1).slice(),
    col:[gain,gain,gain],mode:0,seed:73.55,add:false,store,print:true});
}

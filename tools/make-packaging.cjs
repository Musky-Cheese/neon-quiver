// node tools/make-packaging.cjs (Playwright, Chrome and the bundled fonts).
// The shop labels share one sRGB page. Draw oversize, reduce once, and
// retain bleed on all sides so the first few mip levels stay independent.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
async function paint(fonts){
  for(const [name,src] of Object.entries(fonts)){
    const face=new FontFace(name,'url(data:font/woff;base64,'+src+')');
    document.fonts.add(await face.load());
  }
  const W=1536,H=1024;
  const canvas=document.createElement('canvas');
  canvas.width=2*W;canvas.height=2*H;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.scale(2,2);
  const navy='#142a3c',ink='#1d2426',sheet='#efe9d8',paper='#f7f2e2';
  const amber='#e99925',red='#c23b21',teal='#167776';
  let seed=61861;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function box(x,y,w,h,color){
    c.fillStyle=color;c.fillRect(x,y,w,h);
  }
  function pen(color,n=1){c.strokeStyle=color;c.lineWidth=n;c.stroke()}
  function text(s,x,y,h,col,f='Cn',w=Infinity,align='left'){
    c.fillStyle=col;c.font=h+'px '+f;
    c.textAlign=align;c.textBaseline='alphabetic';
    c.fillText(s,x,y,Math.min(1024,w));
  }
  const centre=(s,x,y,h,col,w,f='Cn')=>text(s,x,y,h,col,f,w,'center');
  function circle(x,y,r,col,n=0){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);
    if(n)pen(col,n);else{c.fillStyle=col;c.fill()}
  }
  function line(pts,col,t=1){
    c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);
    pen(col,t);
  }
  function shape(pts,col){
    c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);
    c.closePath();c.fillStyle=col;c.fill();
  }
  function cartouche(x,y,w,h,col,fn){
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();
    box(0,0,w,h,col);fn();c.restore();
  }
  function barcode(x,y,w,h,label){
    box(x-3,y-3,w+6,h+12,paper);
    for(let i=0;i<w;){
      const a=rnd()<.7?.9:1.89;
      box(x+i,y,a,h,ink);
      i+=a+(rnd()<.77?.87:2.3);
    }
    centre(label,x+w/2,y+h+7,6.4,ink,w,'Mono');
  }
  function micro(x,y,w,n,col){
    for(let j=0;j<n;j++){
      const span=w*(j%4===3?.63:1);
      for(let i=0;i<span;){
        const a=2+rnd()*11;
        box(x+i,y+j*3.06,Math.min(a,span-i),1.12,col);
        i+=a+1.3;
      }
    }
  }
  function stamp(x,y,k,col){
    c.save();c.translate(x,y);c.scale(k,k);
    for(const d of [0,8,16])shape([[d,0],[d+6,0],[d+13,-12],[d+7,-12]],col);
    c.restore();
  }
  // Architectural enamel. The wave wraps behind the seam. The front
  // panel and the untinted technical data belong to the same stock code.
  const lacquers=[
    ['ALABASTER','#d6cdaf','#687d82'],['OXIDE RED','#a83f26','#512937'],
    ['TIDAL BLUE','#286197','#152f51'],['SAFFRON','#efad2c','#bf5a24'],
    ['PINE NEEDLE','#237461','#13453d'],['GREY PRIMER','#818790','#363a42']
  ];
  for(const [j,[tint,color,shadow]] of lacquers.entries()){
    cartouche(j%3*512,Math.floor(j/3)*128,512,128,sheet,()=>{
      box(0,0,512,35,navy);box(0,110,512,18,color);
      box(0,35,512,2.2,amber);
      box(0,100,512,10,navy);
      for(const [dy,fill] of [[0,shadow],[9,color]]){
        c.beginPath();c.moveTo(137,128);c.quadraticCurveTo(150,80+dy,236,85+dy);
        c.bezierCurveTo(350,97+dy,297,60+dy,389,44+dy);
        c.lineTo(390,129);c.fillStyle=fill;c.fill();
      }
      text('NORTH     PAINT WORKS',24,24,10,paper,'Grid');
      text('SPECIFICATION    N-7',354,26,11,paper,'Mono');
      stamp(178,26,1.03,amber);text('HARBOR',214,30,29,paper,'Grid');
      centre(j===5?'PRIMER':'ENAMEL',250,72,40,navy,134);
      centre(j===5?'LOW ODOUR   •   PRIMER SEALER':'METAL   •   WOOD   •   MASONRY',248,81,8.6,navy,119,'Cn');
      box(194,94,128,22,paper);
      box(198,98,15,14,color);
      text('0'+(j+1)+'  '+tint,217,108,10,ink,'Cn',74);
      text('3 L',298,110,13,ink);
      micro(24,45,103,10,'#676158');
      text('SATIN     10 m² / L      2 COATS',24,90,7,navy,'Mono',120);
      for(let i=0;i<3;i++){
        circle(332+i*19,76-i*5.8,7,navy);
        centre(['2h','6h','UV'][i],332+i*19,78-i*5.8,6,sheet,11);
      }
      barcode(409,49,70,32,'38 414 50'+j+' 119');
      text('BATCH   321-0'+j,394,107,7,paper,'Mono');
      line([[11,0],[11,128]],'#18252e',1.2);
    });
  }
  const drinks=[
    ['YUZU','#edb834','#265759'],['GRAPE','#756292','#472c50'],
    ['COFFEE','#453627','#251b1a'],['LIME','#70ad6b','#005950'],
    ['SODA','#398393','#143557'],['TEA','#cc6242','#7e2725']
  ];
  for(const [j,[item,base,dark]] of drinks.entries()){
    cartouche(j*256,256,256,128,base,()=>{
      for(let i=-6;i<14;i++){
        line([[24*i,128],[24*i+49,0]],'#ffffff28',1.6);
      }
      box(0,8,256,5,dark);box(0,115,256,6,dark);
      micro(14,25,49,10,dark);
      barcode(15,68,44,17,'9825 8755');
      for(let i=0;i<3;i++){
        box(192,27+18*i,46,15,sheet);text(['FRUIT','330 ml','0.4 g'][i],196,38+18*i,8,dark);
      }
      micro(191,88,48,6,dark);
      for(let j=0;j<9;j++){
        const y=59+j*6.1;
        c.beginPath();c.moveTo(64,y);c.bezierCurveTo(97,y+17,128,y-20,187,y-4);pen(dark,2);
      }
      circle(126,54,34,paper);
      circle(126,54,29,dark,1.6);
      c.save();c.translate(126,58);c.rotate(-.162);
      centre(j===2?'BLK':j===5?'SUN':'POP',0,9,28,dark,53,'Grid');
      c.restore();
      centre('BAY LINE',126,39,6.9,dark,45,'Mono');
      box(88,83,78,20,dark);
      centre(item,127,99,17,sheet,72,'Grid');
    });
  }
  // Hardware and electronics in folding cartons, + two end panels.
  const parts=['M6 × 40','PLUGS','B-12','HSS','FUSES','6 mm','USB C','AUDIO','LAN','45 W','M6','TYPE A'];
  for(const [j,part] of parts.entries()){
    const warm=j<6||j===10;
    const key=warm?[amber,'#d8561e',red,amber,'#cd4542','#84aa84'][j%6]:'#59bec7';
    cartouche(128*j,384,128,128,warm?sheet:navy,()=>{
      box(0,0,128,29,warm?ink:paper);stamp(9,21,.754,key);
      text(warm?'FORGE':'VECTOR',36,23,17,warm?paper:ink,'Grid',81);
      box(0,29,128,5,key);box(0,89,128,39,key);
      const light=warm?ink:paper;
      if(j===10||j===11){
        micro(15,41,95,11,light);barcode(19,78,90,28,'02974 4041 B');
        return;
      }
      c.save();c.translate(62,62);c.rotate(-.46);
      if(j===1){
        // Ribbed expanding plug.
        shape([[-40,-14],[-35,-14],[-35,-9],[29,-8],[43,-1],[43,1],[29,8],[-35,9],[-35,14],[-40,14]],ink);
        for(let i=-17;i<30;i+=6)box(i,-11,2.1,22,red);
        box(5,-1,38,2,sheet);
      }else if(j===2){
        for(let i=-3;i<=3;i+=2){
          shape([[-38,6*i-5],[41,6*i-5],[34,6*i+3],[-45,6*i+3]],ink);
          box(-35,6*i-3,5,3,key);
          for(let k=-27;k<30;k+=12)line([[k,6*i+3],[k+6,6*i-5]],sheet,1);
        }
      }else if(j===4){
        for(const x of [-20,15]){
          box(x-12,-14,25,24,red);box(x-9,-9,7,10,sheet);
          box(x-10,10,6,14,ink);box(x+4,10,6,14,ink);
        }
      }else if(warm){
        const r=j===3?4:9;
        box(-39,-r,79,2*r,light);box(-47,-r*1.72,10,3.44*r,light);
        for(let j=-26;j<38;j+=4)line([[j-3,r+2],[j+3,-r-2]],sheet,1.6);
        if(j===1||j===4)box(28,-r-2,13,2*r+4,key);
        line([[-37,-r*.5],[15,-r*.5]],sheet,1.32);
      }else if(j===9){
        box(-36,-17,39,35,paper);box(-30,-6,7,13,ink);
        box(3,-12,14,4,key);box(3,8,14,4,key);
        circle(36,1,14,key,3);centre('V',36,8,20,paper,17);
      }else if(j===7){
        c.beginPath();c.arc(0,2,28,Math.PI,Math.PI*2);pen(light,5);
        for(const sign of [-1,1]){box(sign*28-4,-2,8,20,key);box(sign*21-4,1,8,21,light)}
        line([[20,20],[20,28],[0,29]],key,2);
      }else{
        circle(6,1,16,light,3);
        line([[-39,9],[-15,9],[-12,0],[-8,-9],[6,-15]],light,3);
        box(-48,3,18,11,light);box(-55,5,10,7,key);
        box(22,-16,14,34,light);box(36,-8,6,16,key);
      }
      c.restore();
      text(part,10,114,24,ink,'Cn',81);
      text(warm?['50','10','6','8','6','20'][j]+' PC':'2 m',86,113,10,ink,'Mono',34);
    });
  }
  // Paper-wrapped crackers on the top ledge and foil snack packets.
  const food=[
    ['SEA SALT','#126f89'],['PLUM','#a04169'],['CHILLI','#ce442a'],['NORI','#2c7654'],
    ['SHRIMP','#d97438'],['GOMA','#b37836'],['CURRY','#d99d2b'],['GARLIC','#515184']
  ];
  for(let j=0;j<12;j++){
    const [flavour,color]=food[j%food.length];
    cartouche(128*j,512,128,128,color,()=>{
      if(j>=8){
        box(9,12,110,50,sheet);micro(13,17,100,14,navy);
        barcode(47,77,64,23,'465 004 366');
        circle(26,87,12,paper,1.3);centre('PP',26,91,12,paper,18);
        return;
      }
      for(let i=-9;i<10;i++){
        const a=i*.23;
        shape([[64,98],[64+Math.sin(a)*150,98-Math.cos(a)*150],
          [64+Math.sin(a+.089)*150,98-Math.cos(a+.089)*150]],'#ffffff19');
      }
      box(0,10,128,1.4,sheet);circle(64,62,47,'#f4dda5');circle(64,62,43,red,2);
      c.save();c.translate(64,60);c.rotate(-.174);
      centre('NAMI',0,-2,34,navy,82,'Grid');c.restore();
      centre('RICE CRACKERS',64,69,9,navy,70);
      for(let j=0;j<3;j++){
        const x=34+j*29,y=87-4*Math.abs(j-1);
        circle(x,y,14,'#985325');circle(x,y-2.3,14,'#e59c3d');
        for(let i=0;i<14;i++)circle(x+rnd()*18-9,y-10+rnd()*16,rnd()*1.82,'#764124');
        box(x-6,y-2,11,13,'#274031');
      }
      box(0,97,128,21,'#18252e');centre(flavour,64,113,17,paper,109,'Cn');
    });
  }
  // Rails, promotions and two-colour shelf tickets. The gaps at the
  // edge of each ticket deliberately take the colour of its steel lip.
  for(let j=0;j<12;j++){
    for(let k=0;k<2;k++){
      const i=j+12*k,price=[1480,1060,1270,1860,980,1390,320,160,440,790,540,320];
      cartouche(128*j,640+64*k,128,64,ink,()=>{
        box(6,6,116,52,(i%4===2)?'#f9da8a':paper);
        box(9,9,12,10,red);
        text(k?'PACK    50 PCS':'SATIN   3 L',25,17,9,ink,'Mono');
        box(12,21,104,1,ink);
        text('¥',12,43,13,ink);
        text(price[j],22,49,28,j%3?ink:red,'Cn',61);
        barcode(90,29,24,11,String(4711+i));
      });
    }
  }
  function shopLogo(){
    box(0,0,512,128,navy);box(0,10,512,5,amber);box(0,113,512,5,amber);
    stamp(28,87,3.48,amber);
    text('EASTGATE',150,73,59,paper,'Grid',328);
    text('T O O L    &    S U P P L Y      /      S I N C E   1 9 7 2',154,97,16,amber,'Cn',305);
  }
  cartouche(0,768,512,128,navy,shopLogo);
  cartouche(512,768,256,128,'#102629',()=>{
    text('TILL   01',14,24,15,'#7dafa0','Mono');text('07.01',183,24,13,'#7dafa0','Mono');
    box(15,32,224,1,'#8ee8d7');
    text('3 ITEMS',15,63,14,'#96cebf','Mono');
    text('¥ 2,910',86,72,34,'#a4ffe2','Mono',149);
    box(15,89,224,25,'#bd7d36');
    centre('LINK  OFFLINE',128,107,16,ink,180,'Mono');
    for(let i=0;i<128;i+=3)box(0,i,256,.8,'#172c30aa');
  });
  cartouche(768,768,128,256,sheet,()=>{
    stamp(53,22,.97,ink);
    centre('EASTGATE',64,41,18,ink,109,'Grid');
    centre('TOOL & SUPPLY',64,51,7.89,ink,111,'Mono');
    text('SALE   07.01    02.17',12,66,8,ink,'Mono');
    box(11,72,106,.94,ink);
    for(const [j,v] of ['DTM WHITE   1480','HSS BIT      790','PLUG 10      320','WRAP         320'].entries())
      text(v,12,86+13*j,9.6,ink,'Mono');
    box(11,135,106,.94,ink);
    text('TOTAL   2910',12,155,13,ink,'Mono');
    text('** VOID **',20,177,14,red,'Mono');
    barcode(18,194,92,24,'08  01   02591  0');
    micro(17,232,90,4,ink);
  });
  cartouche(896,768,192,256,'#e7dec4',()=>{
    box(9,10,174,39,red);stamp(13,40,1.75,paper);
    text('NOTICE',69,40,31,paper,'Grid',105);
    centre('EVACUATION',96,79,30,ink,174);
    box(14,86,164,2,ink);text('MOVE ON FOOT TO',17,109,17,ink);
    text('SHELTER',16,138,23,navy,'Cn',86);
    text('07',108,162,55,navy);
    text('CITY PLAZA',17,157,14,ink);
    box(14,170,164,26,ink);
    centre('RAIL SERVICE SUSPENDED',95,190,16,paper,150);
    micro(16,205,157,9,'#514d47');
    text('CENTRAL TRANSIT   /    07',16,243,9,ink,'Mono');
  });
  cartouche(1088,768,128,256,'#645d4a',()=>{
    for(let j=0;j<16;j++)for(let i=0;i<8;i++){
      circle(8+16*i,9+16*j,2.7,'#b7a782');circle(8+16*i,8+16*j,2.8,'#201f1b');
      circle(8+16*i,7+16*j,2.2,'#121315');
    }
  });
  cartouche(1216,768,320,256,sheet,()=>{
    text('COLOUR INDEX',15,34,25,navy,'Grid');stamp(253,36,1.68,red);
    text('HARBOR   /   INTERIOR AND EXTERIOR',16,49,11,ink,'Mono');
    for(let i=0;i<6;i++){
      const [label,base]=lacquers[i];
      const x=14+49*i;
      for(let k=0;k<6;k++){
        box(x,62+k*25,44,23,base);box(x,62+k*25,44,23,'rgba(255,254,247,'+(5-k)*.15+')');
      }
      text('0'+(i+1),x,227,13,ink,'Mono');
      text(label,x,238,7.5,navy,'Cn',42);
    }
  });
  for(let j=0;j<2;j++){
    cartouche(j*384,896,384,128,navy,()=>{
      box(8,9,103,110,amber);centre(j?'02':'01',60,93,73,ink,88,'Grid');
      text(j?'FASTENERS':'PAINT',125,68,44,paper,'Cn',239);
      text(j?'SCREWS    /    ANCHORS':'PRIMERS    /    FINISHES',127,99,18,amber,'Mono',232);
    });
  }
  // Fibre, scratches and offset ink. Stay in linear pixel coordinates for
  // the final reduction. Narrow scratches should soften with distance.
  for(let i=0;i<3347;i++){
    const x=rnd()*W,y=rnd()*H,d=rnd();
    line([[x,y],[x+rnd()*6,y+rnd()*6]],d>.46?'#302e2a1c':'#fff3d426',rnd()*1.4);
  }
  const raster=document.createElement('canvas');
  raster.width=W;raster.height=H;
  const r=raster.getContext('2d',{willReadFrequently:true});
  r.imageSmoothingQuality='high';r.drawImage(canvas,0,0,W,H);
  const pixels=r.getImageData(0,0,W,H);
  for(let i=0;i<pixels.data.length;i+=4){
    const k=.953+rnd()*.024-(rnd()>.99961?rnd()*.56:0);
    for(let j=0;j<3;j++)pixels.data[i+j]*=k;
  }
  r.putImageData(pixels,0,0);
  return raster.toDataURL('image/webp',.857).split(',')[1];
}
async function bake(){
  const fonts={};
  for(const [name,id] of Object.entries({Cn:'heroscn-bold',Grid:'chakrapetch-bold',Mono:'ibmplexmono-medium'}))
    fonts[name]=fs.readFileSync('fonts/'+id+'.woff').toString('base64');
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const data=Buffer.from(await (await browser.newPage()).evaluate(paint,fonts),'base64');
    const target=path.resolve(process.argv[2]||'textures/packaging.webp');
    fs.writeFileSync(target,data);
    console.log('1536 × 1024',target,data.length,'bytes');
  }finally{await browser.close()}
}
bake().catch(e=>{console.error(e);process.exitCode=1});

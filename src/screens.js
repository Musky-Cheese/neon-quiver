// Public information carried by the unbooked 2:1 screens. Draw in the
// existing array layers so a replacement image can take over in one upload.
function bulletin(cv,slot){
  const c=cv.getContext('2d');
  c.save();c.scale(cv.width/512,cv.height/256);
  const ink='#071016',paper='#ffeedd',ice='#bcf7ef',gold='#ffab37',scarlet='#e22a12',sea='#18b9bd';
  const rect=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)};
  const text=(t,x,y,w,px,fill,track=0,align='left',face='"Quiver Cn",sans-serif')=>{
    c.font='700 '+px+'px '+face;c.fillStyle=fill;c.textAlign=align;c.textBaseline='alphabetic';
    c.letterSpacing=track+'px';c.fillText(t,x,y,w);c.letterSpacing='0px';
  };
  const disk=(x,y,r,t)=>{c.fillStyle=t;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
  const line=(x,y,X,Y,w,t)=>{
    c.strokeStyle=t;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  };
  const path=(ps,t)=>{
    c.fillStyle=t;c.beginPath();for(const [x,y] of ps)c.lineTo(x,y);c.closePath();c.fill();
  };
  const tone=(a,b)=>{
    const gr=c.createLinearGradient(42,0,448,256);gr.addColorStop(0,a);gr.addColorStop(1,b);
    rect(0,0,512,256,gr);
  };
  const bars=(x,y,n,sz,colour)=>{
    for(let j=0;j<n;j++)line(x+j*sz*1.27,y+sz,x+sz*.61+j*sz*1.27,y,sz*.62,colour);
  };
  const random=mulberry(7401);
  // The thumbnail beside a supply terminal must read at a distance of
  // several metres. The large cut-out symbol stays consistent across districts.
  if(slot.kind==='terminal'){
    tone('#062534','#03131c');
    const district={hub:'PLAZA',yard:'YARD',market:'MARKET',docks:'PORT',warrens:'WARRENS',
      suburbs:'SOUTH',garden:'SAKURA',metro:'METRO',refinery:'PLANT',station:'CENTRAL',nexus:'NEXUS'}[slot.d];
    rect(0,0,148,256,'#137e85');rect(144,0,8,256,ice);
    rect(55,70,39,118,paper);rect(18,110,114,39,paper);
    text('CIVIL SUPPLY',171,54,312,35,ice,2);
    text('SECTOR  07',168,151,315,90,paper,-1);
    rect(170,168,308,4,sea);
    text(district,171,223,210,37,ice,1);
    bars(416,194,3,18,gold);
  }else if(slot.id==='spawn'){
    tone('#16080d','#250908');
    path([[0,0],[206,0],[154,256],[0,256]],scarlet);
    path([[96,32],[182,198],[10,198]],paper);
    path([[96,53],[165,188],[26,188]],ink);
    path([[86,100],[106,100],[102,153],[90,153]],paper);
    disk(96,169,7,paper);
    text('SECTOR   07',93,227,117,18,paper,3,'center');
    rect(219,23,270,28,scarlet);text('EMERGENCY BROADCAST',228,44,252,20,paper,2);
    text('CITY ALERT',205,136,284,80,'#ffeadd',-1);
    text('CURFEW',203,196,156,42,'#fc5428');text('23:00',488,196,118,47,paper,0,'right');
    rect(195,211,292,4,scarlet);bars(199,225,16,14,scarlet);
  }else if(slot.id==='title-1'){
    tone('#06141c','#14343c');
    path([[0,0],[141,0],[100,256],[0,256]],'#229ca4');
    text('S7',17,105,93,85,ink,-4);
    text('METRO',21,141,82,23,ink,2);
    for(let j=0;j<3;j++)line(0,183+j*15,92,183+j*15,7,ice);
    text('CENTRAL  /  DEPARTURES',160,49,324,27,ice,1);
    rect(152,64,329,3,sea);
    text('LAST SERVICE',137,147,349,75,'#e6ffff',-1.2);
    text('23:17',130,221,159,68,gold,0);
    rect(318,174,167,49,'#b87114');
    text('SUSPENDED',326,209,150,28,ink,1);
  }else if(slot.id==='title-2'){
    tone('#080d22','#321629');
    for(let i=0;i<176;i++)disk(random()*512,random()*256,random()*.94,'#817380');
    const dusk=c.createLinearGradient(0,0,0,256);
    dusk.addColorStop(0,'#ffdb78');dusk.addColorStop(.54,'#df7160');dusk.addColorStop(1,'#331325');
    disk(369,143,133,dusk);disk(321,96,119,'#110f29');
    for(let i=0;i<12;i++){
      c.strokeStyle=i===0?'#fbcc81':'rgba(215,128,158,.28)';
      c.lineWidth=i===0?4:1;c.beginPath();c.ellipse(383,134,181,39+i*2.8,-.52,0,TAU);c.stroke();
    }
    text('HOTEL',32,66,135,29,'#f49076',6);
    text('ORBIT',26,151,255,89,'#ffe5b4',1,'left','Georgia,serif');
    text('NIGHT  EXPRESS',33,203,208,24,'#ffaf79',2);
  }else if(slot.id==='title-3'){
    tone('#122834','#024a51');
    for(let j=0;j<24;j++)line(17*j+275,0,17*j+194,256,3,'#06575e');
    rect(363,58,59,144,ice);rect(321,103,144,56,ice);
    text('NEXUS',26,123,258,100,'#eeffec',-3);
    text('EMERGENCY',30,177,235,40,'#a2eadd',.6);
    rect(31,193,186,25,'#30a98a');
    text('24 HOUR CARE',37,213,173,21,ink,1);
  }else{
    tone('#251128','#17354e');
    disk(397,97,77,'#efa968');
    for(let j=0;j<10;j++)rect(306,89+12*j,180,2+j*.45,'#492737');
    path([[195,162],[293,117],[456,126],[512,161],[512,256],[274,256]],'#0a2835');
    for(let i=0;i<14;i++)for(let j=0;j<3;j++)rect(297+i*12,138+j*8,7,3,random()>.46?gold:ink);
    for(let j=0;j<48;j++)rect(random()*512,184+random()*72,random()*84,1+random()*3,'#154958');
    text('MISTRAL',30,104,296,76,paper,1);text('PORT  SEVEN',33,141,181,26,gold,3);
    for(let j=0;j<3;j++)line(36,168+j*9,148-j*13,168+j*9,4,ice);
  }
  c.restore();
}
// Steel frame, driver hatches, the access walk and a bus cable back to
// the building. Local z=0 lies in the plane of the display.
function screenFrame(g,point,yaw,w){
  const p=new Site(...point,yaw,'',g),{black,grey,hull,zinc,rubber,amber}=FERRIC;
  const u=w/2,h=w/4;
  for(const d of [-1,1]){
    p.box(u*d,0,-.104,.153,w/2+.224,.368,hull,4);
    p.box(0,h*d,-.068,w+.136,.111,.275,grey,4);
    p.box(.78*u*d,-h-.059,.154,.399,.206,.194,black,4);
    p.box(.78*u*d,-h-.079,.263,.227,.074,.052,amber,0,0,0,0,.647);
    p.box(u*d*.89,0,-.978,.169,w/2-.28,1.224,hull,4);
    p.sag([u*d*.65,-h+.17,-.281],[u*d*.81,-h-.131,-1.58],.623,.041,rubber,15,6);
  }
  const n=Math.ceil(w/2.25);
  p.box(0,-h-.876,.098,w+.19,.161,1.045,grey,8);
  p.box(0,-h-.828,.631,w+.29,.202,.082,hull,4);
  for(const y of [-h-.167,-h-.478])p.box(0,y,.611,w+.213,.039,.041,zinc,4);
  for(let j=0;j<=n;j++){
    const x=w*(j/n-.5);
    p.box(x,-h-.477,.61,.047,.733,.052,hull,4);
    p.box(x,-h-.986,-.465,.099,.14,2.248,black,4);
    p.beam([x,-h-.983,.551],[x,-h-1.866,-1.496],.112,.106,grey);
    p.box(x,h+.045,-.133,.18,.077,.366,black,4);
  }
}

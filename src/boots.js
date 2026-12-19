// Walking kit at 1:1 scale. Each piece is rigid between two joints. The
// boot is measured up from its tread, the gaiter and pants up from a joint.
// Shape profiles and the fittings below are in millimetres.
function buildWalkingKit(){
  const cloth=47, hide=48, buckle=49;
  const night=[.009,.011,.012],sole=[.022,.021,.018],dust=[.128,.099,.063],
    leather=[.043,.034,.025],rub=[.084,.066,.043],cord=[.12,.102,.074],flax=[.241,.189,.113],
    fatigues=[.092,.094,.072],canvas=[.073,.077,.063],warp=[.147,.142,.104],
    strap=[.037,.04,.032],pad=[.053,.059,.062],lip=[.116,.123,.128],rivet=[.29,.28,.253],
    safety=[.423,.167,.042];
  const colour=(rgb,f)=>[rgb[0]*f,rgb[1]*f,rgb[2]*f];
  let g=new Geo();
  const M=(x,y,z,a,b,c)=>M4.trs(M4.create(),x,y,z,a,b,c,1,1,1);
  function slab(x,y,z,w,h,d,r,c,m=hide,pitch=0,yaw=0,roll=0){
    g.rbox(M(x,y,z,pitch,yaw,roll),w,h,d,r,c,0,m,1);
  }
  function tube(points,r,c,m=cloth,n=6){g.tube(points,points.map(()=>r),c,0,m,n);}
  // Height, transverse radius, longitudinal radius, centre along the foot,
  // colour and optional fold amplitude. Superellipses round out the toe box.
  function loft(rows,mat=cloth,power=1,seg=24){
    const start=g.n;
    const contours=rows.map(([y,w,d,cz,c,k=0])=>Array.from({length:seg},(_,j)=>{
      const a=j*TAU/seg, round=t=>Math.sign(t)*Math.abs(t)**power;
      const crease=Math.cos(a*5+.032*y)+.54*Math.sin(a*9-.015*y+.3);
      const radius=1+k*.018*crease;
      return [round(Math.cos(a))*w*radius,y+k*(1.2*crease+2.8*Math.sin(a*2+.052*y)),
        cz+round(Math.sin(a))*d*radius];
    }));
    for(let i=0;i<rows.length;i++)for(let j=0;j<seg;j++){
      const p=contours[i][j],n=contours[i][(j+1)%seg],u=contours[i][(seg+j-1)%seg];
      const t=contours[Math.min(i+1,rows.length-1)][j],v=contours[Math.max(i-1,0)][j];
      const x=t[0]-v[0],y=t[1]-v[1],z=t[2]-v[2],dx=n[0]-u[0],dy=n[1]-u[1],dz=n[2]-u[2];
      const normal=norm3([y*dz-z*dy,z*dx-x*dz,x*dy-y*dx]);
      const c=colour(rows[i][4],1+.055*Math.sin(i*17+j*77)+.037*Math.cos(p[2]*.075+p[0]*.093));
      g._vert(null,...p,...normal,c,0,mat);
      if(i>0){
        const a=start+(i-1)*seg+j,b=start+(i-1)*seg+(j+1)%seg;
        g.i.push(a,a+seg,b+seg,a,b+seg,b);
      }
    }
    for(const end of [0,rows.length-1]){
      const off=start+end*seg;
      for(let j=1;j<seg-1;j++)g.i.push(off,off+(end?j+1:j),off+(end?j:j+1));
    }
  }
  function finish(name,h){
    const m=g.build();
    m.scale(.001,h?1/h:.001,.001);
    if(h)m.translate(0,-.5,0);
    MESH[name]=m;
    g=new Geo();
  }
  function band(y,w,d,h,c){
    loft([[y-h,w-3,d-3,0,night],[y-h+2,w,d,0,c],[y+h-2,w,d,0,c],[y+h,w-3,d-3,0,strap]],cloth,.94);
  }
  // Vulcanised outsole, stepped midsole and a welt all the way around it.
  loft([[5,54,145,-66,sole],[9,60,150,-66,sole],[19,60,150,-66,night],
    [21,59,149,-66,dust],[25,59,149,-66,rub],[27,58,148,-66,sole],
    [32,58,148,-66,leather],[34,56,146,-66,rub]],hide,.68,30);
  loft([[28,55,146,-66,leather],[34,57,147,-66,rub],[43,57,145,-65,sole],
    [56,55,141,-64,leather],[66,53,133,-60,rub],[74,52,116,-46,rub],
    [79,51,94,-26,leather],[87,50,79,-13,leather],[101,49,66,-5,rub],
    [123,50,61,-3,leather],[153,52,60,-3,leather],[165,54,60,-3,rub],
    [173,54,59,-2,leather],[178,47,55,-2,night]],hide,.79,30);
  for(let i=0;i<12;i++){
    const z=-190+i*22.5;
    for(const s of [-1,1])slab(s*27,4,z,39,8,15,2,sole,hide,0,.27*s);
  }
  // Wrap the upper around a separate tongue and pad the ankle.
  band(154,55,64,11,strap);
  slab(0,102,-74,64,111,14,5,sole,hide,.48);
  slab(0,108,-83,47,100,8,3,strap,cloth,.48);
  const lace=(i,s)=>[s*(39-i*1.18),74+12*i,-112+13*i-.71*i*i];
  const eye=(i,s)=>[s*(31-.84*i),82+12*i,-118+13*i-.71*i*i];
  for(const s of [-1,1]){
    tube(Array.from({length:7},(_,i)=>lace(i,s)),6,rub,hide);
    tube([[s*45,72,-138],[s*36,76,-159],[s*16,77,-165],[0,77,-167]],1.1,cord);
    for(let i=0;i<6;i++){
      const a=eye(i,s),b=eye(i+1,-s);
      slab(...a,12,7,11,2.4,lip,buckle,.61);
      tube([a,[0,(a[1]+b[1])*.5+7+s*1.3,(a[2]+b[2])*.5-7],b],2.25,cord);
    }
    for(let i=0;i<7;i++){
      const y=71+i*12;
      tube([[s*48,y,-23],[s*50,y+6,-19]],.9,flax);
    }
    slab(s*51,87,12,7,47,43,3,leather,hide,-.52);
  }
  // Scuffed toe cap, rear pull loop and a high-visibility fabric label.
  for(let i=0;i<3;i++)tube([[-35,67-i*1.8,-172-i*4],[-4,72-i*1.7,-179-i*4],[32,67-i*1.8,-174-i*4]],1.1,rub,hide);
  tube([[-10,146,61],[-10,187,59],[10,187,59],[10,146,61]],4.1,strap);
  slab(0,160,-61,31,10,6,1.1,safety,cloth,.27);
  finish('nqBoot');

  // Wrinkles bunch up against the ankle above the boot, and along each
  // edge of the two tensioned knee straps. Their ridges catch the low sun.
  loft([[39,46,50,1,strap],[59,53,54,0,canvas],[76,63,62,1,fatigues,1.1],
    [88,67,65,2,warp,1.5],[95,65,62,2,canvas,1],[107,62,62,1,canvas,.8],
    [120,66,67,3,fatigues,1.3],[145,64,61,5,canvas,1.4],[167,67,65,7,fatigues,1.75],
    [198,66,69,9,fatigues,1.1],[230,66,75,8,canvas,1.5],[259,72,79,4,fatigues,1.45],
    [294,71,76,3,canvas,.9],[311,69,73,0,canvas,1],[327,73,74,1,warp,1],
    [346,68,71,0,strap],[371,66,72,0,strap],[395,74,75,1,canvas,1.25],
    [424,73,78,-1,fatigues],[461,64,59,0,strap],[470,47,43,0,canvas]]);
  band(351,75,80,16,strap);
  band(104,65,68,8,strap);
  for(const s of [-1,1]){
    tube([[s*62,116,-17],[s*65,193,-17],[s*69,267,-23],[s*69,338,-21]],2,warp);
    slab(s*72,350,2,9,27,41,3,night);
    slab(s*77,350,2,4,17,32,1.8,lip,buckle);
  }
  // The shell overlaps both the shin and thigh during knee flexion.
  slab(0,415,-64,140,158,49,22,strap,hide,-.03);
  slab(0,416,-83,126,137,51,23,pad,hide,-.05);
  slab(0,419,-101,94,108,28,13,pad,hide,-.04);
  for(const s of [-1,1]) {
    for(let i=0;i<4;i++)slab(s*24,382+24*i,-115,43,5,4,1.8,sole,hide,0,.06*s,s*.165);
    for(const y of [371,462])slab(s*55,y,-96,9,9,6,2.8,rivet,buckle);
    tube([[s*49,469,-83],[s*61,455,-87],[s*61,393,-88],[s*48,366,-84]],2.1,lip,hide);
  }
  finish('nqShin',432);

  loft([[-42,52,53,0,strap],[-16,72,71,0,canvas],[15,77,74,0,fatigues,1],
    [44,80,82,0,canvas,1.4],[57,83,84,0,warp,1.4],[68,75,79,0,strap,1],
    [88,78,82,0,strap],[112,86,88,1,canvas,1.2],[124,86,87,0,fatigues,1.5],
    [146,84,86,0,canvas,1.7],[181,88,89,1,fatigues,1.6],[209,87,94,2,canvas,1.2],
    [246,92,95,4,fatigues,1.3],[282,96,98,5,fatigues,1],[339,100,103,6,canvas,.8],
    [387,103,110,5,canvas],[434,107,110,4,strap],[466,91,96,5,strap]]);
  band(82,83,88,17,strap);band(285,101,104,19,strap);
  for(const s of [-1,1]){
    tube([[s*61,47,-52],[s*65,120,-59],[s*66,164,-60],[s*70,220,-63],[s*80,317,-61],[s*86,377,-60]],1.7,warp);
    for(let i=0;i<12;i++){
      const y=117+i*12,x=s*(64+i*.78);
      tube([[x,y,-61],[x+s*.34,y+5,-61]],.65,cord);
    }
  }
  // A folded double-gusset utility pocket with a flap, stitched webbing
  // and a dull snap. Mount the pouch just above the straps.
  slab(0,352,-90,131,110,38,11,strap,cloth,-.03);
  slab(0,350,-107,123,108,29,8,canvas,cloth,-.03);
  slab(0,384,-119,128,44,18,6,fatigues,cloth,-.09);
  for(const s of [-1,1]){
    slab(36*s,357,-124,19,58,9,3,strap,cloth,.12);
    slab(36*s,343,-130,20,19,8,3,pad,buckle);
    slab(36*s,346,-134,14,7,3,1,rivet,buckle);
  }
  slab(0,312,-124,48,9,4,1.1,cord,cloth);
  finish('nqThigh',438);

  // Padded waist and load-bearing vest. The webbing runs over the belt so
  // neither thigh terminates in an exposed end when the camera pitches down.
  loft([[-112,135,94,4,canvas],[-86,172,117,5,fatigues,.74],[-31,193,125,6,fatigues,.83],
    [11,198,129,3,canvas,1],[39,194,124,0,strap],[81,181,117,0,canvas],[96,179,116,0,strap],
    [122,171,101,0,night],[160,167,101,-3,canvas,1.2],[214,161,105,-5,fatigues,1.2],
    [263,168,111,-7,strap,.85],[326,176,119,-8,strap],[431,196,122,-9,strap],
    [503,201,117,-6,strap],[538,162,98,-2,night]],cloth,.88,36);
  band(74,198,132,28,strap);
  slab(0,77,-131,102,54,22,6,night);
  slab(0,77,-142,85,44,14,5,lip,buckle);
  slab(0,77,-149,73,32,5,2,pad,buckle);
  slab(0,77,-152,9,23,4,1,night);
  for(const side of [-1,1]){
    slab(side*77,72,-128,28,72,17,4,canvas,cloth,0,-side*.25);
    slab(side*154,85,-111,77,128,84,13,strap,cloth,0,-side*.49);
    slab(side*169,114,-132,78,43,62,9,canvas,cloth,0,-side*.5);
    slab(side*175,99,-153,22,64,14,4,strap,cloth,0,-side*.5);
    slab(side*181,89,-157,16,17,12,3,rivet,buckle,0,-side*.5);
    tube([[side*112,132,-91],[side*128,197,-86],[side*148,263,-78],[side*121,337,-104]],10,strap);
    // Doubled shoulder webbing and the upper buckles.
    slab(side*135,415,-114,65,206,51,14,canvas,cloth,.018,-side*.265,side*.12);
    slab(side*131,435,-143,47,171,16,5,strap,cloth,.043,-side*.265,side*.12);
    slab(side*132,459,-148,54,58,26,6,night,hide,.06,-side*.265,side*.12);
    for(const y of [443,474])slab(side*134,y,-163,48,10,12,3,lip,buckle,.03,-side*.265,side*.12);
  }
  slab(0,379,-116,263,242,64,29,night,hide);
  slab(0,382,-137,248,215,47,18,canvas,cloth);
  for(let j=0;j<5;j++){
    const y=312+j*36;
    slab(0,y,-161,229,21,10,3,strap,cloth);
    for(let i=-3;i<=3;i++)slab(i*32,y,-166,4,22,3,.95,canvas,cloth);
  }
  // Dull ceramic plate with fasteners and a recessed rubber pull tab.
  slab(0,421,-168,149,71,16,6,pad,hide);
  slab(0,421,-176,118,44,6,2,night,hide);
  for(const s of [-1,1])for(const y of [397,445])slab(64*s,y,-178,7,7,4,2,rivet,buckle);
  slab(0,420,-181,74,23,7,3,strap,cloth);
  for(let i=-1;i<=1;i++)slab(i*14,420,-185,6,16,3,1,safety,hide,0,0,-.27);
  finish('nqHarness');
}
buildWalkingKit();

// Finish the original wrecks in model space before the city's per-car
// rotation and tint. Body, glass and hardware stay in the same culled draw.
function dressWreck(shell,kind){
  const van=kind==='van',parts=new Geo(),H=Math.PI/2,L=CAR_LAYOUT[kind];
  const tyre=[.021,.022,.024],rubber=[.011,.014,.016],trim=[.056,.066,.068];
  const alloy=[.356,.354,.322],steel=[.19,.188,.164],glass=[.341,.509,.545];
  const red=[.618,.029,.017],amber=[.851,.287,.035],white=[.821,.84,.771];
  const m=M4.create();
  function box(x,y,z,w,h,d,c,mat=4,angle=0,roll=0,r=0,power=0){
    if(r)parts.rbox(M4.trs(m,x,y,z,0,angle,roll,1,1,1),w,h,d,r,c,power,mat,1);
    else parts.box(M4.trs(m,x,y,z,0,angle,roll,w,h,d),c,power,mat);
  }
  function disc(x,y,z,r,thick,c,mat=4,n=20,forward=false){
    parts.cyl(M4.trs(m,x,y,z,forward?0:H,0,forward?H:0,2*r,thick,2*r),c,0,mat,n);
  }
  function hoop(x,y,z,r,width,c,mat=4){
    const at=parts.i.length;
    parts.ring(M4.trs(m,x,y,z,H,0,0,1,1,1),c,0,mat,r,width,22,5);
    parts._fixWinding(at);
  }
  // Reclassify paint and glass together. A pixel-accurate window mask
  // avoids the broken sawtooth line of a per-triangle colour boundary.
  // Identify cabin glass by its authored material and tint. Testing vertex
  // height would split triangles and interpolate unrelated material IDs.
  const {nqm:Q,color:C}=shell.attributes;
  for(let i=0;i<Q.count;i++){
    const id=Q.getY(i);
    if(id===25 || (id===10 && Math.abs(C.getX(i)-.24)<.001)){
      Q.setY(i,van?25.22:25);C.setXYZ(i,1,1,1);
    }
  }
  for(const s of [-1,1]){
    // Recessed hub, rolled lip, retaining nuts, rubber sidewall and slots.
    for(const x of L.wx){
      const y=L.wy,z=(van?.971:.907)*s,r=L.wr;
      disc(x,y,z-.015*s,.283,.061,tyre,15,27);
      hoop(x,y,z,r*.726,.013,trim,15);
      disc(x,y,z+.014*s,.222,.028,rubber,15,24);
      hoop(x,y,z+.034*s,.211,.017,alloy);
      disc(x,y,z+.03*s,.174,.029,steel);
      disc(x,y,z+.052*s,.085,.034,trim,4,14);
      for(let i=0;i<12;i++){
        const a=i*TAU/12,b=a+.084;
        disc(x+.142*Math.cos(a),y+.142*Math.sin(a),z+.045*s,.024,.009,rubber,15,7);
        if(i%2===0)disc(x+.067*Math.cos(b),y+.067*Math.sin(b),z+.073*s,.011,.016,alloy,4,6);
      }
    }
    if(van){
      // Tailboard locks, reflector bar, split mirrors and high markers.
      box(.537,.868,s*1.023,3.876,.111,.037,trim,15);
      box(.642,.92,s*1.044,3.682,.014,.014,alloy);
      for(let i=0;i<15;i++)box(-.996+i*.237,.86,s*1.044,.194,.037,.014,i%2?amber:white,10);
      box(-.819,1.223,s*1.014,.212,.077,.048,trim,15,0,0,.022);
      box(-.813,1.232,s*1.041,.157,.026,.017,steel);
      box(-1.589,1.464,s*1.017,.076,.051,.277,trim,15);
      box(-1.573,1.539,s*1.157,.103,.321,.146,trim,15,s*.16,0,.039);
      box(-1.508,1.547,s*1.157,.013,.256,.126,glass,10,s*.16);
      box(-2.55,.867,s*.702,.211,.187,.428,rubber,15,s*.354,0,.046);
      box(-2.643,.873,s*.664,.052,.136,.272,glass,10,s*.354,0,.024);
      box(-2.58,.856,s*.841,.054,.102,.058,amber,10,s*.354);
      for(let i=-2;i<=2;i++)box(-2.674+i*.014,.879,s*(.669+.034*i),.019,.116,.009,alloy,4,s*.354);
      for(const x of [-.269,1.381,2.294]){
        box(x,2.512,.946*s,.196,.082,.063,trim,15,0,0,.016);
        box(x,2.51,.979*s,.156,.051,.017,amber,10);
      }
      for(const h of [1.116,1.654,2.285])box(2.633,h,s*.784,.074,.098,.218,steel);
      box(2.653,1.178,.949*s,.131,.543,.146,trim,15,0,0,.034);
      for(let i=0;i<3;i++)box(2.726,1.019+.157*i,.949*s,.037,.137,.104,[red,white,amber][i],10);
      parts.tube([[2.58,1.39,.192*s],[2.681,1.411,.192*s],[2.682,1.73,.192*s],[2.566,1.76,.192*s]],[.018,.018,.018,.018],steel,0,4);
    }else{
      box(.048,.747,.892*s,1.968,.028,.024,alloy);
      box(.038,.423,.891*s,1.909,.059,.026,trim,15);
      for(const x of [-.155,.764]){
        box(x,.866,.873*s,.184,.067,.087,rubber,15,0,0,.021);
        box(x,.878,.921*s,.139,.022,.031,alloy);
      }
      box(-.628,1.082,.839*s,.061,.061,.221,trim,15);
      box(-.631,1.121,.965*s,.117,.13,.197,steel,4,s*.16,0,.041);
      box(-.567,1.121,.966*s,.012,.088,.164,glass,10,s*.16);
      box(-2.246,.712,.629*s,.094,.199,.459,trim,15,0,0,.027);
      for(let i=0;i<2;i++){
        const u=(.519+.186*i)*s;
        disc(-2.299,.723,u,.086,.04,alloy,4,18,true);
        disc(-2.323,.723,u,.066,.028,i?glass:white,10,16,true);
        for(let j=-2;j<=2;j++)box(-2.34,.723,u+j*.021,.009,.083,.005,steel);
      }
      box(-2.292,.553,.734*s,.083,.06,.161,amber,10);
      box(2.248,.683,.613*s,.091,.196,.424,trim,15,0,0,.028);
      for(let i=0;i<6;i++)box(2.303,.683,(.445+.063*i)*s,.038,.143,.056,i<2?white:i>4?amber:red,10);
      box(.064,1.486,.574*s,.782,.027,.043,steel);
    }
  }
  const front=van?-2.704:-2.299,high=van?.832:.692;
  box(front+.054,high,0,.129,van?.326:.223,.91,rubber,15,0,0,.026);
  for(let i=-2;i<=2;i++)box(front-.017,high+i*(van?.056:.037),0,.029,.009,.88,steel);
  disc(front-.046,high,0,.054,.016,alloy,4,12,true);
  for(const end of [-1,1]){
    const x=end<0?van?-2.704:-2.363:van?2.709:2.331;
    const y=van?.527:.419;
    box(x,y,0,.047,.153,.453,trim,15);
    box(x+end*.026,y,0,.015,.122,.393,white,15);
    const text=van?'A3-781':'07-216';
    for(let i=0;i<text.length;i++)for(const segment of SEG_MAP[text[i]]){
      const [a,b,u,v]=SEG_LINES[segment];
      const dz=-end*(u-a)*.034,dy=-(v-b)*.035;
      const z=-end*((i-2.5)*.052+(a+u-1)*.017);
      const y0=y+(2-b-v)*.0175;
      parts.box(M4.trs(m,x+end*.036,y0,z,Math.atan2(dz,dy),0,0,.006,Math.hypot(dy,dz)+.003,.006),rubber,0,15);
    }
  }
  if(van){
    box(-.56,2.788,0,.254,.09,1.456,trim,15,0,0,.018);
    box(2.651,1.462,0,.047,1.47,.022,trim,15);
    for(let i=0;i<11;i++)box(2.683,.753,(i-5)*.142,.057,.124,.081,i%2?amber:steel,10);
  }
  return mergeGeometries([shell,parts.build()]);
}

// Shader coordinates use the post-import shell frame. Positive Z is aft.
// Masks are local so the same van reads consistently in all three passes.
function wreckFinish(van,wet){
  const {base,metal,rough,envK,bump,rimK}=NQP;
  const p=attribute('position','vec3'),x=p.z,y=p.y,w=abs(p.x),door=vec2(x,y);
  const belt=select(van,float(1.339),float(1.039));
  const top=select(van,float(2.216),float(1.418));
  const lead=select(van,float(-2.287),float(-1.363));
  const rear=select(van,float(-.788),float(1.656));
  const gap=min(min(y.sub(belt),top.sub(y)),min(x.sub(lead),rear.sub(x)));
  const pane=smoothstep(.012,.032,gap);
  const quarter=select(van,abs(x.add(1.674)),min(abs(x.add(.932)),abs(x.sub(1.401))));
  const post=smoothstep(.031,.043,quarter).mul(select(van,float(1),smoothstep(.031,.044,abs(x.sub(.121)))));
  const frame=smoothstep(-.019,.003,gap);
  const glass=pane.mul(mix(1,post,smoothstep(.681,.82,w))).toVar();
  const soot=vn(door.mul(vec2(13.442,1.73))).mul(.6).add(vn(door.mul(53.62)).mul(.4));
  const grime=smoothstep(.6,.33,y.add(soot.mul(.12)));
  const dry=vn(vec2(x.add(p.x.mul(.81)),y).mul(vec2(46,7)));
  const dirty=smoothstep(.28,.8,soot).mul(.267).add(grime.mul(.481));
  base.mulAssign(dirty.oneMinus());
  If(van,()=>{
    const side=smoothstep(.78,.923,w);
    const livery=smoothstep(.117,.107,abs(y.sub(1.091))).mul(side);
    const sign=smoothstep(.69,.74,x).mul(smoothstep(2.48,2.443,x)).mul(side);
    const band=max(smoothstep(.012,.008,abs(y.sub(1.259))),livery).mul(stepT(-2.34,x));
    base.assign(mix(base,vec3(.462,.027,.017).mul(dirty.oneMinus()),band));
    const cabinet=smoothstep(.012,.005,abs(max(abs(x.sub(1.177)).sub(1.143),abs(y.sub(1.767)).sub(.471))));
    const rail=smoothstep(.028,.016,abs(y.sub(2.411))).mul(sign);
    base.assign(mix(base,vec3(.076,.089,.096),max(rail,cabinet.mul(side))));
    const d=door.sub(vec2(.903,1.836));
    const arm=angle=>{
      const c=Math.cos(angle),s=Math.sin(angle);
      return max(abs(d.x.mul(c).add(d.y.mul(s))).sub(.086),abs(d.x.mul(s).sub(d.y.mul(c))).sub(.317));
    };
    const star=smoothstep(.005,-.003,min(arm(0),min(arm(1.0472),arm(-1.0472)))).mul(side);
    const staff=smoothstep(.014,.009,abs(d.x)).mul(smoothstep(.206,.195,abs(d.y)));
    base.assign(mix(base,mix(vec3(.009,.127,.158),vec3(.686,.68,.651),staff),star.mul(soot.mul(.18).add(.82))));
    rough.assign(max(rough,.411));
  });
  const edge=select(van,min(abs(x.add(.693)),abs(x.add(1.238))),min(abs(x.sub(.133)),abs(x.sub(.89))));
  const seam=smoothstep(.008,.003,edge).mul(smoothstep(.65,.89,w)).mul(smoothstep(.372,.511,y))
    .mul(smoothstep(belt,belt.add(.021),y).oneMinus());
  base.mulAssign(seam.mul(-.731).add(1));
  const dust=soot.mul(.041).add(.782);
  base.assign(mix(base,vec3(.015,.016,.017),frame));
  base.assign(mix(base,vec3(.028,.044,.054).mul(dust),glass));
  bump.addAssign(dry.mul(.00039).sub(seam.mul(.0021)).sub(frame.mul(.003)));
  rough.assign(mix(rough.add(dry.mul(.071)),soot.mul(.13).add(.153),glass));
  metal.assign(mix(metal,float(.04),glass));
  envK.mulAssign(glass.mul(1.369).add(wet.mul(.45)).add(1.078));
  rimK.assign(mix(rimK,float(.18),glass));
}

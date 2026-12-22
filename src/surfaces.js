// The same scalar fields drive finish, water level and micro relief. Two
// different periods and a rotated sample prevent a repeating stain lattice.
// They live in the alpha channels of the existing texture array.
function wearSample(uv,layer){
  return TEXN.texA.sample(uv).depth(int(layer)).a;
}
// RG and BA contain signed centred differences from the last normal
// slice. Convert to a height gradient in world metres before rotating.
function wearSlope(uv,layer,frequency,width){
  const pair=TEXN.texN.sample(uv).depth(int(NQN.uTexOn.mul(8)));
  return decodeWearSlope(pair,layer,frequency,width);
}
function decodeWearSlope(pair,layer,frequency,width){
  const gain=float(THREE.TSL.textureSize(TEXN.texN).x).mul(.5);
  return (layer?pair.ba:pair.rg).sub(128/255).mul(gain).mul(frequency)
    .mul(smoothstep(.029,.139,width).oneMinus());
}
function streetRain(p,time,water,coat,exposed){
  const ax=dFdx(p).toVar(),ay=dFdy(p).toVar();
  const amount=exposed.mul(NQN.uRain).mul(water.mul(.86).add(coat.mul(.14))).toVar();
  If(amount.greaterThan(.033).and(length(cameraPosition.sub(positionWorld)).lessThan(17)),()=>{
    const a=streetDrop(p.mul(1.93),time,ax.mul(1.93),ay.mul(1.93));
    const b=streetDrop(p.mul(2.61).add(7.12),time.mul(1.293),ax.mul(2.61),ay.mul(2.61));
    const pattern=a.add(b.mul(.787)).mul(amount).toVar();
    NQP.filmSlope.addAssign(vec2(dot(pattern.xy,ax),dot(pattern.xy,ay)));
    NQP.emis.addAssign(NQN.uUpCol.mul(.27).add(vec3(.107,.156,.19)).mul(pattern.z));
  });
}
// Reflected light and colour from the two canopy diffusers. As well
// as the reflected shelter itself the wet blocks carry a wider, broken
// lobe. An overhead strip subtends a much larger angle than a point.
function canopyLight(tot,W,N,R,water,weight){
  const p=W.xz,area=max(abs(p.x),abs(abs(p.y).sub(12.5)));
  If(area.lessThan(12).and(weight.greaterThan(.002)),()=>{
    const south=smoothstep(-2,2,p.y),z=south.mul(2).sub(1).mul(13.47);
    const amber=mix(vec3(.393,.748,1),vec3(1,.426,.124),south);
    const blue=vec3(.415,.784,1);
    const rough=mix(.425,.17,water);
    const tube=(x,col)=>{
      const e=vec3(x,2.74,z).sub(W);
      const k=nqStrip(e,float(1.415),N,R,rough).toVar();
      const edge=float(1).div(dot(e,e).mul(.019).add(1));
      return col.mul(k.y.mul(.61).add(k.x.mul(.029))).mul(edge);
    };
    const pool=tube(-3.4,amber).add(tube(3.4,blue));
    const neon=min(1.44,NQN.uNeon.mul(4.42));
    tot.addAssign(pool.mul(smoothstep(8,12,area).oneMinus()).mul(weight)
      .mul(neon).mul(smoothstep(.09,.8,NQP.occ)));
  });
}
function streetMaterial(mat,W,N,foot,exposed,time,layer,strength,snowWear) {
  // These tests are also needed if the optional texture pack is absent.
  const paving=mat.lessThan(2.5).toVar(),yard=mat.greaterThan(3.18).toVar();
  const haul=mat.greaterThan(3.03).and(mat.lessThan(3.1));
  const {base,emis,occ,rough,bump,envK,wetRefl}=NQP;
  const p=W.xz,up=smoothstep(.45,.91,N.y),close=foot.x.mul(up).toVar(),wall=foot.y.mul(up).toVar();
  const q=vec2(p.x.mul(.8).sub(p.y.mul(.6)),p.y.mul(.8).add(p.x.mul(.6))).toVar();
  const pixel=fwidth(p).toVar(),width=max(pixel.x,pixel.y).toVar();
  const small=vnSlope(p.mul(29)).toVar(),broad=vnSlope(p.mul(2.44)).toVar();
  const grain=small.x,erosion=broad.x;
  // Differentiate in metres. Redraw the same microfacet as the eye
  // crosses a pixel boundary, retaining the colour detail at the horizon.
  const resolved=smoothstep(.008,.058,width).oneMinus().toVar();
  const slope=small.yz.mul(resolved).mul(29*.00194).add(broad.yz.mul(2.44*.0031)).toVar();
  const dirt=float(.5).toVar(),breaks=float(0).toVar(),pool=vn(p.mul(.321)).toVar();
  const slow=vn(p.mul(.093)).toVar();
  If(NQN.uTexOn.greaterThan(.5),()=>{
    dirt.assign(wearSample(p.mul(.161),0));
    const scar=wearSample(q.mul(.102),1);
    const damage=smoothstep(.14,.81,slow.add(erosion.mul(.22)));
    const depth=damage.mul(select(paving,float(.63),float(1.2))).toVar();
    breaks.assign(scar.mul(depth));
    slope.addAssign(wearSlope(p.mul(.161),0,.161,width).mul(.0036));
    const cut=wearSlope(q.mul(.102),1,.102,width).mul(depth).toVar();
    slope.subAssign(vec2(dot(cut,vec2(.8,.6)),dot(cut,vec2(-.6,.8))).mul(.0072).mul(select(yard,.649,1)));
    pool.assign(wearSample(p.mul(.0921),3).mul(.61).add(wearSample(q.mul(.043),3).mul(.39)));
  });
  const radius=length(p).toVar(),axis=min(abs(p.x),abs(p.y)).toVar();
  const track=abs(axis.sub(2.55)).toVar();
  const tread=smoothstep(.079,.287,abs(track.sub(.83)).add(grain.mul(.051))).oneMinus()
    .mul(smoothstep(15,19,radius)).mul(smoothstep(.21,.67,slow)).mul(select(paving,float(.43),float(.83))).toVar();
  If(haul,()=>{
    // Paired truck tracks with a sweeping turn into the north gate.
    const across=abs(p.y.sub(116)),along=abs(p.x.sub(206));
    const turn=length(p.sub(vec2(197,107))).sub(10.54);
    const radius=select(p.x.greaterThan(197).and(p.y.greaterThan(107))
      .and(p.y.lessThan(120)).and(p.x.lessThan(211)),turn,
      min(across,along).sub(2.36));
    const stripe=abs(abs(radius.add(slow.sub(.5).mul(.29))).sub(.948));
    const tyre=smoothstep(.084,.299,stripe.add(grain.mul(.036))).oneMinus();
    tread.assign(tyre.mul(.67).mul(erosion.mul(.58).add(.497)));
  });
  const sand=clampT(dirt.mul(.46).add(grain.mul(.24)).add(erosion.mul(.3)),0,1).toVar();
  const silt=clampT(close.mul(.65).add(wall.mul(.36)).add(smoothstep(.59,.81,dirt).mul(.53)),0,1)
    .mul(sand.mul(.96).add(.33)).mul(up).toVar();
  // Depressions meet a shared water table. The narrow transition at the
  // shoreline gives the wet aggregate a different response to standing water.
  const depth=pool.mul(.72).add(slow.mul(.12)).add(erosion.mul(.105)).add(grain.mul(.055))
    .add(close.mul(.081)).add(tread.mul(.067)).add(occ.oneMinus().mul(.061)).sub(wall.mul(.09)).toVar();
  // Wind blows water past the drip line. Two darker wheel paths carry
  // moisture further under the viaduct without receiving fresh rain rings.
  const wet=float(exposed).toVar(),fall=float(exposed).toVar();
  const spill=float(0).toVar();
  // High-resolution drip line for the four shelter footprints. Let
  // the gutter run beneath the roof and through the broken panel at A3.
  // The half-metre roof grid otherwise cuts a dry rectangle in a puddle.
  const local=abs(p).sub(vec2(3.4,12.5)).toVar();
  If(paving.and(abs(local.x).lessThan(2.86)).and(abs(local.y).lessThan(2.51)),()=>{
    const roof=max(abs(local.x).sub(1.54),abs(local.y).sub(1.024));
    const hole=stepT(p.x,0).mul(stepT(0,p.y)).mul(smoothstep(.31,.615,abs(p.x.add(3.74))).oneMinus());
    const gap=roof.add(sand.sub(.5).mul(.398)).add(slow.mul(.111));
    const struck=max(smoothstep(-.065,.218,gap),hole);
    const carried=max(smoothstep(-.715,.453,gap),hole);
    const path=local.x.add(.941).add(erosion.sub(.5).mul(.237)).add(local.y.mul(.013));
    const fan=length(vec2(path,local.y.sub(.81).mul(.621)));
    const tongue=smoothstep(.06,.446,fan.add(sand.sub(.5).mul(.167))).oneMinus();
    const k=min(NQN.uWet,1);
    spill.assign(tongue.mul(k));
    wet.assign(max(carried.mul(.675).add(.325),tongue).mul(k));
    fall.assign(struck.mul(k));
    depth.addAssign(spill.mul(.248));
  });
  const edge=abs(p.y.sub(80));
  If(W.y.lessThan(.23).and(edge.lessThan(8)).and(abs(p.x).lessThan(68)),()=>{
    const road=abs(p.x.add(slow.sub(.51).mul(.46)));
    const rubber=smoothstep(.086,.296,abs(road.sub(.912)).add(grain.mul(.072))).oneMinus();
    const carried=pool.mul(.337).add(erosion.mul(.239)).add(rubber.mul(.468));
    const driven=smoothstep(3.97,7.45,edge.add(sand).sub(.371));
    const throat=smoothstep(4.39,5.97,road).oneMinus();
    wet.assign(max(wet,min(NQN.uWet,1).mul(mix(carried.mul(throat),1,driven))));
    base.mulAssign(rubber.mul(-.208).add(1));
    tread.assign(max(tread,rubber.mul(.61)));
  });
  const level=depth.add(wet.mul(.226)).toVar();
  snowWear.assign(tread.mul(.93).add(smoothstep(.57,.741,level).mul(.286)).add(breaks.mul(.28)));
  const film=smoothstep(.45,.693,level).mul(wet).mul(up).toVar();
  const water=smoothstep(.638,.727,level).mul(wet).mul(up).toVar();
  const mark=float(0).toVar(),chevron=float(0).toVar(),deposit=float(0).toVar(),rubber=float(0).toVar();
  const chips=smoothstep(.34,.557,sand.add(film.mul(.042))).mul(breaks.oneMinus()).toVar();
  If(paving,()=>{
    // The stock interlocking blocks already have their own mortar and bevels.
    // Keep only the circular drainage slot and worn traffic paint above them.
    If(NQN.uTexOn.greaterThanEqual(2).and(max(abs(p.x),abs(p.y)).lessThan(32)),()=>{
      // World-registered marks stranded vehicles and the shelter leave on
      // the stone. Choose the mip from world footprint before the tile cut.
      const tile=stepT(vec2(0),p).toVar(),section=dot(tile,vec2(1,2)).toVar();
      const uv=p.mul(31/1024).add(.984375).sub(tile.mul(.96875)).toVar();
      const lod=clampT(THREE.TSL.log2(max(.1,width.mul(select(NQN.uWindowTile.equal(128),15.5,31)))),0,4).toVar();
      const sample=i=>TEXN.texA.sample(uv).depth(int(i)).level(lod).a;
      const sandBed=sample(section.add(7)),tyre=sample(section.add(11).add(stepT(.5,section)));
      deposit.assign(clampT(sandBed.mul(.96).mul(grain.mul(.71).add(.761)),0,1));
      rubber.assign(clampT(tyre.mul(grain.mul(.83).add(.777)),0,1));
      const profile=sandBed.mul(.96*.71*.0027).sub(tyre.mul(.83*.0007));
      slope.addAssign(small.yz.mul(29).mul(profile).mul(resolved));
      water.mulAssign(deposit.mul(-.36).add(1));
    });
    const ring=smoothstep(.038,.061,abs(abs(radius.sub(16)).sub(.18))).oneMinus();
    const stripe=smoothstep(.061,.081,abs(axis.sub(3.1))).oneMinus()
      .mul(smoothstep(16.3,16.45,radius)).mul(smoothstep(38,40,radius).oneMinus());
    mark.assign(max(ring,stripe).mul(chips));
    // The stripe follows the interlocking stone even at a grazing angle.
    // Use the screen footprint along the diagonal, clipped to three rows.
    const route=max(abs(p.x),abs(p.y)).sub(17.756).sub(axis.mul(.542));
    const row=clampT(floor(route.div(.26).add(.5)),0,2);
    const aa=clampT(width.mul(.63),.003,.172);
    const edge=abs(route.sub(row.mul(.26))).add(sand.sub(.5).mul(.026));
    const paint=smoothstep(float(.052).sub(aa),aa.add(.052),edge).oneMinus()
      .mul(smoothstep(float(.485).sub(aa),aa.add(.485),axis).oneMinus())
      .mul(min(1,float(.052).div(aa))).mul(smoothstep(.89,1,up));
    const fleck=vn(p.mul(125)).sub(.5).mul(smoothstep(.004,.02,width).oneMinus());
    const wear=clampT(chips.mul(.599).add(.39).sub(deposit.mul(.28)).add(fleck.mul(.569)),0,.942);
    chevron.assign(paint.mul(wear));
    const slot=smoothstep(.011,.027,abs(radius.sub(15.69))).oneMinus().mul(smoothstep(.022,.09,width).oneMinus());
    const bounce=exp(abs(radius.sub(16)).mul(-1.72)).mul(erosion.mul(.49).add(.35));
    const core=exp(max(radius.sub(4),0).mul(-.63));
    emis.addAssign(vec3(.29,.114,.027).mul(bounce).add(vec3(.018,.254,.352).mul(core)).mul(NQN.uNeon));
    emis.addAssign(vec3(.81,.41,.115).mul(mark).mul(NQN.uGrid).mul(.28));
    base.mulAssign(vec3(1.915,1.936,1.685).mul(slot.mul(-.69).add(1)));
    base.assign(mix(base,vec3(.689,.412,.103),mark));
    const enamel=mix(vec3(.665,.681,.63),vec3(.812,.477,.094),stepT(.5,row));
    base.assign(mix(base,enamel,chevron));
    emis.addAssign(enamel.mul(chevron).mul(min(.081,NQN.uNeon.mul(.258))).mul(erosion.mul(.463).add(.712)));
    mark.assign(max(mark,chevron.mul(.51)));
    breaks.addAssign(slot.mul(.87));
    // The slot is an annulus. Its sides slope in opposite directions.
    const t=clampT(abs(radius.sub(15.69)).sub(.011).div(.016),0,1).toVar();
    const depth=t.mul(t.oneMinus()).mul(6*.87*.0072/.016).mul(sign(radius.sub(15.69)))
      .mul(smoothstep(.022,.09,width).oneMinus());
    slope.addAssign(p.mul(depth.div(max(.1,radius))));
  }).ElseIf(yard,()=>{
    // The expansion gaps under the stencil are continuous with bare
    // concrete. Trace the narrow saw cut and the wider crumbled lip.
    const grid=p.add(vec2(.15,.712)).div(vec2(4.8,4.21)).toVar();
    const gap=abs(fract(grid).sub(.5)).mul(vec2(4.8,4.21));
    const aa=clampT(width.mul(.72),.002,.148).toVar();
    const d=min(gap.x,gap.y).add(grain.sub(.5).mul(.026));
    const joint=smoothstep(0,aa.add(.017),d).oneMinus().mul(min(1,float(.026).div(aa)));
    const lip=smoothstep(.012,aa.add(.081),d.add(erosion.sub(.5).mul(.082))).oneMinus();
    const slab=vn(floor(grid.add(.5)).mul(.752));
    const tone=slab.mul(.255).add(.87).mul(lip.mul(-.197).add(1));
    const pigment=stepT(3.32,mat).mul(chips).mul(.759);
    mark.assign(pigment);
    const chalk=stepT(.928,base.r).oneMinus();
    const paint=mix(vec3(.73,.376,.038),vec3(.581,.546,.453),chalk);
    base.assign(mix(vec3(.124,.118,.109),paint,pigment).mul(tone));
    breaks.assign(min(1,breaks.mul(.649).add(joint.mul(.889))));
    // Differentiate the expansion joint on its nearest side.
    const across=select(gap.x.lessThan(gap.y),vec2(1,0),vec2(0,1)).mul(sign(fract(grid).sub(.5)));
    const t=clampT(d.div(aa.add(.017)),0,1).toVar();
    const depth=t.mul(t.oneMinus()).mul(6*.889*.0072).div(aa.add(.017)).mul(min(1,float(.026).div(aa)));
    slope.addAssign(across.add(small.yz.mul(29*.026).mul(resolved)).mul(depth));
    const seam=joint.mul(.21).add(lip.mul(.104));
    snowWear.addAssign(seam);water.assign(max(water,seam.mul(wet)));
  }).Else(()=>{
    // Worn lane dashes, narrow edge lines and wheel polish. Each major
    // street runs along a different axis. Leave intersections clear.
    const x=abs(p.x),z=p.y,along=max(x,abs(z)),cross=min(abs(z.sub(116)),abs(z.sub(142))).toVar();
    const approach=abs(z.sub(80)).toVar();
    // Analytic paint coverage in metres. Project the pixel footprint onto
    // each stripe's narrow axis so foreshortening softens the distant edges
    // without widening the stripe or smearing asphalt under it.
    const aa=max(pixel.mul(.54),vec2(.0038)).toVar();
    const band=(distance,half,spread)=>smoothstep(float(half).sub(spread),float(half).add(spread),abs(distance)).oneMinus()
      .mul(min(1,float(half).div(spread)));
    const dash=(v,period)=>abs(fract(v.div(period).add(.5)).sub(.5)).mul(period);
    const clear=smoothstep(5.08,5.55,cross).mul(smoothstep(7.18,7.3,approach));
    const active=smoothstep(41,43,along).mul(smoothstep(141,158,z).oneMinus()).mul(clear);
    const lateral=select(x.lessThan(abs(z)),aa.x,aa.y);
    const mid=band(axis,.083,lateral).mul(stepT(.475,fract(along.div(6))));
    const edge=band(axis.sub(5.53),.062,lateral);
    const yellow=mid.mul(active).toVar(),pale=edge.mul(.71).mul(active).toVar();
    If(cross.lessThan(5).and(x.lessThan(59)),()=>{
      // Two-way cross streets and both sets of pedestrian crossings.
      const across=band(cross.sub(4.22),.537,aa.y).mul(band(x,4.95,aa.x)).mul(band(dash(p.x,1.13),.307,aa.x));
      const zebra=band(x.sub(7.26),1.15,aa.x).mul(band(cross,2.305,aa.y)).mul(band(dash(cross,.663),.163,aa.y));
      const rural=band(x.sub(32.6),23.56,aa.x).toVar();
      const split=band(cross,.055,aa.y).mul(band(dash(x.sub(10),3.6),.836,aa.x)).mul(rural);
      const tyre=band(cross.sub(.781),.141,aa.y).mul(rural).mul(slow.mul(.63).add(.21));
      base.mulAssign(tyre.mul(-.29).add(1));
      snowWear.addAssign(tyre.mul(.67));
      pale.assign(max(across,max(zebra,split)));
    });
    If(approach.lessThan(7.14).and(x.lessThan(68)),()=>{
      If(W.y.greaterThan(7.5),()=>{
        yellow.assign(band(approach.sub(.1),.054,aa.y));
        pale.assign(max(band(approach.sub(6.08),.057,aa.y),
          band(approach.sub(3.09),.057,aa.y).mul(band(dash(x,8),1.7,aa.x))));
      }).ElseIf(x.lessThan(6),()=>{
        // Stop bar and diagonal hatching under the elevated highway.
        const u=x.sub(4.26),v=approach.sub(1.53).add(u.mul(.298));
        const hatch=band(v.sub(1.545),1.95,aa.y).mul(band(u,1.11,aa.x))
          .mul(band(dash(v,1.03),.088,aa.y.add(aa.x.mul(.298))));
        yellow.assign(band(x.sub(2.645),.062,aa.x).mul(band(approach.sub(3),2.33,aa.y)));
        pale.assign(max(hatch,band(approach.sub(6.53),.121,aa.y).mul(band(x,2.745,aa.x))));
      });
    });
    If(haul,()=>{
      const road=abs(z.sub(116)).toVar(),pier=abs(x.sub(206)).toVar();
      const east=band(road,.088,aa.y).mul(band(dash(x.sub(65.2),5),1.2,aa.x))
        .mul(smoothstep(5.63,6.15,pier));
      const north=band(pier,.088,aa.x).mul(band(dash(z.sub(43.2),5),1.2,aa.y))
        .mul(smoothstep(6.72,7.42,road));
      const zebra=band(x.sub(120),1.43,aa.x).mul(band(dash(z.sub(111.86),.908),.218,aa.y));
      const bay=band(pier,4.498,aa.x).mul(band(dash(x.sub(201.84),.93),.209,aa.x))
        .mul(band(min(abs(z.sub(108)),abs(z.sub(128.56))),1.18,aa.y));
      yellow.assign(max(east,north).mul(max(zebra,bay).oneMinus()));
      // One-way arrows north and south of the centreline.
      const primary=select(x.lessThan(130.15),float(113.1),float(147.2));
      const secondary=select(x.lessThan(190),float(183.8),float(196.2));
      const offset=x.sub(select(x.lessThan(165),primary,secondary));
      const u=select(z.lessThan(116),offset.negate(),offset),v=abs(road.sub(2.36));
      const shaft=band(u.add(.087),1.123,aa.x).mul(band(v,.113,aa.y));
      const head=band(u.sub(.79).add(v.sub(.349).mul(1.2)),.167,aa.x.add(aa.y.mul(1.2)))
        .mul(band(v,.714,aa.y)).mul(band(u.sub(.821),.517,aa.x));
      pale.assign(max(max(shaft,head),max(zebra,bay)));
    });
    mark.assign(max(pale,yellow).mul(chips).mul(.902).mul(up));
    base.mulAssign(vec3(1.22,1.19,1.117));
    base.assign(mix(base,mix(vec3(.527,.505,.422),vec3(.66,.411,.093),yellow),mark));
    emis.addAssign(vec3(.86,.53,.14).mul(mark).mul(NQN.uGrid).mul(.155));
    const wild=smoothstep(128,162,p.y).mul(stepT(abs(p.x),40));
    const gravel=wild.mul(smoothstep(.35,.67,vn(p.mul(.35)).add(wild.mul(.36))));
    base.assign(mix(base,vec3(.12,.105,.085).mul(sand.mul(.87).add(.56)),gravel));
    water.mulAssign(gravel.mul(-.72).add(1));
  });
  const tint=vec3(1.02,.994,.952).mul(dirt.mul(.52).add(slow.mul(.29)).add(.614));
  const soil=mix(vec3(.071,.06,.045),vec3(.153,.127,.094),grain);
  base.assign(mix(base.mul(tint),soil,silt.mul(.54)));
  // Fine mineral crust breaks up the wet specular band near the kerb.
  // Rubber is darker and smoother and remains visible through thin snow.
  base.mulAssign(vec3(1).sub(deposit.mul(vec3(.512,.593,.665))).mul(rubber.mul(-.71).add(1)));
  snowWear.addAssign(rubber.mul(.31));
  const fissure=clampT(breaks,0,1).toVar();
  base.mulAssign(film.mul(-.41).add(1).mul(water.mul(-.29).add(1)).mul(tread.mul(-.26).add(1))
    .mul(fissure.mul(-.87).add(1)).mul(close.mul(-.37).add(1)));
  bump.assign(mark.mul(.00055).mul(water.mul(-.956).add(1)));
  const ground=slope.mul(water.mul(-.956).add(1)).toVar();
  NQP.filmSlope.assign(vec2(dot(ground,dFdx(p)),dot(ground,dFdy(p))));
  NQP.streetPool.assign(water);
  streetRain(p,time,water,film,fall);
  If(spill.greaterThan(.001),()=>{
    const u=local.sub(vec2(-.941,.787));
    const dist=length(u.mul(vec2(1,.837)));
    const push=NQN.uRain.mul(spill).mul(smoothstep(.015,.046,width).oneMinus());
    const normal=u.mul(vec2(1,.837*.837)).div(max(dist,.003));
    const front=normal.mul(cos(dist.mul(91).sub(time.mul(32.3)))).mul(push).mul(91*.00157).toVar();
    NQP.filmSlope.addAssign(vec2(dot(front,dFdx(p)),dot(front,dFdy(p))));
  });
  rough.assign(mix(mix(select(paving,float(.715),float(.845)),.492,film),.328,water).add(silt.mul(.087))
    .add(deposit.mul(.148)).sub(rubber.mul(.197))
    .sub(tread.mul(.092)).add(sand.sub(.5).mul(.137)));
  envK.assign(NQN.uEnvK.mul(film.mul(.14).add(.96)).mul(close.mul(-.47).add(1)));
  wetRefl.assign(clampT(film.mul(.296).add(water.mul(.779)).mul(silt.mul(-.58).add(1)).mul(deposit.mul(-.56).add(1)),0,.99));
  layer.assign(select(yard,float(1),select(paving,float(5),float(0))));
  strength.assign(water.mul(-.818).add(1).mul(mark.mul(-.39).add(1)).mul(select(paving,float(.91),float(.98))));
}

// Weather moves down exposed walls. A dark splash band follows the ground,
// and a much thinner mineral tide line dries out above it. The same patterns
// control the paint finish, so a drip lightens as the eye passes a lamp.
function surfacePatina(W,N,local,roof,wet,mat,M,mx){
  const {base,rough,bump,metal,envK}=NQP;
  const upright=abs(N.y).lessThan(.59),wall=M(.5,1.5).or(M(8.5,9.5));
  const metalPanel=M(3.5,4.5).or(M(7.5,8.5)),plaster=M(15.5,16.5).or(M(19.5,20.5));
  const plain=mat.lessThan(.1).and(mx.lessThan(.02));
  const range=length(W.sub(cameraPosition));
  // Compute derivatives for the full quad, including trim edges
  // where the projection axis or lighting response can change.
  const a=select(abs(N.x).greaterThan(.5),W.x,W.z),phase=a.mul(vec2(.161,.043));
  const ax=dFdx(local).toVar(),ay=dFdy(local).toVar();
  const px=dFdx(phase).toVar(),py=dFdy(phase).toVar();
  const stamp=(tex,rate,id)=>tex.sample(local.mul(rate).add(phase))
    .grad(ax.mul(rate).add(px),ay.mul(rate).add(py)).depth(int(id));
  If(NQN.uTexOn.greaterThan(.5).and(upright).and(range.lessThan(71))
    .and(wall.or(plaster).or(metalPanel).or(plain).or(M(12.5,13.5))),()=>{
    const grime=stamp(TEXN.texA,vec2(.128,.111),0).a.toVar();
    const drip=stamp(TEXN.texA,vec2(.173,.139),2).a.toVar();
    const macro=vn(local.mul(vec2(.46,.274)).add(phase));
    const close=smoothstep(24,71,range).oneMinus();
    const outer=roof.mul(-.76).add(1),skin=smoothstep(.17,.44,rough);
    const tide=W.y.sub(grime.mul(.34)).add(drip.mul(.084)).toVar();
    const dust=smoothstep(.02,.58,tide).oneMinus().mul(grime.mul(.58).add(.39)).toVar();
    const rim=smoothstep(.015,.169,abs(tide.sub(.179))).oneMinus().mul(macro);
    const deposit=smoothstep(.54,.837,drip).mul(grime.mul(.5).add(macro.mul(.6))).toVar();
    const soot=deposit.mul(.435).add(dust.mul(.364)).mul(skin).mul(outer).mul(close).toVar();
    base.mulAssign(mix(vec3(1),vec3(.34,.29,.236),soot));
    base.mulAssign(grime.sub(.5).mul(.41).mul(skin).mul(close).add(1));
    base.addAssign(vec3(.046,.039,.031).mul(rim).mul(skin).mul(outer).mul(close));
    const slick=deposit.mul(wet).mul(outer).mul(close);
    rough.assign(clampT(rough.add(dust.mul(.056)).sub(slick.mul(.216)).add(grime.sub(.5).mul(.118).mul(skin)),.064,.97));
    const fw=abs(ax).add(abs(ay)),width=max(fw.x,fw.y).toVar();
    const slope=(freq,slot)=>decodeWearSlope(stamp(TEXN.texN,freq,NQN.uTexOn.mul(8)),slot,freq,width);
    const wallSlope=slope(vec2(.128,.111),0)
      .mul(.00154).mul(close).mul(skin).toVar();
    bump.addAssign(deposit.mul(.00043).mul(close).mul(skin));
    If(plaster.or(plain),()=>{
      // Fractures are resolved on the same basis as the patina.
      const scale=close.mul(smoothstep(.414,.776,macro)).mul(select(plain,float(.261),float(.815)));
      const fracture=stamp(TEXN.texA,.115,1).a.mul(scale);
      base.mulAssign(fracture.mul(-.75).add(1));
      wallSlope.subAssign(slope(.115,1).mul(scale).mul(.004));
    });
    If(metalPanel,()=>{
      const pit=stamp(TEXN.texA,.369,3).a;
      const rust=smoothstep(.665,.89,pit.mul(.66).add(grime.mul(.24)).add(dust.mul(.22)).add(deposit.mul(.255)))
        .mul(close).mul(outer);
      base.assign(mix(base,vec3(.21,.079,.025).mul(grime.mul(1.28)),rust));
      metal.mulAssign(rust.oneMinus());rough.assign(mix(rough,.846,rust));
      envK.mulAssign(rust.mul(-.72).add(1));bump.addAssign(pit.mul(.00086).sub(rust.mul(.0013)));
    });
    NQP.filmSlope.addAssign(vec2(dot(wallSlope,ax),dot(wallSlope,ay)));
  });
}

// A portion of a pane remains dry behind each mullion. The rest carries
// slow moving runnels and much smaller pinned droplets. Returned components
// are a water mask, the right-left slope and the vertical slope.
function glazingFilm(uv,time,rain){
  const f=uv.mul(vec2(46,32)),span=max(fwidth(f).x,fwidth(f).y);
  const mask=smoothstep(.61,1.3,span).oneMinus().mul(rain).toVar();
  const grid=floor(f),seed=h21(grid),shift=vec2(seed,h21(grid.add(4.12))).sub(.5).mul(.43);
  const c=fract(f).sub(.5).sub(shift),len=length(c);
  const pin=smoothstep(.19,.05,len).mul(smoothstep(.57,.89,seed)).mul(mask);
  const phase=uv.x.mul(6.3),jitter=vn(uv.mul(vec2(6,2))).mul(.061);
  const t=fract(uv.y.mul(.46).add(time.mul(.17)).add(h21(vec2(floor(phase),17.21))));
  const fade=smoothstep(.02,.068,t).mul(smoothstep(.076,.71,t).oneMinus());
  const line=fract(phase.add(jitter)).sub(.49);
  const film=smoothstep(.024,.002,abs(line)).mul(fade).mul(rain).mul(smoothstep(1.1,2.3,span).oneMinus());
  return vec3(pin.add(film),pin.mul(c.x).add(film.mul(line).mul(4)),pin.mul(c.y).add(film.mul(.041)));
}

// Small-lot housing uses real reveals. Do not apply the high-rise pattern to a
// cottage. Two-material roof and wall relief share the existing PBR array.
function residentialSurfaces(W,N,wall,T,wet,mat,mx,C,layer,strength){
  const {base,emis,bump,rough,envK,metal,rimK}=NQP;
  const dist=length(W.sub(cameraPosition)),near=smoothstep(21,69,dist).oneMinus().toVar();
  If(mat.lessThan(37.5),()=>{
    const level=W.y.mul(6.36),id=floor(level),lf=fract(level);
    const width=max(.013,fwidth(level).mul(.57)),joint=smoothstep(.01,width.add(.049),lf).oneMinus().mul(near);
    const underLap=smoothstep(0,width.add(.16),lf).mul(.20).add(.80);
    const grain=vn(wall.mul(vec2(1.095,44.57)));
    const peelField=vn(wall.mul(vec2(1.45,17.8))).mul(.65).add(vn(wall.mul(vec2(5.1,.78))).mul(.35));
    const pigment=vn(vec2(wall.x.mul(.48),id.mul(39.4)));
    // Natural grain-aligned paint wear along lower board edges instead of spotted blotches
    const edgeWear=smoothstep(.45,.04,lf).mul(.24).add(.76);
    const chips=smoothstep(.76,.91,peelField.mul(edgeWear).add(grain.mul(.08))).mul(near);
    const dampBase=smoothstep(.15,1.15,W.y).oneMinus().mul(vn(wall.mul(vec2(2.8,1.9))));
    const wash=vn(wall.mul(vec2(4.4,.52))).mul(.12).add(.90);
    const tint=grain.mul(.085).add(pigment.mul(.16)).add(.87);
    base.assign(mix(base.mul(tint),vec3(.13,.095,.068),chips.mul(.34))
      .mul(wash).mul(underLap).mul(joint.mul(-.56).add(1)).mul(wet.mul(-.18).add(1)));
    base.assign(mix(base,vec3(.042,.056,.028),dampBase.mul(.46)));
    bump.assign(near.mul(lf.oneMinus().mul(.0082).sub(joint.mul(.0042)).add(grain.mul(.0022))));
    rough.assign(clampT(wet.mul(-.32).add(.74).sub(grain.mul(.07)),.28,.9));If(NQN.uTexOn.greaterThan(1.5),()=>{layer.assign(8);strength.assign(.51)});
  }).ElseIf(mat.lessThan(38.5),()=>{
    const u=W.x.mul(2.978),v=W.y.div(max(.26,abs(N.z))).mul(5.88);
    const row=floor(v),uni=u.add(fract(row.mul(.5)));
    const uv=vec2(uni,v).toVar(),q=abs(fract(uv).sub(.5)).toVar();
    const delta=max(fwidth(uv),vec2(.001));
    const shingle=vec2(floor(uni),row);
    const a=h21(shingle),b=h21(shingle.add(54.21));
    const seam=smoothstep(.455,.491,q.y.add(delta.y.mul(.36)))
      .add(smoothstep(.484,.5,q.x).mul(.7)).mul(near).min(1);
    const tabShadow=smoothstep(0,.20,fract(v)).mul(.22).add(.78);
    const felt=vn(W.xz.mul(85)),lichen=smoothstep(.67,.90,vn(W.xz.mul(1.22)).add(felt.mul(.147)));
    const aging=near.mul(a.mul(.34).sub(.13)).add(felt.mul(.187)).add(.88);
    base.assign(mix(base.mul(aging).mul(tabShadow).mul(seam.mul(-.62).add(1)),vec3(.071,.083,.036),lichen.mul(.52)));
    base.mulAssign(wet.mul(-.346).add(1));
    bump.assign(near.mul(fract(v).oneMinus().mul(.0135).add(b.mul(.004)).add(felt.mul(.0032)).sub(seam.mul(.0075))));
    rough.assign(mix(.83,.28,wet.mul(lichen.mul(-.546).add(1))));
    metal.assign(.028);envK.assign(NQN.uEnvK.mul(1.16));If(NQN.uTexOn.greaterThan(1.5),()=>{layer.assign(12);strength.assign(.591)});
  }).Else(()=>{
    // Local pane coordinates are independent of the house rotation. Intersect
    // the view ray with a box behind the sash, then project the curtains at
    // 12 cm, furniture at 1.6 m and a pendant shade near the centre.
    const uv=vec2(mx,fract(mat).mul(4)).toVar(),view=normalize(W.sub(cameraPosition));
    const tangent=vec3(N.z,0,N.x.negate()),angle=max(dot(view,N).negate(),.074);
    const dx=dot(view,tangent).div(angle),dy=view.y.div(angle);
    const slope=vec2(dx,dy).toVar(),eye=uv.sub(.5).mul(vec2(1.516,1.353));
    const roomScale=vec2(1.87,1.426);
    const safe=mix(vec2(.001),slope,stepT(vec2(.001),abs(slope)));
    const t=sign(safe).mul(roomScale).sub(eye).div(safe);
    const depth=min(min(t.x,t.y),3.31).toVar();
    const hit=eye.add(slope.mul(depth));
    const side=stepT(t.x,depth),ceiling=stepT(t.y,depth).mul(stepT(0,dy));
    const shade=hit.y.mul(.132).add(.504).mul(side.mul(-.43).add(1));
    const inside=eye.add(slope.mul(1.596));
    const cab=stepT(1.596,depth).mul(smoothstep(.52,.567,abs(inside.x.sub(C.g.mul(2).sub(1)))).oneMinus())
      .mul(smoothstep(.26,.293,inside.y).oneMinus());
    const point=eye.add(slope.mul(1.35)).sub(vec2(C.b.sub(.5),.794));
    const lamp=smoothstep(.132,.238,length(point.mul(vec2(.894,1.714)))).oneMinus()
      .mul(stepT(1.35,depth)).add(stepT(.012,abs(point.x)).oneMinus().mul(stepT(0,point.y)).mul(.24));
    const ambient=mix(shade,.581,ceiling).mul(cab.mul(-.838).add(1)).add(lamp.mul(1.82));
    const cloth=uv.add(slope.mul(.081)),fold=sin(cloth.x.mul(74).add(C.g.mul(16)));
    const edge=smoothstep(.06,.297,cloth.y).mul(C.b.mul(.196));
    const drape=smoothstep(C.g.mul(.265).add(.093),C.g.mul(.265).add(.121),min(cloth.x,cloth.x.oneMinus()).sub(edge)).oneMinus();
    const opaque=mix(drape,smoothstep(.33,.36,cloth.y.sub(C.b.mul(.431))),stepT(.567,C.g));
    const fibres=select(C.g.greaterThan(.567),sin(cloth.y.mul(111)).mul(.213).add(.431),fold.mul(.226).add(.691));
    const bevel=smoothstep(0,.092,min(min(uv.x,uv.x.oneMinus()),min(uv.y,uv.y.oneMinus()))).mul(.53).add(.463);
    const glow=mix(.52,mix(ambient,fibres,opaque),near).mul(bevel);
    const beads=glazingFilm(wall,T,NQN.uRain).x.mul(near);
    const dirt=vn(wall.mul(vec2(7.45,.981)));
    const fresH=pow(clampT(abs(dot(N,view.negate())),0,1).oneMinus(),3.1).mul(.72).add(.14);
    const reflH=THREE.TSL.reflect(view,N);
    const skyGlaze=mix(NQN.uFogCol.mul(.7),PRU.ambHi.mul(1.15).add(vec3(.06,.1,.15).mul(PRU.day)),smoothstep(-.05,.55,reflH.y));
    const sunGlaze=NQN.uSunCol.mul(pow(max(0,dot(reflH,NQN.uSunDir)),48)).mul(.45);
    base.assign(mix(vec3(.018,.029,.036),vec3(.091,.091,.074),opaque.mul(.57))
      .mul(glow.mul(.834).add(.615)).add(dirt.mul(.009)).add(beads.mul(.057)));
    emis.assign(mix(vec3(.246,.421,.618),vec3(1.04,.468,.161),C.b.mul(.778).add(.219))
      .mul(C.r).mul(glow).mul(NQN.uWin.mul(.829).add(.039))
      .add(skyGlaze.mul(fresH).mul(.24).add(sunGlaze.mul(fresH)).mul(bevel)));
    rough.assign(dirt.mul(.093).add(beads.mul(.083)).add(.062));metal.assign(.172);
    envK.assign(NQN.uEnvK.mul(2.75));rimK.assign(.281);bump.assign(beads.mul(.00061));
  });
}

// Trowelled concrete at the filling station (16.375). Rain stops beneath
// the canopy. Wheels carry a thin film under it, following the same two
// tracks that abrade the surface. Fuel stains pool near each hose.
function forecourtFinish(W,top,ag,snowWear){
  const {base,rough,bump,wetRefl,envK}=NQP;
  const p=W.xz.sub(vec2(16,95)).toVar(),a=abs(p);
  const q=abs(a.sub(vec2(2,1))),g=vn(p.mul(23));
  const grit=vn(p.mul(4.16)),dirt=float(.33).toVar(),scar=float(0).toVar(),pool=vn(p.mul(.679)).toVar();
  If(NQN.uTexOn.greaterThan(.5),()=>{
    dirt.assign(wearSample(p.mul(.14),0));
    scar.assign(wearSample(p.mul(.098).add(.119),1));
    pool.assign(wearSample(p.mul(.157),3));
  });
  const aa=clampT(max(fwidth(p).x,fwidth(p).y),.003,.12);
  const gaps=abs(fract(p.div(vec2(3.98,3.008)).add(vec2(.5,.29))).sub(.5)).mul(vec2(3.98,3.008));
  const joint=smoothstep(.001,aa.add(.012),min(gaps.x,gaps.y).add(g.sub(.5).mul(.011)))
    .oneMinus().mul(clampT(float(.02).div(aa),0,1));
  const under=length(max(vec2(q.x.sub(.576),a.y.sub(1.944)),vec2(0)));
  const soot=smoothstep(.023,.331,under.add(grit.mul(.118))).oneMinus();
  const stripe=abs(min(a.x,abs(a.x.sub(3.96))).sub(.823).add(grit.mul(.054)));
  const tire=smoothstep(.065,.309,stripe.add(g.mul(.053))).oneMinus().mul(dirt.mul(.72).add(.38));
  const fuel=length(vec2(a.x.sub(1.186),q.y.mul(.76)));
  const oil=smoothstep(.04,.26,fuel.sub(pool.mul(.393)).add(grit.mul(.222)).add(g.mul(.076))).oneMinus();
  // The mineral mark remains after a storm. The sharp dark boundary
  // recedes to the same soffit that clips the streaks and dries the lens.
  const line=max(a.x.sub(5.55),a.y.sub(3.55)).add(grit.sub(.5).mul(.198))
    .add(pool.sub(.5).mul(.414)).add(g.sub(.5).mul(.061)).toVar();
  const exposed=smoothstep(-.24,.148,line);
  const rim=smoothstep(.007,.069,abs(line.add(.133))).oneMinus().mul(scar.add(.42));
  const from=abs(a.sub(vec2(4.018,3.707)));
  const spill=stepT(0,p.x.mul(p.y));
  const width=from.x.add(grit.mul(.156)).add(g.mul(.066)).add(pool.mul(.119));
  const stream=smoothstep(.21,.48,width).oneMinus().mul(smoothstep(2.26,2.69,a.y))
    .mul(smoothstep(3.61,4.14,a.y).oneMinus()).mul(spill);
  const poolEdge=length(vec2(from.x,from.y.mul(.84))).add(grit.mul(.308)).add(g.mul(.076));
  const fall=smoothstep(.332,.77,poolEdge).oneMinus().mul(spill);
  const grate=smoothstep(.081,.289,from.x.add(grit.mul(.103))).oneMinus()
    .mul(smoothstep(2.49,2.95,a.y).oneMinus());
  const patch=max(max(stream,fall),grate.mul(.66)).toVar();
  const film=max(max(exposed,tire.mul(.54)),patch);
  // Powder melts at the lip and is broken up by passing tyres.
  const edge=smoothstep(.058,.724,line.add(grit.sub(.5).mul(.317))).oneMinus();
  snowWear.assign(max(tire.mul(.887),edge.mul(1.75)).mul(top));
  const wet=clampT(NQN.uWet.mul(film),0,1).mul(top).toVar();
  const water=max(smoothstep(.41,.739,pool.add(wet.mul(.294))),max(patch,exposed.mul(.29))).mul(wet).toVar();
  const roughOil=oil.mul(dirt.mul(.55).add(.46));
  base.mulAssign(grit.mul(.28).add(dirt.mul(.486)).add(.738).mul(tire.mul(-.43).add(1))
    .mul(scar.mul(-.681).add(1)).mul(joint.mul(-.69).add(1)).mul(soot.mul(-.49).add(1)));
  base.mulAssign(mix(vec3(1),vec3(.182,.136,.107),roughOil));
  // A stencilled one-way arrow. Ragged edges expose the slab under worn paint.
  const z=p.y.add(4.033),shaft=stepT(a.x,.118).mul(stepT(-.924,z)).mul(stepT(z,.314));
  const head=stepT(0,z).mul(stepT(z.add(a.x.mul(1.36)),.863));
  const wash=smoothstep(.32,.65,dirt.mul(.675).add(g.mul(.455))).mul(top);
  base.assign(mix(base,vec3(.648,.529,.275),max(shaft,head).mul(wash)));
  base.mulAssign(rim.mul(.27).add(1).mul(grate.mul(-.29).add(1)).mul(patch.mul(-.127).add(1)));
  base.mulAssign(water.mul(-.519).add(1));
  const glossy=clampT(water.add(tire.mul(.177)).add(roughOil.mul(.84)),0,1);
  rough.assign(mix(ag.mul(-.32).add(.853),.143,glossy));
  bump.addAssign(joint.mul(-.012).sub(scar.mul(.006)).add(g.mul(.0016)));
  bump.mulAssign(water.mul(-.729).add(1));
  const rings=nqRipple(p.mul(2.21),NQN.uTime);
  bump.addAssign(rings.mul(.0037).mul(water).mul(exposed).mul(NQN.uRain));
  wetRefl.assign(water.mul(.863).add(oil.mul(.091)));
  envK.mulAssign(glossy.mul(.625).add(.984));
}

// Moquette, studded anti-slip flooring and the opal diffusers inside the
// trains, hospital and stations. All patterns are in physical dimensions.
function stationFinish(W,N,mat,mx,T){
  const {base,rough,bump,metal,emis,envK,rimK}=NQP;
  const across=W.x.lessThan(-80);
  const U=select(across,W.z,W.x),V=select(across,W.x,W.z);
  const grain=vec2(U,V).toVar();
  const p=vec2(U,select(abs(N.y).greaterThan(.51),V,W.y)).toVar();
  const d=length(W.sub(cameraPosition)).toVar();
  const visible=smoothstep(1.3,6,d).oneMinus().toVar();
  const textile=smoothstep(.61,3.42,d).oneMinus();
  If(mat.lessThan(41.5),()=>{
    // Loop-pile with broken bars of pale yarn. Fibres converge to the
    // underlying dye as the camera pulls away.
    const q=vec2(p.x.add(p.y.mul(.37)),p.y).mul(vec2(81,149));
    const stripe=h21(floor(q.mul(vec2(.21,.73))));
    const dash=smoothstep(.73,.94,stripe).mul(visible);
    const fibre=h21(floor(q.mul(2.83))).sub(.5).mul(textile);
    const pile=sin(q.x.mul(5.9)).mul(sin(q.y.mul(3.03))).mul(textile);
    const wear=vn(p.mul(vec2(4,15))).mul(.19).add(vn(p.mul(47)).mul(.14));
    base.mulAssign(fibre.mul(.53).add(pile.mul(.13)).add(wear).add(.587));
    base.assign(mix(base,vec3(.223,.308,.314),dash.mul(.416)));
    bump.assign(pile.mul(.00024).add(fibre.mul(.0003)).add(dash.mul(.00041)));
    rough.assign(fibre.mul(.09).add(.836));metal.assign(0);rimK.assign(.19);
  }).ElseIf(mat.lessThan(42.5),()=>{
    // Burnished paths on both sides of the centre. Keep the dirt close
    // to the kickboards and the wide threshold grooves.
    const centre=select(across,float(-99.25),select(V.lessThan(-156),float(-163.75),float(-148.75)));
    const side=abs(V.sub(centre));
    const g=grain.mul(25);
    const bead=smoothstep(.206,.342,length(fract(g).sub(.5))).oneMinus().mul(visible);
    const grit=vn(grain.mul(118)).mul(textile);
    const salt=vn(grain.mul(vec2(14.2,8.7)));
    const run=vn(grain.mul(vec2(1.1,37)));
    const foot=smoothstep(.117,.54,abs(side.sub(.327)).add(salt.mul(.149))).oneMinus();
    const grime=smoothstep(.739,1.36,side.add(run.mul(.217)));
    base.mulAssign(salt.mul(.28).add(grit.mul(.16)).add(.698).sub(grime.mul(.37)).add(bead.mul(.071)));
    base.assign(mix(base,vec3(.348,.335,.304),smoothstep(.66,.85,grit).mul(.28)));
    bump.assign(grit.mul(.00033).add(bead.mul(.00142)));
    rough.assign(salt.mul(.17).add(.49).sub(run.mul(.19).mul(foot)).add(grime.mul(.174)));
    envK.mulAssign(1.16);rimK.assign(.03);
  }).ElseIf(mat.greaterThan(43.5),()=>{
    // Yellow warning pads. Blunt raised studs catch the station lights.
    const studs=length(fract(W.xz.mul(17)).sub(.5));
    const contact=smoothstep(.141,.237,studs).oneMinus().mul(smoothstep(2,9,d).oneMinus());
    const wear=vn(W.xz.mul(7.9)).mul(.32).add(vn(W.xz.mul(51)).mul(.28));
    bump.assign(contact.mul(.0052).add(wear.mul(.00067)));
    base.mulAssign(wear.add(.436).add(contact.mul(.318)));
    rough.assign(contact.mul(-.163).add(.633));metal.assign(0);
    rimK.assign(.121);
  }).Else(()=>{
    // A working fixture is bright in daylight even as the city's neon
    // level falls. Emergency operation leaves only a faint residual strip.
    const bead=vn(p.mul(vec2(72,9.6)));
    const slats=sin(p.x.mul(263)).mul(visible);
    const stain=vn(p.mul(vec2(2.2,4.65)));
    const clean=stain.mul(.196).add(slats.mul(.074)).add(bead.mul(.063)).add(.817);
    const output=mx.mul(clean).mul(ROOM_LIGHT.ambient.w.mul(8.76).add(NQN.uNeon.mul(.586)));
    base.mulAssign(clean);
    emis.assign(base.mul(output));
    bump.assign(slats.mul(.00057));
    rough.assign(.368);metal.assign(0);envK.mulAssign(.38);rimK.assign(.05);
  });
}

// Lightly buffed ward tiles below and perforated acoustic panels above.
// Filter the narrow joint as a line. Its apparent width must not grow
// into a black border a full pixel wide at every viewing distance.
function clinicFinish(W,N){
  const {base,rough,bump,metal,emis,envK,rimK}=NQP;
  const ceiling=N.y.lessThan(-.71);
  const p=W.xz.mul(select(ceiling,vec2(.833333,1.66667),vec2(1.66667)));
  const edge=vec2(.5).sub(abs(fract(p).sub(.5)));
  const span=max(fwidth(p),vec2(.001));
  const width=select(ceiling,float(.013),float(.0048));
  const line=clampT(span.mul(.5).add(width).sub(edge).div(span),0,1)
    .mul(clampT(vec2(width.mul(2)).div(span),0,1));
  const seam=max(line.x,line.y).toVar();
  const grain=vn(W.xz.mul(58.3)),patch=vn(W.xz.mul(4.74)),tile=h21(floor(p));
  metal.assign(0);rimK.assign(.087);
  If(ceiling,()=>{
    const slots=smoothstep(.283,.42,length(fract(p.mul(vec2(65,32))).sub(.5))).oneMinus()
      .mul(smoothstep(.011,.039,max(span.x,span.y)).oneMinus());
    base.assign(mix(vec3(.363,.395,.391),vec3(.067,.097,.108),seam));
    base.mulAssign(tile.mul(.13).add(grain.mul(.19)).add(.817).sub(slots.mul(.47)));
    rough.assign(.85);bump.assign(slots.mul(-.001).add(seam.mul(.0049)));
  }).Else(()=>{
    const grit=vn(W.xz.mul(vec2(17.1,1.47)));
    const lane=abs(abs(W.x.add(104)).sub(5.84));
    const track=smoothstep(.032,.099,abs(lane.add(patch.mul(.043)).sub(.389))).oneMinus();
    const wheel=track.mul(grit).mul(smoothstep(101,119,W.z));
    const polish=vn(vec2(W.x.add(W.z.mul(.62)).mul(27),W.z.mul(17)));
    const scuff=max(smoothstep(.664,.933,grit.mul(.56).add(polish.mul(.53))).mul(.6),wheel);
    const tint=tile.mul(.123).add(patch.mul(.072)).add(grain.mul(.19)).add(.833);
    base.assign(mix(base.mul(vec3(1.49,1.334,1.28)).mul(tint),vec3(.108,.125,.133),seam));
    base.mulAssign(scuff.mul(-.208).add(.997));
    rough.assign(grain.mul(.1).add(.288).add(scuff.mul(.294)).add(seam.mul(.47)));
    bump.assign(seam.mul(-.00118).add(grain.mul(.000174)).sub(scuff.mul(.000169)));
    envK.mulAssign(1.23);
    // Intersect the reflected ray with the ceiling, then sample only
    // fixtures on this floor and in the same corridor. Do not leak a red
    // emergency light through the partition onto an adjacent ward.
    If(N.y.greaterThan(.8).and(W.y.lessThan(12.4)).and(PUBLIC_LIGHT.ready.greaterThan(.5)),()=>{
      const eye=cameraPosition.sub(W);
      const level=floor(W.y.add(.1).div(4.2));
      const at=W.xz.sub(eye.xz.mul(float(3.76).div(max(.23,eye.y))));
      const blur=vec2(grain.sub(.5),patch.sub(.5)).mul(.19);
      const uv=at.add(blur).add(vec2(138,-78)).mul(4).add(vec2(level.mul(272),848)).div(vec2(836,1119));
      const radiance=TEXN.occ.sample(uv).depth(int(1+ROOM_LIGHT.layers+STREET_LIGHT.layers+PUBLIC_LIGHT.layers)).level(0);
      const room=x=>floor(max(0,abs(x.add(104)).sub(9)).div(8)).add(stepT(9,abs(x.add(104)))).mul(sign(x.add(104)));
      const allowed=abs(room(at.x).sub(room(W.x))).lessThan(.3)
        .and(abs(at.x.add(104)).lessThan(26.88)).and(abs(at.y.sub(116)).lessThan(24.92));
      const weight=smoothstep(4.2,12.8,length(eye)).oneMinus().mul(grain.mul(.43).add(.79))
        .mul(seam.mul(-.82).add(1)).mul(scuff.mul(-.817).add(1));
      emis.addAssign(radiance.rgb.mul(weight).mul(ROOM_LIGHT.ambient.w)
        .mul(select(allowed,float(.644),float(0))));
    });
  });
}

// Sub-centimetre structure only resolves on the nearest counters. Blend it
// away before it can sparkle in motion. The market only runs on two axes.
function marketFinish(W,N,mat){
  const {base,rough,bump,metal,envK,rimK}=NQP;
  const p=vec2(W.x.add(W.z.mul(.186)),W.z.sub(W.y.mul(.771))).toVar();
  const range=length(cameraPosition.sub(W));
  const near=smoothstep(.55,2.29,range).oneMinus().toVar();
  const noise=vn(p.mul(137)).toVar(),patch=vn(p.mul(29)).toVar();
  const grain=noise.sub(.5).mul(near).toVar();
  const shine=NQN.uEnvK;
  If(mat.lessThan(46.5),()=>{
    // Wax over dimpled citrus peel.
    base.mulAssign(patch.mul(.312).add(.791).add(grain.mul(.317)));
    base.r.addAssign(smoothstep(.75,.986,patch).mul(.089));
    rough.assign(grain.mul(.172).add(.333));
    envK.assign(shine.mul(1.194));rimK.assign(.172);bump.assign(grain.mul(.00117));
  }).ElseIf(mat.lessThan(47.5),()=>{
    const toast=sin(W.z.mul(167).add(patch.mul(2.93)).add(W.x.mul(6.88)));
    const sear=smoothstep(.595,.96,toast).mul(near.mul(.53).add(.47)).mul(noise.mul(.457).add(.617));
    const burnt=smoothstep(.61,.88,patch).add(sear.mul(.89));
    base.assign(mix(base.mul(grain.mul(.496).add(.957)),vec3(.031,.007,.003),clampT(burnt,.02,.94)));
    rough.assign(patch.mul(.241).add(.194).add(sear.mul(.27)));
    envK.assign(shine.mul(1.43));bump.assign(grain.mul(.00211).sub(sear.mul(.00136)));
  }).ElseIf(mat.lessThan(48.5),()=>{
    // Staggered scallops with a cool highlight off the wet skin.
    const q=p.mul(vec2(78,124));
    const uv=fract(q.add(vec2(floor(q.y).mul(.5),0))).sub(.5);
    const arc=length(uv.mul(vec2(.792,1)).add(vec2(.122,0)));
    const scales=smoothstep(.322,.445,arc).mul(near);
    const edge=abs(dot(normalize(cameraPosition.sub(W)),N)).oneMinus();
    base.mulAssign(scales.mul(.629).add(.854).add(grain.mul(.532)));
    base.addAssign(vec3(.038,.089,.103).mul(edge));
    rough.assign(grain.mul(.171).add(.201));metal.assign(.31);
    envK.assign(shine.mul(2.47));rimK.assign(.261);bump.assign(scales.mul(.00061));
  }).ElseIf(mat.lessThan(49.5),()=>{
    rough.assign(grain.mul(.063).add(.161));
    envK.assign(shine.mul(2.819));rimK.assign(.185);bump.assign(grain.mul(.00019));
  }).ElseIf(mat.lessThan(50.5),()=>{
    base.mulAssign(grain.mul(.097).add(patch.mul(.116)).add(.938));
    rough.assign(.691);bump.assign(grain.mul(.000549));rimK.assign(.256);
  }).Else(()=>{
    const oil=smoothstep(.739,.846,noise).mul(near);
    base.mulAssign(vec3(.566,.321,.202).mul(oil).add(.949));
    envK.assign(shine.mul(2.288));rough.assign(.15);
    bump.assign(patch.mul(.000971).add(oil.mul(.00048)));
  });
}

// Last metre of the courts: fibre direction on furnishings, raised tread
// with worn crowns on the galleries. Fade the knurl before it aliases.
function courtFinish(W,N,mat,rain){
  const {base,rough,bump,metal,envK,rimK}=NQP;
  const d=length(cameraPosition.sub(W));
  const face=select(abs(N.x).greaterThan(.707),W.z,W.x);
  const p=vec2(face,select(abs(N.y).greaterThan(.61),W.z,W.y)).toVar();
  const fade=smoothstep(.57,2.766,d).oneMinus().toVar();
  const macro=vn(p.mul(3.91)),speck=vn(p.mul(93.4)).sub(.5);
  If(mat.lessThan(52.5),()=>{
    const yarn=sin(p.x.mul(716)).mul(sin(p.y.mul(918))).mul(fade);
    const fleck=h21(floor(p.mul(223))).sub(.5).mul(fade);
    const fuzz=speck.mul(.113).add(fleck.mul(.155)).add(yarn.mul(.071));
    base.mulAssign(fuzz.add(macro.mul(.19)).add(.853));
    // Woven rug medallion, cropped at the border. Cloth elsewhere keeps
    // the same roughness without inheriting the carpet pattern.
    If(abs(W.y.sub(3.3585)).lessThan(.0009),()=>{
      const x=abs(W.x.add(113)),q=vec2(abs(x.sub(13)),abs(abs(W.z).sub(13.62)));
      const center=length(q.mul(vec2(.835,.666)));
      const theta=atan(q.y,q.x.add(1e-6));
      const period=cos(theta.mul(10));
      const stem=abs(center.sub(period.mul(.116)).sub(.713));
      const arch=smoothstep(.022,.034,stem).oneMinus();
      const star=abs(center.add(period.mul(.085)).sub(.366));
      const stripe=smoothstep(.038,.055,star).oneMinus();
      const rings=smoothstep(.027,.044,abs(center.sub(.55))).oneMinus();
      const bars=abs(fract(q.x.add(q.y).mul(4)).sub(.5));
      const thread=smoothstep(.39,.457,bars);
      base.assign(mix(base,vec3(.555,.367,.188),max(arch,stripe).mul(.774)));
      base.mulAssign(rings.mul(-.586).add(thread.mul(-.147)).add(1));
    });
    bump.assign(fuzz.mul(.00288));metal.assign(0);rough.assign(.786);rimK.assign(.172);
  }).Else(()=>{
    const q=p.mul(vec2(17.28,17.28));
    const b=fract(q).sub(.5);
    const flip=fract(floor(q.x).add(floor(q.y)).mul(.5)).mul(2);
    const along=mix(b.x,b.x.negate(),flip);
    const r=length(vec2(b.y.add(along).mul(1.82),b.y.sub(along).mul(.326)));
    const vis=smoothstep(1.736,5.982,d).oneMinus();
    const lift=smoothstep(.106,.241,r).oneMinus().mul(vis);
    const wear=lift.mul(smoothstep(.267,.73,macro));
    const wet=rain.mul(.735);
    base.mulAssign(macro.mul(.435).add(speck.mul(.294)).add(.717));
    base.assign(mix(base,vec3(.293,.293,.277),wear.mul(.757)));
    rough.assign(mix(speck.mul(.153).add(.54).sub(wear.mul(.167)),.297,wet));
    metal.assign(wear.mul(.264).add(.449));
    envK.assign(NQN.uEnvK.mul(wet.mul(.643).add(.969)));
    bump.assign(lift.mul(.00164).add(speck.mul(.00049)).mul(vis));
  });
}

// Crossed waves use the deep-water angular frequencies sqrt(g * |k|).
// Long swells move both the mesh and the normal. Short chop and rainfall
// contribute only to the normal and converge to roughness at distance.
function basinWaves(p,t){
  const a=sin(dot(p,vec2(.852,.273)).add(t.mul(2.963)));
  const b=sin(dot(p,vec2(.561,-.847)).sub(t.mul(3.157)));
  const c=sin(dot(p,vec2(.403,.074)).add(t.mul(2.005)));
  const amp=NQN.uWind.mul(.433).add(.712);
  const fade=smoothstep(269,337,p.x).oneMinus().mul(smoothstep(61,133,abs(p.y)).oneMinus());
  return a.mul(.058).add(b.mul(.037)).add(c.mul(.071)).mul(amp).mul(fade);
}
function harbourFinish(W,T){
  const {base,rough,bump,emis,envK,metal,wetRefl,rimK}=NQP;
  const p=W.xz,d=length(cameraPosition.sub(W));
  const near=smoothstep(4,38,d).oneMinus();
  const middle=smoothstep(21,87,d).oneMinus();
  const swell=basinWaves(p,T).toVar();
  const turbulence=vn(p.mul(.924).add(vec2(T.mul(.39),T.mul(.172)))).toVar();
  const capillary=vn(p.mul(vec2(5.32,7.967)).add(vec2(T.mul(1.116),T.mul(-.719))));
  const phase=dot(p,vec2(4.931,.971)).add(T.mul(7.021)).add(turbulence.mul(4.32));
  const current=sin(phase).mul(.0132).add(sin(dot(p,vec2(2.18,-2.792)).sub(T.mul(5.898))).mul(.0184));
  const chop=sin(dot(p,vec2(9.13,6.41)).sub(T.mul(10.477)).add(turbulence.mul(8.931)));
  const splashes=nqRipple(p.mul(1.714),T).mul(NQN.uRain).mul(.0038);
  const crest=sin(dot(p,vec2(16.11,-6.324)).add(T.mul(13.078)).add(chop));
  const small=chop.mul(.0054).add(crest.mul(.00264)).add(capillary.sub(.5).mul(.00767)).add(splashes);
  bump.assign(swell.add(current.mul(middle)).add(small.mul(near)));
  const lift=clampT(swell.mul(3.21).add(turbulence.mul(.371)).add(.22),0,1);
  const foam=abs(W.x.sub(251.014)).min(abs(W.x.sub(233.11))).min(abs(W.z.sub(29.46)));
  const hull=stepT(232.36,W.x).mul(stepT(W.x,251.67)).mul(stepT(-40,W.z)).mul(stepT(W.z,30.051));
  const edge=mix(abs(W.x.sub(229)),foam,hull);
  const band=smoothstep(.028,.72,edge).oneMinus().mul(near);
  const lace=vn(p.mul(vec2(11.4,13.7)).add(vec2(T.mul(.41),T.mul(-.29))));
  const bubbles=smoothstep(.47,.73,capillary.mul(.65).add(lace.mul(.45)).add(lift.mul(.24)).add(crest.mul(.11))).mul(band);
  const shore=smoothstep(.11,2.56,edge);
  const water=mix(vec3(.004,.022,.032),vec3(.016,.068,.082),lift);
  const oil=smoothstep(.586,.749,vn(p.mul(.169).add(vec2(T.mul(.036),0))));
  const iridescence=cos(vec3(.1,.393,.687).add(turbulence).mul(6.2831)).mul(.5).add(.5);
  base.assign(water.mul(shore.mul(.44).add(.56)).add(iridescence.mul(oil).mul(near).mul(.024)));
  base.assign(mix(base,vec3(.38,.49,.47),bubbles.mul(.78)));
  // Subsurface oceanic emerald crest scatter + sun/moon wave-facet sparkle
  const V=normalize(cameraPosition.sub(W));
  const waveN=normalize(vec3(chop.mul(.14).add(crest.mul(.08)),1,current.mul(3.5).add(capillary.sub(.5).mul(.16))));
  const R=THREE.TSL.reflect(V.negate(),waveN);
  const sss=pow(max(0,dot(V.negate(),NQN.uSunDir)),3.5).mul(lift).mul(smoothstep(8,95,d).oneMinus());
  const oceanGlint=pow(max(0,dot(R,NQN.uSunDir)),240).mul(.72).add(pow(max(0,dot(R,NQN.uSunDir)),42).mul(.07));
  emis.assign(ROOM_LIGHT.ambient.xyz.mul(water).mul(lift).mul(.48)
    .add(vec3(.018,.125,.115).mul(NQN.uSunCol).mul(sss).mul(.45))
    .add(NQN.uSunCol.mul(oceanGlint).mul(bubbles.oneMinus()).mul(.65)));
  rough.assign(near.mul(-.085).add(.165).add(bubbles.mul(.24)).add(NQN.uRain.mul(.032)));
  metal.assign(.02);envK.assign(NQN.uEnvK.mul(1.75));rimK.assign(0);
  wetRefl.assign(middle.mul(.72).add(.16));
}

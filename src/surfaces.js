// The same scalar fields drive finish, water level and micro relief. Two
// different periods and a rotated sample prevent a repeating stain lattice.
// They live in the alpha channels of the existing texture array.
function wearSample(uv,layer){
  return TEXN.texA.sample(uv).depth(int(layer)).a;
}
function streetMaterial(paving,detail,W,N,foot,wet,time,layer,strength) {
  const {base,emis,occ,rough,bump,envK,wetRefl}=NQP;
  const p=W.xz,up=smoothstep(.45,.91,N.y),close=foot.x.mul(up).toVar(),wall=foot.y.mul(up).toVar();
  const q=vec2(p.x.mul(.8).sub(p.y.mul(.6)),p.y.mul(.8).add(p.x.mul(.6))).toVar();
  const width=max(fwidth(p).x,fwidth(p).y).toVar();
  const grain=vn(p.mul(29)).toVar(),erosion=vn(p.mul(2.44)).toVar();
  const dirt=float(.5).toVar(),breaks=float(0).toVar(),pool=vn(p.mul(.321)).toVar();
  const slow=vn(p.mul(.093)).toVar();
  if(detail)If(NQN.uTexOn.greaterThan(.5),()=>{
    dirt.assign(wearSample(p.mul(.161),0));
    const scar=wearSample(q.mul(.102),1);
    const damage=smoothstep(.14,.81,slow.add(erosion.mul(.22)));
    breaks.assign(scar.mul(damage).mul(paving?.63:1.2));
    pool.assign(wearSample(p.mul(.0921),3).mul(.61).add(wearSample(q.mul(.043),3).mul(.39)));
  });
  const radius=length(p).toVar(),axis=min(abs(p.x),abs(p.y)).toVar();
  const track=abs(axis.sub(2.55)).toVar();
  const tread=smoothstep(.079,.287,abs(track.sub(.83)).add(grain.mul(.051))).oneMinus()
    .mul(smoothstep(15,19,radius)).mul(smoothstep(.21,.67,slow)).mul(paving?.43:.83).toVar();
  const sand=clampT(dirt.mul(.46).add(grain.mul(.24)).add(erosion.mul(.3)),0,1).toVar();
  const silt=clampT(close.mul(.65).add(wall.mul(.36)).add(smoothstep(.59,.81,dirt).mul(.53)),0,1)
    .mul(sand.mul(.96).add(.33)).mul(up).toVar();
  // Depressions meet a shared water table. The narrow transition at the
  // shoreline gives the wet aggregate a different response to standing water.
  const depth=pool.mul(.72).add(slow.mul(.12)).add(erosion.mul(.105)).add(grain.mul(.055))
    .add(close.mul(.081)).add(tread.mul(.067)).add(occ.oneMinus().mul(.061)).sub(wall.mul(.09)).toVar();
  const level=depth.add(wet.mul(.195)).toVar();
  const film=smoothstep(.45,.693,level).mul(wet).mul(up).toVar();
  const water=smoothstep(.656,.716,level).mul(wet).mul(up).toVar();
  const mark=float(0).toVar();
  const chips=smoothstep(.34,.557,sand.add(film.mul(.042))).mul(breaks.oneMinus()).toVar();
  if(paving){
    // The stock interlocking blocks already have their own mortar and bevels.
    // Keep only the circular drainage slot and worn traffic paint above them.
    const ring=smoothstep(.038,.061,abs(abs(radius.sub(16)).sub(.18))).oneMinus();
    const stripe=smoothstep(.061,.081,abs(axis.sub(3.1))).oneMinus()
      .mul(smoothstep(16.3,16.45,radius)).mul(smoothstep(38,40,radius).oneMinus());
    mark.assign(max(ring,stripe).mul(chips));
    const slot=smoothstep(.011,.027,abs(radius.sub(15.69))).oneMinus().mul(smoothstep(.022,.09,width).oneMinus());
    const bounce=exp(abs(radius.sub(16)).mul(-1.72)).mul(erosion.mul(.49).add(.35));
    const core=exp(max(radius.sub(4),0).mul(-.63));
    emis.addAssign(vec3(.29,.114,.027).mul(bounce).add(vec3(.018,.254,.352).mul(core)).mul(NQN.uNeon));
    emis.addAssign(vec3(.81,.41,.115).mul(mark).mul(NQN.uGrid).mul(.28));
    base.mulAssign(vec3(1.915,1.936,1.685).mul(slot.mul(-.69).add(1)));
    base.assign(mix(base,vec3(.689,.412,.103),mark));
    breaks.addAssign(slot.mul(.87));
  }else{
    // Worn lane dashes, narrow edge lines and wheel polish. Each major
    // street runs along a different axis. Leave intersections clear.
    const along=max(abs(p.x),abs(p.y)),active=smoothstep(41,43,along).mul(smoothstep(141,158,p.y).oneMinus());
    const mid=smoothstep(.071,.091,axis).oneMinus().mul(stepT(.475,fract(along.div(6))));
    const edge=smoothstep(.055,.07,abs(axis.sub(5.53))).oneMinus();
    const lane=max(mid,edge.mul(.71)).mul(active).mul(chips);
    const crossing=abs(min(abs(p.y.sub(116)),abs(p.y.sub(142))).sub(4.22));
    const patch=smoothstep(.51,.56,crossing).oneMinus().mul(smoothstep(4.9,5,abs(p.x)).oneMinus())
      .mul(smoothstep(.24,.3,abs(fract(p.x.div(1.13).add(.5)).sub(.5))).oneMinus());
    mark.assign(max(patch.mul(chips),lane).mul(.86));
    base.mulAssign(vec3(1.22,1.19,1.117));
    base.assign(mix(base,mix(vec3(.49,.467,.394),vec3(.66,.411,.093),mid),mark));
    emis.addAssign(vec3(.86,.53,.14).mul(lane).mul(NQN.uGrid).mul(.155));
    const wild=smoothstep(128,162,p.y).mul(stepT(abs(p.x),40));
    const gravel=wild.mul(smoothstep(.35,.67,vn(p.mul(.35)).add(wild.mul(.36))));
    base.assign(mix(base,vec3(.12,.105,.085).mul(sand.mul(.87).add(.56)),gravel));
    water.mulAssign(gravel.mul(-.72).add(1));
  }
  const tint=vec3(1.02,.994,.952).mul(dirt.mul(.52).add(slow.mul(.29)).add(.614));
  const soil=mix(vec3(.071,.06,.045),vec3(.153,.127,.094),grain);
  base.assign(mix(base.mul(tint),soil,silt.mul(.54)));
  const fissure=clampT(breaks,0,1).toVar();
  base.mulAssign(film.mul(-.41).add(1).mul(water.mul(-.29).add(1)).mul(tread.mul(-.26).add(1))
    .mul(fissure.mul(-.87).add(1)).mul(close.mul(-.37).add(1)));
  bump.assign(grain.mul(.00194).add(dirt.mul(.0036)).add(erosion.mul(.0031)).add(mark.mul(.0007))
    .sub(fissure.mul(.0072)).mul(water.mul(-.96).add(1))
    .add(nqRipple(p.mul(2.08),time).mul(water).mul(.0026).mul(NQN.uRain)));
  rough.assign(mix(mix(paving?.715:.845,.492,film),.328,water).add(silt.mul(.087))
    .sub(tread.mul(.092)).add(sand.sub(.5).mul(.137)));
  envK.assign(NQN.uEnvK.mul(film.mul(.14).add(.96)).mul(close.mul(-.47).add(1)));
  wetRefl.assign(clampT(film.mul(.167).add(water.mul(.879)).mul(silt.mul(-.58).add(1)),0,.99));
  layer.assign(paving?5:0);
  strength.assign(water.mul(-.818).add(1).mul(mark.mul(-.39).add(1)).mul(paving?.91:.98));
}

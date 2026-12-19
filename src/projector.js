// Projection onto the mist above the fountain. These three geometries use
// a dedicated light-only pass. They do not write depth, draw opaque surfaces,
// cast shadows or hide an infected behind an illuminated arc.
let projectionMaterial;
function buildProjection(){
  const ice=[.48,.92,1],white=[1,1,1];
  const g=new Geo();
  g.ring(null,ice,1,31,1,.0136,192,6);
  g.ring(null,ice,.41,31,.971,.0038,160,4);
  for(let i=0;i<96;i++){
    const a=i*TAU/96,long=i%8===0,len=long?.077:i%2?.021:.036;
    const r=.96-len*.5;
    g.box(M4.trs(M4.create(),r*Math.sin(a),0,r*Math.cos(a),0,a,0,long?.013:.0056,.006,len),long?white:ice,long?.82:.46,31);
    if(long)g.ring(M4.trs(M4.create(),1.004*Math.sin(a),0,1.004*Math.cos(a),0,a,0,1,1,1),white,.96,31,.029,.0049,14,4);
  }
  MESH.holoRing=g.build();
  const c=new Geo();
  c.sphere(null,white,1,32,32,18);
  for(let j=-3;j<=3;j++){
    const y=j*.154;
    c.ring(M4.trs(M4.create(),0,y,0,0,0,0,1,1,1),ice,.65,31,Math.sqrt(.44-y*y),.012,40,4);
  }
  MESH.holoCore=c.build();
  const fan=new Geo();
  fan.cyl(null,ice,.21,33,54,.5,.056,false);
  fan.cyl(null,white,.11,33,24,.283,.059,false);
  fan.cyl(null,white,.72,34,16,.0034,.008,false);
  MESH.holoFan=fan.build();
}
function projectorGPU(){
  if(projectionMaterial)return projectionMaterial;
  const m=basicGPU({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  m.forceSinglePass=true;
  m.positionNode=batchPosition;
  m.outputNode=Fn(()=>{
    const W=positionWorld,L=attribute('position','vec3'),q=attribute('nqm','vec2'),time=NQN.uTime;
    const facing=abs(dot(normalize(normalWorldGeometry),normalize(cameraPosition.sub(W))));
    const row=W.y.mul(23).sub(time.mul(1.87)),resolved=smoothstep(.15,.48,fwidth(row)).oneMinus();
    const aperture=cos(row.mul(6.283185)).mul(resolved).mul(.29).add(.896);
    const sweep=fract(W.y.mul(.17).sub(time.mul(.23)));
    const flare=pow(max(0,sweep),24);
    const k=facing.mul(.53).add(.47).mul(aperture).mul(q.x).toVar();
    If(q.y.greaterThan(32.5),()=>{
      const h=L.y.add(.5),theta=atan(L.z,L.x.add(.000001));
      const scatter=vn(vec2(theta.mul(24).add(time.mul(.12)),h.mul(.92))).toVar();
      const caustic=pow(scatter,3).mul(1.14).add(.104);
      const intensity=select(q.y.greaterThan(33.5),float(.291),caustic.mul(.649));
      k.assign(mix(1,.023,smoothstep(0,.93,h)).mul(intensity).mul(q.x).mul(aperture));
    }).ElseIf(q.y.greaterThan(31.5),()=>{
      const band=sin(W.y.mul(56).add(time)).mul(.29).add(.715);
      k.mulAssign(band.mul(facing.mul(-.6).add(.86)));
    }).Else(()=>{
      // Faint scanning interference travels round the ring. Gaps between
      // segments shrink in the distance to avoid shimmer on the skyline.
      const a=atan(L.x,L.z.add(.00001)).mul(3.819719);
      const gap=smoothstep(.015,.057,abs(fract(a).sub(.5)));
      const fine=smoothstep(.14,.39,fwidth(a)).oneMinus();
      const grazing=smoothstep(.07,.88,facing);
      k.mulAssign(mix(1,gap,fine).mul(grazing.mul(.63).add(.37)));
    });
    const air=exp(length(W.sub(cameraPosition)).mul(NQN.uFogDen).mul(-1.5));
    const col=attribute('iEmit','vec3').mul(attribute('color','vec3')).mul(.74).mul(NQN.uDyn);
    return vec4(col.mul(mix(1,.31,PRU.day)),clampT(k.mul(air).mul(flare.mul(.75).add(.78)),0,.95));
  })();
  projectionMaterial=m;
  return m;
}

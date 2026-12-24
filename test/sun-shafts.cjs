// Sunlight in the air, Photorealism. Each view is drawn as shipped, with the sun's scattering removed, and the
// difference is measured, so "are the shafts visible?" has a number as well as a picture. From the repo root:
//   Q=2 LOOK=photo H=1080 node test/rebirth.cjs build/shafts webgpu test test/sun-shafts.cjs
const fs=require('node:fs'),path=require('node:path');
const E=-Math.PI/2,SUN=-1.083;               // yaw east, and yaw straight at the sun
const VIEWS={
  hallEast:[-7,219,E,.02,1.16],              // across the hall to the shoji wall the sun is behind
  hallDoor:[-3.18,221.36,-.75,-.02,1.16],    // back toward the door from inside
  hallLong:[-6.5,215,-1.9,.0,1.16],
  hallBeam:[-5.4,215.7,-1.25,-.02,1.16],     // west of the door, looking up the beam
  hearth:[1.2,219.6,.35,-.05,1.16],          // from the hearth to the door, across the beam
  veranda:[0,214.6,-.55,.05,1.16],
  gate:[-6,204,SUN,.12],                     // garden, into the sun
  canopy:[-14,186,SUN,.16],
  path:[-3,176,-.8,.12],
  pond:[-19.7,198.9,SUN,.1],
  plaza:[0,26,SUN,.1],
  street:[-20,-55,SUN,.12],
  reception:[-104,93,SUN,.06],               // other rooms the sun can reach
  warehouse:[180,-36,SUN,.05],
  refinery:[217,140,SUN,.04],
};
module.exports=async(p,save)=>{
  const only=process.env.VIEWS?.split(','),out=process.argv[2],meta={};
  await p.evaluate(()=>{resetScene([0,170,Math.PI]);NQ.renderOnce()});
  await p.waitForFunction(()=>NQ.PR.state==='ready'&&NQ.REFLECT.ready,null,{timeout:180000});
  for(const [name,c] of Object.entries(VIEWS)){
    if(only&&!only.includes(name))continue;
    const r=await p.evaluate(async ({c,dust})=>{
      const N=NQ,T=N.THEMES[N.SETTINGS.look];resetScene(c);
      if(T.pr){N.PR.k=1;Object.assign(N.WX,{state:'clear',forced:'clear',precip:0,wet:.35})}
      N.DBG.noVM=true;if(dust!=null)T.dust=dust;
      const px=()=>{const g=document.createElement('canvas');g.width=480;g.height=270;const x=g.getContext('2d',{willReadFrequently:true});
        x.drawImage(document.querySelector('#gl'),0,0,480,270);return x.getImageData(0,0,480,270).data};
      const draw=()=>{for(let i=0;i<14;i++)N.renderOnce();return [snap(),px()]};
      const [on,a]=draw(),keep=T.shaft;T.shaft=[0,0,0];
      const [off,b]=draw();T.shaft=keep;
      const d=[];for(let i=0;i<a.length;i+=4)d.push((a[i]-b[i])*.2126+(a[i+1]-b[i+1])*.7152+(a[i+2]-b[i+2])*.0722);
      d.sort((x,y)=>x-y);const at=f=>+d[Math.floor(f*(d.length-1))].toFixed(1);
      return {on,off,lift:{p10:at(.1),p50:at(.5),p90:at(.9),p99:at(.99)}};   // 8-bit display levels added by the sun in the air
    },{c,dust:process.env.DUST?+process.env.DUST:null});
    for(const k of ['on','off'])fs.writeFileSync(path.join(out,name+'-'+k+'.jpg'),Buffer.from(r[k],'base64'));
    meta[name]=r.lift;console.log(name,JSON.stringify(r.lift));
  }
  // Walk from the garden into the hall and back out at 60 Hz: the dust must ease in and out, never jump.
  if(!only||only.includes('walk')){
    const walk=await p.evaluate(()=>{
      const N=NQ,real=performance.now.bind(performance);let t=real();performance.now=()=>t;
      N.EYE.live=true;const d=[];
      try{for(let i=0;i<400;i++){const u=i/399,z=185+(u<.5?u:1-u)*2*32;t+=1000/60;N.pose({...home,x:0,z,y:z>211.5?1.16:0,yaw:Math.PI,pitch:0});N.renderOnce();d.push(N.SHAFT.dust.value)}}
      finally{performance.now=real;N.EYE.live=false}
      const want=N.THEMES[N.SETTINGS.look].dust||0;
      return {want,start:d[0],peak:Math.max(...d),end:d.at(-1),step:Math.max(...d.map((v,i)=>i?Math.abs(v-d[i-1]):0))};
    });
    meta.walk=walk;console.log('walk',JSON.stringify(walk));
    if(walk.peak<walk.want*.98||walk.start>walk.want*.2||walk.end>walk.want*.2||walk.step>walk.want*.06+1e-9)throw Error('Room dust does not ease: '+JSON.stringify(walk));
  }
  save('sun-shafts',meta);
};

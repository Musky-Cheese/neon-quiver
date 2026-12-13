// Matched game cameras. NQ pose is [x,z,yaw,pitch,feetY] in metres/radians.
const fs=require('node:fs'),path=require('node:path');
const matched={
  pond:[-19.7,198.9,-.886,-.279], river:[-1.54,158.55,1.286,-.495,.38],
  entry:[0,213.92,Math.PI,-.14,1.16], hearth:[2.85,216.25,2.395,-.29,1.16], reverse:[-3.18,221.36,-.96,-.23,1.16],
  approach:[.4,151.65,-3.065,-.11], crossing:[-8,160.89,-1.224,-.17],
  terrace:[-11,191.6,2.12,-1.35,13], flood:[-110,-93,-.67,-.12],
};
const views={...matched, lake:[-16,235,-2.76,.015], pier:[8,298,.275,-.05,.264], high:[-21,229,-2.7,-.64,39],
  lookout:[-16,233.3,-2.70,.04], night:[44,265,2.19,-.019], pavilion:[10,308,0,-.08], view:[10,297.68,.27,0,.264], fire:[3,219.3,1.53,-.33,1.16],gate:[0,211.36,Math.PI,.14,0],west:[-46,264,-2.08,.03], east:[41,264,1.88,-.08], grass:[-16.5,224,-2.95,-.07],
  channel:[-4.1,159,-1.6,-.03,-1.03], shallows:[-13,197.4,.26,-.96], ripple:[-16.1,195.8,-.8,-.022,-1.03],
  riverHigh:[-5,157.65,-1.81,-1.05,7], edge:[-15,238.6,-2.78,-.04,-1.03]};
module.exports=async(p,save)=>{
 const out=process.argv[2], poses=[], filter=process.env.VIEWS?.split(',');
 const shoot=async(name,coords,look='neon',weather='dry')=>{
  if(filter&&!filter.includes(name))return;
  const [jpg,programs]=await p.evaluate(({coords,look,weather})=>{
    const N=NQ;N.setTheme(look);resetScene(coords);
    Object.assign(N.WX,{forced:weather,state:weather,precip:weather==='dry'?0:.68,wet:weather==='dry'?.14:1,
      wind:weather==='dry'?.15:.4,snow:weather==='snow'?1:0,cover:weather==='snow'?.95:0});
    N.run(6);N.pose(home);for(let i=0;i<12;i++)N.renderOnce();
    return [snap(),N.renderer.info.memory.programs];
  },{coords,look,weather});
  fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64'));
  poses.push({name,coords,look,weather,programs});
 };
 for(const [name,cam] of Object.entries(process.env.ORIGINAL?matched:views))await shoot(name,cam);
 for(const key of ['pond','river','lake','crossing','high','hearth','ripple','channel']){
   if(process.env.ORIGINAL&&!matched[key])continue;
   await shoot(key+'-noir',views[key],'noir','rain');
   await shoot(key+'-rain',views[key],'neon','rain');
 }
 if(!process.env.ORIGINAL)for(const look of ['noir','smog','dawn','amber','blackout']){
   await shoot('sky-'+look,views.lake,look);
   await shoot('hall-'+look,views.hearth,look);
 }
 await shoot('snow',views.pond,'neon','snow');
 save('shots',poses);console.log(poses.length,'captures',Array.from(new Set(poses.map(x=>x.programs))));
};

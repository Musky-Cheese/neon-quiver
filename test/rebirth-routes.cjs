// Scripted input route checks. Teleport to each route's start once, then
// drive W with a bounded look rate at 72 Hz. Retain every third step for film.
const fs=require('fs'),path=require('path');
// Follow each physical spiral from the back of the tank to its cap.
function climb(x){
 const points=[];
 for(let i=-5;i<=56;i+=3){
   const a=-2.42+i*.323/7.63;
   points.push([x+Math.sin(a)*7.69,84+Math.cos(a)*7.69]);
 }
 return [...points,[x,91.76],[x,90.2],[x,87]];
}
const routes={
 control:[[204,128.54],[217.79,128.54],[217.79,134],[223.01,134],[223.01,128.1],[221.56,128.1],[221.56,122]],
 opsLoop:[[221.56,122],[221.56,128.55],[223.37,128.55],[223.37,139.82],[217.43,139.82],[217.43,128.51],[209,128.51]],
 haul:[[108.9,116],[133,116],[161,116],[198,116],[206,116],[206,85],[206,51]],
 plant:[[140,113],[140,99],[140,93.6],[140,85],[142.7,76.8],[155,75.5]],
 pier:[[208,86],[215.7,86],[215.7,100],[212.4,106.5],[212.4,116]],
 delivery:[[165,116],[163,123],[163,131],[158,131],[133,131],[128,131],[124.7,126],[124.7,117]],
 stair126:climb(126),stair153:climb(153),
 station:[[-.25,-52],[-.25,-83],[-.25,-111],[-.25,-143],[4.25,-143],[4.25,-148.75],[-4.75,-148.75],[-4.75,-154]],
 overpass:[[-15.25,-111],[-15.25,-132],[-15.25,-152],[-15.25,-189.3]],
 warrens:[[-68,0],[-89,0],[-89,-4.64],[-100.98,-4.64],[-100.98,-7.34],[-108.84,-7.34],[-108.84,7.34]],
 market:[[75,1],[97,1],[126,1],[141,2.7],[160,3]],
 port:[[145,-3],[169,-3],[177,0],[222,0],[235,0],[240,0]],
 ship:[[217,0],[235,0],[235,-34],[217,-34]],
 nexus:[[-91,29],[-91,66],[-104,76],[-104,96],[-111,99],[-111,116],[-76,116],[-55,116]],
 hospital:[[-126,97],[-126,114],[-126,129],[-126,140.3],[-119,140.3],[-110,132]],
 bridge:[[-108.84,-7.34,6.6],[-108.84,7.34],[-109,12]],
 theatre:[[-126,114,4.2],[-122.5,114],[-122.5,109],[-119,109]],
 research:[[-126,129,8.4],[-122.5,129],[-122.5,135],[-111,135],[-111,133],[-104,133],[-104,123]],
 suburbs:[[0,100],[0,126],[0,151],[0,175]],
 metro:[[-90,0],[-90,-35],[-90,-69]],
 metroCar:[[-108,-106.75],[-99.25,-106.75],[-99.25,-97.75],[-108,-97.75]],
 garden:[[0,165],[0,188]],
 freight:[[49,-98],[108,-98],[154,-98]],
 refinery:[[49,116],[76,113.6],[89,113.6],[110,116]],
 spawn:[[0,14],[0,6]],
 northAvenue:[[0,-27],[0,-65]],
 westAvenue:[[-26,0],[-77,0]],
 southAvenue:[[0,27],[0,92]],
 eastAvenue:[[29,0],[78,0]],
 metroYard:[[-92,-96],[-25,-96]],
 yardFreight:[[22,-97],[63,-97]],
 freightPort:[[155,-98],[202,-98],[202,-28]],
 portRefinery:[[208,22],[208,89]],
 cottage:[[-40,115],[-40,103]],
 ...JSON.parse(process.env.PATHS||'{}')
};
module.exports=async(p,save)=>{
 const report={};const video=process.env.RECORD;
 for(const name of process.env.ONLY?.split(',')||Object.keys(routes)){
  const steps=await p.evaluate(({pts,video})=>{
   const N=NQ,P=N.PLAYER,K=N.INPUT.keys,[x,z,y=0]=pts[0];
   const bearing=(dx,dz)=>Math.atan2(-dx,-dz);
   const theta=bearing(pts[1][0]-x,pts[1][1]-z);
   resetScene([x,z,theta,0,y]);N.navUpdate(x,z);
   let index=1,best=Infinity,last=0,tick=0;const trace=[];
   const states=[];
   while(index<pts.length&&tick-last<150&&tick<7200){
    const [a,b]=pts[index],dx=a-P.x,dz=b-P.z,dist=Math.hypot(dx,dz);
    if(dist<.54){index++;best=Infinity;last=tick;continue}
    if(dist<best-.15){best=dist;last=tick}
    const angle=bearing(dx,dz)-P.yaw,delta=Math.atan2(Math.sin(angle),Math.cos(angle));
    P.yaw+=Math.max(-.039,Math.min(.039,delta));
    K.KeyW=Math.abs(delta)<.39;
    P.pitch+=((P.y>.4?-.087:.041)-P.pitch)*.03;
    if(video)states.push([P.yaw,P.pitch,K.KeyW]);
    N.step(1/72);tick++;
    if(tick%12===0)trace.push([P.x,P.z,P.y]);
   }
   K.KeyW=false;
   const final=[P.x,P.z,P.y];
   if(video){window.states=states;resetScene([x,z,theta,0,y]);N.navUpdate(x,z);for(let i=0;i<10;i++)N.renderOnce()}
   return {complete:index===pts.length,next:pts[index],final,peak:Math.max(...trace.map(t=>t[2])),tick,trace};
  },{pts:routes[name],video});
  if((name==='stair126'||name==='stair153')&&steps.final[2]<11)steps.complete=false;
  const {trace,...result}=steps;console.log(name,JSON.stringify(result));report[name]=steps;
  if(video){
   const dir=path.join(video,name);fs.mkdirSync(dir,{recursive:true});
   for(let i=0;i<steps.tick;i+=24){
    const frames=await p.evaluate(i=>{
     const N=NQ,P=N.PLAYER,K=N.INPUT.keys,r=[];
     for(let j=i;j<Math.min(i+24,states.length);j++){
      [P.yaw,P.pitch,K.KeyW]=states[j];N.step(1/72);
      if(j%3===2){N.renderOnce();r.push(snap())}
     }K.KeyW=false;return r;
    },i);
    frames.forEach((jpg,k)=>fs.writeFileSync(path.join(dir,String(i/3+k).padStart(5,'0')+'.jpg'),Buffer.from(jpg,'base64')));
   }
   report[name].end=await p.evaluate(()=>[NQ.PLAYER.x,NQ.PLAYER.z,NQ.PLAYER.y]);
  }
 }
 save('walks',report);
 if(Object.values(report).some(t=>!t.complete))process.exitCode=1;
};

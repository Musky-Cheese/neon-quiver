// Warm identical frozen viewpoints long enough for 250ms light cross-fades.
// Keep the camera, weather, lens, simulation time and lamp clock repeatable
// when comparing two versions with different frame times.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const views={
  spawn:[0,14,0,.019],warren:[-12.9,95,-1.53,0],vendor:[91.5,-10.57,-1.22,-.157],
  plaza:[0,26,0,-.04],torii:require('./rebirth-cameras.json').torii,street:[-15,116,1.55,.07],
  ramen:[-12,43.7,3.14,-.06],lobby:[46.77,46.02,2.93,.055], station:[14,87.4,-2.9,.11],
  shop:[80,1,-1.61,.01],gate:[0,69,Math.PI,-.04],stairs:[-67,0,1.57,.09],
  ...JSON.parse(process.env.EXTRA||'{}')
};
module.exports=async(page,save)=>{
 const log=[];
 for(const look of (process.env.LOOKS||process.env.LOOK||'noir').split(',')){
   await page.evaluate(k=>{NQ.SETTINGS.look=k;NQ.setTheme(k);resetScene([0,26,0]);NQ.renderOnce()},look);
   await page.waitForFunction(k=>NQ.REFLECT.key===k&&NQ.REFLECT.ready&&(k!=='photo'||NQ.PR.state==='ready'),look,{timeout:120000});
   for(const [i,name]of(process.env.VIEWS?.split(',')||Object.keys(views)).entries()){
     const {image,...rec}=await page.evaluate(({name,view,i,look})=>{
       const N=NQ;
       const prev=performance.now,random=Math.random;
       let t=1e6+i*10000,s=6116+i;
       try{
         performance.now=()=>t;
         Math.random=()=> (s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
         // Body-camera breathing uses elapsed combat time independently
         // of the frozen environment clock. Reset its phase per view.
         N.GAME.playT=0;
         resetScene(view);N.DBG.noVM=true;N.DREAD.next=1e6;N.DREAD.on=look==='blackout';N.PR.k=1;
         // Remove only simulated puffs from the preceding camera. Stable
         // volumetric atmosphere, lamp shadows and burning sources remain.
         N.particles(20);
         Object.assign(N.WX,{flash:0,wind:.32,gust:0,flowX:.30,flowZ:.11,wet:look==='photo'?.45:1,state:look==='photo'?'dry':'rain',precip:look==='photo'?0:.65,cover:0});
         Object.assign(N.LENS,{t:-1,chk:0,shell:0,powder:0,frost:0,wet:0,run:0});
         for(let j=0;j<22;j++){t+=62.5;N.pose(home);N.renderOnce()}
         const image=document.querySelector('#gl').toDataURL('image/png').split(',')[1];
         return {image,look,name,camera:[...N.camera.matrixWorld.elements,N.camera.fov],expo:N.GRADE_U.uExpo.value,active:N.WORLD.lights.filter(l=>l.fw>0).length,lights:N.NEON_L.near.length};
       }finally{performance.now=prev;Math.random=random;N.DBG.noVM=false;}
     },{name,view:views[name],i,look});
     assert.ok(image.length>12000,name+' blank');
     fs.writeFileSync(path.join(process.argv[2],look+'-'+name+'.png'),Buffer.from(image,'base64'));
     log.push(rec);
   }
   save('parity',log);console.log('Settled',look,log.length);
 }
};

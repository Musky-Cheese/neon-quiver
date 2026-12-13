// Run via test/rebirth.cjs <output> webgpu test test/overcharge-views.cjs.
// Same game-camera inputs on both checkouts. DOM screenshots include the real HUD.
const fs=require('fs'),path=require('path'),out=path.resolve(process.argv[2]);
const types=['standard',null,'blast','piercer','cryo',null,'splitter','shock','tracer'];
const poses={
 pawn:[16.1507,34.5,Math.PI,.196],conbini:[-27.5275,34.5,Math.PI,.196],ramen:[-12.0585,34.5,Math.PI,.196],
 'pawn-in':[16.1507,43.74,Math.PI,.02],'conbini-in':[-27.5275,43.74,Math.PI,.02],'ramen-in':[-12.0585,43.74,Math.PI,.02],
 'bar-in':[-47.74,43.74,Math.PI,0],'cafe-in':[32.61,43.74,Math.PI,0],
 'tree-west':[-28.4,142,.085,.13],'tree-east':[14.8,116,3.48,.17],'tree-lane':[-9.6,126.8,1.57,.13],
 fire:[-86,-4.9,0,0],cache:[-33,37,0,-.32],terminal:[7.69,7.14,-.6,-.10],
 'ramen-counter':[-12.5,45.5,3.04,-.08],'pawn-stock':[14.15,45.3,2.17,-.055],'conbini-stock':[-27.52,47.63,Math.PI,-.08],
 storm:[0,26,0,.08],garden:[2,132,3.28,.239],bow:[0,26,0,-.06]
};
module.exports=async(p,save)=>{
 const dom=name=>p.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:94,animations:'disabled'});
 const jpg=(name,d)=>fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(d,'base64'));
 const filter=process.env.FRAMES?.split(','),want=k=>!filter||filter.includes(k);
 if(process.env.SURVEY)await require('./overcharge-survey.cjs').audit(p,save);
 save('cameras',poses);
 await setup(p);
 for(const look of ['neon','noir','smog','dawn','amber','blackout']){
  for(const [k,a] of Object.entries(poses)){
   if(look!=='neon'&&!['pawn','conbini','ramen','pawn-in','conbini-in','ramen-in'].includes(k))continue;
   const key=look+'-'+k;if(!want(key))continue;
   const data=await p.evaluate(({a,k,look})=>{
    prep(a,look);const N=NQ;
    if(k==='fire')N.run(115);
    if(k==='storm'){Object.assign(N.WX,{state:'downpour',forced:'downpour',precip:1,storm:1,wind:.9});Object.assign(N.LENS,{wet:.96,run:.86,t:7})}
    if(k==='bow')N.bow('drawing',.86,7);
    N.renderOnce();return snap();
   },{a,k,look});jpg(key,data);
  }
  console.log(look);
 }
 for(const [i,id] of [...types.entries(),[-1,'health']]){
  if(!id||!want('pickup-'+id))continue;
  jpg('pickup-'+id,await p.evaluate(i=>{
   prep([0,30,0,-.39]);NQ.PICKUPS.push({kind:i<0?'health':'ammo',at:Math.max(i,0),x:0,z:28.12,t:1.27});
   NQ.renderOnce();return snap();
  },i));
 }
 if(want('hud')){await p.evaluate(()=>{NQ.play();NQ.run(145);NQ.renderOnce()});await dom('hud')}
 const hits={};
 for(const [i,id] of types.entries()){
  if(!id||!i||!want('fx-'+id))continue;
  hits[id]=await p.evaluate(({i,id})=>{const N=NQ;stageShot(i,id);
   N.run([0,0,26,7,43,0,7,18,21][i],1/90);N.renderOnce();
   return {shots:N.GAME.shots,hits:N.GAME.hits,projectiles:N.PROJ.length,arcs:N.ARCS.length};},{i,id});
  await dom('fx-'+id);console.log(id,hits[id]);
 }
 save('shots',hits);
 if(want('armory')){
  await p.evaluate(()=>{const N=NQ;N.play();prep([0,26,0]);Object.assign(N.LOADOUT.levels,{piercer:1,cryo:1});
   N.LOADOUT.equipped=['piercer','cryo'];Object.assign(N.GAME,{wave:1,scrap:640,intermission:true,interT:60});N.GAME.openShop();N.armoryPick('cryo')});
  const cell=p.locator('[data-act="item:cryo"]');
  if(await cell.count())await cell.first().click();
  await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);await dom('armory');
 }
};
module.exports.poses=poses;
module.exports.setup=setup;
async function setup(p){
 await p.evaluate(()=>{
  window.prep=(a,look='neon')=>{
   const N=NQ,select=document.getElementById('look2');
   if(N.SETTINGS.look!==look){select.value=look;select.dispatchEvent(new Event('change'))}
   if(N.SETTINGS.look!==look)throw Error('Look switch failed');
   let seed=991;Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
   resetScene(a); Object.assign(N.WX,{state:'rain',forced:'rain',precip:.6,snow:0,wet:1,cover:0,flash:0,wind:.4,gust:0,storm:0});
   Object.assign(N.LENS,{wet:0,run:0,frost:0,chk:0,t:-1}); N.bow('ready',0,0);
   Object.assign(N.GAME,{intermission:false,toSpawn:1,spawnT:99,interT:0,bannerT:0,toasts:[],time:7});
   for(let i=0;i<14;i++)N.renderOnce();
  };
  window.stageShot=(i,id)=>{
   const N=NQ;N.play();N.particles(20);N.run(50);N.particles(20);prep([0,30,0,-.044]);N.LOADOUT.levels[id]=3;N.LOADOUT.equipped=[id];N.PLAYER.ammo[i]=10;
   for(const [x,z] of [[0,21],[-2.2,20],[2.1,21],[-.3,18],[1.7,18]])N.spawnZombie('walker',x,z,9);
   N.run(5);N.bow('ready',0,i);N.renderOnce();N.fire(i);
  };
 });
}

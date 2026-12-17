// LOOK=photo Q=2 H=1080 node test/rebirth.cjs build/check webgpu test test/photoreal-check.cjs
// FRAMES=0 for capture only. Timings are browser frame intervals, including presentation pacing.
const fs = require('node:fs'), path = require('node:path');
module.exports = async (page, save) => {
  await page.evaluate(() => { resetScene([0,170,Math.PI]); NQ.renderOnce(); });
  await page.waitForFunction(() => ['ready','missing'].includes(NQ.PR.state));
  const report = await page.evaluate(() => {
    const N = NQ, pr = N.PR;
    if (pr.state !== 'ready' || pr.note || !pr.mat || !pr.meshes.length) throw Error(pr.note || 'No charts');
    const charted = () => pr.meshes.every(m => m.material === pr.mat);
    if (!charted()) throw Error('Charts missing on first load');
    let floor = 0;
    for (const {geometry:g} of pr.meshes) {
      const a = g.attributes, p = a.position, idx = g.index.array;
      for (let i=0; i<idx.length; i+=3) {
        const v = idx[i];
        if (Math.abs(p.getY(v)-1.16)>.001 || a.normal.getY(v)<.99) continue;
        const ids = [v,idx[i+1],idx[i+2]], xs = ids.map(j=>p.getX(j)), zs = ids.map(j=>p.getZ(j));
        if (Math.min(...zs)<213 || Math.max(...zs)>225 || Math.abs(Math.max(...xs)-Math.min(...xs)-18)>.001) continue;
        if (Math.abs(Math.max(...zs)-Math.min(...zs)-.188)>.001) continue;
        if (ids.some(j=>a.uv1.getX(j)<0)) throw Error('Uncharted floor triangle');
        floor++;
      }
    }
    if (floor !== 110) throw Error('Expected 110 floor triangles, got '+floor);
    N.setTheme('noir'); N.renderOnce();
    if (pr.meshes.some(m => m.material === pr.mat)) throw Error('Charts remained active');
    N.setTheme('photo'); N.renderOnce();
    if (!charted()) throw Error('Lost charts on reentry');
    pr.k = 1;
    return {floor, layout:pr.layout.hash, samples:pr.manifest.baked.samples, reentry:true};
  });
  console.log(report); save('verification',report);
  for (const [name,at] of Object.entries({pond:[-19.7,198.9,-.886,-.279],gate:[0,202.5,Math.PI,.05],hall:[0,213.92,Math.PI,-.14,1.16],hearth:[2.85,216.25,2.395,-.29,1.16]})) {
    const pair = await page.evaluate(at => {
      const N=NQ; resetScene(at); N.pose(home);
      return [0,1].map(k=>{
        // Freeze the automatic fade to compare only the indirect contribution.
        N.PR.state='loading'; N.PRU.on.value=k;
        for(let i=0;i<16;i++) N.renderOnce();
        N.PR.state='ready'; return snap();
      });
    },at);
    pair.forEach((jpg,i)=>fs.writeFileSync(path.join(process.argv[2],name+(i?'-baked':'-fallback')+'.jpg'),Buffer.from(jpg,'base64')));
  }
  const frames = Number(process.env.FRAMES ?? 600);
  if (!frames) return;
  const results = [];
  for (const look of (process.env.BENCH_LOOKS || 'photo').split(',')) {
    await page.evaluate(look=>{
      if(!NQ.THEMES[look]) throw Error('Unknown Look '+look);
      NQ.SETTINGS.look=look; NQ.setTheme(look); NQ.renderOnce();
      if (NQ.PR.on!==!!NQ.THEMES[look].pr) throw Error('Stale lighting');
    },look);
    for (const hall of [false,true]) for(let run=0;run<Number(process.env.RUNS||3);run++) {
      const row = await page.evaluate(async ({hall,frames})=>{
        const N=NQ, count=hall?12:36, times=[];
        const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())));
        const setup=()=>{
          resetScene(hall?[0,213.92,Math.PI,-.14,1.16]:[-11,201,0,-.12]);
          for(let i=0;i<count;i++) N.spawnZombie(i%4?'walker':'runner',hall?-4.5+(i%4)*3:-11+(i%9-4)*1.62,hall?217.5+Math.floor(i/4)*1.9:178+Math.floor(i/9)*2.21,5);
        };
        function tick(i){
          N.PLAYER.hp=N.PLAYER.maxHp;
          N.pose({...home,yaw:home.yaw+.18*Math.sin(i/39)});
          if(i%24===0){const type=[2,3,4,6][(i/24)%4]; N.PLAYER.ammo[type]=9; N.fire(type);}
          N.step(1/60); N.renderOnce();
        }
        setup();
        for(let i=0;i<100;i++){tick(i);await frame();}
        setup();
        let t=await frame();
        for(let i=0;i<frames;i++){tick(i);const end=await frame();times.push(end-t);t=end;}
        const sorted=times.slice().sort((a,b)=>a-b), avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
        const pct=q=>sorted[Math.ceil(q*frames)-1];
        return {scene:hall?'hall':'pond',start:count,end:N.ZOMBIES.length,frames,fps:1000/avg(times),low1:1000/avg(sorted.slice(-Math.ceil(frames*.01))),p95:pct(.95),p99:pct(.99),ms:times};
      },{hall,frames});
      row.look=look; results.push(row);save('combat',results);
      console.log(look,row.scene,run,row.fps,row.low1,row.p99,row.end);
    }
  }
};

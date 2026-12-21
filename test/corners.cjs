// node test/rebirth.cjs ../corners webgpu test test/corners.cjs
// Real street furniture, shops, fences, pillars and garden banks. One
// opponent at a time isolates route selection from pack interactions.
const assert=require('node:assert/strict');

module.exports=async(page,save)=>{
  const result=await page.evaluate(()=>{
    const n=NQ,g=n.GAME,p=n.PLAYER,input=n.INPUT;
    const rng=Math.random,keys=input.keys,held=input.mouseDown;
    // Player x,z; infected x,z; start height; appearance and gait seed.
    const lanes=[
      ['propped door',16.25403,117.78014,2.75,121.25,0,1772020],
      ['rear fence',-38.56966,96.27221,-45.25,86.75,0,2705572],
      ['pump',195.95213,89.61937,182.75,88.25,0,4699241],
      ['threshold',-2.03062,169.26799,7.25,155.75,.269,4099404],
      ['southern rail',-99.75524,104.85,-99.25,95.75,0,9681839],
      ['side gate',-53.35362,114.41898,-60.25,103.25,0,7890754],
      ['garden',27.19683,240.21204,13.25,230.75,0,9484611],
      ['long way round',-124.01648,91.555,-127.75,77.75,0,5915325],
      ['refinery',145.43928,81.38306,152.75,74.75,0,479569],
      ['yard',-10.69964,-85.5015,-12.25,-91.75,0,2718811],
      ['hedge',-55.64651,108.47487,-46.75,115.25,0,2861197],
      ['market',116.7564,12.1981,119.75,28.25,0,992923],
      ['porch',-36.48676,109.95,-39.75898,101.75,0,7946803],
      ['bank',-6.25,301.25,8.75,299.75,.264,2065384],
      ['post',127.25,-10.75,124.25,1.25,0,5728519],
      ['shop',-12.9,95,-3.58,95,0,3010535],
      ['oblique shop',-12.9,95.39,-3.58,94.22,0,3310424],
      ['low wall',218.4,94,227.72,94,0,38909],
      ['reverse wall',225.6,93.61,216.28,94.78,0,9014771]
    ];
    function spawn(lane,kind){
      let [,x,z,u,v,y,seed]=lane;
      n.clear();
      Object.assign(g,{time:20,playT:0,wave:3,intermission:true,bannerT:0,interT:1e5,
        state:'playing',toSpawn:0,breach:null});
      n.pose({x,y:0,z,eyeH:1.62,yaw:Math.atan2(x-u,z-v),captor:null,hp:100,dead:false,
        lastHurt:-99,vx:0,vy:0,vz:0,grounded:true,slide:0});
      n.navUpdate(x,z);
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      const a=n.spawnZombie(kind,u,v,3);
      Object.assign(a,{yaw:Math.atan2(x-u,z-v),y,floor:y,losT:0,sleep:0});
      return a;
    }
    const rows=[],bad=[];
    const check=(condition,label,info)=>{if(!condition)bad.push({label,...info})};
    try{
      n.noLoop(true);n.play();n.DREAD.on=false;input.keys={};input.mouseDown=false;
      for(const lane of lanes)for(const kind of ['walker','runner','brute']){
        const z=spawn(lane,kind);
        let peak=0,crossed=0,bends=0,seen=0,first=0,t=0;
        const name=lane[0];
        for(;t<43*60&&p.hp===100;t++){
          const x=z.x,w=z.z,old=z.vault;
          n.step(1/60);
          peak=Math.max(peak,Math.hypot(z.x-x,z.z-w));
          if(z.vault&&!old)crossed++;
          if(z.detour?.active)bends++;
          if(z.overCover)seen++;
          if(z.moveName&&!first)first=(t+1)/60;
          if(peak>1.3||!Number.isFinite(peak)||z.vault&&(z.moveName||p.hp<100))break;
        }
        const row={name,kind,peak,crossed,bends,seen,first,hp:p.hp,t:t/60,x:z.x,z:z.z};
        rows.push(row);
        check(peak<1.3&&first>0&&p.hp<100&&!z.vault,'no warp, legal approach and hit',row);
        if(name==='shop')check(seen&&crossed===1,'spot over the counter and cross once',row);
      }

      // Hitting a climber must be able to cancel the commitment before
      // landing. There must be no extra strike or escape from gravity.
      for(const kind of ['walker','runner','brute']){
        const z=spawn(lanes.find(l=>l[0]==='shop'),kind);
        for(let i=0;i<540&&!(z.vault?.t>.31);i++)n.step(1/60);
        check(!!z.vault,'entered mantle',{kind});
        if(!z.vault)continue;
        if(kind==='brute')n.dmgTest(z,1,'head',z.head,[1,0,0]);
        else n.dmgTest(z,1,'legs',z.knL,[1,0,0]);
        n.run(2);
        check(!z.vault&&!z.moveName&&z.vaultCd>0&&p.hp===100,'cancelled',{kind});
        n.run(31);
        check(Number.isFinite(z.head[1])&&Math.abs(z.y-z.floor)<.05,'returned to support',{kind});
      }
      return {rows,bad};
    }finally{
      Math.random=rng;input.keys=keys;input.mouseDown=held;
      n.play();resetScene([0,14,0,.02]);
    }
  });
  save('corners',result);
  assert.deepEqual(result.bad,[]);
  assert.equal(result.rows.length,57);
  assert.ok(result.rows.some(r=>r.bends&&r.t>10));
  console.log('Corners',result.rows.length,'approaches and 3 interrupted crossings');
};

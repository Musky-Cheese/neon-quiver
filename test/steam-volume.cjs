// node test/steam-volume.cjs
const fs=require('node:fs'),assert=require('node:assert/strict');
const compressed=fs.readFileSync('baked/steam.bin');
const hash=require('node:crypto').createHash('sha1').update(compressed).digest('hex').slice(0,10);
assert.ok(fs.readFileSync('game.js','utf8').includes('const STEAM_VER = "'+hash+'"'));
const a=require('node:zlib').gunzipSync(compressed);
const W=56,H=80,D=48,N=60;
assert.equal(a.length,W*H*D*N);
const base=t=>((Math.floor(t/12)*D*3+Math.floor(t/4)%3)*H*4+t%4)*W;
const diff=[];
for(let t=0;t<N;t++){
  const at=base(t),last=base((t+N-1)%N);
  let rho=0,delta=0,border=0;
  for(let z=0;z<D;z++)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=(z*H*3+y)*W*4+x;
    const v=a[at+i];
    if(!x||!z||x===W-1||z===D-1||y===H-1)border|=v;
    delta+=Math.abs(v-a[last+i]);
    rho+=v;
  }
  assert.equal(border,0,'density clips an exterior face at '+t);
  assert.ok(rho>W*H*D*.7&&rho<W*H*D*6,'unlit or flooded volume at '+t);
  diff.push(delta/(W*H*D));
}
// Include the wrap in the same bound as all other time steps.
const mean=diff.reduce((s,v)=>s+v,0)/N;
assert.ok(mean>.2&&diff.every(v=>v>mean*.55&&v<mean*1.55),'frozen frame or visible cut');
console.log({bytes:compressed.length,frames:N,meanChange:mean,wrapChange:diff[0]});

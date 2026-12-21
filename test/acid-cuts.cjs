// node test/acid-cuts.cjs
// Crossing trajectories have to meet in three dimensions AND in time.
const fs=require('node:fs'),assert=require('node:assert/strict');
const game=fs.readFileSync('src/game.js','utf8'),acid=fs.readFileSync('src/acid.js','utf8');
const physics=game.slice(game.indexOf('function roundHit('),game.indexOf('const FIRES ='));
const boxes=[],player={x:0,y:0,z:11,eyeH:1.62};
const {ZPROJ,prepareAcid,cutAcid,lobSpeed,updateZProj}=new Function('boxes','PLAYER',
  'const worldCandidates=()=>[boxes,[]],GAME={state:"playing"},clamp=(x,a,b)=>Math.min(b,Math.max(a,x));'+physics+
  acid.slice(0,acid.indexOf('function acidDrop('))+'\nfunction acidDrop(){}function fxRange(){return 0}\n'+
  'return {ZPROJ,prepareAcid,cutAcid,lobSpeed,updateZProj}')(boxes,player);
function fresh(delay=0){
  ZPROJ.length=0;
  const a={x:0,y:1.44,z:0,vx:0,vy:3,vz:13,t:0,delay};
  ZPROJ.push(a);
  return a;
}
const o={x:0,y:0,z:1,scale:1};
assert.equal(lobSpeed(o,player),13);
const roof={x0:-4,x1:4,y0:1.84,y1:3,z0:2,z1:10};
boxes.push(roof);assert.equal(lobSpeed(o,player),18);
roof.y0=1.575;assert.equal(lobSpeed(o,player),0);
boxes.length=0;
let tested=0;
for(const h of [20,24,30,55,60,75,90,120,144,165,240]){
  for(const delay of [0,.000731,.999/h]){
    for(const g of [9.5,.35*9.5]){
      for(let j=1;j<=24;j++){
        const t=.1+j*.02283,dt=1/h,hit=t+delay;
        for(const gap of [0,.102,.11,.27]){
          const a=fresh(delay);
          const px=0,py=1.44+t*(3-4.75*t)+gap,pz=13*t;
          for(let f=0;f*dt<hit+.04;f++){
            prepareAcid(dt);
            for(let start=0;start<dt-1e-10;start+=1/60){
              const ds=hit-(f*dt+start);
              const arrow={x:px-80*ds,y:py-.5*g*ds*ds,z:pz,vx:80,vy:g*ds,vz:0};
              cutAcid(arrow,start,Math.min(dt-start,1/60),g);
            }
            if(a.hit)break;
            updateZProj();
          }
          assert.equal(a.hit,gap<.105?'cut':null,[gap,h,delay,g,j].join('/'));
          if(a.hit)assert.ok(Math.abs(a.t+a.stop-t)<.0016);
          tested++;
        }
      }
    }
  }
}
// A pane between simultaneous travellers wins before a cut.
const a=fresh();
boxes.push({x0:-4,x1:4,y0:0,y1:3,z0:.37,z1:.39});
prepareAcid(.1);
const arrow={x:0,y:1.59,z:.5,vx:0,vy:0,vz:-1};
cutAcid(arrow,0,.1,9.5);
assert.equal(a.hit,'wall');
assert.ok(Math.abs(a.stop-.37/13)<1e-6);
// The same horizontal paths crossed at different times.
boxes.length=0;
const b=fresh();prepareAcid(.1);
cutAcid({x:-1.5,y:1.55,z:.71,vx:80,vy:0,vz:0},0,.08,9.5);
assert.equal(b.hit,null);
console.log(tested,'swept contacts and near misses checked');
// A thin screen between two parallel projectiles stops the cut even
// when both of their open lanes pass within a broadhead of each other.
{
  const f=fresh();
  boxes.push({x0:.037,x1:.044,y0:0,y1:3,z0:-.8,z1:2});
  prepareAcid(.09);
  cutAcid({x:.082,y:1.611,z:1.55,vx:0,vy:-1,vz:-16},0,.09,9.5);
  assert.equal(f.hit,null);
  boxes.length=0;
  cutAcid({x:.082,y:1.611,z:1.55,vx:0,vy:-1,vz:-16},0,.09,9.5);
  assert.equal(f.hit,'cut');
}
{
  const a=fresh(.05);prepareAcid(.05);
  cutAcid({x:0,y:1.44,z:0,vx:0,vy:0,vz:20},0,.05,9.5);
  assert.equal(a.hit,null);
  updateZProj();
  assert.equal(a.delay,0);
  assert.equal(a.t,0);
}
// Dodge across the shot. Compare the actual first contact to the
// analytic intersection of a 44 cm cylinder moving at running speed.
let dodges=0;
for(const hz of [20,30,45,60,75,90,144,240]){
  for(const vx of [-7.4,-4,3.3,7.66]){
    for(const delay of [0,.001,.91/hz]){
      for(const gap of [.1,.425,.4399,.4401,.46,.71]){
        player.z=6.1;
        const a=fresh(delay),vt=Math.hypot(13,vx),dt=1/hz;
        const intercept=delay+player.z/13,x=gap*vt/13;
        // Keep the intersection on the straight side of the capsule.
        a.vy=1.87;
        for(let j=0;j*dt<.74;j++){
          const x0=x+vx*(j*dt-intercept);
          player.x=x0+vx*dt;
          prepareAcid(dt,x0);
          if(a.hit)break;
          updateZProj();
        }
        if(gap>.44)assert.equal(a.hit,null);
        else{
          assert.equal(a.hit,'player');
          const closest=player.z/13-x*vx/(vt*vt);
          const expected=closest-Math.sqrt(.44**2-gap**2)/vt;
          assert.ok(Math.abs(a.t+a.stop-expected)<1e-8,[a.t+a.stop,expected,hz,vx,delay,gap].join('/'));
        }
        dodges++;
      }
    }
  }
}
console.log(dodges,'moving capsule contacts and dodges checked');

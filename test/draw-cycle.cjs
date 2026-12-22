// Run in the repository root. Sample the physical dimensions of both rigs.
// These are conservative capsule/section tests, not triangle intersections.
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=f=>fs.readFileSync('src/'+f+'.js','utf8').replaceAll('\r','');
const {B,bowFinger,hookFinger,DIGITS,drawGrip,servingDepth,handLoad,
  carryShaft,looseHand,stringStroke,sightWeight,AT}=new Function(
  src('engine').split('/* ---------------- renderer')[0]+'\n'+src('bow')+'\n'+src('fingers')+
  '\nreturn {B:BOW,bowFinger,hookFinger,DIGITS,drawGrip,servingDepth,handLoad,carryShaft,looseHand,stringStroke,sightWeight,AT}'
)();
const distance=(a,b)=>Math.hypot(...a.map((x,k)=>x-b[k]));
const range=()=>[Infinity,-Infinity];
const include=(r,x)=>{r[0]=Math.min(x,r[0]);r[1]=Math.max(x,r[1])};
function nearest(pts,i,metric){
  let best=Infinity;
  for(let j=0;j<3;j++){
    const a=pts[j],b=pts[j+1];
    assert(Math.abs(distance(a,b)-DIGITS[i][j])<1e-7);
    for(let t=0;t<=60;t++)best=Math.min(best,metric(...a.map((x,k)=>x+(b[k]-x)*t/60)));
  }
  return best;
}
const handle=range(),pinch=range(),departure=range();
for(let d=0;d<=50;d++)for(const rock of [0,.25,.65])for(let i=0;i<4;i++){
  const skin=nearest(bowFinger(i,d/50,rock),i,(x,y,z)=>{
    const h=23.8+(-y-11)*.068;
    return Math.hypot(x,z-12)*(1-h/Math.hypot(x/.78,z-12));
  });
  include(handle,skin);
  assert(skin>DIGITS[i][3]*.72 && skin<DIGITS[i][3]*1.24,'grip '+i+' '+skin);
}
for(const recurve of [false,true])for(const type of Object.values(AT))for(const relFrom of [.2,.6,1]){
  Object.assign(B,{type,recurve,relFrom,state:'release',draw:0,t:0});
  const t=stringStroke(relFrom,type,recurve);
  include(departure,t*1000);
  assert(t>.0001&&t<.011);
  const w=sightWeight(B);
  let last=servingDepth(B,0);
  for(let i=1;i<=280;i++){
    B.t=.0005*i;
    const z=servingDepth(B,0);
    if(B.t<t)assert(z<last&&z>.13);
    assert(z>.109&&z<.551);
    assert.equal(sightWeight(B),w);
    last=z;
  }
  assert(Math.abs(last-.13)<.001);
  assert.deepEqual(looseHand(B,.14),looseHand(B,.16));
  Object.assign(B,{state:'reload',carryOld:false,t:0});
  let prev=w;
  for(let i=0;i<=120;i++){
    B.t=i/120;
    const next=sightWeight(B);
    assert(next<=prev&&next>=0&&next>=prev-.03);
    prev=next;
  }
  assert.equal(prev,0);
}
const from=[.014,.02,.13];
for(const stow of [false,true]){
  Object.assign(B,{state:'reload',carryOld:stow,swapFrom:1});
  for(let i=stow?0:450;i<=(stow?450:1000);i++){
    const t=B.t=i/1000,grip=drawGrip(B);
    const n=[.014,.02,servingDepth(B,handLoad(B))];
    const {pos,dir}=carryShaft(t,n,stow);
    if(!i||i===1000)assert(distance(pos,n)<1e-10);
    const x=1000*(pos[0]-dir[0]*pos[2]/dir[2]);
    const y=1000*(pos[1]-dir[1]*pos[2]/dir[2]);
    // Distance between the shaft centreline and the angled rest prongs.
    for(const sign of [-1,1]){
      const a=14+sign*1.76,dx=sign*7.79;
      const k=Math.max(0,Math.min(1,((x-a)*dx+(y-13)*9)/(dx*dx+81)));
      assert(Math.hypot(x-a-k*dx,y-13-k*9)>5.79,'crossed rest '+[stow,t,x,y]);
    }
    if(stow?t<.28:t>.834)continue;
    for(let j=0;j<2;j++){
      const d=nearest(hookFinger(B,grip,j,.02),j,(x,y,z)=>Math.hypot(x,y,Math.max(z-6,0)));
      include(pinch,d);
      assert(d>=14&&d<=16.45,'lost nock '+d);
    }
  }
}
assert(distance(carryShaft(.45,from,true).pos,carryShaft(.45,from,false).pos)<1e-7);
assert(distance(carryShaft(.45,from,true).dir,carryShaft(.45,from,false).dir)<1e-7);
console.log({gripMm:handle,pinchMm:pinch,clearMs:departure});

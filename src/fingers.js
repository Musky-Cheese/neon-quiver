// First-person joint solver. Coordinates are millimetres in the frame of
// the arrow nock (draw hand) or the bow (grip hand). The launch ray never
// depends on a pose. The flexor on the little finger trails the ring finger.
const DIGITS = [
  [38,24,16.5,10.9], [41,26,18,11.2], [38,24,17,10.44], [31,19,15,9]
];
function fingerEase(t,lo,hi){
  const x=clamp((t-lo)/(hi-lo),0,1);
  return x*x*(3-2*x);
}
function fingerArc(start,lengths,angles,drift,side) {
  const chain=[start];
  for(let j=0;j<3;j++){
    const a=chain[j], ang=angles[j], dy=drift*(j===0?.61:j===1?.26:.13);
    const l=Math.sqrt(lengths[j]**2-dy*dy);
    chain.push([a[0]-side*l*Math.sin(ang),a[1]+dy,a[2]-l*Math.cos(ang)]);
  }
  return chain;
}
function handLoad(B){
  return B.state==='reload'&&B.carryOld ? bowPull(B.swapFrom)*(1-fingerEase(B.t,0,.269)) : bowPull(B.draw);
}
function drawGrip(B){
  const release=B.state==='release', reload=B.state==='reload';
  const draw=release?bowPull(B.relFrom):handLoad(B);
  const reach=reload&&!B.carryOld?fingerEase(B.t,.21,.432):1;
  const drop=reload&&B.carryOld?fingerEase(B.t,.007,.246):0;
  const lock=reload?(B.carryOld?1-drop:fingerEase(B.t,.835,.987)):release?1-fingerEase(B.t,0,.06):1;
  const press=lock*(.28+.72*draw);
  return {release,reload,draw,reach,drop,lock,press};
}
// The two-bone solution puts the crease between the middle and distal
// sections just forward of the serving. Each finger meets a different point
// on the V. When unloaded it opens from the distal joint outwards.
function hookFinger(B,g,i,slope){
  const lengths=DIGITS[i], little=i===3;
  const y=[18.46,-18.55,-39.1,-58.3][i];
  const spread=little?-4.5:i===0?3.4:i===1?-.86:-2;
  // The load opens the last joint first. The other two follow over
  // the rest of the release as the hand passes the cheek.
  const snap=g.release?fingerEase(B.t,0,FINGER_ROLL):0;
  const relax=g.release?lerp(0.2*snap,1,fingerEase(B.t,.004+i*.004,.06+i*.007)):
    g.reload?(B.carryOld?g.drop:1-fingerEase(B.t,.802+i*.024,.951+i*.012)):0;
  const carry=g.reload?(B.carryOld?g.drop:g.reach*(1-g.lock)):0;
  const tension=g.press, tilt=clamp(slope,-.8,.22)*g.lock;
  const root=[[32,13.9,35],[34,-13.7,34],[32,-36,36],[37,-55,53]][i];
  root[2]+=tilt*[17,18,30,26][i];
  const drift=y-root[1]+relax*spread*(1-carry) + carry*(i===0?-1.89:i===1?1.86:-1.7);
  if(little) {
    const curl=.27+tension*.43*(B.carryOld?1-fingerEase(B.t,0,.04):1) + carry*.102 - relax*.086;
    return fingerArc(root,lengths,[.22*curl,1.37*curl,2.68*curl],drift,1);
  }
  const z=tilt*Math.abs(y);
  // The pad sits in the plane normal to the serving. Convert the
  // desired distance from that plane to a depth at this knuckle's Y.
  // A fixed Z offset buries the serving in the glove at full draw.
  const h=[14.23,13.94,13.7][i]-.47*tension+.409*(tension-.28)*(1-tension);
  const goal=[-8.16-.025*Math.abs(y), y, z-h*Math.hypot(1,tilt)];
  const x=root[0]-goal[0];
  const l1=Math.sqrt(lengths[0]**2-(.61*drift)**2), l2=Math.sqrt(lengths[1]**2-(.26*drift)**2);
  // Slide the metacarpal with the string. A fixed root would force a
  // fully straight joint at the bottom of the V and bury the ring finger.
  // Solve a tangent to the pad, then blend into the unconstrained reach.
  const pad=1.37+.03*i-.044*tension;
  const depth=goal[2]+l2*Math.cos(pad)+Math.sqrt(l1*l1-(x-l2*Math.sin(pad))**2);
  root[2]=lerp(root[2],depth,g.lock);
  const d=root[2]-goal[2];
  const L=clamp(Math.hypot(x,d),l1-l2+.01,l1+l2-.01);
  const line=Math.atan2(x,d);
  const a=line-Math.acos(clamp((L*L+l1*l1-l2*l2)/(2*L*l1),-1,1));
  const b=line+Math.acos(clamp((L*L+l2*l2-l1*l1)/(2*L*l2),-1,1));
  const hook=2.24+.107*tension;
  const open=g.release?lerp(0.115*snap,1,fingerEase(B.t,.024+.006*i,.106+.01*i)):relax;
  const tip=g.release?lerp(0.49*snap,1,fingerEase(B.t,.002+.005*i,.053+.007*i)):relax;
  const rest=[.05+.095*i,.34+.174*i,.61+.248*i];
  // Oppose the curled index and middle pads above and below the nock.
  // Keep the same grip through the handoff as a swapped shaft leaves view.
  const k=carry*(i===2?.44:1);
  return fingerArc(root,lengths,[
    lerp(a,lerp(rest[0],i===1?.492:.447,k),open),
    lerp(b,lerp(rest[1],i===1?1.418:1.332,k),relax),
    lerp(hook,lerp(rest[2],2.17,k),tip)
  ],drift,1);
}
function bowFinger(i,pressure,recoil){
  // The fingertips wrap a tapered, elliptical grip. The pinky starts
  // farther forward and can't reach around it as far as the index.
  const loose=pressure*(.01+i*.012)+recoil*(.023+i*.018);
  const root=[-26.43-i*.92,-11.9-19.2*i,[32,34,31,23.4][i]];
  return fingerArc(root,DIGITS[i],[-.108-loose*.27,[.899,.933,.893,.858][i]-loose,
    [1.518,1.533,1.489,1.393][i]-loose*1.24],-2.5+i*.55,-1);
}
function glovePart(pose,a,b,radius,j,side,compression){
  const m=poolM(),r=radius/10,scale=[.038,.024,.017][j];
  // Keep the dorsal surface on the outside of the flexion plane.
  M4.align(m,a[0]*.001,a[1]*.001,a[2]*.001,b[0]*.001,b[1]*.001,b[2]*.001,
    r*(1-compression*.096),r*(1+compression*.044),0,side,0);
  for(let k=4;k<=6;k++)m[k]/=scale;
  M4.mul(m,pose,m);
  vm(j===0?MESH.nqProximal:j===1?MESH.nqMedial:MESH.nqDistal,m,UNPAINTED,null);
}
function gloveDigit(pose,pts,r,side,compression){
  for(let j=0;j<3;j++)glovePart(pose,pts[j],pts[j+1],r*(j===0?1.02:j===1?.968:.92),j,side,j?compression:0);
}
function wristFold(wrist,elbow,squeeze){
  const m=M4.align(poolM(),...wrist,...elbow,1+.057*squeeze,1+.041*squeeze,0,0,1);
  const len=Math.hypot(m[4],m[5],m[6]);
  for(let k=0;k<3;k++){
    m[12+k]=wrist[k]+m[4+k]*.004/len;
    m[4+k]*=(1-.27*squeeze)/len;
  }
  vm(MESH.nqFlex,m,UNPAINTED,null);
}
function drawGripHand(B,led,dE,settle){
  const pressure=clamp(dE,0,1), snap=Math.abs(settle);
  const pose=M4.trs(poolM(),0,0,0,.033*settle,.024*pressure,0,1,1,1);
  vm(MESH.nqBowPalm,pose,UNPAINTED,null);
  for(let i=0;i<4;i++){
    gloveDigit(pose,bowFinger(i,pressure,snap),DIGITS[i][3]*.969,-1,.39+.52*pressure);
  }
  const thumb=[[6,-47,57],[23,-21,44],[30,-6,24],[30+snap*3,-4-2*pressure,5]];
  gloveDigit(pose,thumb,12.41,-1,.67);
  // Seat the wrist under the palm heel. Rotating the leading elbow out
  // clears the braced string, including the first oscillation after release.
  const wrist=[-.024,-.084,.082],elbow=[-.21,-.318,.493];
  drawSleeve(wrist,elbow,.086,.08,led,-1,pressure*.71+snap*.22);
}
function drawHand(pos,carrying,led,tips,nock,dir) {
  const B=BOW,g=drawGrip(B);
  // Pitch and yaw carry the hand's -Z onto the shaft axis exactly.
  // Pronation rotates around that axis and cannot slide the pads off it.
  const roll=g.reload?.245*Math.sin(Math.PI*B.t)*(1-g.lock):g.release?-.094*(1-g.lock)*B.kick:0;
  const pitch=carrying?Math.asin(clamp(dir[1],-1,1)):0;
  const yaw=carrying?Math.atan2(-dir[0],-dir[2]):0;
  const pose=M4.trs(poolM(),...pos,pitch,yaw,roll,1,1,1);
  // Tilt the palm forward behind the knuckles while the loaded fingers
  // follow the string angle. The wrist drives the sleeve in the same frame.
  const depth=g.draw*g.lock;
  const palm=M4.trs(poolM(),0,.0052*depth,-.017*depth,.188*depth,0,0,1,1,1);
  M4.mul(palm,pose,palm);
  vm(MESH.nqDrawPalm,palm,UNPAINTED,null);
  for(let i=0;i<4;i++){
    const tip=tips[i?1:0];
    const angle=g.release?B.releaseSlope[i?1:0]:(tip[2]-nock[2])/Math.abs(tip[1]-nock[1]);
    const pts=hookFinger(B,g,i,angle);
    gloveDigit(pose,pts,i===3?DIGITS[i][3]:10.27,1,i===3?0:g.press);
  }
  const pinch=g.reload?(B.carryOld?g.drop:g.reach*(1-g.lock)):0;
  const release=g.release?1-g.lock:g.reload&&!B.carryOld?1-fingerEase(B.t,0,.26):0;
  const thumb=[[48,-9-3*depth,60-10*depth],[56,13-2*depth,38-9*depth],
    [46+6*release-11*pinch,23-6*pinch,15-6*depth],
    [29+9*release-11*pinch,24-19*pinch-3*g.press,2-6*depth+6*pinch]];
  gloveDigit(pose,thumb,12.15,1,pinch*.9);
  const wrist=M4.pt(palm,.049,-.026,.092,[]);
  const elbow=[pos[0]+.24,pos[1]-.22,pos[2]+.50];
  drawSleeve(wrist,elbow,.084,.078,led,1,.29+.61*g.press+.47*pinch);
}

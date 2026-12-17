// Neck-relative landmarks in mm, sampled from the front depth buffer of each
// bind pose (tools/dermis.py --inspect). The scans are not centred on the bones.
// Centre, half spacing, eye height, left/right depth, lip height, lip depth.
const LANDMARKS = {
  walker:[-28,31,203,99,99,142,122], runner:[-21,33,215,117,116,151,128],
  walker_dock:[-13,33,203,140,141,136,155], walker_vendor:[-19,32,209,86,88,149,100],
  brute:[-8,37,225,139,137,160,180], climber:[-24,29,212,90,91,142,108],
  spitter:[-16,29,217,134,136,150,156], screamer:[-15,30,223,105,107,160,119],
  boss:[-15,27,135,361,373,77,362], alpha:[-4,39,212,134,145,136,152]
};
function sculptFace(name,geo,skel) {
  if(!LANDMARKS[name])return null;
  const f=LANDMARKS[name].map(x=>x*.001), [cx,spacing,ey,zl,zr,my,mz]=f;
  const jaw=skel.bones.findIndex(b=>b.name==='jaw'), neck=skel.bones.findIndex(b=>b.name==='neck');
  if(jaw<0||neck<0)return null;
  const origin=new THREE.Vector3().setFromMatrixPosition(skel.bones[neck].matrixWorld);
  const {position:p,skinWeight:w,skinIndex:id}=geo.attributes;
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)-origin.x-cx),y=p.getY(i)-origin.y,z=p.getZ(i)-origin.z;
    if(x>.088||y<my-.06||y>ey+.044||z<Math.min(zl,zr)-.04)continue;
    // Hollow the cheek under the zygoma and raise the supraorbital ridge.
    const arch=Math.exp(-(((x-spacing)/.036)**2+((y-ey-.018)/.013)**2));
    const hollow=Math.exp(-(((x-.052)/.019)**2+((y-ey+.039)/.022)**2));
    p.setZ(i,p.getZ(i)+.004*arch-.008*hollow);
    if(name==='brute')continue; // the respirator is rigid
    const a=zEase(my+.009-y,0,.028)*zEase(.071-x,0,.036)*zEase(z-mz+.061,0,.042)*zEase(y-my+.060,0,.023);
    if(a>0){id.setXYZW(i,neck,jaw,0,0);w.setXYZW(i,1-a,a,0,0)}
  }
  return f;
}
// Measure the actual waveform once per decoded take. Use the same audio
// clock and playback rate as the spatial source, including a stolen voice.
const vocalShapes=new Map();
function voiceShape(v,buffer,offset,duration,rate) {
  let env=vocalShapes.get(offset);
  if(!env){
    const samples=buffer.getChannelData(0), n=Math.ceil(duration*50);
    env=new Float32Array(n);
    let peak=.00001;
    for(let i=0;i<n;i++){
      let sum=0;
      const lo=Math.floor((offset+i/50)*buffer.sampleRate),hi=Math.min(samples.length,lo+Math.floor(buffer.sampleRate/50));
      for(let j=lo;j<hi;j+=4)sum+=samples[j]*samples[j];
      env[i]=Math.sqrt(sum);peak=Math.max(peak,env[i]);
    }
    for(let i=0;i<n;i++)env[i]=Math.sqrt(env[i]/peak);
    vocalShapes.set(offset,env);
  }
  v.env=env;v.rate=rate;v.z.voice=v;
}
function animateFace(z,r,time,dt) {
  const f=r.mz.face, B=r.B;
  const v=z.voice, speaking=v&&v.pool.has(v);
  const voice=speaking?v.env[Math.floor((AUD.now()-v.start)*v.rate*50)]||0:0;
  const breath=.5+.5*Math.sin(time*z.breath*3.2+z.seed);
  const tension=Math.max(voice,(z.jaw||0)*.58,z.moveName?.46:0);
  const want=z.dead?.42:.045+.067*breath+.31*tension;
  r.open=lerp(r.open??want,want,1-Math.exp(-dt*27));
  const a=r.open*(r.mz.name==='screamer'?.59:1);
  // The imported jaw pivot sits below the chin. Rotate about the ear instead.
  const h=f[5]+.046-r.mz.jaw.y,d=f[6]-.081-r.mz.jaw.z;
  B.jaw.position.set(r.mz.jaw.x,r.mz.jaw.y+h*(1-Math.cos(a))+d*Math.sin(a),r.mz.jaw.z+d*(1-Math.cos(a))-h*Math.sin(a));
  B.jaw.quaternion.copy(qEuler(a,0,0));
  if(!z.dead){
    addRot(B.neck,-.042*tension,0,.025*tension*Math.sin(z.seed));
    B.neck.scale.y*=1+.015*tension;
  }
}
function drawFeatures(z,r,time,eyes,dying) {
  const [x,s,y,l,d,m,h]=r.mz.face,F=r.B.neck.matrixWorld.elements;
  const k=r.mz.name,t=z.seed,dist=(z.x-PLAYER.x)**2+(z.z-PLAYER.z)**2;
  const near=dist<(SETTINGS.quality===1?10:36),boss=k==='boss';
  const gaze=Math.atan2(PLAYER.x-z.x,PLAYER.z-z.z)-z.yaw;
  const track=dying||!z.los?0:clamp(Math.sin(gaze)*.006,-.004,.004);
  const eyeK=dying?.015:boss?2.4:z.elite?.84:.24;
  for(const side of [-1,1]){
    const ex=x+s*side,ez=side<0?l:d;
    const cloud=side===1&&Math.sin(t)>.1;
    part(F,ex,y,ez-.002,.019,.010,.010,cloud?[.54,.59,.53]:[.19,.16,.14],
      [eyes[0]*eyeK,eyes[1]*eyeK,eyes[2]*eyeK],0,MESH.sphere);
    if(!near)continue;
    part(F,ex+track,y,ez+.0031,.006,.007,.002,cloud?[.23,.32,.33]:[.038,.052,.044],null,0,MESH.sphere);
    part(F,ex+track-.002,y+.002,ez+.004,.0028,.0024,.0017,[.8,.85,.86],dying?null:[.6,.7,.75],0,MESH.sphere);
  }
  if(!near)return;
  if(k!=='brute'&&!z.jawGone){
    const gap=.006+.067*r.open;
    part(F,x,m-gap*.42,h+.001,.045,gap,.009,[.033,.004,.006],null,0,MESH.sphere);
    for(let j=-3;j<=3;j++){
      if(Math.sin(j*7+t)<-.72)continue;
      const length=.005+.006*(.5+.5*Math.sin(j*4.3+t));
      part(F,x+j*.0069,m+.004-length*.5,h+.006-j*j*.00059,.006,length,.006,
        [.44,.35,.21],null,0,MESH.box,.08,j*.12,.15*Math.sin(j+t));
    }
  }
  // Wind catches wet locks at the temples, the hood cords and torn seams.
  const gust=Math.sin(time*3.7+t)*(.09+WX.wind*.08)+clamp(z.mv||0,0,6)*.044;
  if(['walker','walker_vendor','screamer'].includes(k))for(let j=0;j<5;j++){
    const side=j%2?1:-1, len=(k==='screamer'?.145:.035)+.024*Math.sin(j+t);
    const px=x+side*(.062+j*.002);
    part(F,px,y+.062-len*.5,l-.022,len*.075+.004,len,.009,z.hair,null,0,MESH.sphere,gust,.1,side*(.16+gust*.4));
  }
  const spine=r.B.spine.matrixWorld.elements;
  for(let j=0;j<3;j++){
    const side=Math.sin(t)>0?1:-1;
    part(spine,side*(.147-j*.014),.108-j*.009,.084,.019,.119-j*.014,.008,
      j===0?[.095,.015,.012]:[.049,.029,.031],null,0,MESH.box,-.24-gust,side*.44,side*(.17+j*.12));
  }
}

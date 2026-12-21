// Run standalone through test/rebirth.cjs. Advance real arrows and render a dry
// tap of only their vane voices. The spatial playback stays in the main mix.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const data=await page.evaluate(async()=>{
    const n=NQ,A=n.AUD,P=n.PLAYER,B=n.BOW;
    const rate=48000,mix=new OfflineAudioContext(2,5*rate,rate);
    window.AudioContext=function(){return mix};
    A.startMusic=A.startAmbient=A.loadSamples=()=>{};
    let t=0;
    A.now=()=>t;
    A.init();
    A.smp.foley={b:[await mix.decodeAudioData(await(await fetch('sounds/foley_1.ogg')).arrayBuffer())]};
    const dry=mix.createGain();dry.connect(mix.destination);
    const rows=[];
    for(const kind of ['ground','field','pierce','split','pause']){
      n.play();
      const b=n.GLASS_BAYS[2],glass=kind==='pierce',ground=kind==='ground'||kind==='field';
      resetScene(glass?[b.x-b.s*1.8,b.z-b.c*1.8,Math.atan2(b.s,b.c)+Math.PI]:
        ground?[1.11,19.38,0,-.594]:[0,26,0,0,26]);
      n.pose({swayX:0,swayY:0});
      A.listen(P.x,P.y+P.eyeH,P.z,P.yaw);
      const type=glass?3:kind==='split'?6:0;
      P.ammo[type]=6;B.recurve=kind==='field';n.bow('drawing',1,type);
      const start=t=.16+.8*rows.length;
      n.fire(type,n.bowRelease());
      const a=n.PROJ.at(-1),v=A.flight;
      if(v?.a!==a)throw Error('wrong flight '+kind);
      const {pn,clip}=v;
      clip.g.connect(dry);
      let error=0,steps=0,crossed=false;
      for(let i=1;i<38&&A.flight;i++){
        t=start+i/240;
        n.step(1/240);
        if(A.flight){
          steps++;
          const e=Math.hypot(pn.positionX._nqv-a.x,pn.positionY._nqv-a.y,pn.positionZ._nqv-a.z);
          error=Math.max(error,e);
          if(glass&&b.broken)crossed=true;
          if(kind==='pause'&&i===8)n.GAME.pause();
        }
      }
      rows.push({kind,start,steps,error,stop:t,ended:!A.flight,stuck:a.stuck,crossed,children:n.PROJ.length});
    }
    A.master.gain.cancelScheduledValues(0);
    A.master.gain.value=0;
    const output=(await mix.startRendering()).getChannelData(0);
    function peak(from,to){
      let p=0;
      for(let i=Math.round(from*rate);i<Math.round(to*rate);i++)p=Math.max(p,Math.abs(output[i]));
      return p;
    }
    for(const r of rows){
      r.peak=peak(r.start,r.stop+.003);
      r.tail=peak(r.stop+.024,r.stop+.35);
    }
    return rows;
  });
  save('arrow-audio',data);
  console.table(data);
  for(const q of data){
    assert(q.steps>1&&q.error<1e-5,'panner detached from '+q.kind);
    assert(q.peak>.006&&q.tail<.0001,'missing sound or leftover voice '+q.kind);
    if(q.kind==='pierce')assert(q.crossed,'lost piercing shot at pane');
    assert(q.ended,'voice still active after '+q.kind);
  }
  assert(data[0].stuck&&data[1].stuck);
  assert(data[1].steps>data[0].steps);
  assert(data[3].children>1);
};

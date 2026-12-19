// Run on its own with test/rebirth.cjs. Offline 48 kHz renders isolate
// the actual per-source filters, then the live mixer follows one voice
// through a shop window shot out from under the playing sample.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(async()=>{
    const n=NQ,A=n.AUD,bays=n.GLASS_BAYS,report={panes:[],errors:[],returns:[]};
    const check=(ok,...details)=>{if(!ok)report.errors.push(details)};
    const pos=(b,d)=>({x:b.x+b.s*d,y:1.59,z:b.z+b.c*d});
    function reset(b,d=1){
      const p=pos(b,d);n.play();
      resetScene([p.x,p.z,Math.atan2(b.s,b.c)+(d<0?Math.PI:0),0]);
      n.DREAD.on=false;n.DREAD.next=1e6;
      n.pose({...home,eyeH:1.59,swayX:0,swayY:0});
      Object.assign(n.GAME,{wave:2,bannerT:0,toSpawn:1,spawnT:1000,intermission:false});
      n.bow('ready',0,0);
    }
    function fire(){n.bow('drawing',1,0);n.fire(0,n.bowRelease());n.run(7)}
    const c=new OfflineAudioContext(2,48000,48000);
    const a=Object.assign(Object.create(A),{ctx:c,lis:{},sfx:c.createGain()});
    a.sfx.connect(c.destination);
    function tone(listener,source,t){
      a.listen(listener.x,listener.y,listener.z,0);
      const v={},out=a.at(source,6,a.sfx,v);
      if(t!=null){
        const o=c.createOscillator(),g=c.createGain();
        o.frequency.value=6200;g.gain.value=.26;o.connect(g);g.connect(out);o.start(t);o.stop(t+.28);
      }
      return {hz:out.frequency.value,gain:v.shade.gain.value};
    }
    for(const b of bays)for(const sign of [1,-1]){
      reset(b,sign);
      const here=pos(b,sign),there=pos(b,-sign);
      const first=b===bays[0]&&sign===1;
      const before=tone(here,there,first?.08:null);
      const near=tone(here,pos(b,sign*.04));
      fire();
      const after=tone(here,there,first?.54:null);
      report.panes.push({id:b.id,sign,before,near,after});
      check(b.broken&&before.hz===3070&&before.gain>.65&&before.gain<.75,'intact',b.id,sign,before);
      check(near.hz>10000,'hit on near surface',b.id,sign,near);
      check(after.hz>10000&&after.gain===1,'open',b.id,sign,after);
    }
    const wall=report.wall=tone({x:186,y:1.5,z:132.8},{x:186,y:1.5,z:137.6});
    check(wall.hz===1110&&wall.gain>.5,'container',wall);
    const clip=await c.startRendering();
    const rms=(buffer,offset)=>{
      let sum=0;
      for(let ch=0;ch<2;ch++){
        const a=buffer.getChannelData(ch);
        for(let i=offset;i<offset+7500;i++)sum+=a[i]*a[i];
      }
      return Math.sqrt(sum/15000);
    };
    const closed=rms(clip,6720),open=rms(clip,28800);
    const db=20*Math.log10(open/closed);
    report.tone={closed,open,db};
    check(db>6&&db<40&&closed>0,'high frequency transmission',db);

    const mix=new OfflineAudioContext(2,48000*3,48000);
    window.AudioContext=function(){return mix};
    A.startMusic=A.startAmbient=A.loadSamples=()=>{};
    let time=0;A.now=()=>time;A.init();
    A.smp.infected={b:[await mix.decodeAudioData(await(await fetch('sounds/infected_1.ogg')).arrayBuffer())],live:0,last:-1};
    const b=bays[0];
    reset(b,1.28);
    const source=pos(b,-1.36);
    const z=n.spawnZombie('walker',source.x,source.z,2);
    Object.assign(z,{sleep:0,stun:0,speed:0,los:false,losT:1});
    const at=A.at;let lead;
    A.at=function(pt,ref,bus,v){
      const out=at.call(this,pt,ref,bus,v);
      if(v?.z===z&&!lead)lead=v;
      return out;
    };
    n.infectedCall(z,'snarl',3);
    check(lead?.filter?.frequency.value===3070,'first syllable',lead?.filter?.frequency.value);
    if(lead){
      // A high launch breaks the transom-height pane without hitting the actor.
      n.pose({pitch:.334});fire();
      time=.137;n.step(1/60);
      const track=report.track={gain:lead.shade.gain._nqv,hz:lead.filter.frequency._nqv,end:lead.end};
      check(b.broken&&track.hz>8800&&track.gain===1,'open mid-call',track);
    }
    for(const [x,z] of [[0,28],[-91,-45],[16,95],[-98.6,-103.8]]){
      n.clear();n.pose({x,z,y:0,eyeH:1.56,pitch:0,vy:0});time+=.28;n.step(1/60);
      report.returns.push({x,z,weights:[...A.returns.weights],tail:A.returns.send._nqv});
    }
    const air=report.returns.map(p=>p.weights[0]);
    check(Math.max(...air)>air[0]+.02,'close wall returns',air);
    check(A.returns.taps.length===3&&report.returns.every(p=>p.tail>=.15&&p.tail<=.3),'bounded room response');
    const rendered=await mix.startRendering();
    let peak=0;
    for(const v of rendered.getChannelData(0))peak=Math.max(peak,Math.abs(v));
    report.peak=peak;check(peak>0&&peak<=1,'bounded mixed voice',peak);
    return report;
  });
  save('acoustics',result);
  console.log(result.panes.length,'two-sided glass tests',result.tone,result.track,result.returns,result.errors.slice(0,6));
  assert.equal(result.panes.length,36);
  assert.equal(result.errors.length,0);
}

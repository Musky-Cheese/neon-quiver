// Q=2 node test/rebirth.cjs ../voices webgpu test test/voices.cjs
// Which take each breed is given between attacks, what a body lets out as
// it dies and who is heard when several die together. The game's own mixer
// runs on an offline context with the clock stepped by hand, and every
// source it starts is read back off the two reels.
const assert=require('node:assert/strict');
module.exports=async(page,save)=>{
  const result=await page.evaluate(async()=>{
    const n=NQ,A=n.AUD,M=n.INFECTED_MIX,p=n.PLAYER,g=n.GAME;
    const rows=[],bad=[],check=(ok,name,info)=>{if(!ok)bad.push({name,info})};
    const mix=new OfflineAudioContext(2,48000*120,48000);
    window.AudioContext=function(){return mix};
    A.startMusic=A.startAmbient=A.loadSamples=()=>{};
    let time=0;A.now=()=>time;A.init();
    const reels={},family={};
    for(const name of ['infected','breed']){
      reels[name]=await mix.decodeAudioData(await(await fetch('sounds/'+name+'_1.ogg')).arrayBuffer());
      const takes=await(await fetch('sounds/'+name+'.json')).json();
      for(const kind in takes)for(const [at,length] of takes[kind])family[name+at]={kind,length};
      check(Math.max(...Object.values(takes).flat().map(v=>v[0]+v[1]))<reels[name].duration,'takes inside the reel',name);
    }
    const load=both=>{
      A.smp.infected={b:[reels.infected],live:0,last:-1};
      A.smp.breed={b:both?[reels.breed]:[],live:0,last:-1};
    };
    // Every recorded voice or footfall the mixer starts.
    const heard=[],every=[],source=mix.createBufferSource.bind(mix);
    mix.createBufferSource=()=>{
      const s=source(),start=s.start.bind(s);
      s.start=(t,at,length)=>{
        const reel=s.buffer===reels.breed?'breed':s.buffer===reels.infected?'infected':null;
        if(reel){
          heard.push({reel,t,rate:s.playbackRate.value,...family[reel+at],known:!!family[reel+at]});
          every.push([t,family[reel+at]?.kind]);
        }
        return start(t,at,length);
      };
      return s;
    };
    const stand={x:0,z:30,y:0,pitch:0,yaw:0,grounded:true,vmIn:1,hp:100,lastHurt:-99,captor:null,dead:false,
      vy:0,vx:0,vz:0,eyeH:1.62,crouch:0,kx:0,kz:0,gore:0};
    const random=Math.random;
    function stage(){
      let seed=274279;
      Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      n.play();n.clear();n.DREAD.on=false;
      Object.assign(g,{time:11,playT:8,wave:4,toSpawn:1,spawnT:1e5,intermission:false,clearedShown:true});
      n.pose(stand);n.navUpdate(p.x,p.z);n.OBJ.armed=false;
      time+=1.5;n.step(1/60);n.pose(stand);
      heard.length=0;
    }
    // In front of the player, awake and walking, due to speak.
    function body(type,metres,seed=.334){
      const z=n.spawnZombie(type,0,30-metres,5);
      Object.assign(z,{state:'walk',y:0,sleep:0,stun:0,los:true,losT:9,seed,groan:0,speed:0,climbState:'ground'});
      z.hunt.time=0;z.hunt.warned=true;
      return z;
    }
    const tick=(frames=1)=>{for(let i=0;i<frames;i++){time+=1/60;n.step(1/60)}};
    const voices=()=>[...M.voices].filter(v=>v.end>time);
    const idle=z=>{M.murmurAt=M.voiceAt=0;z.groan=0;heard.length=0;n.infectedMurmur(0);return heard[0]};

    // 1. Each breed between attacks.
    const want={walker:['rasp','rattle'],runner:['pant'],brute:['bellow'],spitter:['gargle'],climber:['chitter'],
      screamer:['keen'],boss:['bellow']};
    const second=new Set(['pant','gargle','chitter','keen','death','expire']);
    for(const both of [true,false]){
      load(both);
      const standin={pant:'inhale',gargle:'rattle',chitter:'rattle',keen:'shriek'};
      for(const type in want){
        stage();
        const z=body(type,6),first=idle(z);
        time+=.5;
        const next=idle(z);
        const kinds=want[type].map(k=>both?k:standin[k]||k);
        rows.push({test:'idle',both,type,kind:first?.kind,reel:first?.reel,rate:first?.rate,voice:z.hunt.voice,again:z.groan});
        check(first?.known&&kinds.includes(first.kind),'idle take',{both,type,first});
        check(first&&first.reel===(both&&second.has(first.kind)?'breed':'infected'),'idle reel',{both,type,first});
        check(next&&kinds.includes(next.kind),'second idle take',{both,type,next});
        const base=z.hunt.voice*n.BREED_VOICE[type].rate;
        check(first&&Math.abs(first.rate/base-1)<.045,'throat',{type,rate:first?.rate,base});
        check(type==='runner'?z.groan<4.6:z.groan>=3.6,'time to the next',{type,again:z.groan});
        check(z.jaw>=.54,'jaw opens',{type,jaw:z.jaw});
      }
      // Anything dragging itself along the ground rattles, whatever it was.
      stage();
      const low=body('runner',5);low.crawl=true;
      const crawl=idle(low);
      rows.push({test:'crawl',both,kind:crawl?.kind,rate:crawl?.rate});
      check(crawl?.kind==='rattle'&&Math.abs(crawl.rate/(low.hunt.voice*.85)-1)<.045,'crawler',{both,crawl});
    }
    load(true);

    // 2. One body dying, by where it was hit and what it was doing.
    function dying(name,type,part,prepare,expect,rate){
      stage();
      const z=body(type,5);
      if(prepare)prepare(z);
      const spoke=voices().find(v=>v.z===z);
      tick();heard.length=0;
      const killed=n.dmgTest(z,1e5,part,[z.x,1.3,z.z],[0,0,-1]);
      const queued=M.ends.length;
      tick();
      const now=heard.filter(h=>h.kind==='death'||h.kind==='expire'),mine=voices().filter(v=>v.z===z);
      rows.push({test:'death',name,type,part,killed,queued,kind:now[0]?.kind,rate:now[0]?.rate,voices:mine.length});
      check(killed&&z.dead,'killed',name);
      if(!expect){
        check(!now.length&&!mine.length,'silent',{name,now});
        tick(20);
        check(!heard.some(h=>second.has(h.kind)&&h.reel==='breed')&&!M.ends.length,'stays silent',name);
        return;
      }
      check(now.length===1&&now[0].kind===expect&&now[0].reel==='breed','last breath',{name,now});
      check(mine.length===1&&mine[0].last&&mine[0]!==spoke,'the only voice it has',{name,voices:mine.length});
      check(Math.abs(now[0]?.rate/(z.hunt.voice*rate)-1)<.051,'pitch',{name,rate:now[0]?.rate,voice:z.hunt.voice});
      check(Math.abs(mine[0]?.g.gain.value-(type==='boss'?.42:expect==='death'?.3:.21))<1e-6,'level',name);
      // It outlives the body, follows the mouth down and ends on its own.
      const length=mine[0].end-mine[0].start,y0=mine[0].pn?.positionY?._nqv;
      tick(Math.floor(length*60)-3);
      check(M.voices.has(mine[0]),'heard to the end',{name,length});
      if(!z.wallPin&&type!=='boss')check(n.infectedHeight(z)<z.scale*.9,'mouth goes down',{name,y:n.infectedHeight(z),y0});
      tick(8);
      check(!voices().some(v=>v.z===z),'ends',name);
      const before=heard.length;
      n.infectedCall(z,'snarl',3);n.infectedDeath(z,part);tick(3);
      check(heard.length===before||heard.slice(before).every(h=>h.kind!=='snarl'),'the dead say nothing more',name);
    }
    dying('body','walker','body',null,'death',1);
    dying('legs','walker','legs',null,'death',1);
    dying('head','walker','head',null,'expire',1);
    dying('runner','runner','body',null,'death',1.08);
    dying('brute','brute','body',null,'death',.78);
    dying('warden','boss','body',null,'death',.58);
    dying('no jaw','walker','body',z=>{z.jawGone=true},'expire',1);
    dying('crawling','walker','body',z=>{z.crawl=true},'death',.85);
    dying('asleep','walker','body',z=>{z.sleep=4},'death',1);
    dying('mid snarl','walker','body',z=>{n.infectedCall(z,'snarl',3)},'death',1);
    dying('just spoke','walker','body',z=>{n.infectedCall(z,'rasp',1)},'death',1);
    dying('headless','walker','head',z=>{z.headless=true},null);
    dying('frozen','walker','body',z=>{z.chill=3;z.chillK=0},null);

    // 3. A murmur a moment earlier, anywhere, never costs the player the sound of a kill.
    stage();
    {
      const far=body('walker',20,.71),z=body('walker',4);
      const spoke=idle(far);
      time+=.02;heard.length=0;
      n.dmgTest(z,1e5,'body',[z.x,1.3,z.z],[0,0,-1]);tick();
      rows.push({test:'after a murmur',spoke:spoke?.kind,kind:heard[0]?.kind});
      check(spoke&&heard.some(h=>h.kind==='death'),'kill heard',heard);
    }

    // 4. Six die in one frame, farthest first. The two nearest are heard, a tenth of a second apart.
    stage();
    {
      const pack=[13,11,9,7,5,3].map((d,i)=>body('walker',d,.2+.13*i));
      heard.length=0;
      for(const z of pack)n.dmgTest(z,1e5,'body',[z.x,1.3,z.z],[0,0,-1]);
      const queued=M.ends.length,t0=time,order=[];
      for(let i=0;i<40;i++){
        tick();
        for(const v of M.voices)if(v.last&&!order.includes(v))order.push(v);
      }
      const from=order.map(v=>Math.round(30-v.z.z)),gap=order[1]?order[1].start-order[0].start:0;
      rows.push({test:'six at once',queued,from,gap,left:M.ends.length,takes:heard.map(h=>h.kind+' '+h.length)});
      check(queued===6,'all six asked',queued);
      check(from.length===2&&from[0]===3&&from[1]===5,'two nearest',from);
      check(gap>.09&&gap<.14,'apart',gap);
      check(heard.length===2&&heard[0].length!==heard[1].length,'two different takes',heard);
      check(!M.ends.length,'nothing left waiting',M.ends.length);
    }

    // 5. One body at a time afterwards: each kill is heard, and never more than two together.
    stage();
    {
      const pack=[8,7,6,5,4,3].map((d,i)=>body('walker',d,.2+.13*i));
      let most=0,total=0;
      heard.length=0;
      for(const z of pack){
        n.dmgTest(z,1e5,'body',[z.x,1.3,z.z],[0,0,-1]);
        for(let i=0;i<15;i++){tick();most=Math.max(most,voices().filter(v=>v.last).length)}
      }
      total=heard.filter(h=>h.kind==='death').length;
      rows.push({test:'one every quarter second',total,most,pool:M.voices.size});
      check(total===6,'every kill heard',total);
      check(most===2,'two at once at most',most);
    }

    // 6. Four attack warnings in the air: a last breath cannot take one of their places.
    stage();
    {
      const four=[2,2.4,2.8,3.2].map((d,i)=>body('walker',d,.3+.17*i));
      for(const z of four){M.voiceAt=0;n.infectedCall(z,'snarl',3)}
      const z=body('walker',6,.9);
      heard.length=0;
      n.dmgTest(z,1e5,'body',[z.x,1.3,z.z],[0,0,-1]);tick();
      const kept=four.every(f=>voices().some(v=>v.z===f&&!v.last));
      rows.push({test:'warnings first',kept,heard:heard.map(h=>h.kind),pool:M.voices.size});
      check(kept&&!heard.some(h=>h.kind==='death')&&M.voices.size<=4,'warnings kept',heard);
    }
    //    Four distant murmurs: it takes the place of the least of them, and the pool stays at four.
    stage();
    {
      const four=[21,23,25,27].map((d,i)=>body('walker',d,.3+.17*i));
      for(const z of four){M.voiceAt=0;n.infectedCall(z,'rasp',1)}
      const z=body('walker',3,.9),size=voices().length;
      heard.length=0;
      n.dmgTest(z,1e5,'body',[z.x,1.3,z.z],[0,0,-1]);tick();
      const still=four.filter(f=>voices().some(v=>v.z===f)).length;
      rows.push({test:'over murmurs',size,still,heard:heard.map(h=>h.kind),pool:voices().length});
      check(size===4&&still===3&&heard.some(h=>h.kind==='death')&&voices().length===4,'takes the farthest murmur',{size,still});
    }

    // 7. The tells that moved to a breed's own sound.
    stage();
    {
      const z=body('spitter',9);
      Object.assign(z,{yaw:0,spitCd:0,speed:1.5});
      heard.length=0;
      let frames=0;
      while(z.state!=='attack'&&frames<240){tick();frames++}
      const tell=heard.filter(h=>h.kind==='gargle');
      rows.push({test:'spit',frames,state:z.state,heard:heard.map(h=>h.kind)});
      check(z.state==='attack'&&tell.length>=1,'spitter gargles before it spits',{frames,state:z.state});
    }
    // 8. How loud each is once mixed, five metres away: the loudest twentieth of a second.
    // Weather, the street and the interface are silenced here, so only the reels reach the output.
    const marks={},shot=z=>[z,1e5,'body',[z.x,1.3,z.z],[0,0,-1]];
    A.kill=A.burst=A.tone=A.detailAmbience=()=>{};A.sample=()=>true;A.foley=()=>true;
    for(const [name,run] of [['quiet',()=>{}],['murmur',z=>n.infectedCall(z,'rasp',1)],
      ['warning',z=>n.infectedCall(z,'snarl',3)],['death',z=>n.dmgTest(...shot(z))],
      ['head shot',z=>{const a=shot(z);a[2]='head';n.dmgTest(...a)}]]){
      stage();
      // A body that will say nothing of its own accord: no rush, no murmur, no call to the pack.
      const z=body('walker',5,.334);
      Object.assign(z,{groan:99,lastCallAt:1e9,alertCd:1e9,mode:'pursue'});
      Object.assign(z.hunt,{voice:1,rest:99});
      tick(30);M.voiceAt=0;marks[name]=time;run(z);tick(90);
      const said=every.filter(e=>e[0]>=marks[name]-.01).map(e=>e[1]).join();
      check(said===({murmur:'rasp',warning:'snarl',death:'death','head shot':'expire'}[name]||''),'only what was asked',{name,said});
    }
    Math.random=random;
    const rendered=await mix.startRendering();
    let peak=0;
    for(let c=0;c<2;c++)for(const v of rendered.getChannelData(c))peak=Math.max(peak,Math.abs(v));
    check(peak>.01&&peak<=1&&time<120,'bounded mix',{peak,time});
    const L=rendered.getChannelData(0),R=rendered.getChannelData(1),loud={};
    // The loudest seconds of the whole run and what was speaking in them, for the record.
    const seconds=[];
    for(let sec=0;sec<time;sec++){
      let top=0;
      for(let i=sec*48000;i<(sec+1)*48000;i++)top=Math.max(top,Math.abs(L[i]),Math.abs(R[i]));
      seconds.push({sec,peak:top,takes:every.filter(e=>e[0]>=sec-1&&e[0]<sec+1).map(e=>e[1])});
    }
    const loudest=seconds.sort((a,b)=>b.peak-a.peak).slice(0,4);
    for(const name in marks){
      let best=0;
      for(let i=Math.round(marks[name]*48000),end=i+48000*1.4;i<end;i+=600){
        let sum=0;
        for(let j=i;j<i+2400;j++)sum+=L[j]*L[j]+R[j]*R[j];
        best=Math.max(best,Math.sqrt(sum/4800));
      }
      loud[name]=Math.max(best,1e-7);
    }
    const to=name=>20*Math.log10(loud[name]/loud.warning);
    rows.push({test:'mixed',quiet:to('quiet'),murmur:to('murmur'),death:to('death'),head:to('head shot'),warning:loud.warning});
    check(to('quiet')<-30,'floor',to('quiet'));
    check(Math.abs(to('murmur')-20*Math.log10(.166/.37))<2.5,'murmur under a warning',to('murmur'));
    check(Math.abs(to('death')-20*Math.log10(.3/.37))<2.5,'death under a warning, over a murmur',to('death'));
    check(Math.abs(to('head shot')-20*Math.log10(.21/.37))<2.5,'head shot quieter still',to('head shot'));
    return {rows,bad,peak,seconds:time,loudest};
  });
  save('voices',result);
  for(const r of result.rows)console.log(JSON.stringify(r));
  console.log(result.bad.slice(0,12));
  console.log(JSON.stringify(result.loudest));
  console.log('Voices',result.rows.length,'cases, peak',result.peak.toFixed(3),'over',result.seconds.toFixed(1),'s');
  assert.equal(result.rows.length,36);
  assert.equal(result.bad.length,0);
}

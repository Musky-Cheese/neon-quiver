// node test/rebirth.cjs build/city webgpu test test/city-audit.cjs
// Optional LOOKS=photo,neon VIEWS=freeway,hotel Q=2 H=720. Reuse Rebirth's
// player cameras, fixed seed, timing and file-only request handler.
const fs=require('node:fs'),path=require('node:path');
const old=require('./rebirth-cameras.json');
const districts={
  suburbs:{
    freeway:[1.45,65.38,3.14,.176],checkpoint:[-1,75.5,-2.6,.12],flank:[5.6,86.5,-1.11,.05],
    deck:[-4,79,-1.56,-.09,7.5],return:[3,92,.26,.11],
    hardware:[-10.08,95,1.57,-.035],pumps:[16,93.45,Math.PI,0],coolers:[16.25,97.24,3,-.067],
    stoop:[18.4,116.35,.12,.21],garage:[34,116,2.61,.128],street:[-15,116,1.55,.04],porch:[-25,115,.46,.16],avenue:[1,105,3.14,.05],
    east:[14,142,-1.63,.09],home:old.living,boundary:[-51,142,1.51,.12],river:[.4,151.65,-3.065,-.11]
  },
  hub:{
    hotelLane:[38.28,40.04,-1.65,.11],memoryLane:[38.1,-40.14,-1.45,.097],
    hotel:[47.34,43.29,3.02,0],reception:[46.77,46.02,2.93,.055],
    karaoke:[-52.45,-43.6,0,.01],stage:[-50.6,-46,-.38,-.06],
    cyberdoc:[14.7,-43.54,0,-.04],diner:[32.76,-43.7,0,-.023],tattoo:[43.51,-13.83,-1.57,-.019],
    plaza:[0,26,0,-.04],fountain:[8,13,.57,.19],alley:[-35,38,1.76,.04],
    ramen:[-12,43.7,3.14,-.04],pawn:[16.1,43.75,3.14,-.04],clinic:[-15.95,-43.6,0,-.045],
    conbini:[-27.5,43.75,3.14,-.05],cafe:[32.6,43.8,3.14,-.03],bar:[-47.7,43.8,3.14,-.03],
    memory:[51,-43.6,0,-.03],volt:[-34,-43.6,0,-.03],lucky:[45.5,-30.98,-1.95,-.052],sidewall:[45.43,-15.76,-.75,-.025],surgery:[17.24,-45.1,.88,-.16],booth:[30,-45,-.36,-.08]
  },
  metro:{
    tunnel:[-54,-101,-1.51,.04],service:[-34,-97,1.35,.13],ramp:[-72,-100,-1.57,.09],
    passage:[-91,-34,0,.07],turnstile:[-94,-55,-2.96,.055],platform:[-111.35,-94,-.69,-.06,.44],flood:old.flood,
    collapse:[-111,-112,.41,.14,.44],terminus:[-107,-120,-.15,.16,.44],crossing:[-91,-64,0,.07]
  },
  freight:{
    loco:[60,-97,-1.57,.02],bay:[78.37,-98.1,3.14,.03],siding:[87,-98,-1.26,.1],tank:[117,-96,-1.89,.09],
    cut:[165,-96,-1.39,.115],curve:[188,-100,-2.02,.1],wharf:[198,-80,3.14,.09],buffer:[198,-60,3.14,-.042],depot:[133,-97,3.42,.02],relay:[81,-89,3.32,.04]
  },
  yard:{entrance:[1,-55,0,.13],yard:[-16,-95,-.85,.08],hall:[0,-108,0,.09],junction:[26,-98,-1.34,.19],throat:[-10,-126,0,.02]},
  market:{marketLane:[134,29.72,-1.71,.12],inkLane:[134,-30.96,-1.52,.054],approach:[64,1,-1.57,.04],market:[80,1,-1.61,0],grill:old.grill,grocer:[83,33.15,3.14,-.04],herbal:[118,33.15,3.14,-.04],lanterns:[103,23,.46,.09]},
  warrens:{housing:[-67,0,1.57,.09],arcade:[-112,0,2.63,.23],bridge:old.bridge,flat:old.flat,roof:old.roof},
  garden:{torii:old.torii,pond:[-19.7,198.9,-.886,-.279],hearth:[2.85,216.25,2.395,-.29,1.16],lake:[-16,235,-2.76,.015],pier:[8,298,.275,-.05,.264],pavilion:[10,308,0,-.08]},
  docks:{customs:[150,3,-1.4,0],shed:old.shed,ship:old.ship,deckside:old.deck,exit:[206,31,3.14,.046],crane:[213,-15,-1.01,.34]},
  refinery:{approach7:old['pc-entry'],reactors:old['pc-units'],stacks:old['pc-stack'],operations:old['pc-ops'],tanks:old['pc-caps']},
  station:{concourse:[1,-141,.91,.025,.44],carriage:old.railcar,gallery:old.upper,nose:old.nose,apron:[0,-182,-.67,.16]},
  nexus:{transfer:[-53,116,1.57,0],campus:old.nexus,triage:old.triage,theatre:old.theatre,research:old.research,helipad:old.pad,intake:[-91,44,Math.PI,.12]}
};
const combat={contact:[0,69,Math.PI,0],ambush:[-53,-100,-Math.PI/2,0]};
Object.assign(districts.suburbs,{contact:combat.contact});
Object.assign(districts.metro,{ambush:combat.ambush});

module.exports=async(p,save)=>{
  const out=process.argv[2],filter=process.env.VIEWS?process.env.VIEWS.split(','):null;
  const looks=(process.env.LOOKS||'photo,neon,noir,smog,amber,dawn,blackout').split(',');
  const records=[];
  const keys=Object.values(districts).flatMap(Object.keys);
  if(new Set(keys).size!==keys.length)throw Error('Duplicate camera name');
  for(const k of filter||[])if(!keys.includes(k))throw Error('Unknown camera '+k);
  if(new Set(looks).size!==looks.length)throw Error('Duplicate Look');
  save('cameras',districts);
  for(const look of looks){
    const meta=await p.evaluate(look=>{
      const N=NQ;
      if(!N.THEMES[look]) throw Error(look);
      N.SETTINGS.look=look;N.setTheme(look);N.DREAD.on=false;
      resetScene([2,68,3.14,.14]);N.renderOnce();
      return [N.backend(),N.SETTINGS.quality,N.THEMES[look].name];
    },look);
    if(look==='photo')await p.waitForFunction(()=>NQ.PR.state==='ready');
    console.log(look,meta);
    for(const [district,views] of Object.entries(districts))for(const [key,coords] of Object.entries(views)){
      if(filter&&!filter.includes(key))continue;
      const {image,...state}=await p.evaluate(({coords,look,enemy})=>{
        const N=NQ,rain=look==='noir';
        resetScene(coords);N.PR.k=1;
        N.bow('ready',0,0);N.DBG.noVM=!enemy;
        if(!rain)Object.assign(N.WX,{forced:'dry',state:'dry',precip:0,snow:0,wet:.32,cover:0,flash:0});
        if(enemy)for(const [dx,dz] of [[0,9],[1.8,12],[-1.65,15]])
          N.spawnZombie('walker',home.x+dx*Math.cos(home.yaw)-dz*Math.sin(home.yaw),home.z-dx*Math.sin(home.yaw)-dz*Math.cos(home.yaw),5);
        N.run(1);const drift=Math.hypot(N.PLAYER.x-home.x,N.PLAYER.z-home.z);N.pose(home);
        for(let i=0;i<12;i++){N.run(1);N.pose(home);N.renderOnce()}
        return {image:snap(),drift,actors:N.ZOMBIES.length};
      },{coords,look,enemy:!!combat[key]});
      if(state.drift>.001||state.actors!==(combat[key]?3:0))throw Error('Unexpected camera or actors at '+key);
      if(image.length<8000)throw Error('Empty game canvas at '+look+' / '+key);
      fs.writeFileSync(path.join(out,look+'-'+key+'.jpg'),Buffer.from(image,'base64'));
      records.push({district,key,look,meta,...state});
    }
    save('frames',records);console.log(records.length,'frames');
  }
};

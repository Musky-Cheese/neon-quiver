// Keep the menu on the real plaza, with enough space on the left for the
// wordmark. These actors are thrown away before the first wave.
const OPENING={x:-8.32,z:8.91,yaw:-.526,eye:.628,pitch:.187,fov:56,start:0};
function stagePlaza() {
  const a=OPENING, c=Math.cos(a.yaw), s=Math.sin(a.yaw);
  a.start=GAME.time;
  Object.assign(PLAYER,{x:a.x,y:0,z:a.z,yaw:a.yaw,pitch:a.pitch,eyeH:a.eye,dead:false,dmgFlash:0,sink:0});
  resetCameraRig();
  // Side and depth in metres. Separate depths give the dolly real parallax.
  for (const [outfit,u,d,turn,seed,scale] of [
    ['walker',1.474,2.94,-1.128,2.461,1.06],
    ['walker_vendor',.86,5.07,.661,7.624,1.00],
    ['walker_dock',4.31,5.42,1.98,3.67,1.03],
    ['walker',-.95,7.31,-1.675,4.34,.99]
  ]) {
    const z=spawnZombie('walker',a.x+u*c-d*s,a.z-u*s-d*c,1);
    Object.assign(z,{scale,seed,outfit,yaw:a.yaw+turn,titleYaw:a.yaw+turn,
      speed:0,mv:0,phase:seed,breath:.8+.12*(seed%3),titleNear:d<4});
  }
}
function readoutMode(){ return INPUT.keys.KeyM?'full':SETTINGS.readout; }
function syncReadout(){
  const hud=$('hud'), mode=readoutMode();
  if(hud.dataset.mode!==mode) hud.dataset.mode=mode;
}
function wireMenu() {
  const dialog=$('details');
  wireFieldGuide(dialog);
  function showOptions(options){
    dialog.classList.remove('field-guide');
    $('guidePanel').hidden=true;
    $('dialogTitle').textContent=options?'Settings':'Controls';
    $('optionsPanel').hidden=!options;
    $('controlsPanel').hidden=options;
    dialog.showModal();
    dialog.scrollTop=0;
  }
  $('openSettings').onclick=()=>showOptions(true);
  $('openControls').onclick=$('pausedControls').onclick=()=>showOptions(false);
  $('closeDetails').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom)dialog.close();
  });
  const look=$('look'), ticks=THEME_ORDER.map(()=>document.createElement('i'));
  $('lookMeter').replaceChildren(...ticks);
  function syncMeter(){ticks.forEach((el,i)=>el.classList.toggle('active',i===look.selectedIndex));}
  for(const [id,delta] of [['lookPrev',-1],['lookNext',1]]) {
    $(id).onclick=()=>{
      if(look.disabled)return;
      look.selectedIndex=(look.selectedIndex+delta+ticks.length)%ticks.length;
      look.dispatchEvent(new Event('change',{bubbles:true}));
    };
  }
  for(const suffix of ['','2']){
    $('look'+suffix).addEventListener('change',syncMeter);
    const picker=$('readout'+suffix);
    picker.value=SETTINGS.readout;
    picker.onchange=()=>{
      SETTINGS.readout=picker.value;
      $('readout').value=$('readout2').value=SETTINGS.readout;
      syncReadout();
      saveLS('nq_settings',SETTINGS);
    };
  }
  for(const key of ['sens','sharpness',...VOLS.map(pair=>pair[0])]){
    function valueLabel(){
      const n=+$(key).value;
      $(key+'Value').value=$(key+'2Value').value=key==='sens'?n.toFixed(2):Math.round(n*100)+'%';
    }
    $(key).addEventListener('input',valueLabel);
    $(key+'2').addEventListener('input',valueLabel);
    valueLabel();
  }
  syncReadout(); syncMeter();
}
// Keep the render graph fixed while its programs and targets are compiled.
// Mouse, music and sound controls work during this step on both backends.
function setMenuBusy(busy) {
  const title=$('scr-title');
  for (const id of ['playBtn','quality','look','lookPrev','lookNext','res']) $(id).disabled=busy;
  title.classList.toggle('preparing',busy);
  title.inert=false;
  $('loading').hidden=true;
}

// The neck leads a turn towards a distant sound. Hands hang a beat behind
// the ribcage. Only the upper body moves so the IK plants are undisturbed.
function plazaIdle(z,B,t){
  const phase=t*.61+z.seed;
  const near=z.titleNear;
  const turn=zEase(Math.cos(phase-1.66),.24,.91);
  const sag=.5+.5*Math.cos(phase*.39), inhale=Math.cos(phase*3.15);
  const side=Math.sign(Math.sin(z.seed*3))||1;
  addRot(B.spine,(near?.134:.065)*sag+.018*inhale,.126*turn*side,.074*side*Math.cos(phase*.7));
  addRot(B.neck,.14-.161*turn+.07*inhale,(near?-.49:.53*side)*turn,.11*side*Math.sin(phase-.51));
  addRot(B.shoulderL,.152*sag-.055*turn,0,-.094+.048*Math.sin(phase-.41));
  addRot(B.shoulderR,-.113*turn+.042*Math.sin(phase-.54),0,.021-.09*sag);
  addRot(B.elbowR,-.092*turn,-.17*turn,.054*sag);
}

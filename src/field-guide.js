// Text remains available if a plate is still in flight or unavailable.
// Only load the requested entry. Reopen on the last topic in this session.
const FIELD_GUIDE=[
  {
    id:'draw',name:'Draw & release',location:'Sector 7 Plaza',
    alt:'A walker advancing on the drawn compound bow in the plaza.',
    title:'Time the release',
    text:'Hold the left mouse button to draw. Release to fire or right-click to lower the bow. Hold M to spot recoverable arrows, then walk over them.',
    tip:'With Quick Nock, fire in the first quarter-second of full draw. Hit an infected before the next arrow seats to shorten the reload.'
  },{
    id:'recurve',name:'Bow choice',location:'Sakura Gardens',
    alt:'The Field recurve with a Blast Arrow nocked on the lantern path.',
    title:'Choose your range',
    text:'The NQ 07 hits harder and shoots flatter. The Field recurve is quieter and faster to draw and reload. Lead moving targets a little farther with it.',
    tip:'Press E at an Armory terminal. Switch bows for free under Bows. Your tuning, scrap and equipped arrows carry over.'
  },{
    id:'siren',name:'Rescue sirens',location:'Sector 7 Plaza',
    alt:'Red and blue lights on the roof of the Nexus van beside Hotel Orbit.',
    title:'Pull the crowd away',
    text:'Shoot the roof light bar to draw idle walkers and runners within 24 m for 7 seconds. Close attackers stay on you. Crouch to slip past or circle back for your arrow.',
    tip:'Shock gives you 10 seconds. Cryo silences the alarm. It takes 24 seconds to reset. During Last Call, hold E at the side recorder while the siren sounds.'
  },{
    id:'window',name:'Safety glass',location:'Shopfronts',
    alt:'A star-shaped crack in a glass shopfront above the double amber stripe.',
    title:'Open a shortcut',
    text:'Look for two dashed amber stripes. One strong shot or two lighter hits break the pane. A Piercer keeps flying through it.',
    tip:'The crash brings company. Infected can follow you through the opening. Look on the far side for your standard arrow.'
  },{
    id:'pressure',name:'Fuel tanks',location:'Petrochem',
    alt:'A round black pressure gauge above the yellow band of a fuel tank.',
    title:'Set a timed trap',
    text:'Land a full-draw standard arrow or Piercer on either pressure gauge. The tank vents for 2.8 seconds before it blows. Get behind solid cover or move at least 9 m away.',
    tip:'A Cryo Arrow can stop the countdown. Watch nearby tanks for a chain reaction.'
  },{
    id:'helmet',name:'Brute helmets',location:'Sakura Gardens',
    alt:'An armored brute with an orange stripe across the side of its helmet.',
    title:'Knock the helmet off',
    text:'Fully draw a standard arrow or Piercer. A headshot knocks the helmet loose and staggers the Brute. All later headshots deal 35% more damage.',
    tip:'If a Runner follows the Brute, it breaks wide when the helmet cracks. Pick it off first or step back as you nock.'
  },{
    id:'nest',name:'Hives',location:'Field objective',
    alt:'The armored plates of a hive open to expose two bright golden vents.',
    title:'Interrupt a hatch',
    text:'Listen for the pulse and watch the plates. Hit a glowing gold vent at full draw to deal triple damage and stop the next pair from emerging.',
    tip:'Use a Cryo Arrow to force the vents open early. Follow up with a fully drawn shot.'
  },{
    id:'warden',name:'The Warden',location:'Wave 05',
    alt:'The Warden raises its arms as a gold ring marks the coming shock wave.',
    title:'Read the rings',
    text:'The Warden locks its slam onto a spot. Leave the ring, get behind solid cover or press Space as the ring turns gold.',
    tip:'When the Warden falls, clear the orange ring before the last beep. Wait for the core to burst before collecting the drops.'
  }
];
function wireFieldGuide(dialog){
  const nav=$('guideTopics'),select=$('guideIndex'),img=$('guideView'),article=$('guidePage');
  let current=0;
  const tabs=FIELD_GUIDE.map((page,i)=>{
    const button=document.createElement('button'),no=document.createElement('span');
    button.type='button';button.id='guide-'+page.id;
    button.setAttribute('role','tab');
    button.setAttribute('aria-controls',article.id);
    no.textContent=String(i+1).padStart(2,'0');no.setAttribute('aria-hidden','true');
    button.append(no,page.name);
    button.onclick=()=>show(i);
    nav.appendChild(button);
    select.add(new Option(no.textContent+'   '+page.name,i));
    return button;
  });
  function show(index){
    current=index;select.selectedIndex=current;
    tabs.forEach((button,i)=>{
      const active=i===current;
      button.tabIndex=active?0:-1;
      button.setAttribute('aria-selected',active?'true':'false');
    });
    const page=FIELD_GUIDE[index];
    article.setAttribute('aria-labelledby',tabs[index].id);
    $('guideLocation').textContent=page.location;
    $('guideAction').textContent=page.title;
    $('guideDetail').textContent=page.text;
    $('guideTip').textContent=page.tip;
    // Hide the previous subject while the next plate decodes.
    const url='textures/field/'+page.id+'.webp?v='+GUIDE_VER[page.id];
    if(img.getAttribute('src')!==url||!img.naturalWidth){
      img.style.visibility='hidden';img.alt=page.alt;
      img.onload=()=>{img.style.visibility=''};
      img.onerror=()=>{img.style.visibility='hidden'};
      img.src=url;
    }
  }
  select.onchange=()=>show(select.selectedIndex);
  dialog.addEventListener('keydown',e=>{
    if($('guidePanel').hidden||!nav.clientWidth||e.target===select||e.altKey||e.ctrlKey||e.metaKey)return;
    const next={ArrowRight:current+1,ArrowDown:current+1,ArrowLeft:current-1,ArrowUp:current-1,Home:0,End:tabs.length-1}[e.key];
    if(next===undefined)return;
    e.preventDefault();
    show((next+tabs.length)%tabs.length);
    tabs[current].focus({preventScroll:true});
  });
  $('openGuide').onclick=$('pausedGuide').onclick=()=>{
    dialog.classList.add('field-guide');
    $('dialogTitle').textContent='Field guide';
    $('optionsPanel').hidden=$('controlsPanel').hidden=true;
    $('guidePanel').hidden=false;
    show(current);
    dialog.showModal();dialog.scrollTop=0;
    (nav.clientWidth?tabs[current]:select).focus({preventScroll:true});
  };
}

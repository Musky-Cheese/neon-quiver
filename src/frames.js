// Two interchangeable bow frames. The Armory keeps one set of paid upgrades.
// Keep the comparison tied to the active tuning level and real shot constants.
const BOW_OPTIONS=[
  {id:'compound',cat:'frames',name:'NQ 07',role:'Range & impact',
   desc:'Hit harder with less drop. Pick off infected down the avenue or finish a charging brute.'},
  {id:'recurve',cat:'frames',name:'Field recurve',role:'Speed & stealth',
   desc:'Draw and reload faster with a quieter release. Aim for the head and lead moving targets a little farther.'},
];
function equippedFrame(){return BOW_OPTIONS[BOW.recurve?1:0]}

function armoryFrame(){
  const frame=BOW_OPTIONS.find(f=>f.id===AQ.sel);
  if(!frame||equippedFrame()===frame||GAME.state!=='shop')return;
  BOW.recurve=frame.id==='recurve';
  BOW.limbs=null;
  applyUpgrades();
  loadoutChanged();
  AUD.swap();
  armoryRender();
}

function framePlate(field){
  // Profiles in the same space as the cartridge diagrams. Mirror only the
  // limb sets. The grip, shelf, peep and sight are asymmetrical.
  const pair=path=>path+'<g transform="scale(-1 1)">'+path+'</g>';
  const grip=`<path fill="#14212c" stroke="#d6dfdf" d="M-34 29L-15 21 8 26 29 16 31 33 13 39-17 34-30 43Z"/>
    <path fill="${field?'#9e5e3d':'#38505d'}" stroke="#14212c" d="M-10 21l26 4-4 16-26-6Z"/>
    <path fill="none" stroke="#19202a" stroke-width="1.6" d="M-5 22l-7 13M1 23l-7 13M7 24L0 38M13 25L6 40"/>
    <circle cx="-22" cy="31" r="3" fill="currentColor"/>`;
  const fieldHalf=`<path d="M25 34Q48 32 70 28C102 23 119 3 150-13S178-17 200-14L200-19Q178-31 152-21C124-10 103 10 68 14L27 13Z" fill="#24313b" stroke="#b2b9b9"/>
    <path d="M44 23C122 21 148-44 197-16" stroke="#bd8155" stroke-width="2" fill="none"/>
    <path d="M25 36L55 34 78 25 74 10 26 14 12 22 18 39Z" stroke="#fcdaa1" fill="#a64e2b"/>
    <path d="M22 31L52 29 69 22 64 18 28 21Z" fill="#482622"/>
    <path d="M62 11L76 9 81 26 67 30Z" fill="#364451" stroke="#e3c7a5"/>
    <path d="M72 11L78 27M180-24L179-17M186-23L185-16" stroke="currentColor" stroke-width="3"/>
    <circle cx="72" cy="18" r="3" fill="#152530" stroke="white"/>
    <path d="M192-23L201-21 203-10 196-8Z" fill="#0b1217" stroke="#d2cebf"/>`;
  const camHalf=`<path d="M44 42L79 46 119 16 174-19 170-27 101 5 71 19 34 17Z" fill="#22343e" stroke="#c2c8ca"/>
    <path d="M67 33L171-21" stroke="currentColor" stroke-width="3"/>
    <path d="M12 36L30 54 56 57 93 35 95 18 83 10 38 10 19 16Z" stroke="#adc5ce" fill="#667c8b"/>
    <path d="M31 17L51 16 39 38ZM49 43L62 17 81 20 82 26 60 44Z" fill="#101b28" stroke="#c3dde8"/>
    <path d="M15 40L39 53 77 37" stroke="currentColor" stroke-width="3" fill="none"/>
    <path d="M72 7L88 4 102 29 89 37Z" fill="#203440" stroke="#7f9ca5"/>
    <circle cx="87" cy="20" r="4" fill="#06151e" stroke="#cbddd6"/>
    <g transform="translate(174 -19)">
      <circle r="26" fill="#0a1523" stroke="#adc2cb" stroke-width="2"/>
      <circle r="22" stroke="currentColor" stroke-width="2" fill="none" stroke-dasharray="60 8"/>
      <path d="M-21 1L-5-4 10-19M1-21L6-5 20 5M8 20L-2 4-19-8M-15 16L-6 0" fill="none" stroke="#637e90" stroke-width="4"/>
      <circle r="7" fill="#202e39" stroke="#f1f6fc"/><circle r="3" fill="currentColor"/>
    </g>`;
  const fieldString='<path d="M-200-15L-172-24H172L200-15"/>';
  const cables='<path d="M-174-45H174"/><path opacity=".53" d="M-174-36L174-10M-174-10L174-36"/><circle cx="-61" cy="-45" r="4"/>';
  return `<svg class="aq-plate frame-plate" viewBox="-178 -166 356 332" aria-hidden="true">
    <g fill="none" stroke="currentColor" opacity=".24"><circle r="130" stroke-dasharray="1 6" stroke-width="5"/><circle r="116"/>
      <path d="M-156 0H156M0-159V159" stroke-dasharray="7 7"/></g>
    <g transform="rotate(-42)" stroke-linejoin="round">
      <g fill="none" stroke="#dee6eb" stroke-width="1.6">${field?fieldString:cables}</g>
      <path stroke="currentColor" stroke-width="4" d="M-14 ${field?-24:-45}h25"/>
      ${pair(field?fieldHalf:camHalf)}${grip}
      ${field?'<path d="M-36 35V58H-27V50" fill="none" stroke="#bac3cd" stroke-width="4"/><path d="M-27 58V49" stroke="currentColor" stroke-width="4"/>':
         '<path d="M-40 38L-44 75H-61M27 41L35 101" stroke="#98aead" stroke-width="5" fill="none"/><path d="M33 82L36 106" stroke="#4a5e67" stroke-width="9"/><circle cx="-65" cy="75" r="13" fill="#0c1925" stroke="#c0d0d4" stroke-width="3"/><path d="M-65 63V75" stroke="currentColor" stroke-width="3"/>'}
    </g></svg>`;
}

function frameCard(it){
  const active=it===equippedFrame(), field=it.id==='recurve';
  return `<button type="button" class="aq-card" data-act="item:${it.id}" aria-pressed="${it.id===AQ.sel}" style="--signal:${field?AQC.gold:AQC.accent}">
    <span class="aq-cardtop">${aqIcon(AQ_SIGNS.frames,22)}<span class="aq-status">${active?aqIcon(AQ_SIGNS.check,15,2.5)+'Equipped':'Free'}</span></span>
    ${framePlate(field)}
    <span class="aq-cname">${it.name}</span>
    <span class="aq-role">${it.role}</span>
  </button>`;
}

function frameDetails(it){
  const arrow='<span aria-hidden="true">›</span>';
  const active=it===equippedFrame(), field=it.id==='recurve';
  const time=UPG.draw[upLv('drawspeed')],fieldTime=(time*FIELD_BOW.draw).toFixed(2);
  const rows=[
    ['Full draw',time.toFixed(2)+' s',fieldTime+' s'],
    ['Nocking','0.62 s',FIELD_BOW.nock+' s'],
    ['Release noise','11 m',FIELD_BOW.noise+' m'],
    ['Arrow speed','104 m/s',Math.round(104*FIELD_BOW.speed)+' m/s'],
    ['Direct damage','100%',Math.round(100*FIELD_BOW.impact)+'%'],
  ];
  return `<div class="aq-dhead">${aqIcon(AQ_SIGNS.frames,34)}<div><div class="aq-dtag">${active?'Equipped':'Available'}</div><h2>${it.name}</h2></div></div>
    <p class="aq-ddesc">${it.desc}</p>
    <table class="aq-compare ${field?'field':'stock'}">
      <thead><tr><th scope="col">Tuned</th><th scope="col">NQ 07</th><th scope="col">Recurve</th></tr></thead>
      <tbody>${rows.map(([label,a,b])=>`<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody>
    </table>
    <p class="aq-note">Standard arrow at full draw. Your upgrades and quiver carry over.</p>
    <div class="aq-actions"><button type="button" class="aq-buy" data-act="frame"${active?' disabled':''}>${active?'Equipped':'Equip '+it.name+' '+arrow}</button></div>`;
}

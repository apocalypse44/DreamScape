// Grimoire Atlas: the world map (M, or the map button top right). Styled as a page of a Black Clover
// grimoire: dark leather, gold ink, a five-leaf clover seal and the four kingdoms by their suits.
//
// The base layer is generated from the terrain itself: the calm height field is sampled once on a
// grid, hill-shaded with a light from the north-west (Lambert term of the finite-difference normal),
// tinted by kingdom, and given contour lines every 2.5 m. Landmarks, embers, the hound, the quest
// route and the player are drawn on top while the map is open.
import { WATERFALL } from '../models/waterfall.js';
import { RIDGE } from '../models/ridge.js';
import { CLOVER_ENTRANCE } from '../models/cloverTerrain.js';
import { SKY, SUMMIT_DOOR } from '../models/skyIsland.js';
import { SHRINE } from '../models/quest.js';
import { SPADE_MAP_LOCATIONS } from '../models/spadeStory.js';
import { grimoireQuests } from '../models/grimoireJournal.js';
import { CLOVER_MAP_LOCATIONS } from '../models/cloverCampaign.js';
import { PAGES, SPELLS } from '../models/grimoireSpells.js';
import { ITEMS } from '../models/inventory.js';
import { drawCover, drawPageSpread, PAGE_SIZE } from './grimoireReveal.js';

const STORY_LOCATIONS = [...SPADE_MAP_LOCATIONS, ...CLOVER_MAP_LOCATIONS];

const CENTER = { x: 0, z: -90 }; // shifted north so the Clover terraces and Sky Garden fit
const HALF = 650;                // metres from the centre to the top and bottom edges
const ASPECT = 2 * PAGE_SIZE.w / PAGE_SIZE.h; // the atlas fills a two-page spread of the grimoire
const RES = 320;                 // relief samples top to bottom (RES * ASPECT across)
const RESX = Math.round(RES * ASPECT);
const CALM = 0.06;
const MARGIN = 0.19;             // share of the spread's width given to each outer margin of story locations
const GOLD = '#d8b25a';
const KINGDOMS = [
  { name: 'CLOVER KINGDOM', suit: '♣', color: '#8fe36b', angle: -Math.PI / 2 - 0.5 }, // off-axis: the Clover landmarks sit due north
  { name: 'HEART KINGDOM', suit: '♥', color: '#ff6b6b', angle: 0 },
  { name: 'DIAMOND KINGDOM', suit: '♦', color: '#ffd36b', angle: Math.PI / 2 },
  { name: 'SPADE KINGDOM', suit: '♠', color: '#b9a6ff', angle: Math.PI },
];
const LANDMARKS = [
  { name: 'GRIMOIRE TOWER', note: 'Shrine', x: SHRINE.x, z: SHRINE.z, side: 1 },
  { name: 'GRIMOIRE FALLS', x: WATERFALL.x, z: WATERFALL.z, side: -1 },
  { name: 'GRIMOIRE RIDGE', x: RIDGE.x, z: RIDGE.z, side: 1 },
  { name: 'CLOVER TERRACES', x: CLOVER_ENTRANCE.x, z: CLOVER_ENTRANCE.z, side: 1 },
  { name: 'CLOVER SUMMIT', note: 'Sky gateway', x: SUMMIT_DOOR.x, z: SUMMIT_DOOR.z, side: -1 },
  { name: 'SKY GARDEN', note: 'Heavenly Falls below', x: SKY.x, z: SKY.z, side: 1, floating: true },
  ...SPADE_MAP_LOCATIONS.map(p=>({...p,side:1,color:'#c5afff',callout:true})),
  ...CLOVER_MAP_LOCATIONS.map(p=>({...p,side:-1,color:'#a8d58b',callout:true})),
];

const CSS = `
#mapButton { position: fixed; z-index: 6; top: 16px; right: 3vw; width: 38px; height: 38px; padding: 0;
  display: grid; place-items: center; border: 1px solid rgba(216,178,90,.7); border-radius: 50%;
  background: rgba(14,12,8,.7); color: ${GOLD}; cursor: pointer; transition: .2s; }
#mapButton:hover, #mapButton:focus-visible { background: rgba(216,178,90,.18); box-shadow: 0 0 18px rgba(216,178,90,.35); outline: none; }
#mapButton svg { width: 22px; height: 22px; }
#mapButton kbd { position: absolute; right: -4px; bottom: -4px; padding: 1px 4px; border-radius: 3px;
  background: ${GOLD}; color: #16120a; font: 700 8px 'DM Mono', monospace; }
.hud-top .world-state { margin-right: 104px; } /* room for the map and help buttons */
#resumeHint { position: fixed; z-index: 29; left: 50%; top: 50%; transform: translate(-50%, -50%); display: none;
  padding: 14px 22px; border: 1px solid rgba(216,178,90,.7); border-radius: 4px; background: rgba(14,12,8,.82);
  color: ${GOLD}; font: 600 11px 'DM Mono', monospace; letter-spacing: .2em; cursor: pointer; }
#resumeHint.on { display: block; }
#worldMap { position: fixed; inset: 0; z-index: 30; display: none; place-items: center;
  background: radial-gradient(circle at center, rgba(20,16,8,.55), rgba(3,5,4,.88)); backdrop-filter: blur(6px); }
#worldMap.open { display: grid; }
#minimap { position: fixed; z-index: 3; left: 3vw; bottom: 44px; width: 150px; height: 150px; border-radius: 50%;
  border: 1px solid rgba(216,178,90,.7); box-shadow: 0 0 0 4px rgba(14,12,8,.55), 0 6px 18px rgba(0,0,0,.5);
  background: #211d13; pointer-events: none; display: none; }
body.playing #minimap { display: block; }
body.grimoire-open #minimap, body.grimoire-open #minimapPlace { display: none; }
#minimapPlace { position: fixed; z-index: 3; left: 3vw; bottom: 18px; width: 150px; text-align: center; pointer-events: none;
  color: ${GOLD}; font: 600 9px/1.3 'DM Mono', monospace; letter-spacing: .12em; text-shadow: 0 1px 3px rgba(0,0,0,.9); display: none; }
body.playing #minimapPlace { display: block; }
#minimapKey { position: fixed; z-index: 4; left: calc(3vw + 112px); bottom: 162px; display: none; align-items: center; gap: 5px;
  padding: 3px 7px 3px 3px; border: 1px solid rgba(216,178,90,.7); border-radius: 12px; background: rgba(14,12,8,.82);
  color: ${GOLD}; font: 600 9px 'DM Mono', monospace; letter-spacing: .14em; cursor: pointer; }
#minimapKey kbd { padding: 1px 5px; border-radius: 8px; background: ${GOLD}; color: #16120a; font: 700 9px 'DM Mono', monospace; }
#minimapKey:hover, #minimapKey:focus-visible { box-shadow: 0 0 12px rgba(216,178,90,.45); outline: none; }
body.playing #minimapKey { display: flex; }
body.grimoire-open #minimapKey { display: none; }
@media (max-width: 700px) { #minimapKey { left: calc(16px + 78px); bottom: 128px; } }
@media (max-width: 700px) { #minimap { width: 110px; height: 110px; left: 16px; bottom: 30px; } #minimapPlace { left: 16px; bottom: 8px; width: 110px; } }
`;
const MINI_RADIUS = 140; // metres from the player to the minimap's rim

// Five-leaf clover seal: five heart-shaped leaves rotated 72° apart.
function drawClover(ctx, x, y, size, fill, stroke) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * 2 * Math.PI) / 5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-size * 0.55, -size * 0.35, -size * 0.55, -size * 1.05, 0, -size * 0.78);
    ctx.bezierCurveTo(size * 0.55, -size * 1.05, size * 0.55, -size * 0.35, 0, 0);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = Math.max(1, size * 0.07);
    ctx.strokeStyle = stroke;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.12, 0, Math.PI * 2);
  ctx.fillStyle = stroke;
  ctx.fill();
  ctx.restore();
}

// canvas: the game's canvas, used to free and recapture the mouse around the map.
// Satchel item icons (inline SVG, drawn in the grimoire's ink colour).
const ITEM_ICONS = {
  // Sigils match their 3D design (rendering/sigil.js): the kingdom's shape in its colour (the round frame is the CSS border).
  spade: '<svg class="satchel-icon" viewBox="5.5 3.5 13 16.5" aria-hidden="true" style="color:#7b4fe0" fill="currentColor"><path d="M12 4.5C10.6 7.4 6.5 9.4 6.5 12.6c0 1.9 1.4 3.1 3 3.1.9 0 1.7-.4 2.2-1L10.8 19h2.4l-.9-4.3c.5.6 1.3 1 2.2 1 1.6 0 3-1.2 3-3.1 0-3.2-4.1-5.2-5.5-8.1z"/></svg>',
  clover: '<svg class="satchel-icon" viewBox="5.5 3.5 13 16.5" aria-hidden="true" style="color:#2f9a5a" fill="currentColor"><path d="M12 11.2c-1.7-2.9-5.2-1.7-4.2.6.6 1.3 2.5 1.3 4.2-.6zM12.8 12c2.9-1.7 1.7-5.2-.6-4.2-1.3.6-1.3 2.5.6 4.2zM12 12.8c1.7 2.9 5.2 1.7 4.2-.6-.6-1.3-2.5-1.3-4.2.6zM11.2 12c-2.9 1.7-1.7 5.2.6 4.2 1.3-.6 1.3-2.5-.6-4.2z"/><path d="M12.4 13.4l2.2 4" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>',
  heart: '<svg class="satchel-icon" viewBox="5.5 3.5 13 16.5" aria-hidden="true" style="color:#1f93ab" fill="currentColor"><path d="M12 18.5c-3.4-2.4-6-4.6-6-7.3 0-1.9 1.4-3.2 3-3.2 1.3 0 2.4.8 3 1.9.6-1.1 1.7-1.9 3-1.9 1.6 0 3 1.3 3 3.2 0 2.7-2.6 4.9-6 7.3z"/></svg>',
  diamond: '<svg class="satchel-icon" viewBox="5.5 3.5 13 16.5" aria-hidden="true" style="color:#b8902e" fill="currentColor"><path d="M12 4.5l4.6 6.2L12 19.5l-4.6-8.8z"/><path d="M7.4 10.7h9.2" stroke="#fff8" stroke-width=".8"/></svg>',
  hook: '<svg class="satchel-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v11a4 4 0 1 1-4-4"/><path d="M9 5l3-3 3 3"/><path d="M12 13c0 4 3 7 7 7"/></svg>',
};

// The atlas, quest log and carried inventory each have an independent book page.
// diamondLocations: Diamond's story places, built at runtime from its gate (diamondMapLocations).
export function createWorldMap({ world, player, state, quest, spade, clover, heart, diamond, inventory, companion, navigation, gates = [], canvas: gameCanvas, diamondLocations = [], hasBlade = () => false, finale = null }) {
  const heartLocations = heart ? [
    ...(heart.scout ? [{ id: 'heart-nim', name: 'NIM · SERA’S SCOUT', x: heart.scout.x, z: heart.scout.z, note: 'Heart refugee by the Clover gate' }] : []),
    { id: 'heart-sera', name: 'SERA · LISTENING SPRING', x: heart.layout.sera.x, z: heart.layout.sera.z, note: 'River guardian' },
    { id: 'heart-reef', name: 'RESONANCE REEF', x: heart.layout.reef.x, z: heart.layout.reef.z, note: 'The stolen current' },
    { id: 'heart-siphon', name: 'BURIED SIPHON', x: heart.layout.core.x, z: heart.layout.core.z, note: 'Tide Sigil' },
  ] : [];
  STORY_LOCATIONS.push(...diamondLocations, ...heartLocations);
  LANDMARKS.push(...diamondLocations.map(p => ({ ...p, side: 1, color: '#ffd36b', callout: true })),
    ...heartLocations.map(p => ({ ...p, side: -1, color: '#ff9aaa', callout: true })));
  const style = document.createElement('style');
  style.textContent = CSS;
  // Baseline atlas rules precede the responsive grimoire stylesheet.
  document.head.prepend(style);

  const button = document.createElement('button');
  button.id = 'mapButton';
  button.type = 'button';
  button.setAttribute('aria-label', 'Open the world map (M)');
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg><kbd>M</kbd>';
  document.body.appendChild(button);

  const overlay = document.createElement('div');
  overlay.id = 'worldMap';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'World map');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.inert=true;
  button.setAttribute('aria-expanded','false');
  button.setAttribute('aria-controls','worldMap');
  // The grimoire, closed on the reveal's cover (views/grimoireReveal.js). OPEN swings the cover over; then
  // PREV / NEXT turn one leaf at a time. Spreads: the atlas across both pages, the quest log, one spread per
  // returned grimoire page (drawn exactly as the page reveal draws it), the inventory.
  overlay.innerHTML = `<div class="atlas" data-state="closed">
    <button type="button" class="map-close" aria-label="Close the grimoire">✕</button>
    <div class="book"><div class="spreads">
      <section class="spread map-spread" data-spread="atlas" aria-label="World atlas"><canvas class="map" aria-label="Map of the four kingdoms"></canvas><p class="map-loading" role="status">The atlas is tracing the land…</p></section>
      <section class="spread paper-spread quest-spread" data-spread="quests" aria-labelledby="grimoireQuestHeading"><div class="page-col"><p class="page-kicker">YOUR UNWRITTEN STORY</p><h3 id="grimoireQuestHeading">Oaths &amp; Echoes</h3><p class="quest-intro">Explore in stillness. Discover in chaos.</p><p class="journal-summary" role="status"></p></div><div class="page-col"></div></section>
      <section class="spread paper-spread quest-spread inventory-spread" data-spread="inventory" aria-labelledby="inventoryHeading"><div class="page-col"><p class="page-kicker">WHAT YOU CAN USE</p><h3 id="inventoryHeading">Inventory</h3><p class="quest-intro">Your sigils, tools, spells and blade.</p><p class="satchel-summary" role="status"></p></div><div class="page-col"></div></section>
    </div><div class="atlas-cover" aria-hidden="true"><canvas></canvas></div></div>
    <nav class="book-controls" aria-label="Turn the pages"><button type="button" class="book-open">OPEN</button>
      <button type="button" class="book-prev"></button><span class="book-folio" aria-live="polite"></span><button type="button" class="book-next"></button></nav>
    </div>`;
  document.body.appendChild(overlay);
  const resumeHint = document.createElement('button');
  resumeHint.id = 'resumeHint';
  resumeHint.type = 'button';
  resumeHint.textContent = 'CLICK TO RESUME';
  document.body.appendChild(resumeHint);
  const resume = () => { resumeHint.classList.remove('on'); gameCanvas?.requestPointerLock(); };
  resumeHint.addEventListener('click', resume);
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) resumeHint.classList.remove('on'); });
  // The minimap (bottom left): the atlas's relief around the player, turned so ahead is up, with the quest route.
  const mini = document.createElement('canvas');
  mini.id = 'minimap'; mini.setAttribute('aria-hidden', 'true'); // the M atlas is the accessible map
  const miniPlace = document.createElement('div'); miniPlace.id = 'minimapPlace'; // the closest named place, with its distance
  const miniKey = document.createElement('button'); // says the full map is on M; a click opens it when the mouse is free
  miniKey.id = 'minimapKey'; miniKey.type = 'button'; miniKey.setAttribute('aria-label', 'Open the world map (M)');
  miniKey.innerHTML = '<kbd>M</kbd>MAP';
  document.body.append(mini, miniPlace, miniKey);
  const mctx = mini.getContext('2d');
  let miniDraw = 0;
  function drawMini() {
    const size = Math.round(mini.clientWidth * Math.min(devicePixelRatio, 2));
    if (!size) return;
    if (mini.width !== size) mini.width = mini.height = size;
    const r = size / 2, k = r / MINI_RADIUS, p = player.position;
    let near = null, nearD = Infinity; // ponytail: linear scan of ~40 landmarks at 10 fps
    for (const l of LANDMARKS) { const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < nearD) { nearD = d; near = l; } }
    const place = near ? (nearD < 25 ? near.name : `${near.name} · ${Math.round(nearD)} M`) : '';
    if (miniPlace.textContent !== place) miniPlace.textContent = place;
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, size, size);
    mctx.save(); mctx.beginPath(); mctx.arc(r, r, r, 0, Math.PI * 2); mctx.clip();
    mctx.fillStyle = '#211d13'; mctx.fillRect(0, 0, size, size);
    // World → minimap: centre on the player, turn by the camera yaw so its forward (-sin, -cos) points up.
    mctx.translate(r, r); mctx.rotate(state.yaw); mctx.scale(k, k); mctx.translate(-p.x, -p.z);
    if (relief) mctx.drawImage(relief, CENTER.x - HALF * ASPECT, CENTER.z - HALF, 2 * HALF * ASPECT, 2 * HALF);
    const route = navigation.points;
    if (route?.length > 1) {
      mctx.lineWidth = 4 / k; mctx.lineJoin = mctx.lineCap = 'round'; mctx.strokeStyle = '#46c7ff';
      mctx.beginPath(); route.forEach((q, i) => i ? mctx.lineTo(q.x, q.z) : mctx.moveTo(q.x, q.z)); mctx.stroke();
      mctx.fillStyle = '#fff'; mctx.strokeStyle = '#2f9bff'; mctx.lineWidth = 2 / k;
      for (const q of route) if (q.stop) { mctx.beginPath(); mctx.arc(q.x, q.z, 5 / k, 0, Math.PI * 2); mctx.fill(); mctx.stroke(); }
    }
    mctx.restore();
    // The player, always at the centre pointing up; N on the rim where north (-z) lies.
    mctx.fillStyle = GOLD; mctx.strokeStyle = '#16120a'; mctx.lineWidth = size * .012;
    const s = size * .05;
    mctx.beginPath(); mctx.moveTo(r, r - s * 1.3); mctx.lineTo(r + s, r + s); mctx.lineTo(r, r + s * .4); mctx.lineTo(r - s, r + s); mctx.closePath(); mctx.fill(); mctx.stroke();
    const nx = r + Math.sin(state.yaw) * (r - size * .09), ny = r - Math.cos(state.yaw) * (r - size * .09);
    mctx.font = `700 ${Math.round(size * .09)}px 'DM Mono', monospace`; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
    mctx.lineWidth = size * .02; mctx.strokeText('N', nx, ny); mctx.fillText('N', nx, ny);
  }
  const canvas = overlay.querySelector('canvas.map');
  const ctx = canvas.getContext('2d');
  const atlas = overlay.querySelector('.atlas'), spreads = overlay.querySelector('.spreads'), coverCanvas = overlay.querySelector('.atlas-cover canvas');

  let open = false, relief = null, w = 0, h = 0, lastDraw = 0, reliefBuilding=false;
  let closeTimer=null,returnFocus=button,questSignature='',current='atlas',turning=null;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const questCards=new Map(),colophon=document.createElement('p');
  colophon.className='quest-colophon';colophon.textContent='Every fulfilled oath leaves its seal upon the grimoire.';
  // The inventory: everything the traveller can use. Carried items (models/inventory.js), the spells of every
  // returned grimoire page, and the sigil-blade once Morcant falls.
  const spellIcon=(path,fill)=>`<svg class="satchel-icon" viewBox="0 0 24 24" aria-hidden="true" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const BLADE_ICON=spellIcon('M19 3l-9 9 M19 3h-3 M19 3v3 M10 12l-3 3 M5 13l6 6 M6.5 17.5L3 21');
  // Every sigil, tool and spell the story can give, in three groups; what isn't earned yet is listed UNCLAIMED.
  const title=t=>t.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
  function inventoryGroups(){
    const item=(id,def)=>({icon:ITEM_ICONS[def.icon]??'',kind:def.kind,name:def.name,text:def.text,has:!!inventory?.has(id)});
    const entries=Object.entries(ITEMS);
    return [
      ['Sigils',entries.filter(([,d])=>d.kind==='Sigil').map(([id,d])=>item(id,d))],
      ['Tools',[...entries.filter(([,d])=>d.kind!=='Sigil').map(([id,d])=>item(id,d)),
        {icon:BLADE_ICON,kind:'Weapon',name:'Sigil-Blade',text:'Forged from the grimoire’s void when Morcant fell. It rides on your back.',has:hasBlade()}]],
      ['Spells',PAGES.map(page=>{const spell=SPELLS.find(s=>s.id===page.spell);
        return {icon:spellIcon(spell?.icon??'M12 3l7 9-7 9-7-9z M5 12h14',spell?.fill),kind:spell?`Spell · page ${page.numeral} · ${spell.input}`:`Spell · page ${page.numeral} · in chaos`,
          name:title(spell?.name??page.name),text:spell?.about??page.about,has:earned(page)};})],
    ];
  }
  // One page per group: the heading and Sigils on the left page, Tools on the right, Spells on the next spread
  // (its right page keeps the colophon). The type is sized so every page fits with everything claimed (the longest
  // case), so claiming an item never pushes the page over.
  function updateSatchel(){
    const groups=inventoryGroups(),all=groups.flatMap(([,rows])=>rows);
    overlay.querySelector('.satchel-summary').textContent=`${all.filter(r=>r.has).length} / ${all.length} CLAIMED`;
    const first=spreadOf('inventory');
    let second=spreadOf('inventory-2');
    if(!second){
      second=document.createElement('section');second.className=first.className;second.dataset.spread='inventory-2';
      second.setAttribute('aria-label','Inventory, spells');second.hidden=second.inert=true;
      second.innerHTML='<div class="page-col"></div><div class="page-col inventory-end"></div>';first.after(second);
    }
    const cols=[...first.children,...second.children];
    first.querySelectorAll('.satchel-item, .inventory-group').forEach(el=>el.remove());cols.slice(1).forEach(c=>c.replaceChildren());
    const rows=[];
    groups.forEach(([name,items],i)=>{
      cols[i].append(Object.assign(document.createElement('h4'),{className:'inventory-group',textContent:name}));
      for(const item of items){
        const row=document.createElement('div');row.className='satchel-item';row.dataset.has=String(item.has);
        row.innerHTML=`${item.icon}<div><span class="satchel-kind"></span><strong></strong><p></p><span class="quest-state">UNCLAIMED</span></div>`;
        row.querySelector('.satchel-kind').textContent=item.kind;
        row.querySelector('strong').textContent=item.name;
        row.querySelector('p').textContent=item.text;
        cols[i].append(row);rows.push(row);
      }
    });
    cols[3].append(Object.assign(document.createElement('p'),{className:'quest-colophon',textContent:'Every treasure carries a memory.'}));
    // Fit: measure every page as if all were claimed, shrinking the type until none overflows.
    const claimed=rows.map(r=>r.dataset.has);rows.forEach(r=>{r.dataset.has='true';});
    first.classList.add('measuring');second.classList.add('measuring');
    let scale=1;
    const fit=()=>{for(const sp of [first,second])sp.style.setProperty('--inv',scale);return cols.every(c=>c.scrollHeight<=c.clientHeight+1);};
    while(!fit()&&scale>.5)scale-=.04; // ponytail: below half size the window is too small for the book anyway
    rows.forEach((r,i)=>{r.dataset.has=claimed[i];});
    first.classList.remove('measuring');second.classList.remove('measuring');
    if(atlas.dataset.state==='open'&&!turning)show(current);
  }
  // Grimoire pages: page I returns with the cure, the rest with their sigils. Each gets its spread once, painted
  // by the reveal's own drawing, and sits in story order before the inventory.
  const earned=page=>page.source==='ember'?quest.stage==='cured':!!inventory?.has(`${page.source}-sigil`);
  function updatePages(){
    PAGES.forEach((page,i)=>{
      if(!earned(page)||spreads.querySelector(`[data-spread="page-${i}"]`))return;
      const spread=document.createElement('section');spread.className='spread grimoire-spread';spread.dataset.spread=`page-${i}`;
      spread.setAttribute('aria-label',`Page ${page.numeral}: ${page.name??page.spell}`);spread.hidden=true;spread.inert=true;
      spread.innerHTML='<canvas></canvas><canvas></canvas>';drawPageSpread(...spread.children,i);
      const later=[...spreads.children].find(s=>s.dataset.spread.startsWith('page-')&&+s.dataset.spread.slice(5)>i);
      spreads.insertBefore(spread,later??null); // the grimoire pages come last, after the inventory, in story order
    });
    drawCover(coverCanvas,['lantern','root','tide','prism'].filter(kind=>inventory?.has(`${kind}-sigil`)));
  }
  function updateQuests(){
    const tasks=grimoireQuests(quest,spade,clover,diamond,heart,finale),items=inventory?.items??[];
    const signature=JSON.stringify([tasks,items.map(i=>i.id),quest.stage,hasBlade()]);
    if(signature===questSignature)return;
    questSignature=signature;
    updateSatchel();
    updatePages();
    overlay.querySelector('.journal-summary').textContent=`${tasks.filter(t=>t.done).length} / ${tasks.length} OATHS SEALED`;
    for(const task of tasks){
      let card=questCards.get(task.id);
      if(!card){
        card=document.createElement('article');card.className='quest-card';card.dataset.quest=task.id;
        card.innerHTML='<span class="quest-chapter"></span><h4></h4><p class="quest-progress"></p><p class="quest-hint"></p><button type="button" class="quest-route"></button><span class="quest-state"></span><span class="completion-seal"><canvas width="72" height="72" aria-hidden="true"></canvas><span></span></span>';
        drawClover(card.querySelector('canvas').getContext('2d'),36,37,28,'#829052','#315d43');
        questCards.set(task.id,card);
      }
      card.dataset.status=task.done?'complete':task.locked?'locked':'active';
      card.querySelector('.quest-chapter').textContent=task.chapter;
      card.querySelector('h4').textContent=task.title;
      card.querySelector('.quest-progress').textContent=task.progress;
      card.querySelector('.quest-hint').textContent=task.hint;
      card.querySelector('.quest-state').textContent=task.done?'OATH FULFILLED':task.locked?'AWAITING REVELATION':'UNSEALED';
      card.querySelector('.completion-seal span').textContent=task.stamp;
      const route=card.querySelector('.quest-route');route.dataset.journalRoute=task.destination;
      route.textContent=task.destination==='quest'?'FOLLOW THE EMBER QUEST':task.destination==='spade-refuge'?'FIND NERIS · LANTERN REFUGE':task.destination==='spade-anchor'?'MARK THE BORDER ANCHOR'
        :task.destination==='clover-archive'?'FIND IVEN · ROOTKEEPER ARCHIVE':task.destination==='clover-scar'?'MARK THE STORMLEAF SCAR':task.destination==='clover-sky-chest'?'MARK THE SKY GARDEN CHEST'
        :task.destination==='diamond-row'?'FIND FRAGMENTS · ARTIFICERS’ ROW':task.destination==='diamond-quarry'?'FIND ORIN · SHATTERGLASS RELAY':'MARK CASTLE ENTRANCE';
    }
    flow('quests',[...questCards.values(),colophon]);
  }
  // Long lists flow like a book: entry after entry down the left page, then the right, then onto the next
  // spread (`${id}-2`, ...) as many as it takes. Measured on the real page size, so they re-flow on resize.
  function flow(id,entries){
    spreads.querySelectorAll(`:scope > [data-spread^="${id}-"]`).forEach(s=>s.remove());
    const first=spreadOf(id),cols=[...first.querySelectorAll('.page-col')],measuring=[first],head=cols[0].children.length-entries.filter(e=>e.parentNode===cols[0]).length;
    cols[1].replaceChildren();entries.forEach(el=>el.remove());
    first.classList.add('measuring');
    let ci=0,last=first;
    for(const el of entries){
      cols[ci].append(el);
      if(cols[ci].scrollHeight<=cols[ci].clientHeight+1||cols[ci].children.length<=(ci===0?head+1:1))continue;
      if(++ci>=cols.length){
        const more=document.createElement('section');more.className=`${first.className} measuring`;
        more.dataset.spread=`${id}-${cols.length/2+1}`;more.setAttribute('aria-label','Continued');more.hidden=more.inert=true;
        more.innerHTML='<div class="page-col"></div><div class="page-col"></div>';last.after(more);last=more;measuring.push(more);cols.push(...more.children);
      }
      cols[ci].append(el);
    }
    measuring.forEach(s=>s.classList.remove('measuring'));
    if(!spreadOf(current))current=id;
    if(atlas.dataset.state==='open'&&!turning)show(current);
  }

  // ---- the book: closed / open, and turning leaves ----
  const order=()=>[...spreads.querySelectorAll(':scope > .spread')].map(s=>s.dataset.spread);
  const spreadOf=id=>spreads.querySelector(`:scope > [data-spread="${id}"]`);
  function show(id){
    current=id;
    for(const s of spreads.querySelectorAll(':scope > .spread')){const on=s.dataset.spread===id;s.hidden=!on;s.inert=!on;}
    const ids=order(),i=ids.indexOf(id);
    // The turn buttons name where they lead: MAP, QUESTS, INVENTORY, SPELLS (the inventory's second spread), PAGE I…V.
    const name=id=>!id?'':id==='atlas'?'MAP':id==='inventory-2'?'SPELLS':id.startsWith('page-')?`PAGE ${PAGES[+id.slice(5)].numeral}`:id.split('-')[0].toUpperCase();
    const prev=overlay.querySelector('.book-prev'),next=overlay.querySelector('.book-next');
    prev.disabled=i<=0;next.disabled=i>=ids.length-1;
    prev.innerHTML=prev.disabled?'':`<span aria-hidden="true">←</span> ${name(ids[i-1])}`;next.innerHTML=next.disabled?'':`${name(ids[i+1])} <span aria-hidden="true">→</span>`;
    prev.setAttribute('aria-label',prev.disabled?'No earlier page':`Turn back to ${name(ids[i-1]).toLowerCase()}`);next.setAttribute('aria-label',next.disabled?'No later page':`Turn to ${name(ids[i+1]).toLowerCase()}`);
    overlay.querySelector('.book-folio').textContent=name(id);
    if(id==='atlas'){resize();draw(performance.now()/1000);}
  }
  // A still copy of a spread, cut to one page (canvases copied pixel for pixel), for the turning leaf.
  function still(id,half){
    const src=spreadOf(id),copy=src.cloneNode(true);
    copy.hidden=false;copy.inert=true;copy.setAttribute('aria-hidden','true');copy.classList.add('still',half);
    copy.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
    const from=src.querySelectorAll('canvas'),to=copy.querySelectorAll('canvas');
    from.forEach((c,i)=>{to[i].width=c.width;to[i].height=c.height;if(c.width&&c.height)to[i].getContext('2d').drawImage(c,0,0);});
    return copy;
  }
  // Turn to spread `to`: the leaf on the side we leave lifts at the spine and lands on the other side, carrying
  // the old page on its front and the new page on its back. The opposite page of the old spread waits under it.
  function turnTo(to){
    const ids=order(),from=current,dir=Math.sign(ids.indexOf(to)-ids.indexOf(from));
    if(!dir||turning)return;
    if(reducedMotion.matches){show(to);return;}
    const next=dir>0,stay=still(from,next?'left':'right'),leaf=document.createElement('div');
    // not .leaf: that's the HUD's dark panel (main.css), which painted a black slab here
    leaf.className='turn-leaf';leaf.append(still(from,next?'right':'left'));
    show(to);
    const back=still(to,next?'left':'right');back.classList.add('back');leaf.append(back);
    spreads.append(stay,leaf);
    turning=leaf.animate([{transform:'rotateY(0)'},{transform:`rotateY(${next?-180:180}deg)`}],{duration:750,easing:'cubic-bezier(.45,.05,.3,1)'});
    turning.finished.catch(()=>{}).then(()=>{stay.remove();leaf.remove();turning=null;});
  }
  function setBook(state){
    atlas.dataset.state=state;
    if(state==='open'){show(current);overlay.querySelector('.book-next').focus({preventScroll:true});}
    else overlay.querySelector('.book-open').focus({preventScroll:true});
  }
  overlay.querySelector('.book-open').addEventListener('click',()=>setBook('open'));
  overlay.querySelector('.book-prev').addEventListener('click',()=>{const ids=order();turnTo(ids[ids.indexOf(current)-1]);});
  overlay.querySelector('.book-next').addEventListener('click',()=>{const ids=order();turnTo(ids[ids.indexOf(current)+1]);});

  // A quest's route marks its destination and turns back to the atlas.
  let selected=null;
  spreads.addEventListener('click',event=>{
    const route=event.target.closest('[data-journal-route]');if(!route)return;
    if(route.dataset.journalRoute==='quest'){selected=null;navigation.clearDestination?.();}
    else{selected=STORY_LOCATIONS.find(p=>p.id===route.dataset.journalRoute)??null;if(selected)navigation.setDestination?.({...selected.destination,id:selected.id});}
    turnTo('atlas');
  });

  // Relief layer: generated once from the calm height field
  async function buildRelief() {
    if(relief||reliefBuilding)return;
    reliefBuilding=true;
    const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    await nextFrame();
    let deadline=performance.now()+3;
    const cell = (HALF * 2) / RES;
    const heights = new Float32Array(RESX * RES), W = RESX;
    for (let j = 0; j < RES; j++) {
      for (let i = 0; i < W; i++) {
      heights[j * W + i] = world.heightAt(CENTER.x - HALF * ASPECT + (i + 0.5) * cell, CENTER.z - HALF + (j + 0.5) * cell, CALM);
      }
      if(performance.now()>=deadline){await nextFrame();deadline=performance.now()+3;}
    }
    const image = new ImageData(W, RES);
    const light = [-0.55, 0.7, -0.45]; // from the north-west, above (x, y, z)
    const ll = Math.hypot(...light);
    const tint = new THREE.Color(), paper = new THREE.Color(0x2b2416);
    for (let j = 0; j < RES; j++) {
      for (let i = 0; i < W; i++) {
      const h = heights[j * W + i];
      const hx = heights[j * W + Math.min(W - 1, i + 1)] - heights[j * W + Math.max(0, i - 1)];
      const hz = heights[Math.min(RES - 1, j + 1) * W + i] - heights[Math.max(0, j - 1) * W + i];
      // Normal of a height field: (-dh/dx, 1, -dh/dz), with differences over 2 cells.
      const nx = -hx / (2 * cell), nz = -hz / (2 * cell), nl = Math.hypot(nx, 1, nz);
      const lambert = Math.max(0, (nx * light[0] + light[1] + nz * light[2]) / (nl * ll));
      const x = CENTER.x - HALF * ASPECT + (i + 0.5) * cell, z = CENTER.z - HALF + (j + 0.5) * cell;
      tint.set(world.biomeAt(x, z).ground).lerp(paper, 0.35);
      const shade = 0.45 + 0.75 * lambert + Math.max(0, h) * 0.012;
      // Contour every 2.5 m: darken where the band index changes toward the right or bottom neighbour.
      const band = Math.floor(h / 2.5);
      const contour = (i < W - 1 && Math.floor(heights[j * W + i + 1] / 2.5) !== band) ||
        (j < RES - 1 && Math.floor(heights[(j + 1) * W + i] / 2.5) !== band);
      const k = shade * (contour ? 0.72 : 1);
      const o = (j * W + i) * 4;
      image.data[o] = Math.min(255, tint.r * 255 * k);
      image.data[o + 1] = Math.min(255, tint.g * 255 * k);
      image.data[o + 2] = Math.min(255, tint.b * 255 * k);
      image.data[o + 3] = 255;
      }
      if(performance.now()>=deadline){await nextFrame();deadline=performance.now()+3;}
    }
    relief = document.createElement('canvas');
    relief.width = W; relief.height = RES;
    relief.getContext('2d').putImageData(image, 0, 0);
    reliefBuilding=false;
    overlay.querySelector('.map-loading').hidden=true;
    if(open)draw(performance.now()/1000);
  }

  // Drawing
  const toMap = (x, z) => [((x - CENTER.x + HALF * ASPECT) / (2 * HALF * ASPECT)) * w, ((z - CENTER.z + HALF) / (2 * HALF)) * h];

  function resize() {
    // The book is as tall as the window allows, two grimoire pages wide; the map canvas fills a whole spread.
    const bookH=Math.max(1,Math.floor(Math.min(innerHeight-120,(innerWidth-60)/ASPECT,780)));
    overlay.style.setProperty('--book-h',`${bookH}px`);overlay.style.setProperty('--book-w',`${Math.round(bookH*ASPECT)}px`);
    const cssW=Math.round(bookH*ASPECT),cssH=bookH;
    const dpr = Math.min(devicePixelRatio, 2);
    if(canvas.width===Math.round(cssW*dpr)&&canvas.height===Math.round(cssH*dpr))return;
    canvas.width=w=Math.round(cssW*dpr);canvas.height=h=Math.round(cssH*dpr);
  }

  function label(text, x, y, { font, color, align = 'center', stroke = 'rgba(8,6,3,.85)', fit }) {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = h * 0.006;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y, fit);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, fit);
  }

  function draw(time) {
    const u = h / 1000; // drawing unit
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    if(relief)ctx.drawImage(relief, 0, 0, w, h);
    else {ctx.fillStyle='#211d13';ctx.fillRect(0,0,w,h);}

    // Vignette: the pages darken toward their edges.
    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.6);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(8,5,2,.65)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
    // Outer margins: a darker band on each page edge where the story locations are written.
    for (const [x0, x1] of [[0, MARGIN * w], [w, (1 - MARGIN) * w]]) {
      const band = ctx.createLinearGradient(x0, 0, x1, 0);
      band.addColorStop(0, 'rgba(10,8,4,.82)'); band.addColorStop(.75, 'rgba(10,8,4,.6)'); band.addColorStop(1, 'rgba(10,8,4,0)');
      ctx.fillStyle = band; ctx.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), h);
    }

    // Kingdom border (350 m ring) and the diagonal frontiers beyond it.
    const [cx, cy] = toMap(0, 0);
    const ring = (world.kingdomStart / (2 * HALF)) * h;
    ctx.save();
    ctx.strokeStyle = 'rgba(216,178,90,.85)';
    ctx.lineWidth = 2.2 * u;
    ctx.setLineDash([10 * u, 7 * u]);
    ctx.beginPath();
    ctx.arc(cx, cy, ring, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4 * u, 8 * u]);
    ctx.lineWidth = 1.4 * u;
    for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * ring, cy + Math.sin(a) * ring);
      ctx.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w);
      ctx.stroke();
    }
    ctx.restore();

    // Kingdom names with their suits, just outside the border.
    for (const k of KINGDOMS) {
      const r = ring + 95 * u;
      const x = cx + Math.cos(k.angle) * r, y = cy + Math.sin(k.angle) * r;
      if (x < 40 * u || x > w - 40 * u || y < 30 * u || y > h - 30 * u) continue;
      label(k.suit, x, y - 24 * u, { font: `${46 * u}px Georgia, serif`, color: k.color });
      label(k.name, x, y + 14 * u, { font: `bold ${21 * u}px Georgia, serif`, color: k.color });
    }

    // Kingdom gates: a small arch in the kingdom's colour where each trail enters its kingdom.
    for (const g of gates) {
      const [x, y] = toMap(g.x, g.z);
      const colour = world.biomeAt(g.x * 1.06, g.z * 1.06).banner;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(g.x, -g.z)); // arch opens toward the tower
      ctx.lineWidth = 3.5 * u;
      ctx.strokeStyle = '#0f0c07';
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(-9 * u, 6 * u); ctx.lineTo(-9 * u, -2 * u); ctx.arc(0, -2 * u, 9 * u, Math.PI, 0); ctx.lineTo(9 * u, 6 * u);
      ctx.lineTo(5 * u, 6 * u); ctx.lineTo(5 * u, -2 * u); ctx.arc(0, -2 * u, 5 * u, 0, Math.PI, true); ctx.lineTo(-5 * u, 6 * u); ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }

    // Quest route.
    const points = navigation.points;
    if (points?.length > 1) {
      ctx.save();
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const [width, colour] of [[9 * u, 'rgba(255,255,255,.75)'], [5 * u, '#2f9bff']]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = colour;
        ctx.beginPath();
        points.forEach((p, i) => { const [x, y] = toMap(p.x, p.z); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.stroke();
      }
      ctx.restore();
    }

    // Landmarks.
    for (const l of LANDMARKS) {
      const [x, y] = toMap(l.x, l.z);
      if (l.floating) { // the Sky Garden floats: a dashed halo
        ctx.save();
        ctx.setLineDash([5 * u, 5 * u]);
        ctx.strokeStyle = 'rgba(216,178,90,.8)';
        ctx.lineWidth = 2 * u;
        ctx.beginPath();
        ctx.arc(x, y, 22 * u, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(x, y, 8 * u, 0, Math.PI * 2);
      ctx.fillStyle = '#0f0c07';
      ctx.fill();
      ctx.lineWidth = 3 * u;
      ctx.strokeStyle = l.color||GOLD;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 3 * u, 0, Math.PI * 2);
      ctx.fillStyle = l.color||GOLD;
      ctx.fill();
      if (l.callout) continue; // written in the page margins (drawMargins)
      const lx = x + l.side * 16 * u, align = l.side > 0 ? 'left' : 'right';
      label(l.name, lx, y - (l.note ? 6 * u : 0), { font: `bold ${17 * u}px Georgia, serif`, color: l.color||'#f3e3b5', align });
      if (l.note) label(l.note, lx, y + 13 * u, { font: `italic ${13 * u}px Georgia, serif`, color: 'rgba(243,227,181,.75)', align });
    }
    drawMargins(u);

    // Embers, the hound / dog.
    const cursed = quest.stage === 'cursed' || quest.stage === 'return';
    if (quest.stage === 'cursed') {
      quest.embers.forEach(e => {
        if (e.taken || (e.challenge === 'hound' && quest.houndCarrying)) return;
        const [x, y] = toMap(e.x, e.z);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 22 * u);
        glow.addColorStop(0, 'rgba(255,170,60,.95)');
        glow.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, 22 * u * (0.85 + 0.15 * Math.sin(time * 4)), 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#ff8a2a';
        ctx.strokeStyle = '#fff1d6';
        ctx.lineWidth = 2 * u;
        ctx.fillRect(-6 * u, -6 * u, 12 * u, 12 * u);
        ctx.strokeRect(-6 * u, -6 * u, 12 * u, 12 * u);
        ctx.restore();
      });
    }
    const [dx, dy] = toMap(companion.position.x, companion.position.z);
    ctx.beginPath();
    ctx.arc(dx, dy, (cursed ? 8 : 6) * u, 0, Math.PI * 2);
    ctx.fillStyle = cursed ? '#ff4a3a' : '#c79a6a';
    ctx.fill();
    ctx.lineWidth = 2 * u;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    if (cursed && quest.houndCarrying) label('HOUND', dx, dy - 18 * u, { font: `bold ${13 * u}px 'DM Mono', monospace`, color: '#ff9a7a' });

    // Player: a pulsing ring and an arrow along the facing direction. Forward is (-sin yaw, -cos yaw).
    const [px, py] = toMap(player.position.x, player.position.z);
    ctx.beginPath();
    ctx.arc(px, py, (14 + 10 * ((time * 0.8) % 1)) * u, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - ((time * 0.8) % 1))})`;
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(-Math.sin(state.yaw), Math.cos(state.yaw)));
    ctx.beginPath();
    ctx.moveTo(0, -15 * u);
    ctx.lineTo(10 * u, 11 * u);
    ctx.lineTo(0, 5 * u);
    ctx.lineTo(-10 * u, 11 * u);
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 2.5 * u;
    ctx.strokeStyle = '#0f0c07';
    ctx.stroke();
    ctx.restore();

    // Compass and scale bar.
    const ox = w * (1 - MARGIN) - 50 * u, oy = 64 * u;
    drawClover(ctx, ox, oy, 26 * u, 'rgba(11,10,7,.85)', GOLD);
    label('N', ox, oy - 44 * u, { font: `bold ${20 * u}px Georgia, serif`, color: GOLD });
    const bar = (100 / (2 * HALF)) * h, bx = w * MARGIN + 20 * u;
    ctx.fillStyle = '#f3e3b5';
    ctx.fillRect(bx, h - 46 * u, bar, 4 * u);
    ctx.fillRect(bx, h - 52 * u, 2 * u, 16 * u);
    ctx.fillRect(bx + bar - 2 * u, h - 52 * u, 2 * u, 16 * u);
    label('100 m', bx + bar / 2, h - 26 * u, { font: `${14 * u}px 'DM Mono', monospace`, color: '#f3e3b5' });
    // The spine: a soft crease down the middle where the two pages meet.
    const spine = ctx.createLinearGradient(w * .485, 0, w * .515, 0);
    spine.addColorStop(0, 'rgba(0,0,0,0)'); spine.addColorStop(.5, 'rgba(0,0,0,.38)'); spine.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spine; ctx.fillRect(w * .485, 0, w * .03, h);
  }

  // Story locations are written in the outer margin of the page they sit on (west of the spine: left
  // page, east: right), in map order top to bottom, each with a thin leader to its pin. Rows push apart
  // to keep one gap between labels.
  function drawMargins(u) {
    const gap = 40 * u, top = 34 * u, bottom = h - 80 * u;
    for (const left of [true, false]) {
      const rows = LANDMARKS.filter(l => l.callout).map(l => { const [x, y] = toMap(l.x, l.z); return { l, x, y }; })
        .filter(r => (r.x < w / 2) === left).sort((a, b) => a.y - b.y);
      let next = top;
      for (const r of rows) { r.ly = Math.max(r.y, next); next = r.ly + gap; }
      let limit = bottom; // ponytail: more than (bottom - top) / gap labels on one page would overlap at the top
      for (const r of rows.slice().reverse()) { r.ly = Math.min(r.ly, limit); limit = r.ly - gap; }
      const edge = left ? w * MARGIN : w * (1 - MARGIN), tx = left ? edge - 10 * u : edge + 10 * u, align = left ? 'right' : 'left', fit = w * MARGIN - 26 * u;
      for (const { l, x, y, ly } of rows) {
        const on = selected?.id === l.id;
        ctx.strokeStyle = l.color; ctx.globalAlpha = on ? 1 : .55; ctx.lineWidth = (on ? 2 : 1) * u;
        ctx.beginPath(); ctx.moveTo(tx + (left ? 4 : -4) * u, ly); ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha = 1;
        if (on) { ctx.beginPath(); ctx.arc(x, y, 14 * u, 0, Math.PI * 2); ctx.stroke(); }
        label(l.name, tx, ly - 7 * u, { font: `bold ${15 * u}px Georgia, serif`, color: l.color, align, fit });
        if (l.note) label(l.note, tx, ly + 9 * u, { font: `italic ${11 * u}px Georgia, serif`, color: 'rgba(243,227,181,.75)', align, fit });
      }
    }
  }

  // viaGesture: closed by M, ✕ or a click, which may recapture the mouse. Escape can't: browsers
  // reserve it for leaving pointer lock, so it shows a one-click resume prompt instead of the intro.
  function setOpen(next, viaGesture = true) {
    if (next && state.cinematic) return;
    if (next === open) return;
    clearTimeout(closeTimer);
    open = next;
    button.setAttribute('aria-expanded',String(open));
    state.mapOpen = open;
    if (!open) {
      overlay.classList.add('closing');
      closeTimer=setTimeout(()=>{
        if(open)return;
        overlay.classList.remove('open','closing');overlay.inert=true;overlay.setAttribute('aria-hidden','true');document.body.classList.remove('grimoire-open');
        if(!state.awaitResume&&!state.locked)returnFocus?.focus({preventScroll:true});
      },reducedMotion.matches?0:430);
      if (state.awaitResume) {
        // Keep recapture inside the initiating click/key gesture, not an animation timer.
        if (viaGesture) resume();
        else resumeHint.classList.add('on');
      }
      return;
    }
    returnFocus=document.activeElement;
    overlay.inert=false;overlay.setAttribute('aria-hidden','false');
    document.body.classList.add('grimoire-open');
    overlay.classList.remove('closing');overlay.classList.add('open');
    current='atlas';atlas.dataset.state='closed';
    if (state.locked) { // opened while playing: free the mouse for the map, stay in play mode
      state.awaitResume = true;
      document.exitPointerLock();
    }
    if (!relief) buildRelief().catch(error=>{
      reliefBuilding=false;overlay.querySelector('.map-loading').textContent='Terrain shading unavailable. Landmarks and quest hints remain available.';
      console.error('Could not shade the atlas.',error);
    });
    resize();
    updateQuests();
    draw(performance.now() / 1000);
    show('atlas');overlay.querySelector('.book-open').focus({ preventScroll: true });
  }

  button.addEventListener('click', () => setOpen(!open));
  miniKey.addEventListener('click', () => setOpen(true));
  overlay.querySelector('.map-close').addEventListener('click', () => setOpen(false));
  overlay.addEventListener('click', event => { if (event.target === overlay) setOpen(false); });
  addEventListener('keydown', event => {
    if(event.ctrlKey||event.metaKey||event.altKey||/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)||event.target.isContentEditable)return;
    if (event.code === 'KeyM' && !event.repeat) {event.preventDefault();setOpen(!open);}
    else if (event.code === 'Escape' && open) {event.preventDefault();setOpen(false, false);}
    else if(open&&atlas.dataset.state==='open'&&(event.code==='ArrowRight'||event.code==='ArrowLeft')){event.preventDefault();overlay.querySelector(event.code==='ArrowRight'?'.book-next':'.book-prev').click();}
    else if(open&&atlas.dataset.state==='closed'&&(event.code==='Enter'||event.code==='Space')&&document.activeElement!==overlay.querySelector('.map-close')){event.preventDefault();setBook('open');}
    else if(event.code==='Tab'&&open){
      const focusable=[...overlay.querySelectorAll('button:not(:disabled)')].filter(b=>!b.closest('[inert]')&&b.getClientRects().length);
      const first=focusable[0],last=focusable.at(-1);
      if(event.shiftKey&&(document.activeElement===first||!overlay.contains(document.activeElement))){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&(document.activeElement===last||!overlay.contains(document.activeElement))){event.preventDefault();first?.focus();}
    }
  });
  addEventListener('resize', () => { if (open) { resize(); draw(performance.now() / 1000); questSignature = ''; updateQuests(); } });

  return {
    get open() { return open; },
    toggle() { setOpen(!open); },
    update() {
      const now = performance.now();
      if (!open) {
        if (!document.body.classList.contains('playing')) return; // not during loading or menus
        if (!relief && !reliefBuilding) buildRelief().catch(() => { reliefBuilding = true; }); // 3 ms slices per frame; on failure the minimap keeps a plain ground
        if (now - miniDraw > 100) { miniDraw = now; drawMini(); } // 10 fps is plenty
        return;
      }
      if (now - lastDraw < 66) return; // ~15 fps is plenty for a map
      lastDraw = now;
      updateQuests();
      if(current==='atlas'&&!turning)draw(now / 1000);
    }
  };
}

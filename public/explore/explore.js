/* Explore in 3D — descend through clouds, spin the tower, lift a floor open.
   All engineering figures come from ../twin/twin-data.js (FLOORS / KPIS);
   nothing is invented here. F17 is the top guest floor (no penthouse in data). */
import * as THREE from 'three';
import { OrbitControls } from '../twin/vendor/OrbitControls.js';
import { FLOORS, KPIS } from '../twin/twin-data.js';

const $ = (s) => document.querySelector(s);
let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',(e)=>{reducedMotion=e.matches; if(reducedMotion&&controls)controls.autoRotate=false;});
let isMobile = matchMedia('(max-width: 820px)').matches;
matchMedia('(max-width: 820px)').addEventListener?.('change',(e)=>{isMobile=e.matches;});
const seeded=(seed)=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

/* Frozen engineering facts — single source for every figure shown in Explore.
   Values unchanged from project data; CCTV distribution sums to 213. */
const FACTS = Object.freeze({
  storeys: 17, rooms: 117, maxDemandKVA: 833.9,
  transformers: Object.freeze({ count: 2, kVA: 800 }),
  pvKWp: 145, electrolyzerKW: 50, fuelCellKW: 30, h2TankKg: 20, perRoomKW: 4.2,
  cctv: Object.freeze({
    total: 213, racks: 18, nvrs: 8, storageTB: 192,
    byFloor: Object.freeze({ B: 34, F1: 34, F2: 27, F3: 18, F4: 10,
      F5: 6, F6: 6, F7: 6, F8: 6, F9: 6, F10: 6, F11: 6, F12: 6, F13: 6,
      F14: 6, F15: 6, F16: 6, F17: 6, R: 8, elevator: 4 }),
  }),
});
console.assert(Object.values(FACTS.cctv.byFloor).reduce((a,b)=>a+b,0) === FACTS.cctv.total, 'CCTV distribution must sum to 213');
/* RTL-safe numbers: <bdi> in HTML, unicode isolates in plain text */
const bdi = (v) => `<bdi class="num">${v}</bdi>`;
const iso = (v) => `\u2066${v}\u2069`;

/* ---------------- i18n (UI chrome only; floor data stays EN) ---------------- */
const STR = {
  en: {
    loaderEyebrow: 'Smart Green Building · Cairo', loaderTitle: 'Explore in 3D',
    loaderHint: 'Descending through the clouds…', eyebrow: '17 storeys · 117 rooms · Cairo',
    title: 'Explore in 3D', sub: 'Drag to spin the tower. Tap a floor, then lift the building open.',
    kpiDemand: 'Max demand', kpiTrafo: 'Transformers', kpiPv: 'Rooftop PV',
    back: '← Back to project', skip: 'Skip descent ↓', floors: 'Floors',
    hint: 'Drag to orbit · Scroll to zoom · Click a floor',
    bigTitleSub: '17-storey luxury hotel · Cairo',
    fallbackTitle: '3D is not available on this device',
    fallbackBody: 'Your browser could not start WebGL, so here is the tower floor by floor instead.',
    openFloor: 'Open this floor ↑', closeFloor: 'Close · reassemble ↓',
    prevRoom: '‹ Prev', nextRoom: 'Next ›',
    connected: 'Connected load', demand: 'Demand factor', lighting: 'Lighting pts',
    sockets: 'Socket pts', designer: 'Designer', view: 'View', boards: 'Distribution boards',
    topFloorBadge: '★ Top guest floor — the crown of the tower',
    room: 'Room', zone: 'Zone', of: '/', perRoom: `~${FACTS.perRoomKW} kW / room`,
    groups: { podium: 'Podium', plant: 'Plant', guest: 'Guest floors', roof: 'Roof' },
    chips: { lobby: 'Lobby', pool: 'Pool deck', typical: 'Guest floor', top: 'Top floor F17', roof: 'Roof PV', h2: 'Hydrogen plant', assemble: '⟲ Gravity assembly', film: '▶ Cloud descent film', reset: '⌂ Reset view' },
    anno: { h2: 'Green hydrogen plant', pv: `${FACTS.pvKWp} kWp PV roof · schematic layout`, pool: 'Pool deck · F3' },
    cctvBtn: `CCTV ${FACTS.cctv.total}`, cctvLegend: `${FACTS.cctv.total} cameras · ${FACTS.cctv.racks} racks · ${FACTS.cctv.nvrs} NVRs · ${FACTS.cctv.storageTB} TB — points schematic, counts per floor as designed`,
    h2Name: 'Green Hydrogen Plant', h2Code: 'H₂ · beside the podium',
    h2Notes: 'Surplus rooftop PV drives the electrolyzer; stored hydrogen feeds the fuel cell back into the hotel through the IoT energy management system.',
    electrolyzer: 'Electrolyzer', fuelCell: 'Fuel cell', tank: 'H₂ storage', pvArray: 'PV array',
    langBtn: 'العربية', spinPause:'❚❚ Pause spin', spinPlay:'▶ Spin', solarPeak:`${FACTS.pvKWp} kWp PV · peak sun`, solarGen:`${FACTS.pvKWp} kWp PV · generating`, solarDusk:`${FACTS.pvKWp} kWp PV · dusk, H₂ charging`, solarNight:`${FACTS.fuelCellKW} kW fuel cell · night supply`, hintTouch:'Drag to spin · Pinch to zoom · Tap a floor',
  },
  ar: {
    loaderEyebrow: 'المبنى الأخضر الذكي · القاهرة', loaderTitle: 'استكشف ثلاثي الأبعاد',
    loaderHint: 'بننزل من بين السحاب…', eyebrow: '١٧ دور · ١١٧ غرفة · القاهرة',
    title: 'استكشف ثلاثي الأبعاد', sub: 'اسحب عشان تلف البرج، دوس على أي دور وافتحه من فوق.',
    kpiDemand: 'أقصى حمل', kpiTrafo: 'المحولات', kpiPv: 'خلايا السطح',
    back: 'رجوع للمشروع ←', skip: 'تخطي النزول ↓', floors: 'الأدوار',
    hint: 'اسحب للتدوير · عجلة الفأرة للتقريب · دوس على دور',
    bigTitleSub: 'فندق فاخر ١٧ دور · القاهرة',
    fallbackTitle: 'ثلاثي الأبعاد مش متاح على الجهاز ده',
    fallbackBody: 'المتصفح مقدرش يشغّل WebGL، فدي الأدوار دور دور بدل كده.',
    openFloor: 'افتح الدور ده ↑', closeFloor: 'اقفل · رجّع المبنى ↓',
    prevRoom: '› السابق', nextRoom: 'التالي ‹',
    connected: 'الحمل المتصل', demand: 'معامل الطلب', lighting: 'نقاط الإضاءة',
    sockets: 'نقاط البرايز', designer: 'المصمم', view: 'الإطلالة', boards: 'لوحات التوزيع',
    topFloorBadge: '★ أعلى دور غرف — تاج البرج',
    room: 'غرفة', zone: 'منطقة', of: '/', perRoom: `~${FACTS.perRoomKW} kW / غرفة`,
    groups: { podium: 'البوديوم', plant: 'غرف المعدات', guest: 'أدوار الغرف', roof: 'السطح' },
    chips: { lobby: 'اللوبي', pool: 'حمام السباحة', typical: 'دور غرف', top: 'أعلى دور F17', roof: 'خلايا السطح', h2: 'محطة الهيدروجين', assemble: '⟲ تجميع بالجاذبية', film: '▶ فيلم النزول من السحاب', reset: '⌂ إعادة العرض' },
    anno: { h2: 'محطة الهيدروجين الأخضر', pv: `سطح خلايا ${FACTS.pvKWp} kWp · توزيع تخطيطي`, pool: 'حمام السباحة · F3' },
    cctvBtn: `كاميرات ${FACTS.cctv.total}`, cctvLegend: `${FACTS.cctv.total} كاميرا · ${FACTS.cctv.racks} راك · ${FACTS.cctv.nvrs} مسجلات · ${FACTS.cctv.storageTB} TB — النقط تخطيطية والعدد لكل دور كما هو مصمم`,
    h2Name: 'محطة الهيدروجين الأخضر', h2Code: 'H₂ · جنب البوديوم',
    h2Notes: 'فائض خلايا السطح بيشغّل المحلّل الكهربائي، والهيدروجين المتخزن بيرجع كهربا للفندق عن طريق خلية الوقود ونظام إدارة الطاقة.',
    electrolyzer: 'المحلّل الكهربائي', fuelCell: 'خلية الوقود', tank: 'تخزين الهيدروجين', pvArray: 'مصفوفة الخلايا',
    langBtn: 'English', spinPause:'❚❚ وقف اللف', spinPlay:'▶ لف', solarPeak:`خلايا ${FACTS.pvKWp} kWp · ذروة الشمس`, solarGen:`خلايا ${FACTS.pvKWp} kWp · بتولّد`, solarDusk:`خلايا ${FACTS.pvKWp} kWp · غروب وشحن هيدروجين`, solarNight:`خلية وقود ${FACTS.fuelCellKW} kW · إمداد ليلي`, hintTouch:'اسحب للف · قرّب بصابعين · دوس على دور',
  },
};
let lang = (()=>{try{return localStorage.getItem('sgb_lang')==='ar'?'ar':'en';}catch{return 'en';}})();
const t = () => STR[lang];

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const v = t()[el.dataset.i18n];
    if (v) el.textContent = v;
  });
  $('#langToggle').textContent = t().langBtn;
  buildRail(); buildChips(); buildAnnotations();
  if (state.selected) renderCard(state.selected);
  if (state.h2Selected) renderH2Card();
  updateOpenBtn(); updateStepper(); updateSpinBtn(); updateCctvBtn();
  const sn=$('#solarNote'); if(sn&&window.__solarState) applySolar(window.__solarState.hour);
  const hint=$('#hint'); if(hint&&matchMedia('(pointer: coarse)').matches)hint.textContent=t().hintTouch;
}
$('#langToggle').addEventListener('click', () => { lang = lang === 'en' ? 'ar' : 'en'; try{localStorage.setItem('sgb_lang',lang);}catch{} applyLang(); });
$('#spinToggle')?.addEventListener('click',()=>{ if(!controls||reducedMotion)return; controls.autoRotate=!controls.autoRotate; state.interacted=!controls.autoRotate; updateSpinBtn(); });
function updateSpinBtn(){const b=$('#spinToggle'); if(b){b.textContent=controls?.autoRotate?t().spinPause:t().spinPlay; b.setAttribute('aria-pressed',String(!!controls?.autoRotate));}}

/* ---------------- state ---------------- */
const state = {
  selected: null,      // floor object
  h2Selected: false,
  open: null,          // floor id currently lifted open
  rooms: [],           // interior room/zone meshes
  roomIndex: -1,
  introDone: reducedMotion,
  interacted: false,
  cctv: false,
};
const byId = Object.fromEntries(FLOORS.map((f) => [f.id, f]));
const CLIPS = { G: 'lobby', F3: 'pool', R: 'roof-plant' };
const clipFor = (f) => CLIPS[f.id] || (f.type === 'rooms' ? 'room' : null);

/* ---------------- floor rail + chips ---------------- */
function groupOf(f) {
  if (f.id === 'R') return 'roof';
  if (f.type === 'rooms') return 'guest';
  if (f.type === 'mep') return 'plant';
  return 'podium';
}
function shortName(f) {
  if (f.id === 'B') return 'Basement';
  if (f.id === 'G') return 'Lobby';
  if (f.id === 'R') return 'Roof · PV';
  if (f.type === 'rooms') return f.id === 'F17' ? 'Top guest floor' : 'Guest floor';
  return f.name.split('—')[1]?.trim().split('&')[0].trim() || f.name;
}
function buildRail() {
  const rail = $('#railList');
  rail.innerHTML = '';
  let lastGroup = null;
  [...FLOORS].reverse().forEach((f) => {
    const g = groupOf(f);
    if (g !== lastGroup) {
      lastGroup = g;
      const h = document.createElement('div');
      h.className = 'rail-group'; h.textContent = t().groups[g];
      rail.appendChild(h);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rail-item' + (state.selected?.id === f.id ? ' active' : '');
    b.dataset.floor = f.id;
    b.innerHTML = `<b>${bdi(f.id)}</b><span>${shortName(f)}</span>`;
    b.title = `${f.code} — ${f.name}`;
    b.addEventListener('click', () => selectFloor(f, { fly: true }));
    rail.appendChild(b);
  });
}
const CHIP_DEFS = [
  { key: 'lobby', floor: 'G' }, { key: 'pool', floor: 'F3' },
  { key: 'typical', floor: 'F10' }, { key: 'top', floor: 'F17' },
  { key: 'roof', floor: 'R' }, { key: 'h2', floor: null }, { key: 'assemble', floor: null }, { key: 'film', floor: null }, { key: 'reset', floor: null },
];

/* Gravity-backwards assembly replay (after sumitnainwal.ai reference):
   floors scatter below grade, then launch upward floor-by-floor into place
   in one continuous move; camera pushes in FPV-style. */
let assembling = false;
function snapshotOriginals() {
  ORIGINALS.clear();
  const snap = (o) => { if (o) ORIGINALS.set(o, { pos: o.position.clone(), rot: o.rotation.clone() }); };
  Object.values(floorGroups).forEach((g) => { snap(g); (g.userData.extras || []).forEach(snap); });
  snap(decorGroup); snap(h2Group);
}
function restoreObject(o) {
  const orig = ORIGINALS.get(o);
  if (orig) { o.position.copy(orig.pos); o.rotation.copy(orig.rot); }
  o.visible = true;
  setGroupFade(o, 1);
}
function killTweens() { tweens.forEach((tw) => { if (tw !== introTween) tw.dead = true; }); }
/* Full model-state restore: kills in-flight tweens, removes interior,
   puts every floor/extra/decor back at its exact snapshot transform and
   full opacity. Used by Reset, Film and Gravity so no sequence of
   open -> film -> gravity -> reset can leave rods/panels behind. */
function resetModelState() {
  killTweens();
  assembling = false;
  state.open = null; state.rooms = []; state.roomIndex = -1;
  if (labelSprite) { scene?.remove(labelSprite); labelSprite = null; }
  if (interior) { scene?.remove(interior); interior = null; }
  if (interiorLight) { scene?.remove(interiorLight); interiorLight = null; }
  clearBand(); clearGhostOutlines();
  Object.values(floorGroups).forEach((g) => {
    restoreObject(g);
    (g.userData.extras || []).forEach(restoreObject);
  });
  if (decorGroup) restoreObject(decorGroup);
  if (h2Group) restoreObject(h2Group);
  if (landscapeGroup) { landscapeGroup.visible = true; setGroupFade(landscapeGroup, 1); }
  syncCctvVisibility(); markShadowDirty();
}
function assembleTower() {
  if (assembling || !camera) return;
  resetModelState();               // start from exact originals, whatever happened before
  assembling = true;
  const easeOutBack = (x) => 1 + 2.0 * Math.pow(x - 1, 3) + 1.0 * Math.pow(x - 1, 2);
  // static decor (fins/wood/canopy) fades out while floors fly, back at the end
  if (decorGroup) tween(3.9, (k) => setGroupFade(decorGroup, k < .12 ? 1 - k / .12 : k > .86 ? (k - .86) / .14 : 0),
    () => restoreObject(decorGroup), (x) => x);
  FLOORS.forEach((f, i) => {
    const g = floorGroups[f.id];
    const orig = ORIGINALS.get(g);
    const extras = (g.userData.extras || []).map((e) => ({ e, orig: ORIGINALS.get(e) }));
    const startY = i * 1.05;        // compressed stack at grade, never below ground
    const spin = (i % 2 ? -1 : 1) * (.3 + (i % 5) * .08);
    const delay = i * .14, dur = 1.25;
    let t = -delay;
    const place = (y, rot) => {
      g.position.set(orig.pos.x, y, orig.pos.z);
      g.rotation.set(orig.rot.x, rot, orig.rot.z);
      const dy = y - orig.pos.y;    // extras ride with their floor, exact offset
      extras.forEach(({ e, orig: eo }) => {
        if (eo) e.position.set(eo.pos.x, eo.pos.y + dy, eo.pos.z);
        e.rotation.y = rot;
      });
    };
    place(startY, spin);
    tween(dur + delay, () => {
      t += 1 / 60;
      const k = Math.max(0, Math.min(1, t / dur)), e = easeOutBack(k);
      place(startY + (orig.pos.y - startY) * e, spin * (1 - k));
      if (k >= 1) { restoreObject(g); extras.forEach(({ e }) => restoreObject(e)); }
    }, i === FLOORS.length - 1 ? () => { assembling = false; } : null, (x) => x);
  });
  if (!reducedMotion) flyTo([92, 34, 104], [0, 32, 0], 2.8, () => flyTo(ORBIT_POS, ORBIT_TARGET, 1.8));
}
function buildChips() {
  const nav = $('#chips');
  nav.innerHTML = '';
  CHIP_DEFS.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    const active = c.floor ? state.selected?.id === c.floor && !state.h2Selected : state.h2Selected;
    b.className = 'chip' + (active ? ' active' : '');
    b.textContent = t().chips[c.key];
    b.addEventListener('click', () => {
      if (c.key === 'assemble') { assembleTower(); showFilm('gravity-assembly','Gravity assembly','Steel, concrete, glass and facade launch upward and assemble floor by floor — then the tower settles into the dusk.'); }
      else if (c.key === 'film') showFilm('cloud-descent','Cloud descent','Aerial descent through the clouds toward the Smart Green Building tower at dusk.');
      else if (c.key === 'reset') resetView();
      else if (c.floor) selectFloor(byId[c.floor], { fly: true });
      else selectH2();
    });
    nav.appendChild(b);
  });
}

/* ---------------- data card ---------------- */
function stat(label, value, wide = false) {
  return `<div${wide ? ' class="wide-stat"' : ''}><dt>${label}</dt><dd>${/\d/.test(String(value)) ? bdi(value) : value}</dd></div>`;
}
function showCardMedia(clip) {
  const wrap = $('#cardMedia'), video = $('#cardVideo');
  if (!clip) { wrap.hidden = true; video.pause(); video.removeAttribute('src'); return; }
  const src = `../media/clips/${clip}.mp4`;
  if (!video.src.endsWith(src.replace('../', ''))) video.src = src;
  wrap.hidden = false;
  video.play().catch(() => { /* autoplay may be blocked; poster stays */ });
}

function showFilm(clip, title, notes) {
  resetModelState();
  state.selected = null; state.h2Selected = false;
  const card = $('#card'); card.hidden = false;
  $('#cardCode').textContent = 'FILM · Google Flow';
  $('#cardName').textContent = title;
  $('#cardBadge').hidden = true;
  $('#cardStats').innerHTML = '';
  $('#cardNotes').textContent = notes;
  const wrap = $('#cardMedia'), video = $('#cardVideo');
  video.poster = `../media/clips/${clip}-poster.jpg`;
  video.src = `../media/clips/${clip}.mp4`;
  wrap.hidden = false;
  video.play().catch(() => {});
  updateOpenBtn(); updateStepper(); buildRail(); buildChips();
}
function resetView() {
  resetModelState();
  state.selected = null; state.h2Selected = false;
  $('#card').hidden = true; showCardMedia(null);
  buildRail(); buildChips();
  if (camera) flyTo(ORBIT_POS, ORBIT_TARGET, 1.6);
}
function restoreGhost() { Object.values(floorGroups).forEach((g) => setGroupFade(g, 1)); }
function ghostOthers(selectedId) {
  Object.entries(floorGroups).forEach(([id, g]) => setGroupFade(g, id === selectedId ? 1 : .42));
}
function renderCard(f) {
  const card = $('#card');
  card.hidden = false;
  $('#cardCode').textContent = `${iso(f.code)} · ${iso(f.id)}`;
  $('#cardName').textContent = f.id === 'F17' ? 'Top Guest Floor (F17)' : f.name;
  const badge = $('#cardBadge');
  badge.hidden = f.id !== 'F17';
  badge.textContent = t().topFloorBadge;
  $('#cardStats').innerHTML =
    stat(t().connected, `${f.connectedKW} <small>kW</small>`) +
    stat(t().demand, f.demandFactor.toFixed(2)) +
    stat(t().lighting, f.lighting) +
    stat(t().sockets, f.sockets) +
    stat(t().designer, f.designer) +
    stat(t().view, `<small>${f.view}</small>`) +
    stat(t().boards, f.db.join(' · '), true);
  $('#cardNotes').textContent = f.notes;
  showCardMedia(clipFor(f));
  updateOpenBtn(); updateStepper();
}
function renderH2Card() {
  const card = $('#card');
  card.hidden = false;
  $('#cardCode').textContent = t().h2Code;
  $('#cardName').textContent = t().h2Name;
  $('#cardBadge').hidden = true;
  $('#cardStats').innerHTML =
    stat(t().electrolyzer, `${FACTS.electrolyzerKW} <small>kW</small>`) +
    stat(t().fuelCell, `${FACTS.fuelCellKW} <small>kW</small>`) +
    stat(t().tank, `${FACTS.h2TankKg} <small>kg H₂</small>`) +
    stat(t().pvArray, `${FACTS.pvKWp} <small>kWp · schematic</small>`);
  $('#cardNotes').textContent = t().h2Notes;
  showCardMedia('roof-plant');
  updateOpenBtn(); updateStepper();
}
function updateOpenBtn() {
  const btn = $('#openFloorBtn');
  btn.hidden = state.h2Selected || !state.selected;
  btn.textContent = state.open ? t().closeFloor : t().openFloor;
}
function updateStepper() {
  const st = $('#stepper');
  const show = !!state.open && state.rooms.length > 0;
  st.hidden = !show;
  if (show) {
    const r = state.rooms[state.roomIndex];
    const isGuest = byId[state.open]?.type === 'rooms';
    $('#roomLabel').textContent = r
      ? `${r.userData.label} · ${iso(state.roomIndex + 1)} ${t().of} ${iso(state.rooms.length)}${isGuest ? ' · ' + iso(t().perRoom) : ''}`
      : '—';
  }
}
$('#cardClose').addEventListener('click', () => {
  if (state.open) closeFloor();
  state.selected = null; state.h2Selected = false;
  $('#card').hidden = true;
  showCardMedia(null);
  clearBand(); restoreGhost(); buildRail(); buildChips();
});
$('#openFloorBtn').addEventListener('click', () => {
  if (!state.selected) return;
  if (state.open) closeFloor(); else openFloor(state.selected);
});
$('#roomPrev').addEventListener('click', () => stepRoom(-1));
$('#roomNext').addEventListener('click', () => stepRoom(1));
function stepRoom(dir) {
  if (!state.rooms.length) return;
  const n = state.rooms.length;
  highlightRoom(((state.roomIndex + dir) % n + n) % n);
}

/* ---------------- three.js scene ---------------- */
const PODIUM = { w: 44, d: 30 };
const TOWER = { w: 30, d: 20 };
const floorY = {};   // id -> { base, top, h }
{
  let y = 0;
  FLOORS.forEach((f) => { floorY[f.id] = { base: y, top: y + f.height, h: f.height }; y += f.height; });
}
const TOTAL_H = floorY.R.top;
const PODIUM_TOP = floorY.F3.top;

let renderer = null, scene, camera, controls, clock;
const floorMeshes = {};        // id -> mesh (raycast target)
const floorGroups = {};        // id -> group (for lift/fade)
let band = null, interior = null, h2Group = null, clouds = [], labelSprite = null, dust = null;
let landscapeGroup = null, sunLight = null, hemiLight = null, starMat = null, starPoints = null, lobbyLight = null;
let decorGroup = null, groundMat = null, plazaMat = null, interiorLight = null;
let cctvGroup = null, ghostOutlineGroup = null, shadowDirty = true;
const markShadowDirty = () => { shadowDirty = true; };
const cityMats = [];
const ORIGINALS = new Map(); // object -> {pos, rot} exact restore snapshot
const glassMats = [];
const raycaster = new THREE.Raycaster();
const tweens = [];

function tween(dur, update, done, ease = (x) => 1 - Math.pow(1 - x, 3)) {
  const tw = { t: 0, dur, update, done, ease, dead: false };
  tweens.push(tw);
  return tw;
}
function stepTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    if (tw.dead) { tweens.splice(i, 1); continue; }
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.update(tw.ease(k));
    if (k >= 1) { tweens.splice(i, 1); tw.done?.(); }
  }
}
const easeInOut = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

function flyTo(pos, target, dur = 1.6, done) {
  if (!camera) return;
  if (reducedMotion) { camera.position.set(...pos); controls.target.set(...target); done?.(); return; }
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = new THREE.Vector3(...pos), t1 = new THREE.Vector3(...target);
  tween(dur, (k) => {
    camera.position.lerpVectors(p0, p1, k);
    controls.target.lerpVectors(t0, t1, k);
  }, done, easeInOut);
}

/* ---- canvas textures ---- */
function windowAtlas(cols, rows, litRatio = .55, day = false) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  if (day) { grad.addColorStop(0, '#5d7d99'); grad.addColorStop(1, '#3d5a76'); }
  else { grad.addColorStop(0, '#232c3d'); grad.addColorStop(1, '#141a26'); }
  g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
  const cw = 512 / cols, ch = 256 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const lit = Math.random() < litRatio;
    if (lit) {
      const warm = Math.random() < .85;
      g.fillStyle = warm
        ? `rgba(255,${185 + Math.random() * 45 | 0},${95 + Math.random() * 60 | 0},${.75 + Math.random() * .25})`
        : 'rgba(190,220,255,.85)';
    } else if (day) {
      const v = Math.random();
      g.fillStyle = v < .3 ? 'rgba(196,226,245,.95)' : `rgba(${95 + Math.random() * 45 | 0},${140 + Math.random() * 40 | 0},${175 + Math.random() * 45 | 0},.95)`;
    } else {
      g.fillStyle = `rgba(${40 + Math.random() * 25 | 0},${55 + Math.random() * 25 | 0},${80 + Math.random() * 30 | 0},.9)`;
    }
    g.fillRect(i * cw + 3, j * ch + 4, cw - 6, ch - 8);
    if (lit && Math.random() < .4) { // curtain shadow
      g.fillStyle = 'rgba(60,35,15,.35)';
      g.fillRect(i * cw + 3, j * ch + 4, (cw - 6) * .45, ch - 8);
    }
  }
  g.strokeStyle = 'rgba(201,164,92,.28)'; g.lineWidth = 1.5;
  for (let i = 0; i <= cols; i++) { g.beginPath(); g.moveTo(i * cw, 0); g.lineTo(i * cw, 256); g.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3a2718'; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    const grad = g.createLinearGradient(x, 0, x + 32, 0);
    grad.addColorStop(0, '#2c1c10'); grad.addColorStop(.5, '#4d3420'); grad.addColorStop(1, '#2c1c10');
    g.fillStyle = grad; g.fillRect(x, 0, 32, 256);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, 0, 2, 256);
    for (let i = 0; i < 26; i++) { // grain
      g.fillStyle = `rgba(${20 + Math.random() * 40 | 0},12,5,${.12 + Math.random() * .2})`;
      g.fillRect(x + 3 + Math.random() * 26, Math.random() * 256, 1.4, 18 + Math.random() * 60);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 22; i++) {
    const x = 50 + Math.random() * 156, y = 90 + Math.random() * 76, r = 26 + Math.random() * 52;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(255,236,214,.85)');
    rg.addColorStop(.6, 'rgba(255,205,170,.38)');
    rg.addColorStop(1, 'rgba(240,225,215,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return new THREE.CanvasTexture(c);
}
function textSprite(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(18,16,13,.82)';
  g.beginPath(); g.roundRect(56, 22, 400, 84, 42); g.fill();
  g.strokeStyle = 'rgba(201,164,92,.9)'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#e6c887';
  g.font = '700 40px "Plus Jakarta Sans", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(11, 2.75, 1);
  sp.renderOrder = 20;
  return sp;
}

const MAT = {
  brass: new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: .85, roughness: .32 }),
  brassGlow: new THREE.MeshBasicMaterial({ color: 0xe6c887 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x2b2721, roughness: .9 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x1d1a16, roughness: .95 }),
  pv: new THREE.MeshStandardMaterial({ color: 0x16324f, metalness: .6, roughness: .25, emissive: 0x0a1e33, emissiveIntensity: .6 }),
  water: new THREE.MeshStandardMaterial({ color: 0x1b7f9e, roughness: .15, metalness: .1, emissive: 0x0b4a63, emissiveIntensity: .8 }),
  lawn: new THREE.MeshStandardMaterial({ color: 0x274d26, roughness: 1 }),
  lawn2: new THREE.MeshStandardMaterial({ color: 0x2f5c2b, roughness: 1 }),
  pine: new THREE.MeshStandardMaterial({ color: 0x1e4226, roughness: 1 }),
  pine2: new THREE.MeshStandardMaterial({ color: 0x2a5a30, roughness: 1 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x3a2718, roughness: 1 }),
  pave: new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: .95 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xb9c2cc, metalness: .8, roughness: .35 }),
  tankWhite: new THREE.MeshStandardMaterial({ color: 0xe8e2d4, metalness: .3, roughness: .4 }),
};

function buildTower() {
  decorGroup = new THREE.Group();
  scene.add(decorGroup);
  const towerTex = windowAtlas(14, 2);
  const podiumTex = windowAtlas(18, 2, .62);
  const towerDayTex = windowAtlas(14, 2, .05, true);
  const podiumDayTex = windowAtlas(18, 2, .07, true);
  FLOORS.forEach((f) => {
    const { base, h } = floorY[f.id];
    const dims = f.shape === 'podium' ? PODIUM : TOWER;
    const group = new THREE.Group();
    group.position.y = base;
    const tex = (f.shape === 'podium' ? podiumTex : towerTex).clone();
    tex.needsUpdate = true;
    tex.repeat.set(f.shape === 'podium' ? 2 : 1.4, 1);
    const dayTex = (f.shape === 'podium' ? podiumDayTex : towerDayTex).clone();
    dayTex.needsUpdate = true;
    dayTex.repeat.copy(tex.repeat);
    const glass = new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .5,
      roughness: .16, metalness: .38,
    });
    glass.userData.dayMap = dayTex; glass.userData.nightMap = tex;
    glassMats.push(glass);
    const roofMat = MAT.roof.clone();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w, h - .12, dims.d),
      [glass, glass, roofMat, roofMat, glass, glass],
    );
    mesh.position.y = h / 2;
    mesh.userData.floorId = f.id;
    group.add(mesh);
    // brass edge trim
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color: 0xc9a45c, transparent: true, opacity: .35 }),
    );
    edges.position.copy(mesh.position);
    group.add(edges);
    // slab lip
    const lip = new THREE.Mesh(new THREE.BoxGeometry(dims.w + .5, .16, dims.d + .5), MAT.stone.clone());
    lip.position.y = .08;
    group.add(lip);
    scene.add(group);
    floorMeshes[f.id] = mesh;
    floorGroups[f.id] = group;
  });

  // brass corner fins (tower) + podium corners
  const fin = (x, z, y0, y1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.55, y1 - y0, .55), MAT.brass);
    m.position.set(x, (y0 + y1) / 2, z);
    decorGroup.add(m);
  };
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    fin(sx * TOWER.w / 2, sz * TOWER.d / 2, PODIUM_TOP, TOTAL_H);
    fin(sx * PODIUM.w / 2, sz * PODIUM.d / 2, 0, PODIUM_TOP);
  });
  // crown band + PV grid on the roof
  const crown = new THREE.Mesh(new THREE.BoxGeometry(TOWER.w + 1.2, .5, TOWER.d + 1.2), MAT.brass);
  crown.position.y = TOTAL_H + .25;
  scene.add(crown);
  const crownGlow=new THREE.Mesh(new THREE.BoxGeometry(TOWER.w+1.7,.14,TOWER.d+1.7),MAT.brassGlow); crownGlow.position.y=TOTAL_H+.58; scene.add(crownGlow);
  const pvGroup = new THREE.Group();
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, .18, 4.4), MAT.pv);
    panel.position.set(-11 + i * 5.5, TOTAL_H + 1.15, -6 + j * 6);
    panel.rotation.x = -.32;
    pvGroup.add(panel);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.1, .18), MAT.steel);
    leg.position.set(panel.position.x, TOTAL_H + .6, panel.position.z + 1.4);
    pvGroup.add(leg);
  }
  scene.add(pvGroup);
  floorGroups.R.userData.extras = [crown, crownGlow, pvGroup];

  // pool deck on the podium roof (F3)
  const deck = new THREE.Group();
  const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(6.4, .22, 24), MAT.pave);
  deckPlate.position.set(18.4, PODIUM_TOP + .11, 0);
  deck.add(deckPlate);
  const pool = new THREE.Mesh(new THREE.BoxGeometry(4.6, .3, 17), MAT.water);
  pool.position.set(18.4, PODIUM_TOP + .28, -1);
  deck.add(pool);
  const kids = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, .3, 24), MAT.water);
  kids.position.set(18.4, PODIUM_TOP + .28, 9.6);
  deck.add(kids);
  const coping = new THREE.Mesh(new THREE.BoxGeometry(5.3, .16, 17.7),
    new THREE.MeshStandardMaterial({ color: 0xe8ddc8, roughness: .8 }));
  coping.position.set(18.4, PODIUM_TOP + .2, -1);
  deck.add(coping);
  pool.position.y = PODIUM_TOP + .34;
  [-1.4, 0, 1.4].forEach((dx) => {
    const lane = new THREE.Mesh(new THREE.BoxGeometry(.14, .04, 15.5),
      new THREE.MeshBasicMaterial({ color: 0xdff4ff }));
    lane.position.set(18.4 + dx, PODIUM_TOP + .52, -1);
    deck.add(lane);
  });
  [-6, 2].forEach((z) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2.6, 6), MAT.steel);
    pole.position.set(15.9, PODIUM_TOP + 1.5, z); deck.add(pole);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(1.7, .7, 10),
      new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: .85 }));
    shade.position.set(15.9, PODIUM_TOP + 2.9, z); deck.add(shade);
  });
  for (let i = 0; i < 5; i++) { // loungers
    const l = new THREE.Mesh(new THREE.BoxGeometry(1, .22, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xe8ddc8, roughness: .8 }));
    l.position.set(15.6, PODIUM_TOP + .3, -8 + i * 4);
    deck.add(l);
  }
  scene.add(deck);
  floorGroups.F3.userData.extras = [deck];

  // dark-wood panel accents on the podium facade
  const wood = woodTexture();
  wood.repeat.set(6, 1);
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: .75 });
  [-14.5, 14.5].forEach((x) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(11, PODIUM_TOP - 1, .35), woodMat);
    panel.position.set(x, (PODIUM_TOP - 1) / 2 + .4, PODIUM.d / 2 + .18);
    decorGroup.add(panel);
    const panelB = panel.clone();
    panelB.position.z = -PODIUM.d / 2 - .18;
    decorGroup.add(panelB);
  });
  // entrance canopy + warm glow strip
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(14, .4, 5), MAT.brass);
  canopy.position.set(0, floorY.G.top - .6, PODIUM.d / 2 + 2.4);
  decorGroup.add(canopy);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(13.6, .14, .14), MAT.brassGlow);
  glow.position.set(0, floorY.G.top - .86, PODIUM.d / 2 + 4.8);
  decorGroup.add(glow);
  // brass slats over wood panels + entrance doors/steps + canopy columns
  [-14.5, 14.5].forEach((cx) => {
    for (let i = -4; i <= 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(.22, PODIUM_TOP - 1.4, .18), MAT.brass);
      slat.position.set(cx + i * 1.15, (PODIUM_TOP - 1) / 2 + .4, PODIUM.d / 2 + .45);
      decorGroup.add(slat);
    }
  });
  for (let i = -2; i <= 2; i++) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, floorY.G.h - 1.2, .18),
      new THREE.MeshStandardMaterial({ color: 0xffc37a, emissive: 0xff9d45, emissiveIntensity: .85, roughness: .3 }));
    door.position.set(i * 2.7, (floorY.G.h - 1.2) / 2 + .2, PODIUM.d / 2 + .12);
    decorGroup.add(door);
  }
  [-6.4, 6.4].forEach((x) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, floorY.G.top - .8, 10), MAT.brass);
    col.position.set(x, (floorY.G.top - .8) / 2, PODIUM.d / 2 + 4.5);
    decorGroup.add(col);
  });
  [0, 1, 2].forEach((i) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(15 - i * 1.6, .22, 1.1), MAT.pave);
    step.position.set(0, .11 + i * .2, PODIUM.d / 2 + 5.6 - i * .8);
    decorGroup.add(step);
  });
}

function cloneMaterials(root) {
  root?.traverse((o) => {
    if (o.isMesh || o.isLineSegments) {
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    }
  });
}
function buildLandscape() {
  landscapeGroup = new THREE.Group();
  groundMat = new THREE.MeshStandardMaterial({ color: 0x3d382e, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(430, 56), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.05;
  landscapeGroup.add(ground);
  // light plaza disc under the whole composition so the tower sits on ground
  plazaMat = new THREE.MeshStandardMaterial({ color: 0x8a7a5f, roughness: .95 });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(78, 48), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = .02;
  landscapeGroup.add(plaza);
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(76.5, 78, 64),
    new THREE.MeshBasicMaterial({ color: 0xc9a45c, side: THREE.DoubleSide }));
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = .05;
  landscapeGroup.add(plazaRing);
  [34,52,66].forEach((r)=>{const ring=new THREE.Mesh(new THREE.RingGeometry(r-.35,r+.35,72),new THREE.MeshBasicMaterial({color:0xc9a45c,transparent:true,opacity:.28,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.045;landscapeGroup.add(ring);});
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const path=new THREE.Mesh(new THREE.BoxGeometry(3.2,.06,58),MAT.pave);path.position.set(Math.cos(a)*49,.04,Math.sin(a)*49);path.rotation.y=-a+Math.PI/2;landscapeGroup.add(path);}
  [92,118].forEach((r)=>{const road=new THREE.Mesh(new THREE.RingGeometry(r-4,r+4,80),new THREE.MeshStandardMaterial({color:0x33302b,roughness:1}));road.rotation.x=-Math.PI/2;road.position.y=.03;landscapeGroup.add(road);});
  // roads out of the plaza
  [[0, 105, 12, 70], [-105, 0, 70, 12], [105, -30, 70, 12]].forEach(([x, z, w, d]) => {
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, .08, d),
      new THREE.MeshStandardMaterial({ color: 0x33302b, roughness: 1 }));
    road.position.set(x, .04, z);
    landscapeGroup.add(road);
  });
  // manicured lawn patches
  const lawns = [
    [-38, 6, 26, 34], [-38, -22, 26, 16], [40, -26, 30, 18], [6, 34, 52, 16],
    [-16, -30, 30, 14], [44, 30, 24, 14],
  ];
  lawns.forEach(([x, z, w, d], i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .18, 36), i % 2 ? MAT.lawn : MAT.lawn2);
    m.scale.set(w / 2, 1, d / 2);
    m.position.set(x, .09, z);
    landscapeGroup.add(m);
  });
  // paved forecourt path to the entrance
  const path = new THREE.Mesh(new THREE.BoxGeometry(9, .14, 30), MAT.pave);
  path.position.set(0, .07, PODIUM.d / 2 + 15);
  landscapeGroup.add(path);
  [-6.2, 6.2].forEach((x) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, 30), MAT.brassGlow);
    strip.position.set(x, .1, PODIUM.d / 2 + 15);
    landscapeGroup.add(strip);
  });
  // pines + round trees
  const treeSpots = [];
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 42 + Math.random() * 46;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * .8;
    if (Math.abs(x) < 30 && z > 12) continue;          // keep forecourt clear
    if (x > 26 && x < 52 && Math.abs(z) < 16) continue; // keep H2 plant clear
    treeSpots.push([x, z]);
  }
  treeSpots.push([-30, 20], [-30, 8], [30, 22], [-27, -20], [28, -21], [-12, 38], [14, 38]);
  treeSpots.forEach(([x, z]) => {
    const s = .8 + Math.random() * .7;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.22 * s, .3 * s, 2.2 * s, 6), MAT.trunk);
    trunk.position.set(x, 1.1 * s, z);
    landscapeGroup.add(trunk);
    if (Math.random() < .62) { // pine: stacked cones
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry((2.3 - i * .55) * s, 3.4 * s, 8), i % 2 ? MAT.pine : MAT.pine2);
        cone.position.set(x, (3 + i * 1.9) * s, z);
        landscapeGroup.add(cone);
      }
    } else { // round canopy
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3 * s, 1), Math.random() < .5 ? MAT.pine2 : MAT.lawn2);
      ball.scale.y = .82;
      ball.position.set(x, 4.4 * s, z);
      landscapeGroup.add(ball);
    }
  });
  // dim city blocks: seeded, facing centre, grounded, shared textures (v8.4)
  const rng=seeded(20261225);
  const cityTexSets=[0,1,2,3].map((i)=>({night:windowAtlas(8,10,.22+i*.05),day:windowAtlas(8,10,.03,true)}));
  const cityShared=cityTexSets.map(({night,day})=>{const m=new THREE.MeshStandardMaterial({map:night,color:0x9aa6ba,roughness:1,emissive:0xffffff,emissiveMap:night,emissiveIntensity:.14});m.userData.dayMap=day;m.userData.nightMap=night;return m;});
  const aoMat=new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.32,depthWrite:false});
  const capMat=new THREE.MeshStandardMaterial({color:0x2a2620,roughness:.95});
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rng() * .12;
    const band=i%3, r = 126 + band*22 + rng() * 14;
    const h = Math.max(12,(46-band*9)*(0.55+rng()*0.75));
    const w=14+rng()*16, d=12+rng()*10;
    const mat=cityShared[i%4]; cityMats.push(mat);
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    block.name = 'city';
    block.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    block.rotation.y=-a+Math.PI/2+(rng()-.5)*.08;
    landscapeGroup.add(block);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(w+.7,.7,d+.7),capMat);
    cap.position.copy(block.position); cap.position.y=h+.35; cap.rotation.y=block.rotation.y; landscapeGroup.add(cap);
    if(i%3===0){const step=new THREE.Mesh(new THREE.BoxGeometry(w*.62,h*.28,d*.62),mat);step.name='city';step.position.copy(block.position);step.position.y=h+h*.14;step.rotation.y=block.rotation.y;landscapeGroup.add(step);cityMats.push(mat);}
    const ao=new THREE.Mesh(new THREE.CircleGeometry(Math.max(w,d)*.78,28),aoMat);
    ao.rotation.x=-Math.PI/2; ao.position.set(block.position.x,.06,block.position.z); landscapeGroup.add(ao);
  }
  // stars
  const starGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI * .45 + .12, r = 420;
    pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  starMat = new THREE.PointsMaterial({ color: 0xfff2d8, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .75, depthWrite: false });
  starPoints = new THREE.Points(starGeo, starMat);
  starPoints.name = 'stars';
  landscapeGroup.add(starPoints);
  ground.name = 'ground'; plaza.name = 'plaza';
  scene.add(landscapeGroup);   // v8.3: was built but never added -> tower floated in void
}

function buildH2Plant() {
  h2Group = new THREE.Group();
  h2Group.position.set(38, 0, 2);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(23, .34, 25),
    new THREE.MeshStandardMaterial({ color: 0x9a8c72, roughness: .92 }));
  pad.position.y = .17;
  h2Group.add(pad);
  const padEdge = new THREE.Mesh(new THREE.BoxGeometry(23.6, .16, 25.6), MAT.brass);
  padEdge.position.y = .08;
  h2Group.add(padEdge);
  // service path tying the plant pad to the podium (no floating slab)
  const svcPath = new THREE.Mesh(new THREE.BoxGeometry(11, .14, 6.5),
    new THREE.MeshStandardMaterial({ color: 0x8a7a5f, roughness: .95 }));
  svcPath.position.set(-15.5, .07, 2);
  h2Group.add(svcPath);
  [-3.4, 3.4].forEach((dz) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(11, .18, .28), MAT.brassGlow);
    strip.position.set(-15.5, .1, 2 + dz);
    h2Group.add(strip);
  });
  // low fence posts around the pad
  for (let i = -5; i <= 5; i++) {
    [[i * 2.2, -12.2], [i * 2.2, 12.2]].forEach(([x, z]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.15, 6), MAT.steel);
      post.position.set(x, .9, z);
      h2Group.add(post);
    });
  }
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); h2Group.add(mesh); return mesh; };
  // electrolyzer + fuel-cell containers
  const cont = (color) => new THREE.Mesh(new THREE.BoxGeometry(7.5, 3.2, 3.4),
    new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .35 }));
  add(cont(0x1f4d3a), -4, 1.9, -7);
  add(cont(0x274b63), -4, 1.9, -2.6);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.6, .35, 3.5), MAT.brassGlow);
  add(stripe, -4, 3.35, -7);
  const stripe2 = stripe.clone(); add(stripe2, -4, 3.35, -2.6);
  // horizontal H2 storage tanks on saddles
  [-6.5, -1.5, 3.5].forEach((z) => {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(1.18, 4.2, 6, 14), MAT.tankWhite);
    tank.rotation.z = Math.PI / 2;
    add(tank, 4.5, 1.85, z);
    [-2.2, 2.2].forEach((dx) => add(new THREE.Mesh(new THREE.BoxGeometry(.7, 1.1, 2), MAT.stone), 4.5 + dx, .8, z));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.21, .07, 8, 24), MAT.brass);
    ring.rotation.y = Math.PI / 2;
    add(ring, 4.5, 1.85, z);
  });
  // vertical buffer tank + pipes
  add(new THREE.Mesh(new THREE.CapsuleGeometry(1.3, 4.6, 6, 14), MAT.steel), 4.5, 3.9, 8);
  const pipe = (x, y, z, len, rotZ = Math.PI / 2) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, len, 10), MAT.brass);
    p.rotation.z = rotZ;
    return add(p, x, y, z);
  };
  pipe(0, 3.4, -4.8, 9);
  pipe(0, 2.6, 1, 9);
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 3.4, 10), MAT.brass);
  add(riser, 4.5, 1.7, 1);
  h2Group.traverse((o) => { o.userData.h2 = true; });
  scene.add(h2Group);
}

function buildClouds() {
  const tex = cloudTexture();
  for (let i = 0; i < 30; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, color: 0xffdfc2, transparent: true, opacity: .45 + Math.random() * .3, depthWrite: false,
    }));
    const a = Math.random() * Math.PI * 2;
    const r = 18 + Math.random() * 95;
    sp.position.set(Math.cos(a) * r, 78 + Math.random() * 62, Math.sin(a) * r);
    const s = 42 + Math.random() * 55;
    sp.scale.set(s, s * .42, 1);
    sp.userData.drift = .4 + Math.random() * .9;
    scene.add(sp);
    clouds.push(sp);
  }
  // golden dust motes drifting past the lens during the descent (cinematic
  // foreground particles, after the canfilm.co Seedance reference)
  const N = 420, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 85;
    pos.set([Math.cos(a) * r, 4 + Math.random() * 150, Math.sin(a) * r], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dust = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xe8c98a, size: .55, transparent: true, opacity: .5,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  scene.add(dust);
}

/* annotation labels (HTML + leader line, projected each frame) */
const ANNO_POINTS = [
  { key: 'h2', pos: () => new THREE.Vector3(38, 7.5, 2) },
  { key: 'pv', pos: () => new THREE.Vector3(0, TOTAL_H + 3.4, 0) },
  { key: 'pool', pos: () => new THREE.Vector3(21.2, PODIUM_TOP + 1.4, -7.5) },
];
let annoEls = [];
function buildAnnotations() {
  const wrap = $('#annotations');
  wrap.innerHTML = '';
  annoEls = ANNO_POINTS.map((a) => {
    const el = document.createElement('div');
    el.className = 'anno';
    el.innerHTML = `<span class="tag">${bdi(t().anno[a.key])}</span><span class="leader"></span><span class="pin"></span>`;
    wrap.appendChild(el);
    return { el, ...a };
  });
}
const _v = new THREE.Vector3();
function updateAnnotations() {
  if (!camera) return;
  const show = state.introDone && !state.open;
  annoEls.forEach(({ el, pos }) => {
    if (!show) { el.classList.remove('show'); return; }
    _v.copy(pos()).project(camera);
    const behind = _v.z > 1 || _v.z < -1;
    if (behind) { el.classList.remove('show'); return; }
    const lx = Math.max(76, Math.min(innerWidth - 76, (_v.x * .5 + .5) * innerWidth));
    const ly = Math.max(84, Math.min(innerHeight - 30, (-_v.y * .5 + .5) * innerHeight));
    el.style.transform = `translate(${lx}px, ${ly}px) translate(-50%,-100%)`;
    el.classList.add('show');
  });
}

/* ---------------- selection ---------------- */
function clearBand() {
  if (band) { scene?.remove(band); band = null; }
}
function showBand(f) {
  clearBand();
  if (!scene) return;
  const dims = f.shape === 'podium' ? PODIUM : TOWER;
  const { base, h } = floorY[f.id];
  band = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(dims.w + .7, h, dims.d + .7),
    new THREE.MeshBasicMaterial({ color: 0xc9a45c, transparent: true, opacity: .14, depthWrite: false }),
  );
  shell.position.y = base + h / 2;
  band.add(shell);
  [base + .18, base + h - .18].forEach((y) => {
    const ring = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(dims.w + .8, .05, dims.d + .8)),
      new THREE.LineBasicMaterial({ color: 0xe6c887 }),
    );
    ring.position.y = y;
    band.add(ring);
  });
  scene.add(band);
}
function fitDist(height,width,margin=1.1){
  const v=Math.tan(THREE.MathUtils.degToRad(23));
  const aspect=camera?camera.aspect:innerWidth/innerHeight;
  const dist=Math.max((height/2)/v,(width/2)/(v*Math.max(aspect,.42)))*margin;
  return Math.min(224,Math.max(92,dist));
}
function cameraForFloor(f) {
  const { base, h } = floorY[f.id];
  const cy = base + h / 2;
  const dist = fitDist(TOTAL_H+10, PODIUM.w+14, isMobile?1.04:1.0);
  const az = camera ? Math.atan2(camera.position.x, camera.position.z) : .7;
  return {
    pos: [Math.sin(az) * dist, Math.max(26, cy + dist*.24), Math.cos(az) * dist],
    target: [0, Math.max(16, cy * .72), 0],
  };
}
function selectFloor(f, { fly = false } = {}) {
  if (!state.introDone) return;
  if (controls) controls.autoRotate=false; updateSpinBtn();
  if (state.open && state.open !== f.id) closeFloor(true);
  state.selected = f;
  state.h2Selected = false;
  renderCard(f);
  showBand(f);
  if (!state.open) ghostOthers(f.id);
  buildRail(); buildChips();
  const item = document.querySelector(`.rail-item[data-floor="${f.id}"]`);
  item?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  if (fly && camera && !state.open) {
    stopAutoRotate();
    const { pos, target } = cameraForFloor(f);
    flyTo(pos, target, f.id === 'F17' ? 2.1 : 1.5);
  }
}
function selectH2() {
  if (!state.introDone) return;
  if (state.open) closeFloor(true);
  state.selected = null;
  state.h2Selected = true;
  clearBand(); restoreGhost();
  renderH2Card();
  buildRail(); buildChips();
  if (camera) {
    stopAutoRotate();
    flyTo([84, 30, 62], [34, 4, 2], 1.7);
  }
}
function stopAutoRotate() {
  if (controls) controls.autoRotate = false;
  state.interacted = true;
}

/* ---------------- interior (lift the building open) ---------------- */
const ZONES = {
  B: [`Transformers ${FACTS.transformers.count}×${FACTS.transformers.kVA} kVA`, 'Generator 630 kVA', 'MDB', 'Laundry', 'Stores & workshops', 'Fire pump 45 kW'],
  G: ['Lobby & reception', 'All-day dining', 'Asian restaurant', 'Bar / lounge', 'Administration', 'Atrium'],
  F1: ['Dining hall', 'Lounge', 'Dining hall', 'Lounge', 'DALI scene lighting'],
  F2: ['Meeting rooms', 'Business centre', 'Main kitchen', 'Finance / admin', 'Meeting rooms'],
  F3: ['Fitness club', 'Swimming pool', 'Kids pool', 'Changing rooms', 'Sky bar'],
  F4: ['AHUs', 'Transfer pumps', 'Riser SMDB-T', 'BMS / IoT gateway'],
  R: [`PV strings ${FACTS.pvKWp} kWp (schematic layout)`, 'Inverters', 'Condensing units', 'Lift machine room'],
};
function zoneLayout(f) {
  // returns [{label,x,z,w,d}] inside the floor plate
  const dims = f.shape === 'podium' ? PODIUM : TOWER;
  if (f.type === 'rooms') {
    const rooms = [];
    const rw = (dims.w - 8) / 4;
    for (let i = 0; i < 4; i++) rooms.push({ label: `Room ${i + 1}`, x: -dims.w / 2 + 4 + rw * (i + .5), z: -dims.d / 2 + 3.4, w: rw - .5, d: 6.2 });
    for (let i = 0; i < 4; i++) rooms.push({ label: `Room ${5 + i}`, x: -dims.w / 2 + 4 + rw * (i + .5), z: dims.d / 2 - 3.4, w: rw - .5, d: 6.2 });
    rooms.push({ label: 'Room 9', x: dims.w / 2 - 2.2, z: 0, w: 3.8, d: 7 });
    rooms.push({ label: `${f.db[0]} · riser`, x: -dims.w / 2 + 2.2, z: 0, w: 3.8, d: 7, utility: true });
    return rooms;
  }
  const labels = ZONES[f.id] || [f.name];
  const cols = Math.ceil(Math.sqrt(labels.length * (dims.w / dims.d)));
  const rows = Math.ceil(labels.length / cols);
  const cw = (dims.w - 4) / cols, cd = (dims.d - 4) / rows;
  return labels.map((label, i) => ({
    label,
    x: -dims.w / 2 + 2 + cw * ((i % cols) + .5),
    z: -dims.d / 2 + 2 + cd * (Math.floor(i / cols) + .5),
    w: cw - .6, d: cd - .6,
  }));
}
function buildInterior(f) {
  const dims = f.shape === 'podium' ? PODIUM : TOWER;
  const { base } = floorY[f.id];
  interior = new THREE.Group();
  interior.position.y = base + .12;
  // bright warm plate (was a near-black slab)
  const plate = new THREE.Mesh(new THREE.BoxGeometry(dims.w, .24, dims.d),
    new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: .85, emissive: 0x57431f, emissiveIntensity: .5 }));
  plate.position.y = .12;
  interior.add(plate);
  const box = (w, h, d, color, x, y, z, emissive = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: .8, emissive, emissiveIntensity: emissive ? .8 : 0 }));
    m.position.set(x, y, z);
    interior.add(m);
    return m;
  };
  const cyl = (r, h, color, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14),
      new THREE.MeshStandardMaterial({ color, roughness: .7 }));
    m.position.set(x, y, z);
    interior.add(m);
    return m;
  };
  // low perimeter walls (faded height so furniture reads from above)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe3d3ae, roughness: .8, transparent: true, opacity: .92 });
  const wall = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, .62, d), wallMat);
    m.position.set(x, .55, z);
    interior.add(m);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w, .09, d),
      new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: .7, roughness: .35 }));
    cap.position.set(x, .9, z);
    interior.add(cap);
  };
  wall(dims.w, .32, 0, -dims.d / 2 + .16);
  wall(dims.w, .32, 0, dims.d / 2 - .16);
  wall(.32, dims.d, -dims.w / 2 + .16, 0);
  wall(.32, dims.d, dims.w / 2 - .16, 0);
  // corridor + core
  box(dims.w - 3, .1, 3.4, 0xb08a58, 0, .3, 0);
  const core = box(8, 1.7, 5.4, 0x6b5a44, 0, 1.05, 0);
  core.userData = { label: 'Core · lifts & stairs', core: true };
  box(8.3, .14, 5.7, 0xc9a45c, 0, 1.96, 0);
  [-2.4, 0, 2.4].forEach((x) => box(1.5, .1, 1.5, 0xffd9a0, x, 2.06, 0, 0xffb066));

  const furnishRoom = (r) => {
    const sgn = r.z < 0 ? -1 : r.z > 0 ? 1 : 0;
    const bedZ = r.z + sgn * (r.d / 2 - 1.9);
    box(r.w - 1.2, .07, r.d - 1.4, 0x7a4a3a, r.x, .4, r.z);                    // rug
    box(2.5, .55, 3.4, 0xf2e8d5, r.x - .6, .72, bedZ);                        // bed
    box(2.5, .22, 2.1, 0x1f6f6b, r.x - .6, 1.02, bedZ + sgn * .55);          // teal blanket
    box(.95, .3, .8, 0xffffff, r.x - 1.25, 1.08, bedZ - sgn * 1.15);          // pillows
    box(.95, .3, .8, 0xffffff, r.x + .05, 1.08, bedZ - sgn * 1.15);
    box(2.6, 1.05, .5, 0x4d3420, r.x - .6, .95, bedZ - sgn * 1.85);           // headboard
    box(2.3, .65, .95, 0x6b4a2e, r.x + 1.1, .75, r.z - sgn * (r.d / 2 - 1));  // desk
    box(.8, .8, .8, 0x8f6b4a, r.x + 1.1, .8, r.z - sgn * (r.d / 2 - 2.1));   // chair
    box(.55, 1.9, 2.2, 0x54402a, r.x + r.w / 2 - .55, 1.35, r.z);             // wardrobe
    cyl(.09, 1.5, 0x8a6a35, r.x - r.w / 2 + .7, 1.1, bedZ - sgn * 1.4);       // lamp stand
    const shade = new THREE.Mesh(new THREE.SphereGeometry(.42, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    shade.position.set(r.x - r.w / 2 + .7, 2.0, bedZ - sgn * 1.4);
    interior.add(shade);
    box(1.7, .12, 2.6, 0xbfd9dd, r.x + r.w / 2 - 1.2, .42, bedZ);             // bathroom tile
    box(1.3, .6, 2.2, 0xffffff, r.x + r.w / 2 - 1.2, .72, bedZ);              // tub
  };
  const furnishZone = (r) => {
    const L = r.label.toLowerCase(), cx = r.x, cz = r.z;
    const tables = (n, round = true) => {
      for (let i = 0; i < n; i++) {
        const x = cx - r.w / 2 + 2 + (i % 3) * (r.w - 4) / 2, z = cz - r.d / 4 + Math.floor(i / 3) * r.d / 2;
        if (round) cyl(1.05, .75, 0xf2e8d5, x, .8, z); else box(3.2, .7, 1.5, 0x6b4a2e, x, .78, z);
        [[-1.5, 0], [1.5, 0], [0, -1.3], [0, 1.3]].forEach(([dx, dz]) => box(.75, .85, .75, 0x8f6b4a, x + dx, .82, z + dz));
      }
    };
    if (/fitness/.test(L)) {
      for (let i = 0; i < 3; i++) { const x = cx - r.w / 2 + 2.2 + i * 3.1;   // treadmills
        box(1.5, .35, 3.4, 0x2e2a26, x, .6, cz - r.d / 2 + 2.6);
        box(1.5, 1.5, .3, 0x46586a, x, 1.4, cz - r.d / 2 + 1.1); }
      for (let i = 0; i < 3; i++) { const x = cx - r.w / 2 + 2.2 + i * 3.1;   // bikes
        cyl(.65, .25, 0xc9a45c, x, .75, cz + r.d / 2 - 2.2);
        box(.5, 1.1, 1.6, 0x2e2a26, x, 1.0, cz + r.d / 2 - 2.2); }
      box(4.5, 1.2, .8, 0x54402a, cx + r.w / 2 - 2.6, 1.0, cz);              // weights rack
      for (let i = 0; i < 5; i++) cyl(.42, .3, 0x22201d, cx + r.w / 2 - 4.4 + i * .95, 1.75, cz);
      box(r.w - 3, .08, 2.6, 0x1f6f6b, cx, .42, cz);                         // exercise mat strip
    } else if (/pool/.test(L)) {
      box(r.w - 1.6, .3, r.d - 1.6, 0x27a8c8, cx, .58, cz, 0x0b4a63);
      [-1.6, 0, 1.6].forEach((dx) => box(.16, .06, r.d - 2.6, 0xdff4ff, cx + dx, .76, cz));
      for (let i = 0; i < 3; i++) box(1, .3, 2.2, 0xf2e8d5, cx - r.w / 2 + 1.2, .6, cz - 3 + i * 3);
    } else if (/sky bar|bar/.test(L)) {
      box(r.w - 3, 1.15, 1.1, 0x4d3420, cx, .98, cz - r.d / 2 + 1.6);        // counter
      for (let i = 0; i < 5; i++) { cyl(.45, 1.0, 0xc9a45c, cx - r.w / 2 + 2.4 + i * 2.2, .9, cz - r.d / 2 + 3.1);
        cyl(.14, .8, 0x7fb069, cx - r.w / 2 + 2.4 + i * 2.2, 1.95, cz - r.d / 2 + 1.6); }
      tables(3);
    } else if (/changing/.test(L)) {
      for (let i = 0; i < 6; i++) box(1.1, 2.0, .7, 0x46586a, cx - r.w / 2 + 1.6 + i * 1.5, 1.4, cz - r.d / 2 + 1);
      box(r.w - 4, .5, 1, 0x8f6b4a, cx, .65, cz + 1);                        // bench
    } else if (/transformer/.test(L)) {
      [-2.6, 2.6].forEach((dx) => { box(3.6, 2.2, 2.6, 0x3f5a4a, cx + dx, 1.5, cz);
        for (let i = 0; i < 4; i++) box(.25, 1.9, 2.9, 0x2e4438, cx + dx - 1.5 + i, 1.5, cz);
        [-1, 0, 1].forEach((b) => cyl(.18, 1.1, 0xd8d2c4, cx + dx + b, 3.1, cz)); });
    } else if (/generator/.test(L)) {
      box(6.5, 2.3, 2.8, 0xb3543a, cx, 1.55, cz);
      cyl(.4, 2.4, 0x8a8f96, cx + 2.6, 3.4, cz);
      box(2.2, 1.6, 1.6, 0x46586a, cx - r.w / 2 + 2, 1.2, cz + r.d / 2 - 1.8);
    } else if (/mdb|riser|gateway|inverter|machine/.test(L)) {
      for (let i = 0; i < 4; i++) { box(1.7, 2.2, .9, 0x5a6b7a, cx - r.w / 2 + 2 + i * 2.3, 1.5, cz - r.d / 2 + 1.4);
        box(1.2, .3, .1, 0xffd9a0, cx - r.w / 2 + 2 + i * 2.3, 2.2, cz - r.d / 2 + 1.9, 0xffb066); }
      tables(2, false);
    } else if (/kitchen/.test(L)) {
      box(r.w - 3, 1.05, 1.2, 0xb9c2cc, cx, .92, cz - r.d / 2 + 1.5);
      box(r.w - 4, 1.05, 1.4, 0x8a8f96, cx, .92, cz + .6);
      for (let i = 0; i < 4; i++) cyl(.55, .18, 0x2e2a26, cx - r.w / 2 + 3 + i * 2.6, 1.55, cz + .6);
    } else if (/pv strings/i.test(L)) {
      for (let i = 0; i < 4; i++) { const pn = box(3.4, .16, 2.8, 0x1d4e79, cx - r.w / 2 + 2.6 + i * 3.9, 1.25, cz, 0x0a2c4a); pn.rotation.x = -.34; }
    } else if (/condensing|ahu/.test(L)) {
      for (let i = 0; i < 3; i++) { box(3, 1.9, 2.4, 0x9aa4ae, cx - r.w / 2 + 2.6 + i * 4.1, 1.35, cz);
        cyl(1.0, .25, 0x46586a, cx - r.w / 2 + 2.6 + i * 4.1, 2.45, cz); }
    } else if (/pump/.test(L)) {
      [-2, 2].forEach((dx) => { cyl(.9, 1.5, /fire/.test(L) ? 0xb33a2e : 0x2e6f8e, cx + dx, 1.15, cz);
        const pipeM = cyl(.28, 3.6, 0xc9a45c, cx + dx, 2.4, cz); pipeM.rotation.z = Math.PI / 2; });
    } else if (/laundry/.test(L)) {
      for (let i = 0; i < 5; i++) { cyl(.95, 1.5, 0xe8e2d4, cx - r.w / 2 + 2 + i * 2.5, 1.15, cz - r.d / 2 + 1.8);
        cyl(.6, .2, 0x46586a, cx - r.w / 2 + 2 + i * 2.5, 1.98, cz - r.d / 2 + 1.8); }
    } else if (/stores|workshop/.test(L)) {
      for (let i = 0; i < 3; i++) box(r.w - 4, 2.0, .9, 0x7a6248, cx, 1.4, cz - r.d / 2 + 1.6 + i * 2.4);
    } else if (/lobby|reception|atrium/.test(L)) {
      box(6, 1.2, 1.4, 0x4d3420, cx, 1.0, cz - r.d / 2 + 2);                 // reception desk
      [-4.5, 4.5].forEach((dx) => { box(4.2, .9, 1.6, 0x1f6f6b, cx + dx, .85, cz + 1.5);   // sofas
        box(4.2, 1.15, .5, 0x17524e, cx + dx, 1.1, cz + 2.5); });
      cyl(1.5, .5, 0x27a8c8, cx, .65, cz + .4);                              // fountain
    } else if (/meeting|business|admin|finance/.test(L)) {
      tables(3, false);
      box(4.6, 2.0, .25, 0x22303e, cx, 1.7, cz - r.d / 2 + .8, 0x1d4e79);    // screen
    } else {
      tables(4);                                                             // dining / lounge / generic
    }
  };

  state.rooms = [];
  zoneLayout(f).forEach((r) => {
    const isPool = /pool/i.test(r.label);
    const mat = new THREE.MeshStandardMaterial({
      color: r.utility ? 0x7d93a8 : isPool ? 0x27a8c8 : [0xc7a06b, 0xba9160, 0xd2ac74, 0xb08a58][state.rooms.length % 4],
      roughness: .8, emissive: 0x000000,
    });
    const room = new THREE.Mesh(new THREE.BoxGeometry(r.w, .22, r.d), mat);  // floor inlay, not a block
    room.position.set(r.x, .36, r.z);
    room.userData = { label: r.label, baseColor: mat.color.getHex() };
    interior.add(room);
    // partition walls on the corridor side + one side, low and bright
    if (f.type === 'rooms' && !r.utility) {
      const sgn = r.z < 0 ? -1 : r.z > 0 ? 1 : 0;
      if (sgn) box(r.w, .95, .22, 0xe3d3ae, r.x, .85, r.z - sgn * r.d / 2);
      box(.22, .95, r.d, 0xe3d3ae, r.x - r.w / 2, .85, r.z);
      furnishRoom(r);
    } else {
      furnishZone(r);
    }
    state.rooms.push(room);
  });
  scene.add(interior);
  // dedicated warm light so the plan reads at any solar hour
  interiorLight = new THREE.PointLight(0xffe2b0, 1400, 130, 1.6);
  interiorLight.position.set(0, base + 34, 6);
  scene.add(interiorLight);
}
function highlightRoom(i) {
  state.roomIndex = i;
  state.rooms.forEach((r, j) => {
    const on = j === i;
    r.material.emissive.setHex(on ? 0xc9a45c : 0x000000);
    r.material.emissiveIntensity = on ? .85 : 0;
    r.position.y = on ? .62 : .36;
  });
  const r = state.rooms[i];
  if (labelSprite) { scene.remove(labelSprite); labelSprite = null; }
  if (r && interior) {
    labelSprite = textSprite(r.userData.label);
    const wp = new THREE.Vector3();
    r.getWorldPosition(wp);
    labelSprite.position.set(wp.x, wp.y + 4.2, wp.z);
    scene.add(labelSprite);
  }
  updateStepper();
}
function setGroupFade(group, opacity) {
  group.traverse((o) => {
    if (o.isMesh || o.isLineSegments) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m.userData.origOpacity === undefined) {
          m.userData.origOpacity = m.opacity;
          m.userData.origTransparent = m.transparent;
        }
        m.transparent = opacity < 1 ? true : m.userData.origTransparent;
        m.opacity = m.userData.origOpacity * opacity;
        m.depthWrite = opacity > .6;
      });
    }
  });
}

/* CCTV layer: one InstancedMesh, exactly FACTS.cctv.total points.
   Counts per floor are the design distribution; point positions are schematic. */
function buildCctvLayer() {
  const total = FACTS.cctv.total;
  const geo = new THREE.SphereGeometry(.34, 10, 8);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: .95, depthTest: false });
  const mesh = new THREE.InstancedMesh(geo, mat, total);
  mesh.renderOrder = 30; mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(); let n = 0;
  const place = (x, y, z) => { m4.makeTranslation(x, y, z); mesh.setMatrixAt(n++, m4); };
  Object.entries(FACTS.cctv.byFloor).forEach(([id, count]) => {
    if (id === 'elevator') { // 4 elevator cameras up the core
      ['G', 'F6', 'F12', 'F17'].slice(0, count).forEach((fid) =>
        place(0, floorY[fid].top - .7, -4));
      return;
    }
    const f = byId[id], dims = f.shape === 'podium' ? PODIUM : TOWER;
    const y = floorY[id].top - .55, rnd = seeded(213 + id.length * 97 + count);
    for (let i = 0; i < count; i++) {
      // perimeter-biased schematic spread inside the plate
      const edge = rnd();
      const x = (rnd() * 2 - 1) * (dims.w / 2 - 1.6);
      const z = edge < .62 ? (rnd() < .5 ? -1 : 1) * (dims.d / 2 - 1.4 - rnd() * 2.2)
                           : (rnd() * 2 - 1) * (dims.d / 2 - 1.6);
      place(x, y, z);
    }
  });
  console.assert(n === total, `CCTV instances ${n} !== ${total}`);
  mesh.instanceMatrix.needsUpdate = true;
  cctvGroup = new THREE.Group(); cctvGroup.add(mesh);
  cctvGroup.visible = false;
  scene.add(cctvGroup);
}
function syncCctvVisibility() {
  if (cctvGroup) cctvGroup.visible = state.cctv && !state.open;
  const legend = $('#cctvLegend');
  if (legend) { legend.hidden = !state.cctv; legend.innerHTML = bdi(t().cctvLegend); }
}
function updateCctvBtn() {
  const b = $('#cctvToggle');
  if (b) { b.innerHTML = bdi(t().cctvBtn); b.setAttribute('aria-pressed', String(state.cctv)); b.classList.toggle('active', state.cctv); }
  syncCctvVisibility();
}
function toggleCCTV(force) {
  state.cctv = force !== undefined ? !!force : !state.cctv;
  updateCctvBtn();
  return state.cctv;
}
$('#cctvToggle')?.addEventListener('click', () => toggleCCTV());

/* Ghost outline for floors lifted above an opened floor: faint shell +
   brass edges, so the tower silhouette stays readable (never cropped crown). */
function clearGhostOutlines() {
  if (ghostOutlineGroup && scene) scene.remove(ghostOutlineGroup);
  ghostOutlineGroup = null;
}
function buildGhostOutlines(above, liftOf) {
  clearGhostOutlines();
  ghostOutlineGroup = new THREE.Group();
  above.forEach((af, i) => {
    const dims = af.shape === 'podium' ? PODIUM : TOWER;
    const { base, h } = floorY[af.id];
    const box = new THREE.BoxGeometry(dims.w, h - .12, dims.d);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color: 0xe6c887, transparent: true, opacity: 0, depthWrite: false }));
    edges.position.y = base + h / 2 + liftOf(i);
    edges.userData.ghostFor = af.id;
    ghostOutlineGroup.add(edges);
  });
  scene.add(ghostOutlineGroup);
  return ghostOutlineGroup;
}
function openFloor(f) {
  if (!scene || state.open) return;
  stopAutoRotate();
  state.open = f.id;
  clearBand();
  buildInterior(f);
  const idx = FLOORS.findIndex((x) => x.id === f.id);
  const above = FLOORS.slice(idx + 1);
  FLOORS.slice(0, idx).forEach((bf) => restoreObject(floorGroups[bf.id]));  // solid base below
  const shellGroup = floorGroups[f.id];
  const shellExtras = (shellGroup.userData.extras || []).map((e) => ({ e, orig: ORIGINALS.get(e) }));
  tween(1.1, (k) => {
    setGroupFade(shellGroup, 1 - k * .94);
    shellExtras.forEach(({ e, orig }) => {
      if (orig) e.position.y = orig.pos.y + 16 * k;
      setGroupFade(e, 1 - k * .92);
    });
  }, null, easeInOut);
  const liftOf = (i) => 18 + i * 2.4;
  const outlines = buildGhostOutlines(above, liftOf);
  syncCctvVisibility(); markShadowDirty();
  above.forEach((af, i) => {
    const g = floorGroups[af.id];
    const orig = ORIGINALS.get(g);
    const extras = (g.userData.extras || []).map((e) => ({ e, orig: ORIGINALS.get(e) }));
    const lift = liftOf(i);
    const edge = outlines.children[i];
    const edgeY0 = edge.position.y - lift;
    tween(1.5, (k) => {
      g.position.y = orig.pos.y + lift * k;
      setGroupFade(g, 1 - k * .94);           // ghost shell, stays visible
      edge.position.y = edgeY0 + lift * k;
      edge.material.opacity = .38 * k;        // brass outline takes over
      extras.forEach(({ e, orig: eo }) => {
        if (eo) e.position.y = eo.pos.y + lift * k;
        setGroupFade(e, 1 - k * .94);
      });
      markShadowDirty();
    }, null, easeInOut);
  });
  const { base } = floorY[f.id];
  const dims = f.shape === 'podium' ? PODIUM : TOWER;
  const dist = fitDist(dims.d*1.7,dims.w*1.25,1.12);
  // steep top-down isometric, wide enough that the whole plate + label fit;
  // lifted stack is faded to a ghost so no cropped crown intrudes
  flyTo([dist * .36, base + dist * 1.32, dist * .54], [0, base + .6, 0], 1.7);
  highlightRoom(0);
  updateOpenBtn(); updateStepper();
}
function closeFloor(instant = false) {
  if (!state.open) return;
  const openId = state.open;
  if (instant) { resetModelState(); }
  else {
    state.open = null; clearGhostOutlines(); markShadowDirty();
    if (labelSprite) { scene.remove(labelSprite); labelSprite = null; }
    if (interior) { scene.remove(interior); interior = null; }
    if (interiorLight) { scene.remove(interiorLight); interiorLight = null; }
    state.rooms = []; state.roomIndex = -1;
    const idx = FLOORS.findIndex((x) => x.id === openId);
    const settle = (g) => { g.visible=true; (g.userData.extras||[]).forEach(e=>e.visible=true);
      const orig = ORIGINALS.get(g);
      const y0 = g.position.y;
      const extras = (g.userData.extras || []).map((e) => ({ e, orig: ORIGINALS.get(e), y0: e.position.y }));
      tween(1.15, (k) => {
        g.position.y = y0 + (orig.pos.y - y0) * k;
        setGroupFade(g, .15 + k * .85);
        extras.forEach(({ e, orig: eo, y0: ey0 }) => {
          if (eo) e.position.y = ey0 + (eo.pos.y - ey0) * k;
          setGroupFade(e, .15 + k * .85);
        });
      }, () => { restoreObject(g); extras.forEach(({ e }) => restoreObject(e)); }, easeInOut);
    };
    settle(floorGroups[openId]);
    FLOORS.slice(idx + 1).forEach((af) => settle(floorGroups[af.id]));
  }
  if (state.selected && !instant) {
    ghostOthers(state.selected.id);
    showBand(state.selected);
    const { pos, target } = cameraForFloor(state.selected);
    flyTo(pos, target, 1.5);
  }
  syncCctvVisibility(); markShadowDirty();
  updateOpenBtn(); updateStepper();
}

/* ---------------- picking (click vs drag) ---------------- */
function bindPicking() {
  const canvas = renderer.domElement;
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, time: performance.now() }; if (state.introDone) stopAutoRotate(); });
  canvas.addEventListener('wheel', () => { if (state.introDone) stopAutoRotate(); }, { passive: true });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const dt = performance.now() - down.time;
    down = null;
    if (moved > 6 || dt > 450 || !state.introDone) return;
    const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (state.open && interior) {
      const hit = raycaster.intersectObjects(state.rooms, false)[0];
      if (hit) { highlightRoom(state.rooms.indexOf(hit.object)); return; }
    }
    const targets = [...Object.values(floorMeshes)];
    if (h2Group) targets.push(...h2Group.children);
    const hit = raycaster.intersectObjects(targets, false)
      .find((h) => { const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material; return h.object.visible && (m?.opacity === undefined || m.opacity > .4); }); // ghost shells (opacity~.06) not pickable
    if (!hit) return;
    if (hit.object.userData.h2) selectH2();
    else if (hit.object.userData.floorId) selectFloor(byId[hit.object.userData.floorId]);
  });
}

/* ---------------- init ---------------- */
const ORBIT_POS = [110, 70, 138];
const ORBIT_TARGET = [0, 29, 0];
let introTween = null;

function finishIntro() {
  if (state.introDone) return;
  state.introDone = true;
  document.body.classList.remove('intro');
  if (landscapeGroup) { landscapeGroup.visible = true; setGroupFade(landscapeGroup, 1); }
  if (introTween) introTween.dead = true;
  camera.position.set(...ORBIT_POS);
  controls.target.set(...ORBIT_TARGET);
  controls.enabled = true;
  if (!reducedMotion && !state.interacted) { controls.autoRotate = true; state.attractEnd = performance.now()+12000; } updateSpinBtn();
  $('#skipIntro').hidden = true;
  $('#bigTitle').style.opacity = 0;
  $('#loader').classList.add('gone');
}
function startIntro() {
  const bigTitle = $('#bigTitle');
  if (reducedMotion) {
    document.body.classList.remove('intro');
    camera.position.set(...ORBIT_POS);
    controls.target.set(...ORBIT_TARGET);
    controls.enabled = true;
    $('#loader').classList.add('gone');
    return;
  }
  controls.enabled = false;
  camera.position.set(16, 168, 46);
  controls.target.set(0, 58, 0);
  $('#skipIntro').hidden = false;
  setTimeout(() => $('#loader').classList.add('gone'), 500);
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = new THREE.Vector3(...ORBIT_POS), t1 = new THREE.Vector3(...ORBIT_TARGET);
  introTween = tween(5.2, (k) => {
    // spiral descent through the cloud layer
    const ang = (1 - k) * 1.15;
    const x = p0.x + (p1.x - p0.x) * k, z = p0.z + (p1.z - p0.z) * k;
    const r = Math.hypot(x, z), a = Math.atan2(x, z) + ang;
    camera.position.set(Math.sin(a) * r, p0.y + (p1.y - p0.y) * k, Math.cos(a) * r);
    controls.target.lerpVectors(t0, t1, k);
    camera.lookAt(controls.target);
    // gentle camera bank through the spiral, settling level at orbit
    camera.rotation.z += Math.sin(k * Math.PI) * .055;
    // monumental title: in early, out as orbit begins
    const titleK = k < .18 ? k / .18 : k > .62 ? Math.max(0, 1 - (k - .62) / .3) : 1;
    bigTitle.style.opacity = titleK * .96;
    bigTitle.style.transform = `scale(${1.06 - k * .1})`;
    if (landscapeGroup) {
      const lk = Math.max(0, Math.min(1, (k - .48) / .34));
      landscapeGroup.visible = lk > 0;
      if (lk > 0) setGroupFade(landscapeGroup, lk);
    }
  }, finishIntro, easeInOut);
  $('#skipIntro').addEventListener('click', finishIntro);
  const interrupt = () => { if (!state.introDone) finishIntro(); };
  renderer.domElement.addEventListener('pointerdown', interrupt);
  addEventListener('wheel', interrupt, { passive: true });
  addEventListener('touchstart', interrupt, { passive: true });
}

function init() {
  buildRail(); buildChips(); buildAnnotations();
  const canvas = $('#scene');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    if (!renderer.getContext()) throw new Error('no webgl');
  } catch (err) {
    $('#loader').classList.add('gone');
    const fb = $('#fallback');
    fb.hidden = false;
    $('#fallbackList').innerHTML = [...FLOORS].reverse().map((f) =>
      `<div class="fb-row"><b>${bdi(f.code)}</b><span>${f.name}</span><i>${bdi(f.connectedKW + ' kW')}</i></div>`).join('');
    window.__exploreReady = true;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 1.75)); // v8.4: match twin/journey cap
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;   // on-demand only (see markShadowDirty)
  renderer.shadowMap.needsUpdate = true;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x54507e);
  scene.fog = new THREE.Fog(0x8a5a4a, 165, 470);
  camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .5, 900);
  camera.position.set(...ORBIT_POS);

  controls = new OrbitControls(camera, canvas);
  controls.target.set(...ORBIT_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = .06;
  controls.minDistance = 34;
  controls.maxDistance = 240;
  controls.minPolarAngle = .1;
  controls.maxPolarAngle = 1.53;
  controls.autoRotateSpeed = .55;
  controls.addEventListener('start', () => { if (state.introDone) stopAutoRotate(); });

  // dusk lighting: warm key + blue ambient
  hemiLight = new THREE.HemisphereLight(0x8fa8d8, 0x3a2a1a, .85);
  scene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xffb066, 2.1);
  sunLight.position.set(-90, 70, 60);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  Object.assign(sunLight.shadow.camera, { left: -95, right: 95, top: 110, bottom: -40, near: 10, far: 420 });
  sunLight.shadow.camera.updateProjectionMatrix();
  sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 1.2;
  scene.add(sunLight); scene.add(sunLight.target);
  const rim = new THREE.DirectionalLight(0x6f8fd0, .8);
  rim.position.set(80, 50, -90);
  scene.add(rim);
  lobbyLight = new THREE.PointLight(0xffc37a, 900, 90, 1.8);
  lobbyLight.position.set(0, 8, 26);
  scene.add(lobbyLight);

  buildTower();
  buildLandscape();
  buildH2Plant();
  buildClouds();
  const cityMaps = cityMats.map((m) => ({ day: m.userData.dayMap, night: m.userData.nightMap }));
  cloneMaterials(landscapeGroup);
  // cloneMaterials replaced material instances: rebind the refs applySolar drives
  landscapeGroup.traverse((o) => {
    if (o.name === 'ground') groundMat = o.material;
    if (o.name === 'plaza') plazaMat = o.material;
    if (o.name === 'stars') { starPoints = o; starMat = o.material; }
  });
  cityMats.length = 0;
  landscapeGroup.traverse((o) => {
    if (o.name === 'city') {
      const maps = cityMaps[cityMats.length];
      if (maps) { o.material.userData.dayMap = maps.day; o.material.userData.nightMap = maps.night; }
      cityMats.push(o.material);
    }
  });
  cloneMaterials(decorGroup);
  Object.values(floorGroups).forEach((g) => (g.userData.extras || []).forEach(cloneMaterials));
  cloneMaterials(h2Group);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    o.castShadow = !(o.name === 'ground' || o.name === 'plaza');
  });
  buildCctvLayer(); updateCctvBtn();
  snapshotOriginals();
  bindPicking();
  markShadowDirty();

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth <= 820 ? 1.5 : 1.75));
    if(state.selected&&!state.open&&state.introDone){const c=cameraForFloor(state.selected);camera.position.set(...c.pos);controls.target.set(...c.target);}
  });

  clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05);
    stepTweens(dt);
    if (tweens.length) markShadowDirty();
    clouds.forEach((c) => {
      if (reducedMotion) return;
      c.position.x += c.userData.drift * dt;
      if (c.position.x > 150) c.position.x = -150;
    });
    if (dust && !reducedMotion) { dust.rotation.y += dt * .012; dust.position.y = Math.sin(clock.elapsedTime * .18) * 1.6; }
    if (band) band.children[0].material.opacity = reducedMotion ? .13 : .11 + Math.sin(clock.elapsedTime * 2.4) * .05;
    if (controls.autoRotate && state.attractEnd && performance.now()>state.attractEnd) { controls.autoRotate=false; updateSpinBtn(); }
    if (controls.enabled) controls.update();
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
    renderer.render(scene, camera);
    updateAnnotations();
  });

  window.__exploreReady = true;
  applySolar(18.5);
  if (landscapeGroup && !reducedMotion) landscapeGroup.visible = false;
  startIntro();
  // welcome selection after the descent settles
  setTimeout(() => { if (state.introDone && !state.interacted && !state.selected && !state.h2Selected) selectFloor(byId.F10); }, reducedMotion ? 400 : 5600);
}

/* 24h solar slider: keyframed sky/fog/sun/stars/windows/clouds/ground.
   solarParams is pure (plain numbers) so noon-vs-night can be unit-checked. */
const SOLAR_STOPS = [
  // hour, sky, fog, sunColor, sunI, hemiI, star, emissive, cloud, ground, plaza, exposure
  [6,    0xf2b183, 0xe8b48a, 0xffb066, 1.6, .90, 0,   .25, 0xffe3c2, 0x55503f, 0x9a8a6c, 1.06],
  [9,    0x8fd0f5, 0xc4e6f5, 0xfff2d8, 2.8, 1.20, 0,  .08, 0xffffff, 0x5c6650, 0xa89a7c, 1.02],
  [12,   0x6ec1f2, 0xbfe6f7, 0xffffff, 3.4, 1.35, 0,  .04, 0xffffff, 0x66755a, 0xb2a284, 1.00],
  [16,   0x7fb8e8, 0xcfe0ea, 0xffe8c4, 2.6, 1.15, 0,  .10, 0xfff4e0, 0x5e6a52, 0xa89a7c, 1.03],
  [18.5, 0x54507e, 0x8a5a4a, 0xff9a4d, 1.7, .80, .25, .55, 0xffcf9e, 0x3d382e, 0x8a7a5f, 1.12],
  [19.5, 0x1c2447, 0x4a3542, 0xff8a5c, .5,  .55, .60, .70, 0xd9a58c, 0x2c2c26, 0x6e604a, 1.10],
  [21,   0x0b1026, 0x1b1e3a, 0x9db8ff, .18, .38, .90, .80, 0x8d99b8, 0x22241f, 0x55503f, 1.08],
];
function solarParams(hour) {
  const stops = SOLAR_STOPS;
  const h = Math.max(stops[0][0], Math.min(stops[stops.length - 1][0], hour));
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (h >= stops[i][0] && h <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
  }
  const k = b[0] === a[0] ? 0 : (h - a[0]) / (b[0] - a[0]);
  const mixHex = (c1, c2) => [16, 8, 0].map((sh) => {
    const v1 = (c1 >> sh) & 255, v2 = (c2 >> sh) & 255;
    return Math.round(v1 + (v2 - v1) * k);
  });
  const mixNum = (v1, v2) => v1 + (v2 - v1) * k;
  return {
    sky: mixHex(a[1], b[1]), fog: mixHex(a[2], b[2]), sunColor: mixHex(a[3], b[3]),
    sunI: mixNum(a[4], b[4]), hemiI: mixNum(a[5], b[5]), star: mixNum(a[6], b[6]),
    emissive: mixNum(a[7], b[7]), cloud: mixHex(a[8], b[8]),
    ground: mixHex(a[9], b[9]), plaza: mixHex(a[10], b[10]), exposure: mixNum(a[11], b[11]),
  };
}
function applySolar(hour) {
  const label = $('#solarLabel'), note = $('#solarNote');
  const hh = Math.floor(hour), mm = Math.round((hour - hh) * 60);
  if (label) label.textContent = `${hour < 7 || hour > 19 ? '☾' : '☀'} ${iso(String(hh).padStart(2,'0') + ':' + String(mm).padStart(2,'0'))}`;
  if (note) note.innerHTML = bdi(hour >= 10 && hour <= 15 ? t().solarPeak
    : hour >= 7 && hour < 18 ? t().solarGen
    : hour >= 18 && hour < 20 ? t().solarDusk
    : t().solarNight);
  const P = solarParams(hour);
  window.__solarState = { hour, ...P };   // inspectable proof the slider drives the scene
  const setRGB = (color, rgb) => color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
  document.body.style.background = `rgb(${P.sky.join(',')})`;
  if (!sunLight || !scene) return;
  setRGB(scene.background, P.sky);
  setRGB(scene.fog.color, P.fog);
  const frac = Math.max(0, Math.min(1, (hour - 6) / 13));
  const elev = Math.sin(frac * Math.PI);
  const az = Math.PI * (0.15 + frac * 1.1);
  sunLight.position.set(Math.cos(az) * 140, 16 + elev * 150, Math.sin(az) * 95 + 35);
  markShadowDirty();
  sunLight.intensity = P.sunI;
  setRGB(sunLight.color, P.sunColor);
  if (hemiLight) {
    hemiLight.intensity = P.hemiI;
    setRGB(hemiLight.color, P.sky);
    setRGB(hemiLight.groundColor, P.ground);
  }
  const isDay = hour >= 7 && hour < 17.6;
  const swapMap = (m) => {
    const want = isDay ? m.userData.dayMap : m.userData.nightMap;
    if (want && m.map !== want) { m.map = want; m.emissiveMap = want; m.needsUpdate = true; }
  };
  glassMats.forEach((m) => { swapMap(m); m.emissiveIntensity = isDay ? Math.min(P.emissive, .015) : P.emissive; });
  cityMats.forEach((m) => { swapMap(m); m.emissiveIntensity = isDay ? 0 : P.emissive * .55; });
  if (starMat) starMat.opacity = P.star;
  if (starPoints) starPoints.visible = P.star > .02;   // no noon stars, guaranteed
  if (dust) dust.material.opacity = .08 + P.emissive * .55;  // dust specks not read as stars at noon
  if (lobbyLight) lobbyLight.intensity = 250 + P.emissive * 900;
  clouds.forEach((c) => setRGB(c.material.color, P.cloud));
  if (groundMat) setRGB(groundMat.color, P.ground);
  if (plazaMat) setRGB(plazaMat.color, P.plaza);
  if (renderer) renderer.toneMappingExposure = P.exposure;
}
$('#solarRange')?.addEventListener('input', (e) => applySolar(parseFloat(e.target.value)));

window.__exploreDebug = { FACTS, toggleCCTV, get cctvGroup() { return cctvGroup; }, get ghostOutlineGroup() { return ghostOutlineGroup; }, get shadowDirty() { return shadowDirty; }, state, resetView, resetModelState, assembleTower, openFloor, closeFloor, selectFloor, solarParams, applySolar, ORIGINALS, floorGroups, get landscapeGroup() { return landscapeGroup; }, get starPoints() { return starPoints; }, get scene() { return scene; }, get controls() { return controls; }, glassMats };
applyLang(); // builds rail/chips/annotations in EN, sets dir
init();

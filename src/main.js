import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { loadMap, yields, citySize, fmt, fmtPop, TERRAIN, FEATURE, RELIEF, RES, IMPROVEMENT, STATE_COLORS } from './data.js';
import { buildWorld, applyLens, terrainColor } from './world.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LANDCOVER = ['Water', 'Evergreen needleleaf forest', 'Evergreen broadleaf forest', 'Deciduous needleleaf forest', 'Deciduous broadleaf forest', 'Mixed forest', 'Closed shrubland', 'Open shrubland', 'Woody savanna', 'Savanna', 'Grassland', 'Permanent wetland', 'Cropland', 'Urban and built-up', 'Cropland / natural mosaic', 'Snow and ice', 'Barren', 'Water'];
const LC_COLORS = ['#1c0dff', '#05450a', '#086a10', '#54a708', '#78d203', '#009900', '#c6b044', '#dcd159', '#dade48', '#fbff13', '#b6ff05', '#27ff87', '#c24f44', '#a5a5a5', '#ff6d4c', '#69fff8', '#f9ffa4', '#1c0dff'];

const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d2a47');
scene.fog = new THREE.Fog('#0d2a47', 3000, 9000);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 2, 30000);
scene.add(new THREE.HemisphereLight('#dfefff', '#4a4030', 1.25));
const sun = new THREE.DirectionalLight('#fff3dc', 1.7);
sun.position.set(-0.5, 1, 0.35);
scene.add(sun);

const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.screenSpacePanning = false;
controls.minDistance = 70;
controls.maxDistance = 5200;
controls.maxPolarAngle = 1.2;
controls.minPolarAngle = 0.15;
controls.zoomSpeed = 1.4;

const setProgress = (f, msg) => { $('#load-bar').style.width = `${Math.round(f * 100)}%`; if (msg) $('#load-msg').textContent = msg; };
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

let m, W;
let lens = 'terrain';
const params = new URLSearchParams(location.search);
// Economic Survey 2025-26 state statistics (India map only).
let ES = null;
let esId = params.get('stat') || 'pcnsdp';
const show = { icons: true, grid: true, yields: false, borders: true };
// Two maps, same game: India (default) and the lower 48 US states.
const REGIONS = { india: { url: './map/india.json', name: 'India', flag: '🇮🇳' }, us: { url: './map/map.json', name: 'USA', flag: '🇺🇸' } };
const REGION = REGIONS[new URLSearchParams(location.search).get('map')] ? new URLSearchParams(location.search).get('map') : 'india';
// Wording that differs between the maps; the India file carries its own in meta.text.
const US_TEXT = { subdivision: 'County', subdivisions: 'counties', states: '49 territories (48 + DC)', climate: 'PRISM 1991–2020', people: 'County population density (Census 2024)', popYear: '2024', cityPop: '2024 estimate', citySource: 'US Census Bureau, Vintage 2024 city and town population estimates', foreignSource: 'Natural Earth populated places', rainMax: 2400 };
let TX = US_TEXT;
document.querySelectorAll('[data-region]').forEach((a) => a.classList.toggle('on', a.dataset.region === REGION));
document.title = `United Hexes · ${REGIONS[REGION].name} — a Civ-style map built from real data`;

async function start() {
  m = await loadMap(REGIONS[REGION].url, (f) => setProgress(f * 0.6, `Loading ${REGIONS[REGION].name} map data…`));
  TX = { ...US_TEXT, ...(m.meta.text || {}) };
  setProgress(0.65, 'Raising mountains and planting forests…');
  await frame();
  W = buildWorld(m, scene);
  if (REGION === 'india') ES = await fetch('./map/india-es.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  setProgress(0.9, 'Founding cities…');
  await frame();
  setupLabels();
  setupUI();
  drawMinimapBase();
  const hash = decodeURIComponent(location.hash.slice(1));
  const c0 = hash && m.cities.find((c) => c.name.toLowerCase() === hash.toLowerCase());
  if (c0) jump(c0.cell, 420, true);
  else if (m.meta.camera) { controls.target.set(...m.meta.camera.target); camera.position.set(...m.meta.camera.position); }
  else { controls.target.set(-60, 0, -120); camera.position.set(-60, 3900, 1900); }
  controls.update();
  if (params.get('lens')) document.querySelector(`#lenses button[data-lens="${params.get('lens')}"]:not([hidden])`)?.click();
  setProgress(1, 'Ready');
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 800);
  renderer.setAnimationLoop(tick);
}

// ---------- picking: ray against the stepped terrain (iterate on hex height) ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tmp = new THREE.Vector3();
function pick(clientX, clientY) {
  ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  if (d.y >= -1e-4) return -1;
  let h = 0, cell = -1;
  for (let k = 0; k < 4; k++) {
    const t = (h - o.y) / d.y;
    tmp.copy(d).multiplyScalar(t).add(o);
    cell = m.cellAt(tmp.x, -tmp.z);
    if (cell < 0) return -1;
    if (Math.abs(m.H[cell] - h) < 0.01) break;
    h = m.H[cell];
  }
  return cell;
}
const placeRing = (mesh, i) => { if (i < 0) { mesh.visible = false; return; } mesh.visible = true; mesh.position.set(m.cx(i), m.H[i] + 0.15, -m.cy(i)); };

// ---------- camera fly-to ----------
let fly = null;
function jump(cell, dist = 380, instant = false) {
  const to = new THREE.Vector3(m.cx(cell), m.H[cell], -m.cy(cell));
  const off = new THREE.Vector3(0, dist * 0.8, dist * 0.6);
  if (instant) { controls.target.copy(to); camera.position.copy(to).add(off); return; }
  fly = { t: 0, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: to, toP: to.clone().add(off) };
}

// ---------- labels: cities, states, regions, yields ----------
const labelsEl = $('#labels');
const cityEls = [];
let stateLabels = [], regionLabels = [];
function setupLabels() {
  m.cities.forEach((c, k) => {
    const el = document.createElement('div');
    const st = c.foreign ? null : m.states.find((s) => s.abbr === c.state);
    const color = st ? STATE_COLORS[st.color % STATE_COLORS.length] : '#666';
    const size = citySize(c.metro || c.pop);
    el.className = `city${size >= 10 ? ' big' : ''}${c.foreign ? ' foreign' : ''}`;
    el.style.background = color;
    el.innerHTML = `<span class="sz">${size}</span><span class="nm">${c.capital ? '<span class="star">★</span>' : ''}${esc(c.name)}</span>`;
    el.style.display = 'none';
    el.addEventListener('click', (e) => { e.stopPropagation(); select(c.cell); });
    labelsEl.appendChild(el);
    cityEls.push({ el, c, k, size, pos: new THREE.Vector3(m.cx(c.cell), m.H[c.cell] + 3, -m.cy(c.cell)), w: 0 });
  });
  // State names at the centre of their hexes (nudged onto the hex nearest that centre).
  const sx = new Float64Array(m.states.length), sy = new Float64Array(m.states.length), sn = new Float64Array(m.states.length);
  for (let i = 0; i < m.N; i++) { const o = m.owner[i]; if (o && !m.isWater(i)) { sx[o] += m.cx(i); sy[o] += m.cy(i); sn[o]++; } }
  stateLabels = m.states.map((s, k) => {
    if (!sn[k] || s.abbr === 'DC') return null;
    const el = document.createElement('div');
    el.className = 'lbl state';
    el.textContent = s.name;
    labelsEl.appendChild(el);
    const x = sx[k] / sn[k], y = sy[k] / sn[k];
    return { el, k, name: s.name, pos: new THREE.Vector3(x, 12, -y), base: 12, area: sn[k], x, y };
  }).filter(Boolean);
  regionLabels = m.labels.map((l) => {
    const el = document.createElement('div');
    el.className = 'lbl region';
    el.textContent = l.name;
    labelsEl.appendChild(el);
    const i = m.cellAt(l.x, l.y);
    return { el, pos: new THREE.Vector3(l.x, (i >= 0 ? m.H[i] : 0) + 14, -l.y), rank: l.rank, span: l.span };
  });
}

const proj = new THREE.Vector3();
function toScreen(v) {
  proj.copy(v).project(camera);
  if (proj.z > 1) return null;
  return [(proj.x * 0.5 + 0.5) * innerWidth, (-proj.y * 0.5 + 0.5) * innerHeight];
}
const yieldPool = [];
function updateLabels(dist) {
  const boxes = [];
  const overlaps = (b) => boxes.some((a) => b[0] < a[2] && b[2] > a[0] && b[1] < a[3] && b[3] > a[1]);
  // Cities, biggest first; smaller ones appear as you zoom in.
  // In the Survey lens the states are the subject, so cities only appear close up.
  const minSize = lens === 'es' ? (dist > 1800 ? 99 : dist > 1000 ? 9 : 5) : dist > 3200 ? 9 : dist > 2200 ? 7 : dist > 1400 ? 5 : dist > 800 ? 3 : 0;
  for (const ce of cityEls) {
    let p = ce.size >= minSize || (ce.c.capital && dist < (lens === 'es' ? 1000 : 2600)) ? toScreen(ce.pos) : null;
    if (p && (p[0] < -60 || p[0] > innerWidth + 60 || p[1] < 0 || p[1] > innerHeight + 30)) p = null;
    if (p) {
      if (!ce.w) { ce.el.style.display = ''; ce.w = ce.el.offsetWidth || 90; ce.el.style.display = 'none'; }
      const b = [p[0] - ce.w / 2 - 2, p[1] - 26, p[0] + ce.w / 2 + 2, p[1] + 2];
      if (overlaps(b)) p = null;
      else boxes.push(b);
    }
    if (p) { ce.el.style.display = ''; ce.el.style.transform = `translate(${p[0] - ce.w / 2}px, ${p[1] - 24}px)`; ce.el.style.left = '0'; ce.el.style.top = '0'; }
    else if (ce.el.style.display !== 'none') ce.el.style.display = 'none';
  }
  for (const s of stateLabels) {
    let p = dist > 900 ? toScreen(s.pos) : null;
    if (p && dist > 3000 && s.area < (lens === 'es' ? 25 : 60)) p = null;
    if (p) {
      const w = s.el.textContent.length * 9 + 20;
      const b = [p[0] - w / 2, p[1] - 10, p[0] + w / 2, p[1] + 10];
      if (overlaps(b)) p = null; else boxes.push(b);
    }
    s.el.style.display = p ? '' : 'none';
    if (p) { s.el.style.left = `${p[0]}px`; s.el.style.top = `${p[1]}px`; s.el.style.opacity = Math.min(1, (dist - 900) / 400); }
  }
  for (const r of regionLabels) {
    let p = dist < 2400 && dist > 250 && (r.rank <= 3 || dist < 1600) ? toScreen(r.pos) : null;
    if (p) {
      const w = r.el.textContent.length * 10 + 30;
      const b = [p[0] - w / 2, p[1] - 8, p[0] + w / 2, p[1] + 8];
      if (overlaps(b)) p = null; else boxes.push(b);
    }
    r.el.style.display = p ? '' : 'none';
    if (p) { r.el.style.left = `${p[0]}px`; r.el.style.top = `${p[1]}px`; }
  }
  // Yields on the hexes around the view centre when zoomed in.
  let used = 0;
  if (show.yields && dist < 700) {
    const c = m.cellAt(controls.target.x, -controls.target.z);
    if (c >= 0) for (const i of m.ring(c, dist < 400 ? 9 : 12)) {
      if (m.terrain[i] === 0 || used > 500) continue;
      const p = toScreen(tmp.set(m.cx(i), m.H[i] + 0.5, -m.cy(i)));
      if (!p || p[0] < 0 || p[1] < 50 || p[0] > innerWidth || p[1] > innerHeight) continue;
      const y = yields(m, i);
      let el = yieldPool[used];
      if (!el) { el = document.createElement('div'); el.className = 'yld'; labelsEl.appendChild(el); yieldPool.push(el); }
      const html = '<i>🌾</i>'.repeat(Math.min(4, y.food)) + '<i>⚙️</i>'.repeat(Math.min(4, y.prod)) + '<i>🪙</i>'.repeat(Math.min(4, y.gold)) + '<i>🎭</i>'.repeat(Math.min(3, y.culture));
      if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
      el.style.display = '';
      el.style.left = `${p[0]}px`; el.style.top = `${p[1]}px`;
      used++;
    }
  }
  for (let k = used; k < yieldPool.length; k++) yieldPool[k].style.display = 'none';
}

// ---------- tooltip and inspector ----------
const terrainName = (i) => {
  const parts = [];
  if (m.relief[i] === 1) parts.push('Hills');
  parts.push(m.relief[i] === 2 ? 'Mountains' : TERRAIN[m.terrain[i]].name);
  const f = FEATURE[m.feature[i]];
  if (f) parts.push(f.name);
  return parts.join(' · ');
};
const where = (i) => {
  if (m.owner[i]) { const co = m.counties[m.county[i]]; return `${co && co[0] ? `${co[0]} ${TX.subdivision === 'County' ? 'County' : 'district'}, ` : ''}${m.states[m.owner[i]].name}`; }
  const f = m.foreign[i] ? m.foreign[m.foreign[i]] : null;
  return f ? `${f[0]}, ${f[1]}` : m.isWater(i) ? 'International waters' : '';
};
const yieldHtml = (y) => `<div class="yields"><span class="f">🌾 ${y.food}</span><span class="p">⚙️ ${y.prod}</span><span class="g">🪙 ${y.gold}</span>${y.culture ? `<span class="c">🎭 ${y.culture}</span>` : ''}</div>`;
const latlon = (i) => { const [lon, lat] = m.unproject(m.cx(i), m.cy(i)); return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`; };

function tipFor(i, x, y) {
  const tip = $('#tip');
  if (i < 0) { tip.hidden = true; return; }
  const ci = m.cityAt[i], ri = m.resAt[i], wi = m.wonderAt[i], ii = m.impAt[i];
  let title = terrainName(i);
  if (ci >= 0) title = `${m.cities[ci].name} (${citySize(m.cities[ci].metro || m.cities[ci].pop)})`;
  else if (wi >= 0) title = m.wonders[wi].name;
  const lines = [where(i)];
  if (ci >= 0 || wi >= 0) lines.push(terrainName(i));
  if (m.lake[i]) lines.push(m.lakes[m.lake[i]]);
  if (ri >= 0) lines.push(`${RES[m.resources[ri].type].icon} ${RES[m.resources[ri].type].name}`);
  if (ii >= 0) lines.push(`${IMPROVEMENT[m.improvements[ii].type].icon} ${m.improvements[ii].name}`);
  if (m.river[i] && !m.isWater(i)) lines.push('〰️ River');
  if (lens === 'es' && ES && m.owner[i]) {
    const d = esInd(), code = m.states[m.owner[i]].abbr, v = d.values[code];
    const r = esRank(d, code);
    title = m.states[m.owner[i]].name;
    lines.length = 0;
    lines.push(`${d.label}: ${v == null ? 'not reported' : esFmt(d, v, true)}`, r ? `Rank ${r[0]} of ${r[1]}${d.better ? '' : ' (highest first)'}` : '', 'Click for the state scorecard');
  }
  tip.innerHTML = `<h4>${esc(title)}</h4>${lines.filter(Boolean).map((l) => `<div class="row">${esc(l)}</div>`).join('')}${m.terrain[i] && lens !== 'es' ? yieldHtml(yields(m, i)) : ''}`;
  tip.hidden = false;
  tip.style.left = `${Math.min(innerWidth - 290, x + 16)}px`;
  tip.style.top = `${Math.min(innerHeight - 140, y + 16)}px`;
}

function select(i) {
  if (lens === 'es' && ES && i >= 0 && !m.owner[i]) i = -1; // the Survey lens is about states only
  placeRing(W.select, i);
  W.cityArea.clear();
  if (i < 0) { $('#panel').hidden = true; if (esSelected) { esSelected = null; if (lens === 'es') esRankList(); } return; }
  const panel = $('#panel'), body = $('#panel-body');
  const ci = m.cityAt[i];
  const esState = lens === 'es' && ES && m.owner[i] ? m.owner[i] : 0;
  body.innerHTML = esState ? esStateHtml(esState) : ci >= 0 ? cityHtml(ci) : tileHtml(i);
  panel.hidden = false;
  esSelected = esState ? m.states[esState].abbr : null;
  esSelCell = i;
  if (lens === 'es') esRankList();
  body.querySelectorAll('[data-es]').forEach((a) => a.addEventListener('click', () => { esPick(a.dataset.es); select(i); }));
  if (esState) return;
  body.querySelectorAll('[data-cell]').forEach((a) => a.addEventListener('click', () => { const c = +a.dataset.cell; select(c); jump(c, 300); }));
  if (ci >= 0) {
    // Outline the city's workable tiles (radius 3).
    const mat = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.22, depthWrite: false });
    const g = new THREE.CircleGeometry(m.meta.size * 0.92, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6);
    const tiles = m.ring(i, 3).filter((t) => m.terrain[t] !== 0);
    const inst = new THREE.InstancedMesh(g, mat, tiles.length);
    const o = new THREE.Object3D();
    tiles.forEach((t, k) => { o.position.set(m.cx(t), m.H[t] + 0.2, -m.cy(t)); o.updateMatrix(); inst.setMatrixAt(k, o.matrix); });
    inst.renderOrder = 5;
    W.cityArea.add(inst);
  }
}

function tileHtml(i) {
  const y = yields(m, i);
  const lc = m.landcover[i];
  const ri = m.resAt[i], wi = m.wonderAt[i];
  const imps = m.improvements.filter((r) => r.cell === i);
  const near = m.ring(i, 2).map((t) => m.cityAt[t]).find((c) => c >= 0);
  let h = `<h2>${esc(wi >= 0 ? m.wonders[wi].name : terrainName(i))}</h2><div class="sub">${esc(where(i))}</div>${yieldHtml(y)}`;
  if (wi >= 0) {
    const w = m.wonders[wi];
    h += `<h3>Natural wonder</h3><div class="item"><div class="ic">${w.type === 'park' ? '🏞️' : '🏔️'}</div><div><b>${esc(w.name)}</b><small>${w.type === 'peak' ? `Summit ${fmt(w.elevation)} m` : `National park${w.cells > 1 ? ` covering ${w.cells} hexes` : ''}`}</small><span class="src">${esc(w.source)}</span></div></div>`;
  }
  if (ri >= 0) {
    const r = m.resources[ri], d = RES[r.type];
    h += `<h3>Resource</h3><div class="item"><div class="ic">${d.icon}</div><div><b>${d.name} <small style="display:inline">· ${d.kind}</small></b><small>${esc(r.name || '')}</small><small>${esc(r.detail || '')}</small><span class="src">${esc(r.source)}</span></div></div>`;
  }
  if (imps.length) {
    h += '<h3>Built here</h3>';
    for (const r of imps) h += `<div class="item"><div class="ic">${IMPROVEMENT[r.type].icon}</div><div><b>${esc(r.name)}</b><small>${IMPROVEMENT[r.type].name}</small><small>${esc(r.detail || '')}</small><span class="src">${esc(r.source)}</span></div></div>`;
  }
  h += `<h3>Tile data</h3><dl>
    <dt>Location</dt><dd>${latlon(i)}</dd>
    <dt>Elevation</dt><dd>${m.elev[i] < 0 ? `${fmt(-m.elev[i])} m deep` : `${fmt(m.elev[i])} m`}</dd>
    ${m.terrain[i] > 2 ? `<dt>Relief in hex</dt><dd>${fmt(m.elevRange[i])} m</dd>
    <dt>Rainfall</dt><dd>${m.ppt[i] ? `${fmt(m.ppt[i])} mm/yr` : '—'}</dd>
    <dt>Mean temperature</dt><dd>${(m.tmean[i] / 10).toFixed(1)} °C</dd>
    <dt>Land cover</dt><dd>${LANDCOVER[lc] || '—'}</dd>
    <dt>Forest / crops / urban</dt><dd>${m.forest[i]}% / ${m.crop[i]}% / ${m.urban[i]}%</dd>` : ''}
    ${m.lake[i] ? `<dt>Lake</dt><dd>${esc(m.lakes[m.lake[i]])}</dd>` : ''}
    ${m.park[i] ? `<dt>Park</dt><dd>${esc(m.parks[m.park[i]])}</dd>` : ''}
    ${m.river[i] && !m.isWater(i) ? '<dt>River</dt><dd>Yes (+1 🪙)</dd>' : ''}
  </dl>`;
  if (m.owner[i]) {
    const co = m.counties[m.county[i]];
    if (co && co[0]) h += `<h3>${TX.subdivision}</h3><dl><dt>${esc(co[0])}</dt><dd>${fmt(co[2])} people</dd></dl>`;
  }
  if (near !== undefined) h += `<p class="sub">Near <span class="link" data-cell="${m.cities[near].cell}">${esc(m.cities[near].name)}</span></p>`;
  h += `<p class="src">Terrain from elevation, ${TX.climate} climate and MODIS land cover. Yields are game rules.</p>`;
  return h;
}

function cityHtml(k) {
  const c = m.cities[k];
  const size = citySize(c.metro || c.pop);
  const st = m.states.find((s) => s.abbr === c.state);
  const tiles = m.ring(c.cell, 3);
  const tot = { food: 0, prod: 0, gold: 0, culture: 0 };
  const res = new Map();
  let imps = 0;
  for (const t of tiles) {
    const y = yields(m, t);
    for (const key in tot) tot[key] += y[key];
    if (m.resAt[t] >= 0) { const r = m.resources[m.resAt[t]].type; res.set(r, (res.get(r) || 0) + 1); }
    if (m.impAt[t] >= 0) imps++;
  }
  const change = c.pop2020 ? ((c.pop - c.pop2020) / c.pop2020) * 100 : null;
  const others = m.cities.filter((o, j) => j !== k && !o.foreign && o.state === c.state).sort((a, b) => b.pop - a.pop).slice(0, 5);
  let h = `<div class="head"><span class="bigsize">${size}</span><div><h2>${c.capital ? '★ ' : ''}${esc(c.name)}</h2><div class="sub">${c.capital === 2 ? 'National capital' : c.capital ? 'State capital, ' : ''}${esc(c.capital === 2 ? '' : st ? st.name : c.state)}</div></div></div>`;
  h += `<h3>Population</h3><dl>
    <dt>${c.foreign ? 'Population' : TX.cityPop}</dt><dd>${fmt(c.pop)}</dd>
    ${change !== null ? `<dt>Change since 2020</dt><dd style="color:${change >= 0 ? 'var(--food)' : '#ff7b7b'}">${change >= 0 ? '+' : ''}${change.toFixed(1)}%</dd>` : ''}
    ${c.metro && c.metro !== c.pop ? `<dt>With places in this hex</dt><dd>${fmt(c.metro)}</dd>` : ''}
    <dt>City size</dt><dd>${size} (√ pop ÷ 10k)</dd>
  </dl>`;
  if (c.suburbs?.length) h += `<p class="sub">Absorbs ${c.suburbs.map(esc).join(', ')}</p>`;
  h += `<h3>Worked land (3 rings, ${tiles.length} hexes)</h3>${yieldHtml(tot)}`;
  if (res.size) h += `<div style="margin-top:8px">${[...res].sort((a, b) => b[1] - a[1]).map(([r, n]) => `<span class="chip">${RES[r].icon} ${RES[r].name}${n > 1 ? ` ×${n}` : ''}</span>`).join('')}</div>`;
  if (imps) h += `<p class="sub">${imps} power plants, refineries or mills nearby.</p>`;
  h += `<h3>Tile</h3><div class="sub">${esc(terrainName(c.cell))} · ${latlon(c.cell)} · ${fmt(Math.max(0, m.elev[c.cell]))} m</div><div class="sub">${(m.tmean[c.cell] / 10).toFixed(1)} °C mean · ${fmt(m.ppt[c.cell])} mm rain a year</div>`;
  if (st && others.length) h += `<h3>Other cities in ${esc(st.name)}</h3>${others.map((o) => `<span class="chip link" data-cell="${o.cell}">${esc(o.name)} · ${fmtPop(o.pop)}</span>`).join('')}`;
  if (st) h += `<p class="sub" style="margin-top:10px">${esc(st.name)}: ${fmt(st.pop)} people (${TX.popYear}), ${st.cells} hexes.</p>`;
  h += `<p class="src">${c.foreign ? TX.foreignSource : TX.citySource}</p>`;
  return h;
}

// ---------- legend ----------
const legends = () => ({
  rain: [`Annual rainfall (${TX.climate})`, ['#8c510a', '#d8b365', '#f6e8c3', '#c7eae5', '#5ab4ac', '#01665e', '#003c30'], '0 mm', `${fmt(TX.rainMax)}+ mm`],
  temp: [`Mean temperature (${TX.climate})`, ['#313695', '#4575b4', '#74add1', '#abd9e9', '#fee090', '#fdae61', '#f46d43', '#d73027', '#a50026'], '−4 °C', '26 °C'],
  elev: ['Elevation (AWS Terrain Tiles)', ['#1a9850', '#91cf60', '#d9ef8b', '#fee08b', '#fc8d59', '#b35806', '#7f3b08', '#ffffff'], '0 m', '4,000 m'],
  people: [TX.people, ['#f7fcf5', '#c7e9c0', '#74c476', '#238b45', '#00441b', '#081d58'], '0 / km²', '2,000+ / km²'],
});
function updateLegend() {
  const el = $('#legend');
  const L = legends();
  if (lens === 'es' && ES) {
    const d = esInd(), sc = esScale(d), stops = esStops(d);
    el.innerHTML = `<b>${esc(d.label)} · ${esc(d.year)}</b><div class="ramp" style="background:linear-gradient(90deg,${stops.join(',')})"></div><div class="ends"><span>${esFmt(d, sc.lo)}</span>${sc.log ? '<span>log scale</span>' : ''}<span>${esFmt(d, sc.hi)}</span></div><div class="ends"><span>${d.better === 'low' ? '◀ better' : d.better === 'high' ? '' : esc(d.unit)}</span><span><i class="sw" style="background:#585d66"></i>not reported</span><span>${d.better === 'high' ? 'better ▶' : ''}</span></div>`;
  } else if (L[lens]) {
    const [t, stops, a, b] = L[lens];
    el.innerHTML = `<b>${t}</b><div class="ramp" style="background:linear-gradient(90deg,${stops.join(',')})"></div><div class="ends"><span>${a}</span><span>${b}</span></div>`;
  } else if (lens === 'cover') {
    const used = [1, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 16];
    el.innerHTML = `<b>Land cover (NASA MODIS IGBP)</b><div class="grid2">${used.map((k) => `<span><i class="sw" style="background:${LC_COLORS[k]}"></i>${LANDCOVER[k]}</span>`).join('')}</div>`;
  } else if (lens === 'terrain') {
    el.innerHTML = `<b>Terrain</b><div class="grid2">${[3, 4, 5, 6, 7, 1].map((t) => `<span><i class="sw" style="background:rgb(${TERRAIN[t].color.map((v) => v * 255).join(',')})"></i>${TERRAIN[t].name}</span>`).join('')}<span><i class="sw" style="background:#2f5e2a"></i>Forest</span><span><i class="sw" style="background:#7a6a58"></i>Mountains</span></div>`;
  } else el.innerHTML = `<b>States</b><div class="ends"><span>${TX.states}</span></div>`;
}

// ---------- Economic Survey 2025-26: state statistics lens ----------
// Each state is coloured by its value on the chosen indicator, with a pillar of matching height,
// a ranked list to compare states, and a scorecard of every indicator when a state is clicked.
const ES_GOOD = ['#c0392b', '#e8743b', '#f4c95d', '#d9ecd0', '#7cc3a5', '#2a8c82', '#1b5e7a']; // worse -> better
const ES_PLAIN = ['#f3e9ff', '#d1b8f0', '#a585d6', '#7b5bb5', '#56398f', '#33206a']; // less -> more, no "better"
const esStops = (d) => (d.better ? (d.better === 'high' ? ES_GOOD : [...ES_GOOD].reverse()) : ES_PLAIN);
const esInd = () => ES.indicators.find((d) => d.id === esId) || ES.indicators[0];
let esSelected = null, esSelCell = -1;
const esBars = new THREE.Group();
esBars.visible = false;
scene.add(esBars);
function esFmt(d, v, unit = false) {
  if (v == null) return '—';
  const n = d.fmt === 'inr' ? `₹${Math.round(v).toLocaleString('en-IN')}` : v.toLocaleString('en-IN', { minimumFractionDigits: +d.fmt.slice(1) || 0, maximumFractionDigits: +d.fmt.slice(1) || 0 });
  if (!unit) return d.unit === '%' ? `${n}%` : d.unit.startsWith('₹ lakh') ? `₹${n}L cr` : n;
  return d.fmt === 'inr' ? `${n}${d.unit === '₹' ? '' : ` ${d.unit.replace(/^₹ ?/, '')}`}` : d.unit === '%' ? `${n}%` : `${n} ${d.unit}`;
}
function esScale(d) {
  const vals = Object.values(d.values);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  // Very lopsided measures (the size of an economy, bank deposits) read better on a log scale.
  const log = lo > 0 && hi / lo > 25 && /lakh crore/.test(d.unit);
  const t = (v) => (log ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo || 1));
  return { lo, hi, log, t };
}
const esCol = new THREE.Color(), esCol2 = new THREE.Color();
function esColor(d, v) {
  const stops = esStops(d), t = Math.max(0, Math.min(1, esScale(d).t(v)));
  const k = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
  return esCol.set(stops[k]).lerp(esCol2.set(stops[k + 1]), t * (stops.length - 1) - k);
}
// Rank 1 is the best state (or the highest value where "better" does not apply).
function esRank(d, code) {
  const v = d.values[code];
  if (v == null) return null;
  const all = Object.values(d.values);
  const ahead = all.filter((x) => (d.better === 'low' ? x < v : x > v)).length;
  return [ahead + 1, all.length];
}
const esStateIdx = () => new Map(m.states.map((s, k) => [s.abbr, k]));
function esSetup() {
  document.querySelector('#lenses button[data-lens="es"]').hidden = false;
  const groups = [...new Set(ES.indicators.map((d) => d.group))];
  $('#es-pick').innerHTML = groups.map((g) => `<optgroup label="${esc(g)}">${ES.indicators.filter((d) => d.group === g).map((d) => `<option value="${d.id}">${esc(d.label)} (${esc(d.year)})</option>`).join('')}</optgroup>`).join('');
  $('#es-pick').value = esInd().id;
  $('#es-pick').addEventListener('change', (e) => { esPick(e.target.value); if (esSelected && !$('#panel').hidden) select(esSelCell); });
  $('#es-bars').addEventListener('change', () => { esBars.visible = lens === 'es' && $('#es-bars').checked; esLabels(true); });
  $('#es-rank').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-code]');
    if (!li) return;
    const k = esStateIdx().get(li.dataset.code);
    const lbl = stateLabels.find((s) => s.k === k);
    const cell = lbl ? esAnchor(k, lbl) : -1;
    if (cell >= 0) { select(cell); jump(cell, Math.max(1700, Math.min(2600, Math.sqrt(lbl.area) * 75))); }
  });
  // Pillars: one hex prism per state, stood on the state's hex nearest its centre.
  const geo = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#222222' });
  const bars = new THREE.InstancedMesh(geo, mat, m.states.length);
  bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  esBars.add(bars);
  esBars.userData.mesh = bars;
}
function esAnchor(k, lbl) {
  if (lbl.cell !== undefined) return lbl.cell;
  let best = -1, bd = Infinity;
  for (let i = 0; i < m.N; i++) if (m.owner[i] === k && !m.isWater(i)) { const dd = (m.cx(i) - lbl.x) ** 2 + (m.cy(i) - lbl.y) ** 2; if (dd < bd) { bd = dd; best = i; } }
  lbl.cell = best;
  return best;
}
function esPick(id) {
  esId = id;
  $('#es-pick').value = id;
  const u = new URL(location.href);
  u.searchParams.set('lens', 'es'); u.searchParams.set('stat', id);
  history.replaceState(null, '', u);
  if (lens === 'es') { esApply(); applyLens(m, W, 'es'); drawMinimapBase(); drawMinimap(); updateLegend(); }
}
function esApply() {
  const d = esInd();
  m.esStateColors = m.states.map((s) => (d.values[s.abbr] != null ? `#${esColor(d, d.values[s.abbr]).getHexString()}` : null));
  const sc = esScale(d);
  const bars = esBars.userData.mesh, o = new THREE.Object3D(), r = m.meta.size * 2.6;
  m.states.forEach((s, k) => {
    const v = d.values[s.abbr], lbl = stateLabels.find((q) => q.k === k);
    const cell = lbl ? esAnchor(k, lbl) : -1;
    if (v == null || cell < 0) { o.scale.set(0, 0, 0); o.position.set(0, -10, 0); }
    else {
      const h = 25 + 430 * Math.max(0, Math.min(1, sc.t(v)));
      o.position.set(m.cx(cell), m.H[cell], -m.cy(cell));
      o.scale.set(r, h, r);
      if (lbl) lbl.top = m.H[cell] + h;
    }
    o.updateMatrix();
    bars.setMatrixAt(k, o.matrix);
    bars.setColorAt(k, v == null ? esCol.set('#555') : esColor(d, v));
  });
  bars.instanceMatrix.needsUpdate = true;
  if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
  esBars.visible = $('#es-bars').checked;
  esLabels(true);
  const n = Object.keys(d.values).length;
  $('#es-meta').innerHTML = `<b>${esc(d.label)}</b>, ${esc(d.year)} · ${esc(d.unit)}<span class="note"><br>${esc(d.note || '')}${d.older?.length ? ` <i>(older year: ${d.older.map(esc).join(', ')})</i>` : ''}</span>${d.india != null ? `<br><span class="india">India: ${esFmt(d, d.india, true)}</span>` : ''}`;
  $('#es-count').textContent = `${n} states and UTs · ${d.better === 'low' ? 'lowest first' : 'highest first'}`;
  $('#es-src').innerHTML = `Source: <a href="${ES.url}" target="_blank" rel="noopener" style="color:var(--gold2)">${esc(d.source)}</a>`;
  esRankList();
}
function esRankList() {
  const d = esInd(), idx = esStateIdx(), sc = esScale(d);
  const rows = Object.entries(d.values).sort((a, b) => (d.better === 'low' ? a[1] - b[1] : b[1] - a[1]));
  const html = [];
  let rank = 0, prev = null;
  rows.forEach(([code, v], j) => {
    if (v !== prev) rank = j + 1;
    prev = v;
    if (d.india != null && (d.better === 'low' ? v > d.india : v < d.india) && !html.some((h) => h.includes('class="india"'))) html.push(`<li class="india"><span class="r"></span><span class="n">India</span><span class="b"><i style="width:${Math.max(2, sc.t(d.india) * 100)}%;background:var(--gold2)"></i></span><span class="v">${esFmt(d, d.india)}</span></li>`);
    const s = m.states[idx.get(code)];
    html.push(`<li data-code="${code}" class="${code === esSelected ? 'on' : ''}"><span class="r">${rank}</span><span class="n" title="${esc(s?.name || code)}">${esc(s?.name || code)}</span><span class="b"><i style="width:${Math.max(2, sc.t(v) * 100)}%;background:#${esColor(d, v).getHexString()}"></i></span><span class="v">${esFmt(d, v)}</span></li>`);
  });
  $('#es-rank').innerHTML = html.join('');
}
// In this lens the state names carry their value and float above the pillars.
function esLabels(on) {
  const d = ES && esInd();
  for (const s of stateLabels) {
    const code = m.states[s.k].abbr, v = on && d ? d.values[code] : undefined;
    if (on && d) s.el.innerHTML = `${esc(s.name)}<small>${v == null ? 'n/a' : esFmt(d, v)}</small>`;
    else s.el.textContent = s.name;
    s.pos.y = on && esBars.visible && s.top ? s.top + 14 : s.base;
  }
  lastLabels = '';
}
function esStateHtml(k) {
  const s = m.states[k], code = s.abbr;
  let h = `<h2>${esc(s.name)}</h2><div class="sub">${s.ut ? 'Union territory' : 'State'} · ${fmtPop(s.pop)} people (${TX.popYear}) · ${fmt(s.cells)} hexes</div>`;
  h += `<p class="sub">Economic Survey 2025-26 figures. Rank is among the states and UTs the table covers; 1 is best. Click a row to map it.</p>`;
  const groups = [...new Set(ES.indicators.map((d) => d.group))];
  for (const g of groups) {
    h += `<h3>${esc(g)}</h3>`;
    for (const d of ES.indicators.filter((x) => x.group === g)) {
      const v = d.values[code], r = esRank(d, code);
      const col = v == null ? '#555' : `#${esColor(d, v).getHexString()}`;
      h += `<div class="esrow${d.id === esId ? ' on' : ''}" data-es="${d.id}" title="${esc(d.note || '')} ${esc(d.source)}"><span class="k">${esc(d.label)} <small>${esc(d.year)}</small></span><span class="v">${v == null ? '<span style="color:var(--muted)">—</span>' : esFmt(d, v)}</span><span class="rk" style="background:${col}">${r ? `${r[0]}/${r[1]}` : 'n/a'}</span></div>`;
    }
  }
  h += `<p class="src">Source: ${esc(ES.title)}, Statistical Appendix (${esc(ES.publisher)}). Hover a row for its table.</p>`;
  return h;
}

// ---------- minimap ----------
const mini = $('#minimap');
const mctx = mini.getContext('2d');
let miniBase;
let MW = 240, MH = 160;
const mx = (x) => ((x - m.meta.x0) / (m.meta.cols * m.hw)) * MW;
const my = (y) => ((m.meta.y1 - y) / (m.meta.rows * m.hh)) * MH;
function drawMinimapBase() {
  // Keep the map's shape, at most 240 × 180.
  const ratio = (m.meta.rows * m.hh) / (m.meta.cols * m.hw);
  MH = Math.min(180, Math.round(240 * ratio));
  MW = Math.round(MH / ratio);
  if (mini.height !== MH || mini.width !== MW) { mini.width = MW; mini.height = MH; mini.style.width = `${MW}px`; mini.style.height = `${MH}px`; }
  const img = mctx.createImageData(MW, MH);
  const c = new THREE.Color();
  for (let py = 0; py < MH; py++) for (let px = 0; px < MW; px++) {
    const x = m.meta.x0 + (px / MW) * m.meta.cols * m.hw, y = m.meta.y1 - (py / MH) * m.meta.rows * m.hh;
    const i = m.cellAt(x, y);
    if (i < 0) continue;
    if (lens === 'terrain' || lens === 'political') {
      if (lens === 'political' && m.owner[i] && !m.isWater(i)) c.set(STATE_COLORS[m.states[m.owner[i]].color % STATE_COLORS.length]);
      else terrainColor(m, i, c);
      if (!m.owner[i] && !m.isWater(i)) c.multiplyScalar(0.55);
    } else {
      const a = W.land.geometry.getAttribute('color');
      c.setRGB(...TERRAIN[m.terrain[i]].color);
      if (!m.isWater(i) && cellVert[i] >= 0) c.setRGB(a.array[cellVert[i] * 3], a.array[cellVert[i] * 3 + 1], a.array[cellVert[i] * 3 + 2]);
    }
    const o = (py * MW + px) * 4;
    img.data[o] = c.r * 255; img.data[o + 1] = c.g * 255; img.data[o + 2] = c.b * 255; img.data[o + 3] = 255;
  }
  miniBase = img;
}
let cellVert;
function indexCellVerts() {
  cellVert = new Int32Array(m.N).fill(-1);
  const a = W.land.geometry.getAttribute('cell');
  for (let k = 0; k < a.count; k++) if (cellVert[a.array[k]] < 0) cellVert[a.array[k]] = k;
}
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function drawMinimap() {
  mctx.putImageData(miniBase, 0, 0);
  const pts = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => {
    ray.setFromCamera(ndc.set(x, Math.min(y, 0.98)), camera);
    const hit = ray.ray.intersectPlane(plane, tmp);
    if (!hit) { ray.ray.at(20000, tmp); }
    return [mx(tmp.x), my(-tmp.z)];
  });
  mctx.strokeStyle = '#f6d98b';
  mctx.lineWidth = 1.5;
  mctx.beginPath();
  pts.forEach(([x, y], k) => (k ? mctx.lineTo(x, y) : mctx.moveTo(x, y)));
  mctx.closePath();
  mctx.stroke();
}

// ---------- UI wiring ----------
function setupUI() {
  indexCellVerts();
  const us = m.states.reduce((a, s) => a + (s.pop || 0), 0);
  const cnt = (t) => m.resources.filter((r) => RES[r.type].kind === t).length;
  $('#stats').innerHTML = `<span>👥 <b>${fmtPop(us)}</b></span><span>🏙️ <b>${m.cities.filter((c) => !c.foreign).length}</b> cities</span><span>🗺️ <b>${fmt(m.states.reduce((a, s) => a + (s.cells || 0), 0))}</b> hexes</span><span style="color:var(--food)">🌾 ${cnt('Bonus')}</span><span style="color:var(--coin)">💎 ${cnt('Luxury')}</span><span style="color:var(--prod)">⚔️ ${cnt('Strategic')}</span><span>⚡ ${m.improvements.length}</span><span>🏞️ ${m.wonders.length}</span>`;
  $('#about-lead').textContent = `Every hex of the ${REGIONS[REGION].name} map (${Math.round(m.hw)} km across, ${fmt(m.N)} of them) was computed from real datasets, downloaded and parsed into one map file. No hex was placed by hand.`;
  $('#about-borders').textContent = TX.borders || '';
  const sources = ES ? [...m.sources, ['State statistics (Survey lens)', `${ES.title}, Statistical Appendix, ${ES.publisher}`, `${ES.indicators.length} indicators`]] : m.sources;
  $('#sources').innerHTML = sources.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join('');

  document.querySelectorAll('#lenses button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#lenses button').forEach((x) => x.classList.toggle('on', x === b));
    lens = b.dataset.lens;
    $('#es').hidden = lens !== 'es';
    $('#toggles').hidden = lens === 'es';
    if (lens === 'es') {
      esApply();
      // From the overview, tilt the camera so the pillars read as 3D, and move India clear of the panel.
      if (camera.position.distanceTo(controls.target) > 2500 && innerWidth > 760) {
        const toT = new THREE.Vector3(-200, 0, 260);
        fly = { t: 0, fromT: controls.target.clone(), fromP: camera.position.clone(), toT, toP: toT.clone().add(new THREE.Vector3(0, 3300, 2700)) };
      }
    } else { esBars.visible = false; esLabels(false); }
    if (!$('#panel').hidden) select(-1);
    applyLens(m, W, lens);
    const data = lens !== 'terrain';
    for (const k of ['conifers', 'broad', 'farms', 'reeds', 'dunes', 'hills']) W[k].visible = !data;
    W.borders.visible = show.borders && lens !== 'political' ? true : lens === 'political';
    drawMinimapBase();
    drawMinimap();
    updateLegend();
  }));
  document.querySelectorAll('#toggles input').forEach((inp) => inp.addEventListener('change', () => {
    show[inp.dataset.t] = inp.checked;
    W.grid.visible = show.grid;
    W.borders.visible = show.borders;
    for (const k of ['resources', 'improvements']) W[k].visible = show.icons;
  }));
  updateLegend();
  if (ES) esSetup();

  // Search.
  const index = [
    ...m.cities.map((c) => ({ name: c.name, sub: `${c.foreign ? c.country || c.state : c.state} · ${fmtPop(c.pop)}`, cell: c.cell, score: c.pop })),
    ...m.states.map((s, k) => { if (!s.cells) return null; let best = -1; const cap = m.cities.find((c) => c.state === s.abbr && c.capital); best = cap ? cap.cell : m.cities.find((c) => c.state === s.abbr)?.cell ?? -1; return best >= 0 ? { name: s.name, sub: 'State', cell: best, score: 2e6, dist: 1400 } : null; }).filter(Boolean),
    ...m.wonders.map((w) => ({ name: w.name, sub: w.type === 'peak' ? `Peak · ${fmt(w.elevation)} m` : 'National park', cell: w.cell, score: 1e5 })),
  ];
  const q = $('#q'), list = $('#results');
  let hits = [], on = 0;
  const render = () => { list.innerHTML = hits.map((h, k) => `<li class="${k === on ? 'on' : ''}" data-k="${k}"><span>${esc(h.name)}</span><small>${esc(h.sub)}</small></li>`).join(''); };
  const go = (h) => { if (!h) return; q.value = ''; hits = []; render(); q.blur(); jump(h.cell, h.dist || 380); select(h.cell); };
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase();
    hits = s ? index.filter((h) => h.name.toLowerCase().includes(s)).sort((a, b) => (b.name.toLowerCase().startsWith(s) - a.name.toLowerCase().startsWith(s)) || b.score - a.score).slice(0, 8) : [];
    on = 0; render();
  });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { on = Math.min(hits.length - 1, on + 1); render(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { on = Math.max(0, on - 1); render(); e.preventDefault(); }
    if (e.key === 'Enter') go(hits[on]);
    if (e.key === 'Escape') { hits = []; render(); q.blur(); }
  });
  list.addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (li) go(hits[+li.dataset.k]); });

  $('#panel .close').addEventListener('click', () => select(-1));
  $('#about-btn').addEventListener('click', () => { $('#about').hidden = false; });
  $('#about .close').addEventListener('click', () => { $('#about').hidden = true; });
  $('#about').addEventListener('click', (e) => { if (e.target.id === 'about') $('#about').hidden = true; });

  // Hover and click on the map (a click is a press without much movement).
  const cv = renderer.domElement;
  let down = null;
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const i = down ? -1 : pick(e.clientX, e.clientY);
    placeRing(W.hover, i);
    tipFor(i, e.clientX, e.clientY);
  });
  cv.addEventListener('pointerleave', () => { placeRing(W.hover, -1); $('#tip').hidden = true; });
  cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; fly = null; });
  cv.addEventListener('pointerup', (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) select(pick(e.clientX, e.clientY));
    down = null;
  });
  cv.addEventListener('dblclick', (e) => { const i = pick(e.clientX, e.clientY); if (i >= 0) jump(i, Math.max(160, camera.position.distanceTo(controls.target) * 0.5)); });
  mini.addEventListener('click', (e) => {
    const r = mini.getBoundingClientRect();
    const x = m.meta.x0 + ((e.clientX - r.left) / r.width) * m.meta.cols * m.hw, y = m.meta.y1 - ((e.clientY - r.top) / r.height) * m.meta.rows * m.hh;
    const i = m.cellAt(x, y);
    if (i >= 0) jump(i, camera.position.distanceTo(controls.target));
  });
  addEventListener('keydown', (e) => {
    if (e.target === q) return;
    if (e.key === '/') { q.focus(); e.preventDefault(); }
    if (e.key === 'Escape') select(-1);
  });
}

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- loop ----------
let last = performance.now();
let lastLabels = '', miniTick = 0;
function tick() {
  window.__frames = (window.__frames || 0) + 1;
  const now = performance.now();
  const raw = (now - last) / 1000;
  const dt = Math.min(0.05, raw);
  last = now;
  if (fly) {
    fly.t = Math.min(1, fly.t + Math.min(0.25, raw) / 1.1);
    const e = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
    controls.target.lerpVectors(fly.fromT, fly.toT, e);
    camera.position.lerpVectors(fly.fromP, fly.toP, e);
    if (fly.t >= 1) fly = null;
  }
  controls.update();
  const dist = camera.position.distanceTo(controls.target);
  scene.fog.near = dist * 1.1;
  scene.fog.far = dist * 3.2 + 800;
  W.waterMat.uniforms.uTime.value += dt;
  const iconsOn = show.icons && dist < 2600 && lens !== 'es';
  W.resources.visible = W.improvements.visible = iconsOn;
  W.wonders.visible = dist < 4200;
  for (const k of ['conifers', 'broad', 'reeds', 'farms']) if (lens === 'terrain') W[k].visible = dist < 3800;
  W.grid.visible = show.grid && dist < 1500;
  const t0 = performance.now();
  renderer.render(scene, camera);
  window.__render = performance.now() - t0;
  const key = `${camera.position.toArray().map((v) => v.toFixed(1))}|${show.yields}|${innerWidth}`;
  if (key !== lastLabels) { lastLabels = key; const t1 = performance.now(); updateLabels(dist); window.__labels = performance.now() - t1; if (++miniTick % 2 === 0 || !fly) drawMinimap(); }
}

start().catch((e) => { console.error(e); $('#load-msg').textContent = `Could not load the map: ${e.message}`; });

// Homeward: a neighbour-to-neighbour siren for missing people. See README for how the mesh works.
import { createMap } from './map.js';
import { createNet } from './net.js';
import { createStore, ALERT_LIFE } from './store.js';
import { identity, sign, rid } from './crypto.js';
import { dist, bearing, offset, fmtDist, ago, compassPoint, geohash } from './geo.js';
import { KINDS, kindOf, esc, safePhoto, shrinkPhoto, emergencyNumber, ICON, clip, NS } from './util.js';
import { playSiren, stopSiren, unlockAudio, chime } from './siren.js';
import { drillAlerts, drillWalkers, walkerPos, portrait } from './drill.js';

const $ = (sel, root = document) => root.querySelector(sel);
const COLORS = ['#14b8a6', '#f97316', '#8b5cf6', '#ec4899', '#2563eb', '#16a34a', '#eab308', '#ef4444'];
const store = createStore();

// ---- local settings ---------------------------------------------------------------------------------------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const profile = Object.assign({ name: '', color: COLORS[0], searches: 0, sightings: 0, sound: true, sos: emergencyNumber() }, load(NS + 'profile', {}));
const dismissed = new Set(load(NS + 'dismissed', []));
const params = new URLSearchParams(location.search);
const atParam = params.get('at')?.split(',').map(Number);

const app = {
  me: null,
  pos: atParam?.length === 2 && atParam.every(Number.isFinite) ? { lat: atParam[0], lng: atParam[1] } : load(NS + 'lastpos', null),
  posSource: 'none',
  heading: 0,
  helping: null,
  selected: null,
  peers: new Map(),
  drill: null,
  tab: 'info',
  filter: 'all',
  net: { links: 0, relays: 'starting' },
};
const DEFAULT_POS = { lat: 51.50795, lng: -0.12805 };

// ---- page skeleton -----------------------------------------------------------------------------------------
document.getElementById('app').innerHTML = `
<header class="hud-top">
  <button type="button" class="me-chip" id="me-chip" aria-label="Your profile and settings"><span class="ava" id="me-ava"></span><span class="me-txt"><b id="me-name">You</b><small id="me-lv">Neighbour</small></span></button>
  <div class="top-right">
    <button type="button" class="mesh-pill" id="mesh" aria-label="Who is connected"><i class="dot"></i><span id="mesh-txt">Connecting…</span></button>
    <button type="button" class="round sm" id="compass" aria-label="Point north">${ICON.compass}</button>
  </div>
</header>
<button type="button" class="banner" id="banner" hidden></button>
<div class="helping" id="helping" hidden></div>
<button type="button" class="round locate" id="locate" aria-label="Back to my position" hidden>${ICON.locate}</button>
<nav class="hud-bottom" aria-label="Main">
  <button type="button" class="round side" id="nearby" aria-label="Alerts near you">${ICON.list}<span class="badge" id="nearby-badge" hidden></span></button>
  <button type="button" class="siren-btn" id="siren-btn" aria-label="Sound a missing-person siren"><span class="siren-core">${ICON.siren}</span><span class="siren-label">SOS</span></button>
  <button type="button" class="round side" id="menu" aria-label="Menu">${ICON.menu}</button>
</nav>
<div class="crosshair" id="crosshair" hidden><div class="cross-pin">${ICON.pin}</div><div class="cross-bar"><p id="cross-label">Move the map to the spot</p><div class="row"><button type="button" class="btn ghost" id="cross-cancel">Cancel</button><button type="button" class="btn" id="cross-ok">Set here</button></div></div></div>
<div class="sheet-wrap" id="sheet-wrap" hidden><div class="scrim" id="scrim"></div><section class="sheet" id="sheet" role="dialog" aria-modal="true"></section></div>
<div class="takeover" id="takeover" hidden role="alertdialog" aria-live="assertive"></div>
<div class="toasts" id="toasts" aria-live="polite"></div>`;

// ---- map ---------------------------------------------------------------------------------------------------
let map = null;
function startMap() {
  map = createMap(document.getElementById('map'), { center: app.pos || DEFAULT_POS, onReady: () => { refresh(); } });
  map.setMyColor(profile.color);
  map.onFollowChange = (f) => { $('#locate').hidden = f; };
  map.map.on('rotate', () => { $('#compass svg').style.transform = `rotate(${-map.map.getBearing()}deg)`; });
  map.map.on('click', (e) => {
    if (!crossMode) onMapClick(e);
  });
  map.map.on('contextmenu', (e) => {
    if (app.posSource === 'gps') return;
    setMyPos({ lat: e.lngLat.lat, lng: e.lngLat.lng }, 'manual');
    toast('Your position is set by hand. Long-press again to move.');
  });
}

function onMapClick(e) {
  const a = app.selected && store.alerts.get(app.selected);
  if (!a) return;
  const f = map.map.queryRenderedFeatures(e.point, { layers: ['grid-fill'] })[0];
  if (f) cellMenu(a, f.properties.cell);
}

// ---- position ----------------------------------------------------------------------------------------------
let lastAreaAt = null;
function setMyPos(p, source, heading) {
  const prev = app.pos;
  app.pos = { lat: p.lat, lng: p.lng };
  app.posSource = source;
  if (heading != null && Number.isFinite(heading)) app.heading = heading;
  else if (prev && dist(prev, p) > 3) app.heading = bearing(prev, p);
  keep(NS + 'lastpos', { lat: +p.lat.toFixed(3), lng: +p.lng.toFixed(3) });
  map?.setMe(app.pos, app.heading);
  if (!lastAreaAt || dist(lastAreaAt, app.pos) > 2000) { lastAreaAt = { ...app.pos }; net.setArea(app.pos, 12000); }
  refresh();
}

function startGps() {
  if (!navigator.geolocation) { noGps(); return; }
  navigator.geolocation.watchPosition(
    (g) => setMyPos({ lat: g.coords.latitude, lng: g.coords.longitude }, 'gps', g.coords.heading),
    () => noGps(),
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
  );
}
function noGps() {
  if (app.posSource === 'gps') return;
  if (!app.pos) app.pos = { ...DEFAULT_POS };
  setMyPos(app.pos, 'manual');
  toast('Location is off. Long-press (or right-click) the map to set where you are.', 7000);
}

// ---- the mesh ----------------------------------------------------------------------------------------------
const net = createNet({ onEnvelope, getSync: () => store.syncRecords().map(([t, d]) => net.envelope(t, d)) });
net.onStatus((s) => { app.net = s; renderMesh(); });

async function onEnvelope(env, via) {
  const d = env.d;
  switch (env.t) {
    case 'hello': if (via === 'tab') net.syncTabs(); return false;
    case 'pos': return onPos(d);
    case 'alert': { const r = await store.putAlert(d); if (r) onAlertChange(r); return !!r; }
    case 'sighting': { const v = await store.putSighting(d); if (v) onSighting(v); return !!v; }
    case 'claim': { const v = await store.putClaim(d); if (v) refresh(); return !!v; }
    case 'chat': { const v = await store.putChat(d); if (v) onChat(v); return !!v; }
    case 'flag': { const v = await store.putFlag(d); if (v) refresh(); return !!v; }
    default: return false;
  }
}

function onPos(d) {
  if (!d || typeof d.by !== 'string' || d.by === app.me?.id || !Number.isFinite(d.lat) || !Number.isFinite(d.lng)) return false;
  app.peers.set(d.by, { id: d.by, name: clip(d.name, 24) || 'Neighbour', color: COLORS.includes(d.color) ? d.color : '#f97316', pos: { lat: d.lat, lng: d.lng }, helping: typeof d.helping === 'string' ? d.helping : null, at: Date.now() });
  renderMesh();
  renderPeers();
  return false;
}

function sendPos() {
  if (!app.me || !app.pos) return;
  // While helping, share your real position so searchers can spread out; otherwise only a rough one (~500 m).
  const precise = !!app.helping && !store.alerts.get(app.helping)?.drill;
  const p = precise ? app.pos : { lat: Math.round(app.pos.lat * 200) / 200, lng: Math.round(app.pos.lng * 200) / 200 };
  net.publish('pos', { by: app.me.id, name: profile.name, color: profile.color, lat: p.lat, lng: p.lng, helping: precise ? app.helping : null, at: Date.now() });
}

// ---- reacting to records -----------------------------------------------------------------------------------
function onAlertChange({ change, alert: a, old }) {
  refresh();
  if (a.by === app.me?.id) return;
  if (change === 'new' && a.status === 'active') {
    const d = app.pos ? dist(app.pos, a.lastSeen) : Infinity;
    if (d <= a.radius && !dismissed.has(a.id) && store.flagCount(a.id) < 3) sirenFor(a);
    else if (d < a.radius + 25000) toast(`${kindOf(a.kind).title} ${fmtDist(d)} away: ${a.name}`);
  }
  if (change === 'found' && old) {
    chime(true);
    celebrate(a);
    if (app.helping === a.id) stopHelping(true);
  }
}

function onSighting(v) {
  refresh();
  const a = store.alerts.get(v.alertId);
  if (!a || v.by === app.me?.id) return;
  if (a.by === app.me?.id || app.helping === a.id || app.selected === a.id) {
    chime();
    toast(`👀 ${v.sure === 'sure' ? 'Sighting' : 'Possible sighting'} of ${a.name}, ${fmtDist(dist(a.lastSeen, v))} from last seen`, 6000, () => openDetail(a.id, 'sightings'));
    notify(`New sighting: ${a.name}`, v.note || 'Open Homeward to see where.');
  }
}

function onChat(v) {
  const a = store.alerts.get(v.alertId);
  if (app.selected === v.alertId && app.tab === 'chat') renderDetail();
  else if (a && v.by !== app.me?.id && (a.by === app.me?.id || app.helping === a.id)) toast(`💬 ${v.byName}: ${v.text}`, 5000, () => openDetail(a.id, 'chat'));
  refresh();
}

function notify(title, body) {
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { body, icon: './icon-192.png', badge: './icon-192.png', tag: title, renotify: true, vibrate: [600, 200, 600] })).catch(() => {});
}

// ---- derived data ------------------------------------------------------------------------------------------
const activeAlerts = () => [...store.alerts.values()].filter((a) => store.live(a));
const distTo = (a) => (app.pos ? dist(app.pos, a.lastSeen) : 0);
function helpersOf(id) {
  const now = Date.now();
  const list = [...app.peers.values()].filter((p) => p.helping === id && now - p.at < 60e3);
  if (app.helping === id) list.push({ id: app.me.id, name: profile.name, me: true });
  return list;
}
const sightingsOf = (id) => [...(store.sightings.get(id)?.values() || [])].sort((x, y) => y.seenAt - x.seenAt);

function cellSize(a) { return Math.min(500, Math.max(120, a.radius / 7)); }
function gridFor(a) {
  const size = cellSize(a);
  const n = Math.min(12, Math.ceil(a.radius / size));
  const claims = store.claims.get(a.id) || new Map();
  const features = [];
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const cx = (i + 0.5) * size, cy = (j + 0.5) * size;
    if (Math.hypot(cx, cy) > a.radius) continue;
    const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1], [i, j]].map(([x, y]) => { const q = offset(a.lastSeen, x * size, y * size); return [q.lng, q.lat]; });
    const c = claims.get(`${i},${j}`);
    features.push({ type: 'Feature', properties: { cell: `${i},${j}`, state: c?.state && c.state !== 'open' ? c.state : 'open', by: c?.byName || '' }, geometry: { type: 'Polygon', coordinates: [corners] } });
  }
  return { type: 'FeatureCollection', features };
}
function gridStats(a) {
  const g = gridFor(a).features;
  return { total: g.length, cleared: g.filter((f) => f.properties.state === 'cleared').length, searching: g.filter((f) => f.properties.state === 'searching').length };
}

// ---- rendering ---------------------------------------------------------------------------------------------
function refresh() {
  store.prune();
  renderMe();
  renderBeacons();
  renderPeers();
  renderBanner();
  renderHelping();
  renderSelection();
  if (!$('#sheet-wrap').hidden && sheetRender) sheetRender();
}

function renderMe() {
  $('#me-name').textContent = profile.name || 'You';
  const lv = 1 + Math.floor((profile.searches * 2 + profile.sightings * 3) / 4);
  $('#me-lv').textContent = `Lv ${lv} · ${app.posSource === 'gps' ? 'GPS on' : app.posSource === 'manual' ? 'set by hand' : 'locating…'}`;
  $('#me-ava').style.background = profile.color;
  $('#me-ava').textContent = (profile.name || '?').slice(0, 1).toUpperCase();
}

function renderMesh() {
  const now = Date.now();
  for (const [id, p] of app.peers) if (now - p.at > 45e3) app.peers.delete(id);
  const n = app.peers.size;
  const pill = $('#mesh');
  pill.dataset.state = n > 0 ? 'on' : app.net.relays === 'offline' ? 'off' : 'wait';
  $('#mesh-txt').textContent = n > 0 ? `${n} neighbour${n === 1 ? '' : 's'} on` : app.net.relays === 'offline' ? 'Offline' : 'Mesh ready';
}

const tokens = new Map();
function tokenEl(a) {
  let el = tokens.get(a.id);
  if (!el) {
    el = document.createElement('button');
    el.type = 'button';
    el.className = 'token';
    el.addEventListener('click', (e) => { e.stopPropagation(); openDetail(a.id); });
    tokens.set(a.id, el);
  }
  const k = kindOf(a.kind);
  const photo = safePhoto(a.photo);
  const found = a.status !== 'active';
  el.style.setProperty('--k', found ? '#22c55e' : k.color);
  el.classList.toggle('found', found);
  el.classList.toggle('sel', app.selected === a.id);
  el.innerHTML = `<span class="tk-ph">${photo ? `<img src="${photo}" alt="" />` : `<i>${k.emoji}</i>`}</span>${a.drill ? '<span class="tk-drill">DRILL</span>' : ''}<span class="tk-lb">${found ? '✓ Found' : `${esc(a.name.replace(' (practice)', ''))}${a.age ? `, ${esc(a.age)}` : ''}`}<small>${app.pos ? fmtDist(distTo(a)) : ''}</small></span>`;
  el.setAttribute('aria-label', `${k.title}: ${a.name}`);
  return el;
}

function renderBeacons() {
  if (!map) return;
  const list = activeAlerts().filter((a) => store.flagCount(a.id) < 3 || a.by === app.me?.id);
  map.setBeacons(list.map((a) => ({ id: a.id, pos: a.lastSeen, color: a.status === 'active' ? kindOf(a.kind).color : '#22c55e', found: a.status !== 'active', el: tokenEl(a) })));
  for (const id of tokens.keys()) if (!store.alerts.has(id)) tokens.delete(id);
}

let drillT0 = 0;
function renderPeers() {
  if (!map) return;
  const list = [...app.peers.values()].filter((p) => p.helping && store.alerts.has(p.helping)).map((p) => ({ ...p }));
  if (app.drill) {
    const t = (performance.now() - drillT0) / 1000;
    for (const w of app.drill.walkers) list.push({ id: w.id, name: w.name, color: w.color, helping: w.helping, pos: walkerPos(w, t) });
  }
  map.setPeers(list);
}

function renderBanner() {
  const near = activeAlerts().filter((a) => a.status === 'active' && a.by !== app.me?.id && distTo(a) <= a.radius && store.flagCount(a.id) < 3);
  const b = $('#banner');
  const badge = $('#nearby-badge');
  badge.hidden = !near.length;
  badge.textContent = near.length;
  if (!near.length || app.helping) { b.hidden = true; return; }
  b.hidden = false;
  const first = near.sort((x, y) => distTo(x) - distTo(y))[0];
  b.style.setProperty('--k', kindOf(first.kind).color);
  b.innerHTML = `<span class="pulse"></span><b>${near.length === 1 ? `${esc(kindOf(first.kind).title)} near you` : `${near.length} people missing near you`}</b><span>${near.length === 1 ? `${esc(first.name)} · ${fmtDist(distTo(first))}` : 'See who'}</span>`;
  b.onclick = () => (near.length === 1 ? openDetail(first.id) : openNearby());
}

function renderHelping() {
  const h = $('#helping');
  const a = app.helping && store.alerts.get(app.helping);
  if (!a) { h.hidden = true; return; }
  const s = gridStats(a);
  const helpers = helpersOf(a.id).length + (a.drill && app.drill ? app.drill.walkers.length : 0);
  h.hidden = false;
  h.style.setProperty('--k', kindOf(a.kind).color);
  h.innerHTML = `<button type="button" class="hp-main"><span class="hp-ph">${safePhoto(a.photo) ? `<img src="${safePhoto(a.photo)}" alt="" />` : kindOf(a.kind).emoji}</span><span><b>Searching for ${esc(a.name)}</b><small>${helpers} searching · ${s.cleared}/${s.total} blocks cleared · ${fmtDist(distTo(a))} ${compassPoint(bearing(app.pos, a.lastSeen))}</small></span></button><button type="button" class="hp-see" aria-label="I see them">${ICON.eye}</button>`;
  $('.hp-main', h).onclick = () => openDetail(a.id, 'search');
  $('.hp-see', h).onclick = () => openSighting(a);
}

function renderSelection() {
  if (!map) return;
  const a = (app.selected && store.alerts.get(app.selected)) || (app.helping && store.alerts.get(app.helping));
  if (!a) { map.setArea(null); map.setGrid(null); map.setTrail(null); renderSightMarkers(null); return; }
  map.setArea(a.lastSeen, a.radius, a.status === 'active' ? kindOf(a.kind).color : '#22c55e');
  map.setGrid(a.status === 'active' ? gridFor(a) : null);
  const sight = sightingsOf(a.id).slice().reverse();
  map.setTrail([a.lastSeen, ...sight.map((v) => ({ lat: v.lat, lng: v.lng }))]);
  renderSightMarkers(a);
}

const sightMarkers = new Map();
function renderSightMarkers(a) {
  const want = new Set();
  if (a) for (const v of sightingsOf(a.id)) {
    want.add(v.id);
    if (sightMarkers.has(v.id)) continue;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `sight ${v.sure}`;
    el.innerHTML = `${ICON.eye}<span>${esc(ago(v.seenAt))}</span>`;
    el.setAttribute('aria-label', `Sighting ${ago(v.seenAt)}`);
    el.onclick = (e) => { e.stopPropagation(); openDetail(a.id, 'sightings'); };
    sightMarkers.set(v.id, map.marker(el, v));
  }
  for (const [id, m] of sightMarkers) if (!want.has(id)) { m.remove(); sightMarkers.delete(id); }
}

// ---- toasts ------------------------------------------------------------------------------------------------
function toast(text, ms = 4200, onClick) {
  const t = document.createElement(onClick ? 'button' : 'div');
  t.className = 'toast';
  t.textContent = text;
  if (onClick) { t.type = 'button'; t.onclick = () => { t.remove(); onClick(); }; }
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

// ---- sheets ------------------------------------------------------------------------------------------------
let sheetRender = null;
let sheetClose = null;
function openSheet(render, { cls = '', onClose } = {}) {
  closeSheet(true);
  const wrap = $('#sheet-wrap');
  const sheet = $('#sheet');
  sheet.className = `sheet ${cls}`;
  wrap.hidden = false;
  sheetRender = () => { const y = sheet.querySelector('.sheet-body')?.scrollTop || 0; render(sheet); const b = sheet.querySelector('.sheet-body'); if (b) b.scrollTop = y; };
  sheetClose = onClose || null;
  render(sheet);
  requestAnimationFrame(() => wrap.classList.add('open'));
  setTimeout(() => sheet.querySelector('[data-autofocus]')?.focus(), 250);
}
function closeSheet(quiet) {
  const wrap = $('#sheet-wrap');
  if (wrap.hidden) return;
  const fn = sheetClose;
  sheetRender = null;
  sheetClose = null;
  wrap.classList.remove('open');
  wrap.hidden = true;
  if (!quiet) fn?.();
}
$('#scrim').onclick = () => closeSheet();
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#takeover').hidden) closeTakeover(); else closeSheet(); } });
const head = (title, sub = '', back = false) => `<header class="sh-head">${back ? `<button type="button" class="round xs" data-act="back" aria-label="Back">${ICON.back}</button>` : '<span class="grab"></span>'}<div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="round xs" data-act="close" aria-label="Close">${ICON.close}</button></header>`;
function wire(root, handlers) {
  root.querySelectorAll('[data-act]').forEach((el) => {
    const h = el.dataset.act === 'close' ? () => closeSheet() : handlers[el.dataset.act];
    if (h) el.onclick = (e) => h(e, el);
  });
}

// ---- nearby directory --------------------------------------------------------------------------------------
function openNearby() {
  app.selected = null;
  openSheet((root) => {
    const all = activeAlerts().sort((x, y) => (x.status === 'active') - (y.status === 'active') || distTo(x) - distTo(y)).reverse().sort((x, y) => (y.status === 'active') - (x.status === 'active') || distTo(x) - distTo(y));
    const list = all.filter((a) => app.filter === 'all' || a.kind === app.filter);
    const helpersNear = [...app.peers.values()].length;
    root.innerHTML = `${head('Nearby', `${all.filter((a) => a.status === 'active').length} active · ${helpersNear} neighbour${helpersNear === 1 ? '' : 's'} on the mesh`)}
      <div class="chips" role="tablist">${[['all', 'All', '✦'], ...Object.entries(KINDS).map(([k, v]) => [k, v.label, v.emoji])].map(([k, l, e]) => `<button type="button" role="tab" class="chip ${app.filter === k ? 'on' : ''}" data-act="filter" data-k="${k}" aria-selected="${app.filter === k}">${e} ${l}</button>`).join('')}</div>
      <div class="sheet-body">${list.length ? `<ul class="cards">${list.map((a) => {
        const k = kindOf(a.kind);
        const d = distTo(a);
        const inside = d <= a.radius;
        const sights = store.sightings.get(a.id)?.size || 0;
        const flagged = store.flagCount(a.id) >= 3;
        return `<li><button type="button" class="card-row ${a.status !== 'active' ? 'is-found' : ''} ${flagged ? 'is-flagged' : ''}" data-act="open" data-id="${esc(a.id)}" style="--k:${a.status === 'active' ? k.color : '#22c55e'}">
          <span class="cr-ph">${safePhoto(a.photo) ? `<img src="${safePhoto(a.photo)}" alt="" />` : `<i>${k.emoji}</i>`}</span>
          <span class="cr-txt"><span class="cr-kind">${a.status === 'active' ? esc(k.title) : '✓ Found safe'}${a.drill ? ' · DRILL' : ''}</span><b>${esc(a.name)}${a.age ? `, ${esc(a.age)}` : ''}</b><small>Last seen ${esc(ago(a.lastSeen.at))}${a.place ? ` · ${esc(a.place)}` : ''}</small>
          <span class="cr-stats"><span>👥 ${helpersOf(a.id).length + (a.drill && app.drill ? app.drill.walkers.length : 0)}</span><span>👀 ${sights}</span>${flagged ? '<span class="warn">Reported as doubtful</span>' : ''}</span></span>
          <span class="cr-dist ${inside ? 'in' : ''}"><span class="arrow" style="transform:rotate(${app.pos ? bearing(app.pos, a.lastSeen) - (map?.map.getBearing() || 0) : 0}deg)">${ICON.arrow}</span>${fmtDist(d)}</span></button></li>`;
      }).join('')}</ul>` : `<div class="empty"><div class="empty-art">🏡</div><h3>All quiet nearby</h3><p>When a neighbour sounds a siren within reach of you, it shows up here and your phone wails. Keep Homeward open (or installed) to hear it.</p><button type="button" class="btn ghost" data-act="drill">Try a practice drill</button></div>`}</div>`;
    wire(root, {
      filter: (_, el) => { app.filter = el.dataset.k; sheetRender(); },
      open: (_, el) => openDetail(el.dataset.id),
      drill: () => { closeSheet(); startDrill(); },
    });
  }, { cls: 'tall' });
}

// ---- alert detail ------------------------------------------------------------------------------------------
function openDetail(id, tab = 'info') {
  const a = store.alerts.get(id);
  if (!a) return;
  app.selected = id;
  app.tab = tab;
  map.flyTo(a.lastSeen, a.radius > 2000 ? 14.6 : 15.6);
  refresh();
  openSheet(renderDetailInto, { cls: 'detail', onClose: () => { app.selected = null; refresh(); } });
}
function renderDetail() { if (sheetRender && app.selected) sheetRender(); }

function renderDetailInto(root) {
  const a = store.alerts.get(app.selected);
  if (!a) { closeSheet(); return; }
  const k = kindOf(a.kind);
  const mine = a.by === app.me?.id;
  const active = a.status === 'active';
  const d = distTo(a);
  const sights = sightingsOf(a.id);
  const chats = [...(store.chats.get(a.id)?.values() || [])].sort((x, y) => x.at - y.at);
  const helpers = helpersOf(a.id);
  const drillHelpers = a.drill && app.drill ? app.drill.walkers.length : 0;
  const s = gridStats(a);
  const flagged = store.flagCount(a.id);
  const photo = safePhoto(a.photo);
  const tabs = [['info', 'Details'], ['sightings', `Sightings ${sights.length || ''}`], ['search', 'Search grid'], ['chat', `Chat ${chats.length || ''}`]];
  root.innerHTML = `
    <div class="hero" style="--k:${active ? k.color : '#22c55e'}">
      <button type="button" class="round xs hero-x" data-act="close" aria-label="Close">${ICON.close}</button>
      <div class="hero-ph">${photo ? `<img src="${photo}" alt="Photo of ${esc(a.name)}" />` : `<i>${k.emoji}</i>`}</div>
      <div class="hero-txt"><span class="kind-tag">${active ? esc(k.title) : a.status === 'found' ? '✓ Found safe' : 'Alert withdrawn'}${a.drill ? ' · DRILL' : ''}</span><h2>${esc(a.name)}${a.age ? `, ${esc(a.age)}` : ''}</h2><p>Last seen ${esc(ago(a.lastSeen.at))}${a.place ? ` · ${esc(a.place)}` : ''}</p></div>
    </div>
    <div class="stats"><div><b>${fmtDist(d)}</b><small>${app.pos ? compassPoint(bearing(app.pos, a.lastSeen)) : ''} of you</small></div><div><b>${helpers.length + drillHelpers}</b><small>searching</small></div><div><b>${sights.length}</b><small>sightings</small></div><div><b>${s.cleared}/${s.total}</b><small>blocks clear</small></div></div>
    ${flagged >= 3 && !mine ? '<p class="warn-box">Several neighbours reported this alert as doubtful. Check with the police before acting on it.</p>' : ''}
    ${active ? `<div class="actions">${mine ? `
        <button type="button" class="btn good" data-act="found">${ICON.check} Found safe</button>
        <button type="button" class="btn ghost" data-act="renew">Still missing</button>
        <button type="button" class="btn ghost" data-act="cancel">Withdraw</button>` : `
        <button type="button" class="btn ${app.helping === a.id ? 'ghost' : ''}" data-act="help">${ICON.search} ${app.helping === a.id ? 'Stop searching' : 'I’ll search'}</button>
        <button type="button" class="btn alt" data-act="sight">${ICON.eye} I see them</button>`}
      </div>` : ''}
    <div class="tabs" role="tablist">${tabs.map(([t, l]) => `<button type="button" role="tab" class="tab ${app.tab === t ? 'on' : ''}" data-act="tab" data-t="${t}" aria-selected="${app.tab === t}">${l}</button>`).join('')}</div>
    <div class="sheet-body">${detailTab(a, { sights, chats, s, mine, active })}</div>`;
  wire(root, {
    tab: (_, el) => { app.tab = el.dataset.t; sheetRender(); },
    help: () => (app.helping === a.id ? stopHelping() : startHelping(a)),
    sight: () => openSighting(a),
    found: () => ownerUpdate(a, 'found'),
    cancel: () => { if (confirm('Withdraw this alert for everyone?')) ownerUpdate(a, 'cancelled'); },
    renew: () => ownerUpdate(a, 'active'),
    share: () => shareAlert(a),
    flag: () => flagAlert(a),
    call: () => { location.href = `tel:${profile.sos}`; },
    send: () => sendChat(a, root),
    cell: (_, el) => cellMenu(a, el.dataset.cell),
    gosight: (_, el) => { const v = sightingsOf(a.id).find((x) => x.id === el.dataset.id); if (v) map.flyTo(v, 17); },
    drillend: () => { endDrill(); closeSheet(); },
  });
  const input = $('#chat-in', root);
  if (input) { input.onkeydown = (e) => { if (e.key === 'Enter') sendChat(a, root); }; const body = $('.sheet-body', root); body.scrollTop = body.scrollHeight; }
}

function detailTab(a, { sights, chats, s, mine, active }) {
  const row = (label, v) => (v ? `<div class="kv"><dt>${label}</dt><dd>${esc(v)}</dd></div>` : '');
  if (app.tab === 'info') return `
    <dl class="kvs">${row('Height', a.height)}${row('Wearing', a.clothing)}${row('Looks like', a.features)}${row('Needs', a.needs)}${row('Police reference', a.police)}${row('Raised by', a.reporter)}${row('Search area', `${fmtDist(a.radius)} around the last place seen`)}</dl>
    <div class="advice"><b>If you find ${esc(a.name)}</b><p>Stay with them, keep calm and speak gently. Call ${esc(profile.sos)} and tap “I see them” so the family and searchers know.</p>
    <div class="row"><button type="button" class="btn danger" data-act="call">${ICON.phone} Call ${esc(profile.sos)}</button><button type="button" class="btn ghost" data-act="share">${ICON.share} Share</button></div></div>
    ${!mine ? '<button type="button" class="link-btn" data-act="flag">Report this alert as fake or unsafe</button>' : ''}
    ${a.drill ? '<button type="button" class="btn ghost wide" data-act="drillend">End the practice drill</button>' : ''}`;
  if (app.tab === 'sightings') return sights.length ? `<ul class="sights">${sights.map((v) => `<li><button type="button" class="sight-row" data-act="gosight" data-id="${esc(v.id)}">
      ${safePhoto(v.photo) ? `<img src="${safePhoto(v.photo)}" alt="" />` : `<span class="sr-ic ${v.sure}">${ICON.eye}</span>`}
      <span><b>${v.sure === 'sure' ? 'Seen' : 'Maybe seen'} ${esc(ago(v.seenAt))}</b><small>${fmtDist(dist(a.lastSeen, v))} from last seen${v.heading ? ` · heading ${esc(v.heading)}` : ''} · by ${esc(v.byName || 'a neighbour')}</small>${v.note ? `<span class="note">“${esc(v.note)}”</span>` : ''}</span></button></li>`).join('')}</ul>`
    : `<div class="empty small"><p>No sightings yet. If you see ${esc(a.name)}, tap “I see them”: your position and the time go to everyone searching.</p></div>`;
  if (app.tab === 'search') {
    const claims = [...(store.claims.get(a.id)?.values() || [])].filter((c) => c.state !== 'open').sort((x, y) => y.at - x.at).slice(0, 8);
    return `<div class="grid-help"><div class="meter"><span style="width:${s.total ? (s.cleared / s.total) * 100 : 0}%"></span><span class="m2" style="width:${s.total ? (s.searching / s.total) * 100 : 0}%"></span></div>
      <p><b>${s.cleared}</b> of ${s.total} blocks cleared, <b>${s.searching}</b> being searched now. ${active ? 'Tap a block on the map to take it, then mark it clear when you have looked everywhere in it: gardens, sheds, bus stops, under bushes.' : ''}</p>
      <ul class="legend"><li><i class="l-open"></i>Not searched</li><li><i class="l-search"></i>Being searched</li><li><i class="l-clear"></i>Cleared</li></ul>
      ${claims.length ? `<h4>Latest</h4><ul class="log">${claims.map((c) => `<li>${c.state === 'cleared' ? '✅' : '🔦'} <b>${esc(c.byName || 'Someone')}</b> ${c.state === 'cleared' ? 'cleared' : 'is searching'} block ${esc(c.cell)} · ${esc(ago(c.at))}</li>`).join('')}</ul>` : ''}</div>`;
  }
  return `<ul class="chat">${chats.map((m) => `<li class="${m.by === app.me?.id ? 'mine' : ''} ${m.by === a.by ? 'owner' : ''}"><b>${esc(m.byName || 'Neighbour')}${m.by === a.by ? ' · family' : ''}</b><p>${esc(m.text)}</p><small>${esc(ago(m.at))}</small></li>`).join('') || '<li class="sys">Messages here go to everyone with this alert. Keep it to the search: no rumours, no personal details.</li>'}</ul>
    ${active ? `<div class="chat-in"><input id="chat-in" maxlength="400" placeholder="Message the searchers…" autocomplete="off" /><button type="button" class="round xs" data-act="send" aria-label="Send">➤</button></div>` : ''}`;
}

// ---- actions -----------------------------------------------------------------------------------------------
async function publishRecord(t, rec, { drill = false } = {}) {
  const signed = drill ? { ...rec, by: rec.by || app.me.id } : await sign(rec);
  const put = { alert: store.putAlert, sighting: store.putSighting, claim: store.putClaim, chat: store.putChat, flag: store.putFlag }[t];
  const r = await put(signed, { trusted: true });
  if (!drill) net.publish(t, signed);
  return r;
}

async function ownerUpdate(a, status) {
  const now = Date.now();
  const next = { ...a, status, updatedAt: now };
  delete next.sig;
  delete next.key;
  if (status === 'active') next.lastRenewed = now;
  const r = await publishRecord('alert', next, { drill: a.drill });
  if (status === 'found') { chime(true); celebrate(a); if (app.helping === a.id) stopHelping(true); }
  if (status === 'cancelled' && app.helping === a.id) stopHelping(true);
  if (status === 'active') toast('Alert renewed for another 72 hours and sent out again.');
  if (status === 'cancelled') { toast('Alert withdrawn.'); closeSheet(); }
  if (r) refresh();
}

function startHelping(a) {
  app.helping = a.id;
  profile.searches += 1;
  keep(NS + 'profile', profile);
  sendPos();
  try { navigator.wakeLock?.request('screen').then((l) => { app.wake = l; }).catch(() => {}); } catch {}
  toast(`You’re searching for ${a.name}. Take a block on the grid so nobody doubles up.`, 5000);
  app.tab = 'search';
  refresh();
}
function stopHelping(silent) {
  app.helping = null;
  try { app.wake?.release(); } catch {}
  sendPos();
  if (!silent) toast('Thanks for searching. You can rejoin any time.');
  refresh();
}

function cellMenu(a, cell) {
  if (a.status !== 'active') return;
  const c = store.claims.get(a.id)?.get(cell);
  const state = c?.state || 'open';
  const set = async (st) => {
    await publishRecord('claim', { id: `${a.id}:${cell}`, alertId: a.id, cell, state: st, byName: profile.name, at: Date.now(), ...(a.drill ? { by: app.me.id } : {}) }, { drill: a.drill });
    if (st === 'searching' && app.helping !== a.id && a.by !== app.me.id) startHelping(a);
    if (st === 'cleared') toast(`Block ${cell} marked clear. Thank you.`);
    refresh();
  };
  openSheet((root) => {
    root.innerHTML = `${head(`Block ${esc(cell)}`, state === 'open' ? 'Nobody has searched here yet' : `${state === 'cleared' ? 'Cleared' : 'Being searched'} by ${esc(c.byName || 'a neighbour')} · ${esc(ago(c.at))}`, true)}
      <div class="sheet-body pad"><p class="muted">About ${Math.round(cellSize(a))} × ${Math.round(cellSize(a))} m. Look in gardens, sheds, parked cars, play areas, bus shelters and anywhere small and hidden.</p>
      <div class="col">${state !== 'searching' ? '<button type="button" class="btn" data-act="take">🔦 I’ll search this block</button>' : ''}${state !== 'cleared' ? '<button type="button" class="btn good" data-act="clear">✅ Searched it, all clear</button>' : ''}${state !== 'open' ? '<button type="button" class="btn ghost" data-act="open">Mark as not searched</button>' : ''}</div></div>`;
    wire(root, { back: () => openDetail(a.id, 'search'), take: () => { set('searching'); openDetail(a.id, 'search'); }, clear: () => { set('cleared'); openDetail(a.id, 'search'); }, open: () => { set('open'); openDetail(a.id, 'search'); } });
  }, { cls: 'small', onClose: () => { app.selected = null; refresh(); } });
}

async function sendChat(a, root) {
  const input = $('#chat-in', root);
  const text = clip(input?.value, 400);
  if (!text) return;
  input.value = '';
  await publishRecord('chat', { id: rid(), alertId: a.id, text, byName: profile.name, at: Date.now(), ...(a.drill ? { by: app.me.id } : {}) }, { drill: a.drill });
  renderDetail();
  setTimeout(() => $('#chat-in')?.focus(), 30);
}

async function flagAlert(a) {
  const reason = prompt('Why does this alert look wrong? (for example: fake, a prank, someone being tracked)');
  if (reason == null) return;
  await publishRecord('flag', { id: `${a.id}:${app.me.id}`, alertId: a.id, reason: clip(reason, 40) || 'doubtful', at: Date.now() }, { drill: a.drill });
  dismissed.add(a.id);
  keep(NS + 'dismissed', [...dismissed]);
  toast('Reported. After three reports the alert stops sounding for everyone.');
  refresh();
}

async function shareAlert(a) {
  const k = kindOf(a.kind);
  const text = `${k.title.toUpperCase()}: ${a.name}${a.age ? `, ${a.age}` : ''}. Last seen ${ago(a.lastSeen.at)}${a.place ? ` ${a.place}` : ''}. ${a.clothing ? `Wearing ${a.clothing}. ` : ''}If you see them call ${profile.sos}. Join the search on Homeward:`;
  const url = location.href.split('?')[0].split('#')[0];
  try {
    if (navigator.share) await navigator.share({ title: `${k.title}: ${a.name}`, text, url });
    else { await navigator.clipboard.writeText(`${text} ${url}`); toast('Copied. Paste it into your neighbourhood groups.'); }
  } catch {}
}

// ---- incoming siren ----------------------------------------------------------------------------------------
let takeoverId = null;
function sirenFor(a) {
  takeoverId = a.id;
  const k = kindOf(a.kind);
  const d = distTo(a);
  const photo = safePhoto(a.photo);
  const t = $('#takeover');
  t.style.setProperty('--k', k.color);
  t.innerHTML = `<div class="to-flash"></div><div class="to-card">
    <div class="to-top"><span class="to-pulse">${ICON.siren}</span><div><p class="to-kicker">${a.drill ? 'PRACTICE DRILL' : 'SIREN NEAR YOU'}</p><h2>${esc(k.title)}</h2></div><button type="button" class="round xs" data-to="mute" aria-label="Silence">${ICON.sound}</button></div>
    <div class="to-ph">${photo ? `<img src="${photo}" alt="Photo of ${esc(a.name)}" />` : `<i>${k.emoji}</i>`}<span class="to-ring"></span></div>
    <h3>${esc(a.name)}${a.age ? `, ${esc(a.age)}` : ''}</h3>
    <p class="to-meta"><span class="arrow" style="transform:rotate(${app.pos ? bearing(app.pos, a.lastSeen) - (map?.map.getBearing() || 0) : 0}deg)">${ICON.arrow}</span> ${fmtDist(d)} ${app.pos ? compassPoint(bearing(app.pos, a.lastSeen)) : ''} · last seen ${esc(ago(a.lastSeen.at))}</p>
    ${a.clothing ? `<p class="to-wear"><b>Wearing</b> ${esc(a.clothing)}</p>` : ''}
    ${a.needs ? `<p class="to-wear"><b>Needs</b> ${esc(a.needs)}</p>` : ''}
    <div class="col"><button type="button" class="btn big" data-to="help">${ICON.search} I’ll help search</button><div class="row"><button type="button" class="btn alt" data-to="sight">${ICON.eye} I see them</button><button type="button" class="btn ghost" data-to="look">See on map</button></div><button type="button" class="link-btn light" data-to="dismiss">I can’t help right now</button></div></div>`;
  t.hidden = false;
  requestAnimationFrame(() => t.classList.add('open'));
  if (profile.sound) playSiren();
  else try { navigator.vibrate?.([400, 200, 400]); } catch {}
  notify(`${k.title}: ${a.name}`, `${fmtDist(d)} away. Last seen ${ago(a.lastSeen.at)}.`);
  t.querySelectorAll('[data-to]').forEach((el) => {
    el.onclick = () => {
      const act = el.dataset.to;
      if (act === 'mute') { stopSiren(); return; }
      closeTakeover();
      if (act === 'help') { startHelping(a); openDetail(a.id, 'search'); }
      if (act === 'sight') openSighting(a);
      if (act === 'look') openDetail(a.id);
      if (act === 'dismiss') { dismissed.add(a.id); keep(NS + 'dismissed', [...dismissed]); }
    };
  });
}
function closeTakeover() {
  stopSiren();
  const t = $('#takeover');
  t.classList.remove('open');
  t.hidden = true;
  takeoverId = null;
}

function celebrate(a) {
  const t = $('#takeover');
  stopSiren();
  t.style.setProperty('--k', '#22c55e');
  t.innerHTML = `<div class="confetti">${Array.from({ length: 40 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.18}s;--c:${COLORS[i % COLORS.length]}"></i>`).join('')}</div><div class="to-card found">
    <div class="to-ph">${safePhoto(a.photo) ? `<img src="${safePhoto(a.photo)}" alt="" />` : '<i>💚</i>'}<span class="to-check">${ICON.check}</span></div>
    <p class="to-kicker">GOOD NEWS</p><h2>${esc(a.name)} is safe</h2><p class="to-meta">Thank you to everyone who searched. The photo and details have been taken off every phone.</p>
    <button type="button" class="btn big good" data-to="ok">Wonderful</button></div>`;
  t.hidden = false;
  requestAnimationFrame(() => t.classList.add('open'));
  $('[data-to="ok"]', t).onclick = closeTakeover;
}

// ---- sighting ----------------------------------------------------------------------------------------------
function openSighting(a) {
  const form = { where: 'here', at: app.pos, mins: 0, sure: 'sure', heading: '', note: '', photo: '' };
  const render = (root) => {
    root.innerHTML = `${head(`I see ${esc(a.name)}`, 'Goes to the family and everyone searching', false)}
      <div class="sheet-body pad">
        <p class="callout">If they are in danger, or you are with them now, call <a href="tel:${esc(profile.sos)}">${esc(profile.sos)}</a> first.</p>
        <label class="lbl">Where</label>
        <div class="seg"><button type="button" class="${form.where === 'here' ? 'on' : ''}" data-act="here">📍 Where I am</button><button type="button" class="${form.where === 'pick' ? 'on' : ''}" data-act="pick">🗺️ Pick on map</button></div>
        <label class="lbl">When</label>
        <div class="seg">${[[0, 'Now'], [5, '5 min ago'], [15, '15 min'], [30, '30 min']].map(([m, l]) => `<button type="button" class="${form.mins === m ? 'on' : ''}" data-act="mins" data-m="${m}">${l}</button>`).join('')}</div>
        <label class="lbl">How sure</label>
        <div class="seg"><button type="button" class="${form.sure === 'sure' ? 'on' : ''}" data-act="sure" data-s="sure">It’s them</button><button type="button" class="${form.sure === 'maybe' ? 'on' : ''}" data-act="sure" data-s="maybe">Might be</button></div>
        <label class="lbl">Going which way</label>
        <div class="seg compass-seg">${['', 'N', 'E', 'S', 'W', 'Still'].map((h) => `<button type="button" class="${form.heading === h ? 'on' : ''}" data-act="head" data-h="${h}">${h || '—'}</button>`).join('')}</div>
        <label class="lbl" for="s-note">What did you see</label>
        <textarea id="s-note" maxlength="240" rows="2" placeholder="Walking towards the station with an older man…">${esc(form.note)}</textarea>
        <label class="photo-pick">${form.photo ? `<img src="${form.photo}" alt="" />` : ICON.camera}<span>${form.photo ? 'Change photo' : 'Add a photo (optional)'}</span><input type="file" accept="image/*" capture="environment" id="s-photo" hidden /></label>
        <button type="button" class="btn big wide" data-act="send">${ICON.eye} Send sighting</button>
      </div>`;
    wire(root, {
      here: () => { form.where = 'here'; form.at = app.pos; render(root); },
      pick: () => { closeSheet(true); pickOnMap('Move the map to where you saw them', app.pos, (p) => { form.where = 'pick'; form.at = p; openSheet(render, { cls: 'tall' }); }, () => openSheet(render, { cls: 'tall' })); },
      mins: (_, el) => { form.mins = +el.dataset.m; render(root); },
      sure: (_, el) => { form.sure = el.dataset.s; render(root); },
      head: (_, el) => { form.heading = el.dataset.h; render(root); },
      send: async () => {
        form.note = $('#s-note', root).value;
        const p = form.at || app.pos;
        await publishRecord('sighting', { id: rid(), alertId: a.id, lat: p.lat, lng: p.lng, seenAt: Date.now() - form.mins * 60e3, at: Date.now(), sure: form.sure, heading: form.heading, note: clip(form.note, 240), photo: form.photo, byName: profile.name, ...(a.drill ? { by: app.me.id } : {}) }, { drill: a.drill });
        profile.sightings += 1;
        keep(NS + 'profile', profile);
        chime();
        toast('Sighting sent. Stay nearby if it’s safe, and keep them in view.');
        openDetail(a.id, 'sightings');
      },
    });
    $('#s-note', root).oninput = (e) => { form.note = e.target.value; };
    $('#s-photo', root).onchange = async (e) => { const f = e.target.files?.[0]; if (f) { form.note = $('#s-note', root).value; form.photo = await shrinkPhoto(f, 320); render(root); } };
  };
  openSheet(render, { cls: 'tall' });
}

// ---- pick a spot on the map --------------------------------------------------------------------------------
let crossMode = false;
function pickOnMap(label, start, onOk, onCancel) {
  crossMode = true;
  map.flyTo(start || app.pos, 17);
  $('#cross-label').textContent = label;
  $('#crosshair').hidden = false;
  document.body.classList.add('picking');
  const done = (ok) => { crossMode = false; $('#crosshair').hidden = true; document.body.classList.remove('picking'); (ok ? onOk(map.center()) : onCancel?.()); };
  $('#cross-ok').onclick = () => done(true);
  $('#cross-cancel').onclick = () => done(false);
}

// ---- raising an alert --------------------------------------------------------------------------------------
function openCreate() {
  unlockAudio();
  const f = { step: 0, kind: '', name: '', age: '', height: '', clothing: '', features: '', needs: '', police: '', place: '', contact: '', photo: '', at: app.pos, mins: 15, radius: 2000, called: false };
  const steps = ['Who', 'Describe', 'Where', 'Send'];
  const save = (root) => root.querySelectorAll('[data-f]').forEach((el) => { f[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; });
  const render = (root) => {
    const k = f.kind ? kindOf(f.kind) : null;
    let body = '';
    if (f.step === 0) body = `<p class="lead">Who is missing?</p><div class="kind-grid">${Object.entries(KINDS).map(([key, v]) => `<button type="button" class="kind ${f.kind === key ? 'on' : ''}" data-act="kind" data-k="${key}" style="--k:${v.color}"><span class="ke">${v.emoji}</span><b>${v.label}</b><small>${v.hint}</small></button>`).join('')}</div>
      <p class="callout">Call <a href="tel:${esc(profile.sos)}">${esc(profile.sos)}</a> first if you haven’t. Homeward gets neighbours looking while help is on the way; it does not replace the police.</p>`;
    if (f.step === 1) body = `
      <label class="photo-pick big">${f.photo ? `<img src="${f.photo}" alt="" />` : ICON.camera}<span>${f.photo ? 'Change photo' : 'Add a recent photo'}<small>Clear face, recent. It’s deleted from every phone when they’re found.</small></span><input type="file" accept="image/*" id="c-photo" hidden /></label>
      <div class="two"><label><span class="lbl">Name</span><input data-f="name" maxlength="60" value="${esc(f.name)}" placeholder="First name is enough" data-autofocus /></label><label><span class="lbl">Age</span><input data-f="age" maxlength="12" inputmode="numeric" value="${esc(f.age)}" placeholder="7" /></label></div>
      <label><span class="lbl">Wearing</span><input data-f="clothing" maxlength="240" value="${esc(f.clothing)}" placeholder="Yellow raincoat, blue boots, pink backpack" /></label>
      <div class="two"><label><span class="lbl">Height</span><input data-f="height" maxlength="30" value="${esc(f.height)}" placeholder="About 1.2 m" /></label><label><span class="lbl">Police reference ${f.kind === 'adult' ? '<i class="req">needed</i>' : '<i>if you have one</i>'}</span><input data-f="police" maxlength="40" value="${esc(f.police)}" placeholder="CAD 1234" /></label></div>
      <label><span class="lbl">Looks like</span><input data-f="features" maxlength="240" value="${esc(f.features)}" placeholder="Curly dark hair, glasses, scar on chin" /></label>
      <label><span class="lbl">Needs and how to approach</span><textarea data-f="needs" maxlength="240" rows="2" placeholder="Has diabetes. Scared of dogs. Answers to “Bean”.">${esc(f.needs)}</textarea></label>`;
    if (f.step === 2) body = `
      <button type="button" class="where-card" data-act="pick"><span class="wc-ic">${ICON.pin}</span><span><b>${f.at ? (app.pos && dist(f.at, app.pos) < 25 ? 'Last seen right here' : `Last seen ${fmtDist(app.pos ? dist(app.pos, f.at) : 0)} from you`) : 'Set where they were last seen'}</b><small>Tap to move the pin on the map</small></span></button>
      <label><span class="lbl">The place, in words</span><input data-f="place" maxlength="80" value="${esc(f.place)}" placeholder="By the playground gate, Elm Park" /></label>
      <span class="lbl">Last seen</span>
      <div class="seg">${[[0, 'Just now'], [15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h+']].map(([m, l]) => `<button type="button" class="${f.mins === m ? 'on' : ''}" data-act="mins" data-m="${m}">${l}</button>`).join('')}</div>
      <span class="lbl">Sound the siren within <b class="rv">${fmtDist(f.radius)}</b></span>
      <input type="range" min="500" max="10000" step="500" value="${f.radius}" data-f="radius" id="c-radius" aria-label="Siren radius" />
      <p class="muted">A child on foot covers about 1–2 km in the first hour. Wider reaches more people but wakes more phones.</p>`;
    if (f.step === 3) body = `
      <div class="review" style="--k:${k.color}"><span class="rv-ph">${f.photo ? `<img src="${f.photo}" alt="" />` : k.emoji}</span><div><span class="kind-tag">${esc(k.title)}</span><h3>${esc(f.name)}${f.age ? `, ${esc(f.age)}` : ''}</h3><p>${esc(f.clothing || 'No clothing given')}</p><p class="muted">Last seen ${f.mins ? `${f.mins} min ago` : 'just now'}${f.place ? ` · ${esc(f.place)}` : ''} · siren reaches ${fmtDist(f.radius)}</p></div></div>
      <label class="check"><input type="checkbox" data-f="called" ${f.called ? 'checked' : ''} /> <span>I have called ${esc(profile.sos)} or the police, or I’m about to.</span></label>
      <label><span class="lbl">Your name, shown to searchers</span><input data-f="reporter" maxlength="40" value="${esc(f.reporter ?? profile.name)}" /></label>
      <p class="muted small">Your alert, photo and the last place seen go to phones within reach. Only you can mark it found or withdraw it. False alarms can be reported by neighbours.</p>
      <button type="button" class="hold" id="hold"><span class="hold-fill"></span><span class="hold-txt">${ICON.siren} Hold to sound the siren</span></button>`;
    root.innerHTML = `${head(f.step === 0 ? 'Sound the siren' : steps[f.step], `Step ${f.step + 1} of 4`, f.step > 0)}
      <div class="steps">${steps.map((s, i) => `<span class="${i <= f.step ? 'on' : ''}"></span>`).join('')}</div>
      <div class="sheet-body pad">${body}</div>
      ${f.step < 3 ? `<footer class="sh-foot"><button type="button" class="btn big wide" data-act="next" ${f.step === 0 && !f.kind ? 'disabled' : ''}>Next</button></footer>` : ''}`;
    wire(root, {
      back: () => { save(root); f.step -= 1; render(root); },
      kind: (_, el) => { f.kind = el.dataset.k; render(root); },
      mins: (_, el) => { save(root); f.mins = +el.dataset.m; render(root); },
      pick: () => { save(root); closeSheet(true); pickOnMap('Move the map to where they were last seen', f.at, (p) => { f.at = p; openSheet(render, { cls: 'tall create' }); }, () => openSheet(render, { cls: 'tall create' })); },
      next: () => {
        save(root);
        if (f.step === 1 && !f.name.trim()) { toast('Add their name so neighbours can call out to them.'); return; }
        if (f.step === 1 && f.kind === 'adult' && !f.police.trim()) { toast('For adults, add the police reference. Adults may choose to go missing; the police decide when to search.', 6500); return; }
        f.step += 1;
        render(root);
      },
    });
    const ph = $('#c-photo', root);
    if (ph) ph.onchange = async (e) => { const file = e.target.files?.[0]; if (file) { save(root); f.photo = await shrinkPhoto(file, 360); render(root); } };
    const r = $('#c-radius', root);
    if (r) r.oninput = () => { f.radius = +r.value; $('.rv', root).textContent = fmtDist(f.radius); map.setArea(f.at || app.pos, f.radius, k?.color || '#ff4d5a'); };
    const hold = $('#hold', root);
    if (hold) holdToSend(hold, async () => {
      save(root);
      if (!f.called) { toast(`Please call ${profile.sos} too. Tick the box when you have.`, 5000); return; }
      await raise(f);
    });
  };
  openSheet(render, { cls: 'tall create', onClose: () => refresh() });
}

function holdToSend(el, fire) {
  // Hold for 1.3 s to send, so a pocket tap can't sound a siren. Checked on every frame and again on release,
  // so a slow phone that drops frames still sends when the hold was long enough.
  const HOLD = 1300;
  let t0 = 0, raf = 0, done = false;
  const fill = $('.hold-fill', el);
  const finish = () => { if (done) return; done = true; reset(); fire(); };
  const tick = () => {
    const k = Math.min(1, (performance.now() - t0) / HOLD);
    fill.style.transform = `scaleX(${k})`;
    if (k >= 1) { finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  const reset = () => { cancelAnimationFrame(raf); raf = 0; t0 = 0; el.classList.remove('holding'); fill.style.transform = 'scaleX(0)'; };
  const start = (e) => { e.preventDefault(); if (t0) return; done = false; try { if (e.pointerId != null) el.setPointerCapture(e.pointerId); } catch {} unlockAudio(); t0 = performance.now(); el.classList.add('holding'); raf = requestAnimationFrame(tick); };
  const release = () => { if (!t0) return; if (performance.now() - t0 >= HOLD) finish(); else reset(); };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', reset);
  el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) start(e); });
  el.addEventListener('keyup', release);
}

async function raise(f) {
  const now = Date.now();
  const at = f.at || app.pos;
  const alert = {
    id: rid(), kind: f.kind, name: clip(f.name, 60), age: clip(f.age, 12), height: clip(f.height, 30), clothing: clip(f.clothing, 240),
    features: clip(f.features, 240), needs: clip(f.needs, 240), police: clip(f.police, 40), place: clip(f.place, 80),
    reporter: clip(f.reporter || profile.name, 40), photo: f.photo, lastSeen: { lat: at.lat, lng: at.lng, at: now - f.mins * 60e3 },
    radius: +f.radius, status: 'active', createdAt: now, updatedAt: now,
  };
  await publishRecord('alert', alert);
  closeSheet(true);
  const n = app.peers.size;
  playSiren({ seconds: 2.4, volume: 0.12 });
  sendWave(alert);
  toast(n ? `Siren sent. ${n} neighbour${n === 1 ? '' : 's'} on the mesh got it, and it keeps spreading as phones pass it on.` : 'Siren sent. It reaches every phone in range running Homeward now, and each new one as it connects.', 7000);
  app.helping = alert.id;
  openDetail(alert.id, 'search');
}

// The siren going out: a ring racing across the map.
function sendWave(a) {
  const el = document.createElement('div');
  el.className = 'wave';
  el.style.setProperty('--k', kindOf(a.kind).color);
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}

// ---- drill -------------------------------------------------------------------------------------------------
function startDrill() {
  if (app.drill) endDrill();
  unlockAudio();
  const alerts = drillAlerts(app.pos);
  app.drill = { ids: alerts.map((a) => a.id), walkers: drillWalkers(alerts[0].lastSeen) };
  drillT0 = performance.now();
  Promise.all(alerts.map((a) => store.putAlert(a, { trusted: true }))).then(() => {
    refresh();
    sirenFor(store.alerts.get('drill-maya'));
    // A pretend neighbour spots Maya after a while, a pretend neighbour clears some blocks.
    app.drill.timers = [
      setTimeout(async () => {
        const a = store.alerts.get('drill-maya');
        if (!a) return;
        for (const cell of ['0,0', '-1,0', '0,-1', '1,1']) await store.putClaim({ id: `drill-maya:${cell}`, alertId: a.id, cell, state: cell === '1,1' ? 'searching' : 'cleared', byName: ['Sam', 'Ade', 'Lina', 'Sam'][cell.length % 4], at: Date.now(), by: 'drill' }, { trusted: true });
        refresh();
      }, 9000),
      setTimeout(async () => {
        const a = store.alerts.get('drill-maya');
        if (!a) return;
        const p = offset(a.lastSeen, 210, 160);
        const v = await store.putSighting({ id: 'drill-s1', alertId: a.id, lat: p.lat, lng: p.lng, seenAt: Date.now() - 3 * 60e3, at: Date.now(), sure: 'maybe', heading: 'N', note: 'Small girl in a yellow coat near the bakery, alone', byName: 'Lina', by: 'drill', photo: '' }, { trusted: true });
        if (v) onSighting(v);
        await store.putChat({ id: 'drill-c1', alertId: a.id, text: 'Heading to the bakery now, I can cover the high street.', byName: 'Sam', by: 'drill-sam', at: Date.now() }, { trusted: true });
        refresh();
      }, 18000),
    ];
  });
  app.drill.anim = setInterval(renderPeers, 120);
}
function endDrill() {
  if (!app.drill) return;
  clearInterval(app.drill.anim);
  (app.drill.timers || []).forEach(clearTimeout);
  for (const id of app.drill.ids) store.removeLocal(id);
  if (app.helping?.startsWith('drill')) app.helping = null;
  if (app.selected?.startsWith('drill')) app.selected = null;
  app.drill = null;
  refresh();
  toast('Drill over. Nothing was sent to anyone.');
}

// ---- menu, profile, about ----------------------------------------------------------------------------------
function openMenu() {
  openSheet((root) => {
    const mine = activeAlerts().filter((a) => a.by === app.me?.id && a.status === 'active');
    root.innerHTML = `${head('Homeward', 'Neighbours finding neighbours')}
      <div class="sheet-body pad"><div class="menu-grid">
        <button type="button" class="tile" data-act="nearby"><span>📍</span><b>Nearby alerts</b></button>
        <button type="button" class="tile" data-act="mine"><span>🚨</span><b>My alerts${mine.length ? ` (${mine.length})` : ''}</b></button>
        <button type="button" class="tile" data-act="drill"><span>🎯</span><b>${app.drill ? 'End drill' : 'Practice drill'}</b></button>
        <button type="button" class="tile" data-act="profile"><span>🙂</span><b>Profile and sound</b></button>
        <button type="button" class="tile" data-act="notify"><span>🔔</span><b>Notifications</b></button>
        <button type="button" class="tile" data-act="about"><span>🛡️</span><b>How it works</b></button>
      </div>
      <a class="btn danger wide" href="tel:${esc(profile.sos)}">${ICON.phone} Emergency: call ${esc(profile.sos)}</a></div>`;
    wire(root, {
      nearby: () => openNearby(),
      mine: () => (mine.length === 1 ? openDetail(mine[0].id) : mine.length ? openNearby() : toast('You have no active alerts.')),
      drill: () => { closeSheet(); app.drill ? endDrill() : startDrill(); },
      profile: () => openProfile(),
      notify: async () => {
        if (!('Notification' in window)) { toast('This browser can’t show notifications. Keep Homeward open to hear sirens.'); return; }
        const p = await Notification.requestPermission();
        toast(p === 'granted' ? 'Notifications on. You’ll be told about sirens while Homeward is open in the background.' : 'Notifications are off. Keep Homeward open on screen to hear sirens.', 6000);
      },
      about: () => openAbout(),
    });
  });
}

function openProfile(first = false) {
  openSheet((root) => {
    root.innerHTML = `${first ? `<div class="welcome"><div class="logo">${ICON.shield}</div><h2>Homeward</h2><p>When a child or an older neighbour goes missing, every phone nearby wails, and everyone can search together.</p>
        <ul class="ticks"><li><b>Sound a siren</b> across the streets around you in seconds</li><li><b>Search together</b> on a shared grid, block by block</li><li><b>Report sightings</b> straight to the family</li></ul></div>` : head('Profile and sound', '', true)}
      <div class="sheet-body pad">
        <label><span class="lbl">Your first name, shown to other searchers</span><input id="p-name" maxlength="24" value="${esc(profile.name)}" placeholder="Priya" ${first ? '' : 'data-autofocus'} /></label>
        <span class="lbl">Your colour on the map</span>
        <div class="swatches">${COLORS.map((c) => `<button type="button" class="sw ${profile.color === c ? 'on' : ''}" style="--c:${c}" data-act="color" data-c="${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
        <div class="two"><label><span class="lbl">Emergency number</span><input id="p-sos" maxlength="6" inputmode="tel" value="${esc(profile.sos)}" /></label><label class="check tall"><input type="checkbox" id="p-sound" ${profile.sound ? 'checked' : ''} /> <span>Siren sound</span></label></div>
        <button type="button" class="btn big wide" data-act="save">${first ? 'Start, and allow location' : 'Save'}</button>
        ${first ? '<p class="muted small center">Your exact position is only shared while you are searching. No account, no server: phones talk to each other directly.</p>' : '<button type="button" class="link-btn" data-act="wipe">Delete everything Homeward keeps on this phone</button>'}
      </div>`;
    wire(root, {
      back: () => openMenu(),
      color: (_, el) => { profile.color = el.dataset.c; root.querySelectorAll('.sw').forEach((s) => s.classList.toggle('on', s.dataset.c === profile.color)); },
      save: () => {
        profile.name = clip($('#p-name', root).value, 24) || 'Neighbour';
        profile.sos = clip($('#p-sos', root).value, 6).replace(/[^\d+]/g, '') || emergencyNumber();
        profile.sound = $('#p-sound', root).checked;
        keep(NS + 'profile', profile);
        map?.setMyColor(profile.color);
        unlockAudio();
        closeSheet(true);
        if (first) { if (!atParam) startGps(); else setMyPos(app.pos, 'manual'); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); }
        refresh();
        sendPos();
      },
      wipe: () => { if (confirm('Delete your key, profile and every alert kept on this phone?')) { Object.keys(localStorage).filter((k) => k.startsWith(NS)).forEach((k) => localStorage.removeItem(k)); location.reload(); } },
    });
  }, { cls: first ? 'welcome-sheet' : '' });
}

function openAbout() {
  openSheet((root) => {
    root.innerHTML = `${head('How it works', '', true)}<div class="sheet-body pad prose">
      <h3>No server, no account</h3><p>Phones running Homeward find each other through public Nostr relays and then talk directly, phone to phone (WebRTC). Each phone joins the rooms for the ~20 km map squares around it. Every alert, sighting and search block is passed on from phone to phone, so it also reaches people who connect later.</p>
      <h3>Who hears a siren</h3><p>Every phone with Homeward open inside the radius the family chose. Phones a little further out see it in their list without the wail.</p>
      <h3>Trust</h3><p>Each phone has its own signing key. Alerts, sightings and messages are signed, so nobody can change someone else’s alert or mark it found. A person can have at most three active alerts. Three neighbours reporting an alert as fake stops it sounding.</p>
      <h3>Privacy</h3><p>Your position is shared roughly (about 500 m) so neighbours can be counted, and exactly only while you are searching. When someone is found, their photo and details are removed from every phone. Alerts expire after 72 hours unless the family renews them.</p>
      <h3>Limits</h3><p>Phones only hear a siren while Homeward is open or in the background; browsers cannot wake a closed web app without a server. Install it to your home screen and keep it open when you can. It never replaces calling ${esc(profile.sos)}.</p></div>`;
    wire(root, { back: () => openMenu() });
  });
}

// ---- buttons -----------------------------------------------------------------------------------------------
$('#siren-btn').onclick = () => openCreate();
$('#nearby').onclick = () => openNearby();
$('#menu').onclick = () => openMenu();
$('#me-chip').onclick = () => openProfile();
$('#compass').onclick = () => map?.resetNorth();
$('#locate').onclick = () => map?.setFollow(true);
$('#mesh').onclick = () => {
  const n = app.peers.size;
  toast(`${n} neighbour${n === 1 ? '' : 's'} on the mesh · ${app.net.links} direct link${app.net.links === 1 ? '' : 's'} · ${app.net.rooms} map square${app.net.rooms === 1 ? '' : 's'} (${app.pos ? geohash(app.pos.lat, app.pos.lng, 4) : '…'})`, 5000);
};

// ---- start -------------------------------------------------------------------------------------------------
(async () => {
  app.me = await identity();
  await store.load();
  startMap();
  if (app.pos) setMyPos(app.pos, atParam ? 'manual' : 'none');
  if (!profile.name) openProfile(true);
  else if (atParam) setMyPos(app.pos, 'manual');
  else startGps();
  net.publish('hello', { by: app.me.id });
  setInterval(sendPos, 10000);
  setInterval(() => { renderMesh(); renderPeers(); renderBanner(); }, 5000);
  setTimeout(sendPos, 1200);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  window.homeward = { app, store, net, startDrill, endDrill, openDetail, openNearby, openCreate, openMenu, sirenFor, setMyPos, get map() { return map; } };
})();

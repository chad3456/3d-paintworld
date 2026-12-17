// Loads map.json and gives the rest of the game a friendly view of it: typed layers, hex geometry,
// neighbours, names and the yield rules.
export const TERRAIN = [
  { key: 'ocean', name: 'Ocean', color: [0.11, 0.27, 0.45], food: 1, prod: 0, gold: 0 },
  { key: 'coast', name: 'Coast', color: [0.2, 0.47, 0.62], food: 1, prod: 0, gold: 1 },
  { key: 'lake', name: 'Lake', color: [0.24, 0.55, 0.7], food: 2, prod: 0, gold: 1 },
  { key: 'grass', name: 'Grassland', color: [0.42, 0.62, 0.25], food: 2, prod: 0, gold: 0 },
  { key: 'plains', name: 'Plains', color: [0.72, 0.68, 0.38], food: 1, prod: 1, gold: 0 },
  { key: 'desert', name: 'Desert', color: [0.86, 0.75, 0.52], food: 0, prod: 0, gold: 0 },
  { key: 'tundra', name: 'Tundra', color: [0.56, 0.58, 0.5], food: 1, prod: 0, gold: 0 },
  { key: 'snow', name: 'Snow', color: [0.93, 0.95, 0.98], food: 0, prod: 0, gold: 0 },
];
export const FEATURE = [
  null,
  { key: 'forest', name: 'Forest', food: 0, prod: 1, gold: 0 },
  { key: 'wetforest', name: 'Subtropical forest', food: 1, prod: 0, gold: 0 },
  { key: 'marsh', name: 'Marsh', food: 1, prod: -1, gold: 0 },
  { key: 'flood', name: 'Floodplains', food: 3, prod: 0, gold: 0 },
  { key: 'ice', name: 'Glacier', food: 0, prod: 0, gold: 0 },
];
export const RELIEF = [null, { key: 'hills', name: 'Hills', food: 0, prod: 1, gold: 0 }, { key: 'mountains', name: 'Mountains', food: -9, prod: -9, gold: -9 }];

// Resources: kind (bonus, luxury, strategic), icon, yields, colour.
export const RES = {
  wheat: { name: 'Wheat', kind: 'Bonus', icon: '🌾', food: 1, prod: 0, gold: 0, color: '#e9c46a' },
  corn: { name: 'Corn', kind: 'Bonus', icon: '🌽', food: 1, prod: 0, gold: 1, color: '#f4d35e' },
  cattle: { name: 'Cattle', kind: 'Bonus', icon: '🐄', food: 1, prod: 1, gold: 0, color: '#c08552' },
  fish: { name: 'Fish', kind: 'Bonus', icon: '🐟', food: 2, prod: 0, gold: 0, color: '#4cc9f0' },
  cotton: { name: 'Cotton', kind: 'Luxury', icon: '☁️', food: 0, prod: 0, gold: 3, color: '#f1f1f1' },
  citrus: { name: 'Citrus', kind: 'Luxury', icon: '🍊', food: 1, prod: 0, gold: 2, color: '#f77f00' },
  gold: { name: 'Gold', kind: 'Luxury', icon: '🪙', food: 0, prod: 0, gold: 4, color: '#ffd60a' },
  silver: { name: 'Silver', kind: 'Luxury', icon: '🥈', food: 0, prod: 0, gold: 3, color: '#ced4da' },
  copper: { name: 'Copper', kind: 'Luxury', icon: '🟠', food: 0, prod: 1, gold: 2, color: '#d9822b' },
  iron: { name: 'Iron', kind: 'Strategic', icon: '⛓️', food: 0, prod: 2, gold: 0, color: '#9aa5b1' },
  coal: { name: 'Coal', kind: 'Strategic', icon: '⚫', food: 0, prod: 3, gold: 0, color: '#3d3d3d' },
  oil: { name: 'Oil', kind: 'Strategic', icon: '🛢️', food: 0, prod: 3, gold: 1, color: '#22223b' },
  gas: { name: 'Natural gas', kind: 'Strategic', icon: '🔥', food: 0, prod: 2, gold: 1, color: '#4895ef' },
  uranium: { name: 'Uranium', kind: 'Strategic', icon: '☢️', food: 0, prod: 2, gold: 0, color: '#80ed99' },
  lead: { name: 'Lead and zinc', kind: 'Strategic', icon: '🔩', food: 0, prod: 2, gold: 0, color: '#6c757d' },
  molybdenum: { name: 'Molybdenum', kind: 'Strategic', icon: '🔩', food: 0, prod: 2, gold: 0, color: '#6c757d' },
  phosphate: { name: 'Phosphate', kind: 'Bonus', icon: '🧪', food: 1, prod: 1, gold: 0, color: '#bde0fe' },
  potash: { name: 'Potash', kind: 'Bonus', icon: '🧪', food: 1, prod: 1, gold: 0, color: '#ffafcc' },
  salt: { name: 'Salt', kind: 'Luxury', icon: '🧂', food: 1, prod: 0, gold: 2, color: '#ffffff' },
  // India.
  rice: { name: 'Rice', kind: 'Bonus', icon: '🍚', food: 2, prod: 0, gold: 0, color: '#f1faee' },
  sugarcane: { name: 'Sugarcane', kind: 'Bonus', icon: '🎋', food: 1, prod: 0, gold: 1, color: '#90be6d' },
  jute: { name: 'Jute', kind: 'Luxury', icon: '🧵', food: 0, prod: 1, gold: 2, color: '#ddb892' },
  tea: { name: 'Tea', kind: 'Luxury', icon: '🍵', food: 0, prod: 0, gold: 3, color: '#588157' },
  coffee: { name: 'Coffee', kind: 'Luxury', icon: '☕', food: 0, prod: 0, gold: 3, color: '#7f5539' },
  spices: { name: 'Spices', kind: 'Luxury', icon: '🌶️', food: 1, prod: 0, gold: 3, color: '#d62828' },
  rubber: { name: 'Rubber', kind: 'Strategic', icon: '🌳', food: 0, prod: 2, gold: 1, color: '#386641' },
  manganese: { name: 'Manganese', kind: 'Strategic', icon: '🔷', food: 0, prod: 2, gold: 0, color: '#5e60ce' },
  bauxite: { name: 'Bauxite', kind: 'Strategic', icon: '🧱', food: 0, prod: 2, gold: 1, color: '#bc4749' },
  chromite: { name: 'Chromite', kind: 'Strategic', icon: '💠', food: 0, prod: 2, gold: 0, color: '#4cc9f0' },
  graphite: { name: 'Graphite', kind: 'Strategic', icon: '✏️', food: 0, prod: 2, gold: 0, color: '#495057' },
  titanium: { name: 'Mineral sands', kind: 'Strategic', icon: '🛡️', food: 0, prod: 2, gold: 0, color: '#adb5bd' },
  diamonds: { name: 'Diamonds', kind: 'Luxury', icon: '💎', food: 0, prod: 0, gold: 5, color: '#e0fbfc' },
  marble: { name: 'Marble', kind: 'Luxury', icon: '🏛️', food: 0, prod: 1, gold: 2, color: '#f8f9fa' },
};
export const IMPROVEMENT = {
  nuclear: { name: 'Nuclear plant', icon: '⚛️', prod: 4 },
  hydro: { name: 'Hydroelectric dam', icon: '💧', prod: 3 },
  wind: { name: 'Wind farm', icon: '🌬️', prod: 2 },
  solar: { name: 'Solar farm', icon: '☀️', prod: 2 },
  geothermal: { name: 'Geothermal plant', icon: '♨️', prod: 2 },
  coalplant: { name: 'Coal power plant', icon: '🏭', prod: 3 },
  gasplant: { name: 'Gas power plant', icon: '🏭', prod: 3 },
  power: { name: 'Power plant', icon: '🏭', prod: 2 },
  refinery: { name: 'Oil refinery', icon: '🏗️', prod: 3, gold: 1 },
  ethanol: { name: 'Ethanol plant', icon: '🌽', prod: 1, gold: 1 },
};
export const STATE_COLORS = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#9b5de5', '#f15bb5', '#00bbf9', '#fee440', '#8ac926'];

const b64 = (s, T) => { const bin = atob(s); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new T(u8.buffer); };

export async function loadMap(url, onProgress) {
  const res = await fetch(url);
  const total = +res.headers.get('content-length') || 0;
  let text;
  if (res.body && total && onProgress) {
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress(got / total); }
    const all = new Uint8Array(got);
    let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    text = new TextDecoder().decode(all);
  } else text = await res.text();
  const raw = JSON.parse(text);
  const L = raw.layers;
  const m = {
    ...raw,
    terrain: b64(L.terrain, Uint8Array), feature: b64(L.feature, Uint8Array), relief: b64(L.relief, Uint8Array),
    elev: b64(L.elev, Int16Array), elevRange: b64(L.elevRange, Uint16Array), ppt: b64(L.ppt, Uint16Array), tmean: b64(L.tmean, Int16Array),
    landcover: b64(L.landcover, Uint8Array), forest: b64(L.forest, Uint8Array), crop: b64(L.crop, Uint8Array), urban: b64(L.urban, Uint8Array),
    owner: b64(L.owner, Uint8Array), foreign: b64(L.foreign, Uint8Array), county: b64(L.county, Uint16Array), river: b64(L.river, Uint8Array),
    lake: b64(L.lake, Uint8Array), park: b64(L.park, Uint8Array),
  };
  const { cols, rows, size, x0, y1 } = raw.meta;
  m.N = cols * rows;
  m.hw = Math.sqrt(3) * size;
  m.hh = 1.5 * size;
  m.cx = (i) => x0 + m.hw * ((i % cols) + 0.5 + 0.5 * (Math.floor(i / cols) & 1));
  m.cy = (i) => y1 - m.hh * (Math.floor(i / cols) + 0.5);
  m.cellAt = (x, y) => {
    const r0 = Math.round((y1 - y) / m.hh - 0.5);
    let best = -1, bd = Infinity;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      if (r < 0 || r >= rows) continue;
      const c0 = Math.round((x - x0) / m.hw - 0.5 - 0.5 * (r & 1));
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (c < 0 || c >= cols) continue;
        const i = r * cols + c;
        const d = (m.cx(i) - x) ** 2 + (m.cy(i) - y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  };
  const NB_EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  const NB_ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
  // Neighbour in direction d (0 = east, then counter-clockwise in map space), or -1.
  m.nb = (i, d) => {
    const r = Math.floor(i / cols), c = i % cols;
    const [dc, dr] = (r & 1 ? NB_ODD : NB_EVEN)[d];
    const cc = c + dc, rr = r + dr;
    return cc >= 0 && cc < cols && rr >= 0 && rr < rows ? rr * cols + cc : -1;
  };
  m.ring = (i, radius) => {
    // All hexes within radius steps (BFS).
    const seen = new Set([i]);
    let frontier = [i];
    for (let k = 0; k < radius; k++) {
      const next = [];
      for (const a of frontier) for (let d = 0; d < 6; d++) { const b = m.nb(a, d); if (b >= 0 && !seen.has(b)) { seen.add(b); next.push(b); } }
      frontier = next;
    }
    return [...seen];
  };
  const P = raw.meta.projection, D = Math.PI / 180, R = 6371.0088;
  const n = (Math.sin(P.lat1 * D) + Math.sin(P.lat2 * D)) / 2;
  const Cc = Math.cos(P.lat1 * D) ** 2 + 2 * n * Math.sin(P.lat1 * D);
  const rho0 = (R * Math.sqrt(Cc - 2 * n * Math.sin(P.lat0 * D))) / n;
  m.unproject = (x, y) => { const rho = Math.hypot(x, rho0 - y); const th = Math.atan2(x, rho0 - y); return [(P.lon0 * D + th / n) / D, Math.asin((Cc - ((rho * n) / R) ** 2) / (2 * n)) / D]; };
  m.isWater = (i) => m.terrain[i] <= 2;
  m.cityAt = new Int16Array(m.N).fill(-1);
  m.cities.forEach((c, k) => { m.cityAt[c.cell] = k; });
  m.resAt = new Int16Array(m.N).fill(-1);
  m.resources.forEach((r, k) => { m.resAt[r.cell] = k; });
  m.impAt = new Int16Array(m.N).fill(-1);
  m.improvements.forEach((r, k) => { if (m.impAt[r.cell] < 0 || (r.mw || 0) > (m.improvements[m.impAt[r.cell]].mw || 0)) m.impAt[r.cell] = k; });
  m.wonderAt = new Int16Array(m.N).fill(-1);
  m.wonders.forEach((w, k) => { m.wonderAt[w.cell] = k; });
  return m;
}

export function yields(m, i) {
  const t = TERRAIN[m.terrain[i]];
  let food = t.food, prod = t.prod, gold = t.gold;
  const f = FEATURE[m.feature[i]], rel = RELIEF[m.relief[i]];
  if (rel?.key === 'mountains') return { food: 0, prod: 0, gold: 0, culture: m.wonderAt[i] >= 0 ? 2 : 0 };
  if (rel) { food += rel.food; prod += rel.prod; }
  if (f) { food += f.food; prod += f.prod; gold += f.gold; }
  if (m.river[i] && !m.isWater(i)) gold += 1;
  const r = m.resAt[i] >= 0 ? RES[m.resources[m.resAt[i]].type] : null;
  if (r) { food += r.food; prod += r.prod; gold += r.gold; }
  const imp = m.impAt[i] >= 0 ? IMPROVEMENT[m.improvements[m.impAt[i]].type] : null;
  if (imp) { prod += imp.prod || 0; gold += imp.gold || 0; }
  let culture = 0;
  if (m.wonderAt[i] >= 0) culture += 3;
  if (m.park[i]) culture += 1;
  if (m.cityAt[i] >= 0) { food = Math.max(food, 2); prod = Math.max(prod, 1); gold += 1; }
  return { food: Math.max(0, food), prod: Math.max(0, prod), gold: Math.max(0, gold), culture };
}

// Civ-style city size from real population.
export const citySize = (pop) => Math.max(1, Math.min(40, Math.floor(Math.sqrt(pop / 10000))));
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const fmtPop = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

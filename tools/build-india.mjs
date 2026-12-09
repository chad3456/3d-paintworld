// Turns the raw public datasets in data/raw/india into the India hex map (public/map/india.json).
//
// Same game rules as the US map, different data: AWS terrain tiles, NASA MODIS land cover, WorldClim 2.1
// climate normals, NASA SEDAC GPWv4 population density, official state and district boundaries, GeoNames
// towns and estates, WRI power plants and USGS MRDS mineral deposits.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { fromFile } from 'geotiff';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(root, 'data/raw/india');
const OUT = path.join(root, 'public/map');
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s]`, ...a);
const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));

// ---- projection: Albers equal-area conic for India (km) -----------------------------------------------------
const R = 6371.0088, D = Math.PI / 180;
const PROJ = { lat1: 12, lat2: 28, lat0: 22, lon0: 82 };
const P1 = PROJ.lat1 * D, P2 = PROJ.lat2 * D, P0 = PROJ.lat0 * D, L0 = PROJ.lon0 * D;
const n = (Math.sin(P1) + Math.sin(P2)) / 2;
const C = Math.cos(P1) ** 2 + 2 * n * Math.sin(P1);
const rho0 = (R * Math.sqrt(C - 2 * n * Math.sin(P0))) / n;
const project = (lon, lat) => {
  const rho = (R * Math.sqrt(C - 2 * n * Math.sin(lat * D))) / n;
  const th = n * (lon * D - L0);
  return [rho * Math.sin(th), rho0 - rho * Math.cos(th)];
};
const unproject = (x, y) => {
  const rho = Math.hypot(x, rho0 - y);
  const th = Math.atan2(x, rho0 - y);
  return [(L0 + th / n) / D, Math.asin((C - ((rho * n) / R) ** 2) / (2 * n)) / D];
};

// ---- hex grid (pointy-top, odd rows shifted right) ------------------------------------------------------------
const SIZE = 11;
const HW = Math.sqrt(3) * SIZE, HH = 1.5 * SIZE;
const X0 = -1560, X1 = 1720, Y1 = 1760, Y0 = -1720;
const COLS = Math.floor((X1 - X0) / HW), ROWS = Math.floor((Y1 - Y0) / HH), N = COLS * ROWS;
const cx = (c, r) => X0 + HW * (c + 0.5 + 0.5 * (r & 1));
const cy = (r) => Y1 - HH * (r + 0.5);
const cellAt = (x, y) => {
  const r0 = Math.round((Y1 - y) / HH - 0.5);
  let best = -1, bd = Infinity;
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    if (r < 0 || r >= ROWS) continue;
    const c0 = Math.round((x - X0) / HW - 0.5 - 0.5 * (r & 1));
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (c < 0 || c >= COLS) continue;
      const d = (cx(c, r) - x) ** 2 + (cy(r) - y) ** 2;
      if (d < bd) { bd = d; best = r * COLS + c; }
    }
  }
  return best;
};
const cellAtLL = (lon, lat) => { const [x, y] = project(lon, lat); return cellAt(x, y); };
const NB_EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
const NB_ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
const neighbours = (i) => {
  const r = Math.floor(i / COLS), c = i % COLS, out = [];
  for (const [dc, dr] of r & 1 ? NB_ODD : NB_EVEN) { const cc = c + dc, rr = r + dr; if (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS) out.push(rr * COLS + cc); }
  return out;
};
const SAMPLES = [[0, 0]];
for (let k = 0; k < 6; k++) {
  const a = ((60 * k + 30) * Math.PI) / 180, b = ((60 * k) * Math.PI) / 180;
  SAMPLES.push([Math.cos(a) * SIZE * 0.85, Math.sin(a) * SIZE * 0.85]);
  SAMPLES.push([Math.cos(b) * SIZE * 0.5, Math.sin(b) * SIZE * 0.5]);
}
const HEX_AREA = 1.5 * Math.sqrt(3) * SIZE * SIZE;
log(`grid ${COLS} × ${ROWS} = ${N} hexes of ${HW.toFixed(1)} km`);

// ---- polygon rasteriser in projected space -------------------------------------------------------------------
const RES = 1.5;
const RW = Math.ceil((X1 - X0) / RES), RH = Math.ceil((Y1 - Y0) / RES);
const LL_BOX = [55, -2, 110, 45];
function burn(raster, geometry, value) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  for (const poly of polys) {
    let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
    for (const [lon, lat] of poly[0]) { minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon); minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat); }
    if (maxLon < LL_BOX[0] || minLon > LL_BOX[2] || maxLat < LL_BOX[1] || minLat > LL_BOX[3]) continue;
    const rows = new Map();
    for (const ring of poly) {
      let prev = null;
      for (const [lon0, lat0] of ring) {
        const lon = Math.max(LL_BOX[0], Math.min(LL_BOX[2], lon0)), lat = Math.max(LL_BOX[1], Math.min(LL_BOX[3], lat0));
        const [x, y] = project(lon, lat);
        const p = [(x - X0) / RES, (Y1 - y) / RES];
        if (prev) {
          const [ax, ay] = prev, [bx, by] = p;
          if (ay !== by) {
            const yLo = Math.ceil(Math.min(ay, by) - 0.5), yHi = Math.floor(Math.max(ay, by) - 0.5);
            for (let yy = Math.max(0, yLo); yy <= Math.min(RH - 1, yHi); yy++) {
              const sy = yy + 0.5;
              if ((sy >= ay && sy < by) || (sy >= by && sy < ay)) {
                if (!rows.has(yy)) rows.set(yy, []);
                rows.get(yy).push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
              }
            }
          }
        }
        prev = p;
      }
    }
    for (const [yy, xs] of rows) {
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(RW - 1, Math.floor(xs[k + 1] - 0.5));
        for (let xx = a; xx <= b; xx++) raster[yy * RW + xx] = value;
      }
    }
  }
}
const rAt = (raster, x, y) => {
  const px = Math.floor((x - X0) / RES), py = Math.floor((Y1 - y) / RES);
  return px < 0 || py < 0 || px >= RW || py >= RH ? 0 : raster[py * RW + px];
};
function majority(raster, i) {
  const r = Math.floor(i / COLS), c = i % COLS, x = cx(c, r), y = cy(r);
  const counts = new Map();
  for (const [dx, dy] of SAMPLES) { const v = rAt(raster, x + dx, y + dy); if (v) counts.set(v, (counts.get(v) || 0) + 1); }
  let best = 0, bn = 0;
  for (const [v, k] of counts) if (k > bn) { best = v; bn = k; }
  return [best, bn];
}

// ---- land, lakes, glaciers -------------------------------------------------------------------------------------
const land = new Uint8Array(RW * RH);
for (const f of readJSON('ne/land.geojson').features) burn(land, f.geometry, 1);
const lake = new Uint8Array(RW * RH);
const lakeNames = [''];
for (const f of readJSON('ne/lakes.geojson').features) {
  const name = f.properties.name || '';
  let id = lakeNames.indexOf(name);
  if (id < 0) { id = lakeNames.length; lakeNames.push(name); }
  burn(lake, f.geometry, Math.min(255, id));
}
const glacier = new Uint8Array(RW * RH);
for (const f of readJSON('ne/glaciers.geojson').features) burn(glacier, f.geometry, 1);
log('land, lakes and glaciers rasterised');

// ---- states, districts and neighbouring countries --------------------------------------------------------------
const STATE_CODE = {
  'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', Assam: 'AS', Bihar: 'BR', Chhattisgarh: 'CT', Goa: 'GA', Gujarat: 'GJ', Haryana: 'HR', 'Himachal Pradesh': 'HP',
  Jharkhand: 'JH', Karnataka: 'KA', Kerala: 'KL', 'Madhya Pradesh': 'MP', Maharashtra: 'MH', Manipur: 'MN', Meghalaya: 'ML', Mizoram: 'MZ', Nagaland: 'NL', Odisha: 'OR',
  Punjab: 'PB', Rajasthan: 'RJ', Sikkim: 'SK', 'Tamil Nadu': 'TN', Telangana: 'TG', Tripura: 'TR', 'Uttar Pradesh': 'UP', Uttarakhand: 'UK', 'West Bengal': 'WB',
  'Andaman and Nicobar Islands': 'AN', 'Andaman and Nicobar': 'AN', Chandigarh: 'CH', 'Dadra and Nagar Haveli and Daman and Diu': 'DH', Delhi: 'DL', 'Jammu and Kashmir': 'JK', Ladakh: 'LA', Lakshadweep: 'LD', Puducherry: 'PY',
};
const UT = new Set(['AN', 'CH', 'DH', 'DL', 'JK', 'LA', 'LD', 'PY']);
const tidy = (s) => {
  const t = String(s || '').toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim().replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(And|Of)\b/g, (w) => w.toLowerCase());
  return { 'Nct of Delhi': 'Delhi', Orissa: 'Odisha', 'The Dadra and Nagar Haveli and Daman and Diu': 'Dadra and Nagar Haveli and Daman and Diu', 'Dadra and Nagar Haveli and Daman and Diu ': 'Dadra and Nagar Haveli and Daman and Diu' }[t] || t;
};
const states = [{ name: '', abbr: '' }];
const stateRaster = new Uint8Array(RW * RH);
for (const f of readJSON('admin/states.geojson').features) {
  let name = tidy(f.properties.STNAME_SH || f.properties.STNAME);
  if (/Dadra|Daman/.test(name)) name = 'Dadra and Nagar Haveli and Daman and Diu';
  let id = states.findIndex((s) => s.name === name);
  if (id < 0) { id = states.length; states.push({ name, abbr: STATE_CODE[name] || name.slice(0, 2).toUpperCase(), pop: 0 }); }
  burn(stateRaster, f.geometry, id);
}
const missing = states.slice(1).filter((s) => !STATE_CODE[s.name]).map((s) => s.name);
if (missing.length) log('WARNING no state code for', missing.join(', '));
const districts = [{ name: '', state: 0, pop: 0 }];
const districtRaster = new Uint16Array(RW * RH);
for (const f of readJSON('admin/districts.geojson').features) {
  const id = districts.length;
  districts.push({ name: tidy(f.properties.district), state: 0, pop: 0 });
  burn(districtRaster, f.geometry, id);
}
// Neighbouring countries, with borders as India shows them (Natural Earth's India point-of-view edition).
const foreign = [{ name: '', country: '' }];
const foreignRaster = new Uint8Array(RW * RH);
for (const f of readJSON('ne/countries_ind.geojson').features) {
  const p = f.properties;
  if (p.ADM0_A3 === 'IND') continue;
  const id = foreign.length;
  foreign.push({ name: p.NAME, country: p.NAME });
  burn(foreignRaster, f.geometry, Math.min(255, id));
}
log(`${states.length - 1} states and union territories, ${districts.length - 1} districts`);

// ---- elevation mosaic (zoom 7 terrarium tiles) ---------------------------------------------------------------
const EZ = 7;
const tiles = fs.readdirSync(path.join(RAW, 'elev')).map((f) => f.match(/^7-(\d+)-(\d+)\.png$/)).filter(Boolean).map((m) => [+m[1], +m[2]]);
const EX0 = Math.min(...tiles.map((t) => t[0])), EX1 = Math.max(...tiles.map((t) => t[0])), EY0 = Math.min(...tiles.map((t) => t[1])), EY1 = Math.max(...tiles.map((t) => t[1]));
const EW = (EX1 - EX0 + 1) * 256, EH = (EY1 - EY0 + 1) * 256;
const elevGrid = new Float32Array(EW * EH);
for (const [tx, ty] of tiles) {
  const png = PNG.sync.read(fs.readFileSync(path.join(RAW, `elev/${EZ}-${tx}-${ty}.png`)));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const k = (y * 256 + x) * 4;
    elevGrid[((ty - EY0) * 256 + y) * EW + (tx - EX0) * 256 + x] = png.data[k] * 256 + png.data[k + 1] + png.data[k + 2] / 256 - 32768;
  }
}
const elevAt = (lon, lat) => {
  const s = 256 * 2 ** EZ;
  const px = ((lon + 180) / 360) * s - EX0 * 256;
  const py = ((1 - Math.log(Math.tan(lat * D) + 1 / Math.cos(lat * D)) / Math.PI) / 2) * s - EY0 * 256;
  const x0 = Math.floor(px - 0.5), y0 = Math.floor(py - 0.5), fx = px - 0.5 - x0, fy = py - 0.5 - y0;
  const g = (x, y) => elevGrid[Math.max(0, Math.min(EH - 1, y)) * EW + Math.max(0, Math.min(EW - 1, x))];
  return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
};
log('elevation mosaic', EW, '×', EH, `(${tiles.length} tiles)`);

// ---- NASA GIBS rasters: MODIS land cover and GPW population density -----------------------------------------
const BBOX = [66, 5, 99, 38];
function gibs(png, colormap, decode) {
  const img = PNG.sync.read(fs.readFileSync(path.join(RAW, png)));
  const colors = new Map();
  for (const m of fs.readFileSync(path.join(RAW, colormap), 'utf8').matchAll(/rgb="(\d+),(\d+),(\d+)"[^>]*sourceValue="([^"]+)"/g)) colors.set((+m[1] << 16) | (+m[2] << 8) | +m[3], decode(m[4]));
  const at = (lon, lat) => {
    const x = Math.floor(((lon - BBOX[0]) / (BBOX[2] - BBOX[0])) * img.width), y = Math.floor(((BBOX[3] - lat) / (BBOX[3] - BBOX[1])) * img.height);
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return undefined;
    const k = (y * img.width + x) * 4;
    if (img.data[k + 3] < 128) return undefined;
    return colors.get((img.data[k] << 16) | (img.data[k + 1] << 8) | img.data[k + 2]);
  };
  return { at, img, colors };
}
const LC_NAMES = ['', 'Evergreen needleleaf forest', 'Evergreen broadleaf forest', 'Deciduous needleleaf forest', 'Deciduous broadleaf forest', 'Mixed forest', 'Closed shrubland', 'Open shrubland', 'Woody savanna', 'Savanna', 'Grassland', 'Permanent wetland', 'Cropland', 'Urban and built-up', 'Cropland and natural mosaic', 'Snow and ice', 'Barren', 'Water'];
const LCG = gibs('modis/landcover.png', 'modis/colormap.xml', (v) => +v);
const lcAt = (lon, lat) => LCG.at(lon, lat) || 0;
// GPW bins like "[25.0,50.0)": use the bin's middle (geometric for wide bins).
const GPW = gibs('gpw/density.png', 'gpw/colormap.xml', (v) => {
  const m = v.match(/\[([\d.]+),([\d.]+)\)/);
  if (!m) { const o = v.match(/\[([\d.]+)/); return o && +o[1] < 1e6 ? +o[1] * 1.3 : undefined; }
  const a = +m[1], b = +m[2];
  if (b > a * 10 && a > 0) return a * 1.25; // open-ended top bin
  return a > 0 ? Math.sqrt(a * b) : b / 2;
});
log(`MODIS land cover ${LCG.img.width} px, ${LCG.colors.size} classes; GPW density ${GPW.colors.size} bins`);

// ---- WorldClim 2.1 climate normals --------------------------------------------------------------------------------
async function grid(file) {
  const tif = await fromFile(path.join(RAW, file));
  const img = await tif.getImage();
  const [w0, s0, e0, n0] = img.getBoundingBox();
  const W = img.getWidth(), H = img.getHeight();
  // Read only the window around the map.
  const wx0 = Math.floor(((LL_BOX[0] - w0) / (e0 - w0)) * W), wx1 = Math.ceil(((LL_BOX[2] - w0) / (e0 - w0)) * W);
  const wy0 = Math.floor(((n0 - LL_BOX[3]) / (n0 - s0)) * H), wy1 = Math.ceil(((n0 - LL_BOX[1]) / (n0 - s0)) * H);
  const [data] = await img.readRasters({ window: [wx0, wy0, wx1, wy1] });
  const ww = wx1 - wx0;
  return (lon, lat) => {
    const x = Math.floor(((lon - w0) / (e0 - w0)) * W) - wx0, y = Math.floor(((n0 - lat) / (n0 - s0)) * H) - wy0;
    if (x < 0 || y < 0 || x >= ww || y >= wy1 - wy0) return NaN;
    const v = data[y * ww + x];
    return v < -1e4 || Number.isNaN(v) ? NaN : v;
  };
}
const tmeanAt = await grid('worldclim/bio/wc2.1_5m_bio_1.tif');
const pptAt = await grid('worldclim/bio/wc2.1_5m_bio_12.tif');
log('WorldClim temperature and rainfall loaded');

// ---- per-hex sampling -------------------------------------------------------------------------------------------
const T = { OCEAN: 0, COAST: 1, LAKE: 2, GRASS: 3, PLAINS: 4, DESERT: 5, TUNDRA: 6, SNOW: 7 };
const F = { NONE: 0, FOREST: 1, WETFOREST: 2, MARSH: 3, FLOOD: 4, ICE: 5 };
const REL = { FLAT: 0, HILLS: 1, MOUNTAINS: 2 };
const terrain = new Uint8Array(N), feat = new Uint8Array(N), relief = new Uint8Array(N);
const elev = new Int16Array(N), elevRange = new Uint16Array(N), ppt = new Uint16Array(N), tmean = new Int16Array(N);
const lc = new Uint8Array(N), forestShare = new Uint8Array(N), cropShare = new Uint8Array(N), urbanShare = new Uint8Array(N);
const owner = new Uint8Array(N), foreignOwner = new Uint8Array(N), county = new Uint16Array(N), park = new Uint8Array(N), lakeId = new Uint8Array(N);
const river = new Uint8Array(N), density = new Float32Array(N);

for (let i = 0; i < N; i++) {
  const r = Math.floor(i / COLS), c = i % COLS, x = cx(c, r), y = cy(r);
  const [lon, lat] = unproject(x, y);
  let landN = 0, lakeN = 0, glN = 0, e = 0, eMin = Infinity, eMax = -Infinity, dSum = 0, dN = 0;
  const lcCount = new Uint8Array(18);
  let pSum = 0, pN = 0, tSum = 0, tN = 0;
  for (const [dx, dy] of SAMPLES) {
    const sx = x + dx, sy = y + dy;
    const [slon, slat] = unproject(sx, sy);
    const isLand = rAt(land, sx, sy) && !rAt(lake, sx, sy);
    if (rAt(land, sx, sy)) landN++;
    if (rAt(lake, sx, sy)) lakeN++;
    if (rAt(glacier, sx, sy)) glN++;
    const ev = elevAt(slon, slat);
    e += ev;
    if (isLand) { eMin = Math.min(eMin, ev); eMax = Math.max(eMax, ev); }
    lcCount[lcAt(slon, slat)]++;
    const p = pptAt(slon, slat), t = tmeanAt(slon, slat);
    if (!Number.isNaN(p)) { pSum += p; pN++; }
    if (!Number.isNaN(t)) { tSum += t; tN++; }
    const dv = GPW.at(slon, slat);
    if (dv !== undefined) { dSum += dv; dN++; }
  }
  const S = SAMPLES.length;
  elev[i] = Math.max(-32000, Math.min(32000, Math.round(e / S)));
  elevRange[i] = Number.isFinite(eMax) ? Math.round(eMax - eMin) : 0;
  ppt[i] = pN ? Math.min(65000, Math.round(pSum / pN)) : 0;
  density[i] = dN ? dSum / dN : 0;
  let lcBest = 0;
  for (let k = 1; k < 17; k++) if (lcCount[k] > 0 && (lcBest === 0 || lcCount[k] > lcCount[lcBest])) lcBest = k;
  lc[i] = lcBest;
  forestShare[i] = Math.round(((lcCount[1] + lcCount[2] + lcCount[3] + lcCount[4] + lcCount[5] + lcCount[8] * 0.6) / S) * 100);
  cropShare[i] = Math.round(((lcCount[12] + lcCount[14] * 0.6) / S) * 100);
  urbanShare[i] = Math.round((lcCount[13] / S) * 100);
  owner[i] = majority(stateRaster, i)[0];
  foreignOwner[i] = owner[i] ? 0 : majority(foreignRaster, i)[0];
  county[i] = owner[i] ? majority(districtRaster, i)[0] : 0;
  const [lk] = majority(lake, i);

  if (landN - lakeN < S / 2 && !(owner[i] && landN >= 4)) {
    if (lakeN >= landN / 2 && lakeN >= 4) { terrain[i] = T.LAKE; lakeId[i] = lk; }
    else terrain[i] = elev[i] > -200 ? T.COAST : T.OCEAN;
    tmean[i] = tN ? Math.round((tSum / tN) * 10) : 250;
    continue;
  }
  const p = pN ? pSum / pN : 1000;
  const t = tN ? tSum / tN : 26 - 6 * Math.max(0, elev[i]) / 1000;
  tmean[i] = Math.round(t * 10);
  if (glN >= S / 2 || lcBest === 15) { terrain[i] = T.SNOW; feat[i] = F.ICE; }
  else if (t < 1.5) terrain[i] = T.TUNDRA;
  else if (p < 300 || lcBest === 16) terrain[i] = T.DESERT;
  else if (p < 750) terrain[i] = T.PLAINS;
  else terrain[i] = T.GRASS;
  const rng = elevRange[i];
  if (rng > 1100 || (rng > 650 && elev[i] > 2500)) relief[i] = REL.MOUNTAINS;
  else if (rng > 260 || (rng > 170 && elev[i] > 1500)) relief[i] = REL.HILLS;
  if (terrain[i] !== T.SNOW) {
    if (lcCount[11] >= 3) feat[i] = F.MARSH;
    else if (forestShare[i] >= 45) feat[i] = t > 21 && p > 1500 ? F.WETFOREST : F.FOREST;
  }
}
log('hexes sampled');
const isWater = (t) => t <= T.LAKE;
for (let i = 0; i < N; i++) if (terrain[i] === T.OCEAN && neighbours(i).some((j) => !isWater(terrain[j]))) terrain[i] = T.COAST;

// ---- rivers ---------------------------------------------------------------------------------------------------------
const rivers = [];
const riverSeen = new Set();
for (const f of readJSON('ne/rivers.geojson').features) {
  const p = f.properties;
  if (!/River/.test(p.featurecla || '') || (p.scalerank ?? 99) > 9) continue;
  const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
  for (const line of lines) {
    if (!line.some(([lon, lat]) => lon > 62 && lon < 102 && lat > 4 && lat < 40)) continue;
    const pts = [];
    let last = null;
    for (const [lon, lat] of line) {
      const [x, y] = project(lon, lat);
      if (x < X0 - 50 || x > X1 + 50 || y < Y0 - 50 || y > Y1 + 50) continue;
      if (last && Math.hypot(x - last[0], y - last[1]) < 2.5) continue;
      pts.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
      last = [x, y];
    }
    if (pts.length < 4) continue;
    const key = `${p.name}:${pts.slice(0, 4).join(',')}`;
    if (riverSeen.has(key)) continue;
    riverSeen.add(key);
    const width = Math.max(1, Math.min(6, 10 - (p.scalerank ?? 9)));
    rivers.push({ name: p.name || '', w: width, pts });
    for (let k = 2; k < pts.length; k += 2) {
      const ax = pts[k - 2], ay = pts[k - 1], bx = pts[k], by = pts[k + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 3);
      for (let s = 0; s <= steps; s++) {
        const ci = cellAt(ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps);
        if (ci >= 0 && width >= 2) river[ci] = Math.max(river[ci], width);
      }
    }
  }
}
for (let i = 0; i < N; i++) if (river[i] >= 2 && (terrain[i] === T.DESERT || terrain[i] === T.PLAINS) && relief[i] === REL.FLAT && ppt[i] < 500) feat[i] = F.FLOOD;
log(`${rivers.length} river lines`);

// ---- population: GPW 2020 density summed over each district's hexes ---------------------------------------------
for (let i = 0; i < N; i++) {
  if (!owner[i] || isWater(terrain[i])) continue;
  const p = density[i] * HEX_AREA;
  states[owner[i]].pop += p;
  if (county[i]) { districts[county[i]].pop += p; if (!districts[county[i]].state) districts[county[i]].state = owner[i]; }
}
for (const s of states) s.pop = Math.round(s.pop);
for (const d of districts) d.pop = Math.round(d.pop);

// ---- cities: GeoNames towns (populations mostly from Census 2011), state capitals ------------------------------------
const tsv = (f) => fs.readFileSync(path.join(RAW, f), 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'));
const capitals = new Map();
for (const r of tsv('geonames/IN/IN.txt')) if (r[7] === 'PPLA' || r[7] === 'PPLC') capitals.set(r[0], r[7] === 'PPLC' ? 2 : 1);
const cities = [], foreignCities = [];
const NEIGHBOURS = { PK: 'Pakistan', NP: 'Nepal', BD: 'Bangladesh', LK: 'Sri Lanka', MM: 'Myanmar', BT: 'Bhutan', CN: 'China', AF: 'Afghanistan' };
for (const r of tsv('geonames/cities15000/cities15000.txt')) {
  const [id, name, ascii, , lat, lon, , fcode, cc, , , , , , pop] = r;
  if (cc === 'IN') {
    // GeoNames sometimes gives a town its district's population, so it only supplies towns under a million;
    // the big cities come from Natural Earth's urban agglomeration figures below. PPLX = neighbourhoods.
    if (fcode === 'PPLX') continue;
    if ((+pop >= 100000 && +pop < 1000000) || capitals.has(id)) cities.push({ name, pop: Math.min(+pop, 999999), lat: +lat, lon: +lon, capital: capitals.get(id) || 0, fcode, source: 'gn' });
  } else if (NEIGHBOURS[cc] && +pop >= 1000000 && /^PPL/.test(fcode)) foreignCities.push({ name: ascii || name, country: NEIGHBOURS[cc], pop: +pop, lat: +lat, lon: +lon, foreign: true });
}
for (const f of readJSON('ne/places.geojson').features) {
  const p = f.properties;
  // A few entries carry a bogus agglomeration figure (Amaravati: 5.8M max vs 103k min); fall back to the city figure.
  const pop = p.POP_MAX > 20 * p.POP_MIN ? p.POP_MIN : p.POP_MAX;
  if (p.ADM0NAME === 'India' && pop >= 750000) cities.push({ name: p.NAME, pop, lat: p.LATITUDE, lon: p.LONGITUDE, capital: 0, source: 'ne' });
}
// Capitals too small for cities15000 (Kavaratti, Dispur sits inside Guwahati) come from the full India file.
for (const r of tsv('geonames/IN/IN.txt')) if (capitals.has(r[0]) && !cities.some((c) => c.name === r[1])) cities.push({ name: r[1], pop: +r[14] || 10000, lat: +r[4], lon: +r[5], capital: capitals.get(r[0]) });
cities.sort((a, b) => b.pop - a.pop);
const cityAt = new Int16Array(N).fill(-1);
const kept = [];
for (const c of [...cities, ...foreignCities]) {
  const i = cellAtLL(c.lon, c.lat);
  if (i < 0) continue;
  if (!c.foreign && !owner[i] && !neighbours(i).some((j) => owner[j])) continue;
  if (cityAt[i] >= 0) {
    const host = kept[cityAt[i]];
    // The same place from both sources (Natural Earth and GeoNames): keep one, carry the capital flag.
    if (host.name === c.name || Math.abs(host.lat - c.lat) + Math.abs(host.lon - c.lon) < 0.02) { host.capital = Math.max(host.capital || 0, c.capital || 0); continue; }
    host.metro = (host.metro || host.pop) + c.pop;
    (host.suburbs ||= []).push(c.name);
    if (c.capital) host.capital = Math.max(host.capital || 0, c.capital);
    continue;
  }
  let j = i;
  if (isWater(terrain[j])) { const l2 = neighbours(i).find((k) => !isWater(terrain[k]) && cityAt[k] < 0); if (l2 !== undefined) j = l2; }
  if (cityAt[j] >= 0) continue;
  cityAt[j] = kept.length;
  kept.push({ ...c, cell: j });
}
// A capital that lands next to a much bigger city (New Delhi by Delhi) is folded into it.
for (const c of kept) {
  if (!c.capital || c.foreign || c.merged) continue;
  const [x, y] = project(c.lon, c.lat);
  const big = kept.find((o) => o !== c && !o.foreign && !o.merged && o.pop > c.pop * 3 && Math.hypot(...project(o.lon, o.lat).map((v, k) => v - [x, y][k])) < 25);
  if (big) { big.capital = Math.max(big.capital || 0, c.capital); if (big.name !== c.name) { (big.suburbs ||= []).push(c.name); big.metro = (big.metro || big.pop) + c.pop; } c.merged = true; cityAt[c.cell] = -1; }
}
for (let k = kept.length - 1; k >= 0; k--) if (kept[k].merged) kept.splice(k, 1);
cityAt.fill(-1);
kept.forEach((c, k) => { cityAt[c.cell] = k; });
for (const c of kept) {
  if (c.foreign) continue;
  // State from the city's own point (small territories like Delhi can lose their hex to a neighbour).
  const [x, y] = project(c.lon, c.lat);
  let o = rAt(stateRaster, x, y) || owner[c.cell];
  if (!o) o = owner[neighbours(c.cell).find((j) => owner[j])] || 0;
  c.state = states[o]?.abbr || '';
}
log(`${kept.length} cities kept (${cities.length} Indian towns ≥ 100k plus capitals, ${foreignCities.length} neighbouring cities ≥ 1M)`);

// ---- resources ----------------------------------------------------------------------------------------------------
const resources = [];
const resAt = new Int16Array(N).fill(-1);
const hash = (i, salt = 0) => { let h = (i * 2654435761 + salt * 97) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
function place(i, res, priority) {
  if (i < 0 || (isWater(terrain[i]) && !res.water)) return false;
  if (cityAt[i] >= 0 && !res.underCity) return false;
  const cur = resAt[i];
  if (cur >= 0 && resources[cur].priority >= priority) { (resources[cur].also ||= []).push(res.type); return false; }
  if (cur >= 0) resources[cur].dropped = true;
  resAt[i] = resources.length;
  resources.push({ ...res, cell: i, priority });
  return true;
}
function csv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, k) => [h, r[k]])));
}

// Minerals: USGS MRDS deposits in India (producers, past producers, plants and prospects), weighted by status.
const MINERALS = [
  ['manganese', /^Manganese/], ['bauxite', /^Alumin/], ['chromite', /^Chrom/], ['iron', /^Iron/], ['phosphate', /^Phosph/], ['copper', /^Copper/],
  ['lead', /^(Lead|Zinc)/], ['gold', /^Gold/], ['silver', /^Silver/], ['graphite', /^Graphite/], ['titanium', /^(Titanium|Zirconium|REE|Thorium)/], ['uranium', /^Uranium/],
];
const STATUS_W = { Producer: 3, 'Past Producer': 2, Plant: 1.5, Prospect: 1, Occurrence: 0.6 };
const minByCell = new Map();
let mrdsN = 0;
for (const r of csv(fs.readFileSync(path.join(RAW, 'usgs/mrds/mrds.csv'), 'latin1'))) {
  if (r.country !== 'India') continue;
  const commod = r.commod1 || r.commod2 || r.commod3 || '';
  const kind = MINERALS.find(([, re]) => re.test(commod));
  if (!kind) continue;
  const i = cellAtLL(+r.longitude, +r.latitude);
  if (i < 0 || !owner[i]) continue;
  mrdsN++;
  const w = (STATUS_W[r.dev_stat] ?? 0.5) * (r.prod_size === 'L' ? 3 : r.prod_size === 'M' ? 1.5 : 1);
  const m = minByCell.get(i) || new Map();
  const e = m.get(kind[0]) || { w: 0, n: 0, best: '', bestW: 0, status: new Set() };
  e.w += w; e.n++; e.status.add(r.dev_stat);
  if (w > e.bestW) { e.best = r.site_name; e.bestW = w; }
  m.set(kind[0], e);
  minByCell.set(i, m);
}
for (const [i, m] of minByCell) {
  let best = null;
  for (const [k, e] of m) if (!best || e.w > best[1].w) best = [k, e];
  const [k, e] = best;
  if (e.w < 1.5) continue;
  place(i, { type: k, name: e.best, detail: `${e.n} deposit${e.n > 1 ? 's' : ''} (${[...e.status].join(', ').toLowerCase()})`, value: Math.round(e.w * 10) / 10, source: 'USGS Mineral Resources Data System' }, 5 + Math.log10(e.w));
}
log(`${mrdsN} USGS deposit records in India`);

// GeoNames: tea and rubber estates, oil fields, collieries and named mines.
const estates = { tea: new Map(), rubber: new Map() };
let gnN = 0;
for (const r of tsv('geonames/IN/IN.txt')) {
  const [, name, , , lat, lon, , code] = r;
  const lname = name.toLowerCase();
  let type = null, prio = 4, src = 'GeoNames';
  if (code === 'ESTT' || (code === 'EST' && /\btea\b/.test(lname))) type = 'tea';
  else if (code === 'ESTR' || (code === 'EST' && /rubber/.test(lname))) type = 'rubber';
  else if (code === 'EST' && /coffee/.test(lname)) type = 'coffee';
  else if (code === 'OILF' || /oil ?field/.test(lname)) { type = 'oil'; prio = 8; }
  else if (code === 'GASF' || /gas ?field/.test(lname)) { type = 'gas'; prio = 8; }
  else if (code === 'MNC' || /collier|coal ?field|coal mine/.test(lname)) { type = 'coal'; prio = 7; }
  else if (/^MN/.test(code)) {
    if (/gold/.test(lname)) { type = 'gold'; prio = 7; }
    else if (/iron/.test(lname)) { type = 'iron'; prio = 7; }
    else if (/copper/.test(lname)) { type = 'copper'; prio = 7; }
    else if (/diamond/.test(lname)) { type = 'diamonds'; prio = 7; }
    else if (/marble/.test(lname)) { type = 'marble'; prio = 5; }
  }
  if (!type) continue;
  const i = cellAtLL(+lon, +lat);
  if (i < 0 || (!owner[i] && !(type === 'oil' || type === 'gas'))) continue;
  gnN++;
  if (type === 'tea' || type === 'rubber') { const e = estates[type].get(i) || { n: 0, name }; e.n++; estates[type].set(i, e); continue; }
  place(i, { type, water: type === 'oil' || type === 'gas', name, detail: { OILF: 'oil field development area', MNC: 'coal mine' }[code] || (code === 'EST' ? 'plantation estate' : 'named mine'), source: src }, prio);
}
for (const [type, m] of Object.entries(estates)) for (const [i, e] of m) place(i, { type, name: e.name, detail: `${e.n} ${type} estate${e.n > 1 ? 's' : ''} in this hex`, value: e.n, source: 'GeoNames plantation estates' }, 4 + e.n * 0.1);
log(`${gnN} GeoNames estates, fields and mines`);

// Power plants (WRI Global Power Plant Database): improvements, plus coal where pithead stations cluster.
const improvements = [];
const powerByCell = new Map();
let wriN = 0;
for (const p of csv(fs.readFileSync(path.join(RAW, 'wri/gppd.csv'), 'utf8'))) {
  if (p.country !== 'IND') continue;
  const i = cellAtLL(+p.longitude, +p.latitude);
  if (i < 0 || !owner[i]) continue;
  wriN++;
  const mw = +p.capacity_mw || 0;
  const e = powerByCell.get(i) || { mw: 0, by: {}, top: null };
  e.mw += mw;
  e.by[p.primary_fuel] = (e.by[p.primary_fuel] || 0) + mw;
  if (!e.top || mw > +e.top.capacity_mw) e.top = p;
  powerByCell.set(i, e);
}
// India's coal belt: Jharkhand, Odisha, Chhattisgarh, eastern Madhya Pradesh, Telangana, West Bengal, eastern Maharashtra.
const COAL_STATES = new Set(['JH', 'OR', 'CT', 'MP', 'TG', 'WB', 'MH']);
for (const [i, e] of powerByCell) {
  const fuel = Object.entries(e.by).sort((a, b) => b[1] - a[1])[0][0];
  const kind = { Nuclear: 'nuclear', Hydro: 'hydro', Wind: 'wind', Solar: 'solar', Coal: 'coalplant', Gas: 'gasplant', Oil: 'power', Biomass: 'power' }[fuel] || 'power';
  const min = { nuclear: 1, hydro: 300, wind: 150, solar: 150 }[kind] ?? 1000;
  if (e.by[fuel] >= min) improvements.push({ type: kind, cell: i, name: e.top.name, detail: `${Math.round(e.mw).toLocaleString('en-US')} MW in this hex (${Object.entries(e.by).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k.toLowerCase()} ${Math.round(v)}`).join(', ')})`, mw: Math.round(e.mw), source: 'WRI Global Power Plant Database v1.3' });
  // Big coal stations in the coal belt sit at the pithead: mark the coalfield.
  const st = states[owner[i]]?.abbr;
  if ((e.by.Coal || 0) >= 1500 && COAL_STATES.has(st)) place(i, { type: 'coal', name: `Coalfield near ${e.top.name}`, detail: `${Math.round(e.by.Coal).toLocaleString('en-US')} MW of coal-fired pithead capacity`, value: Math.round(e.by.Coal), source: 'Derived: WRI power plants in the coal belt' }, 6.5);
}
log(`${wriN} WRI power plants`);

// Farming, from satellite cropland and WorldClim climate: what grows where.
for (let i = 0; i < N; i++) {
  if (isWater(terrain[i]) || !owner[i] || relief[i] === REL.MOUNTAINS) continue;
  const p = ppt[i], t = tmean[i] / 10, h = hash(i, 3), e = elev[i];
  const [lon, lat] = unproject(cx(i % COLS, Math.floor(i / COLS)), cy(Math.floor(i / COLS)));
  const src = 'Derived: MODIS land cover + WorldClim climate';
  const d = (what) => `${cropShare[i]}% cropland, ${p} mm rain, ${t.toFixed(1)} °C`;
  // Hill crops first: coffee and spices in the Western Ghats.
  if (lat < 15.8 && lon < 78.5 && e > 600 && e < 1700 && p > 1400 && forestShare[i] >= 20 && h < 0.35) { place(i, { type: 'coffee', name: 'Coffee plantations', detail: `${e} m up, ${p} mm rain`, source: src }, 3); continue; }
  if (lat < 12.8 && lon < 78 && p > 1800 && e < 1200 && h < 0.3) { place(i, { type: 'spices', name: 'Pepper and cardamom', detail: `${p} mm rain, ${t.toFixed(1)} °C`, source: src }, 3); continue; }
  if (cropShare[i] < 45) {
    if ([10, 9, 8, 7, 6].includes(lc[i]) && p >= 300 && p < 1200 && h < 0.1) place(i, { type: 'cattle', name: 'Cattle and dairy', detail: `${LC_NAMES[lc[i]].toLowerCase()}, ${p} mm rain`, source: src }, 1);
    continue;
  }
  if (lat > 21.5 && lat < 27.2 && lon > 85 && lon < 92.5 && p > 1400 && e < 200 && h < 0.2) place(i, { type: 'jute', name: 'Jute', detail: d(), source: src }, 3);
  else if (p >= 1100 && t > 20 && h < 0.2) place(i, { type: 'rice', name: 'Paddy fields', detail: d(), source: src }, 2);
  else if (lat > 23 && p >= 350 && p < 1100 && t < 26.5 && h < 0.2) place(i, { type: 'wheat', name: 'Wheat', detail: d(), source: src }, 2);
  else if (lat > 15 && lat < 23.5 && lon < 80.5 && p >= 500 && p < 1100 && h < 0.16) place(i, { type: 'cotton', name: 'Cotton (black soil)', detail: d(), source: src }, 3);
  else if (lat > 15.5 && lat < 30.5 && p >= 600 && p < 1300 && h < 0.1) place(i, { type: 'sugarcane', name: 'Sugarcane', detail: d(), source: src }, 2);
  else if (p >= 900 && t > 20 && h < 0.12) place(i, { type: 'rice', name: 'Paddy fields', detail: d(), source: src }, 2);
}
// Fish on the shelf by India's coasts.
for (let i = 0; i < N; i++) if (terrain[i] === T.COAST && elev[i] > -150 && neighbours(i).some((j) => owner[j]) && hash(i, 11) < 0.14) place(i, { type: 'fish', water: true, name: 'Fishing grounds', detail: `continental shelf, ${-elev[i]} m deep`, source: 'Derived: AWS Terrain Tiles bathymetry' }, 1);
const resList = resources.filter((r) => !r.dropped);
resAt.fill(-1);
resList.forEach((r, k) => { resAt[r.cell] = k; delete r.priority; });
log(`${resList.length} resources: ${Object.entries(resList.reduce((a, r) => ((a[r.type] = (a[r.type] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', ')}`);
log(`${improvements.length} improvements: ${Object.entries(improvements.reduce((a, r) => ((a[r.type] = (a[r.type] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', ')}`);

// ---- natural wonders: national parks (GeoNames) and the great peaks ------------------------------------------------
const wonders = [];
const parkNames = [''];
for (const r of tsv('geonames/IN/IN.txt')) {
  const [, name, , , lat, lon, , code] = r;
  if (code !== 'PRK' || !/National Park|Tiger Reserve|Biosphere/.test(name)) continue;
  const i = cellAtLL(+lon, +lat);
  if (i < 0 || !owner[i] || isWater(terrain[i]) || wonders.some((w) => w.cell === i || w.name === name)) continue;
  park[i] = parkNames.length;
  parkNames.push(name);
  wonders.push({ type: 'park', name, cell: i, cells: 1, source: 'GeoNames protected areas' });
}
const peakSeen = new Set();
const addPeak = (name, lon, lat, h, src) => {
  const i = cellAtLL(lon, lat);
  if (i < 0 || h < 6500 || peakSeen.has(name) || wonders.some((w) => w.cell === i)) return;
  if (!owner[i]) return;
  peakSeen.add(name);
  wonders.push({ type: 'peak', name, elevation: Math.round(h), cell: i, source: src });
};
for (const f of readJSON('ne/peaks.geojson').features) { const p = f.properties; if (p.featurecla === 'mountain' && p.name) addPeak(p.name, ...f.geometry.coordinates, p.elevation, 'Natural Earth elevation points'); }
for (const r of tsv('geonames/IN/IN.txt')) if ((r[7] === 'MT' || r[7] === 'PK') && +r[15] >= 7000) addPeak(r[1], +r[5], +r[4], +r[15], 'GeoNames');
log(`${wonders.length} natural wonders`);

// ---- region labels ------------------------------------------------------------------------------------------------
const labels = [];
for (const f of readJSON('ne/regions.geojson').features) {
  const p = f.properties;
  if (!/Range\/mtn|Desert|Plain|Plateau|Basin|Valley|Lowland|Delta|Island group|Peninsula/.test(p.FEATURECLA) || p.SCALERANK > 5) continue;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let sx = 0, sy = 0, sn = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const poly of polys) for (const [lon, lat] of poly[0]) { const [x, y] = project(lon, lat); sx += x; sy += y; sn++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const x = sx / sn, y = sy / sn;
  if (x < X0 || x > X1 || y < Y0 || y > Y1) continue;
  const i = cellAt(x, y);
  if (i < 0 || (!owner[i] && !foreignOwner[i])) continue;
  const nice = p.NAME.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase()).replace(/\bRa\.?$/, 'Range').replace(/\bMts\.?/, 'Mountains').replace(/\bOf\b/, 'of');
  labels.push({ name: nice, kind: p.FEATURECLA, x: Math.round(x), y: Math.round(y), span: Math.round(Math.max(maxX - minX, maxY - minY)), rank: p.SCALERANK });
}
log(`${labels.length} region labels`);

// ---- state colours ------------------------------------------------------------------------------------------------
const adj = states.map(() => new Set());
for (let i = 0; i < N; i++) if (owner[i]) for (const j of neighbours(i)) if (owner[j] && owner[j] !== owner[i]) { adj[owner[i]].add(owner[j]); adj[owner[j]].add(owner[i]); }
const PALETTE = 9;
for (const s of states.map((_, k) => k).slice(1).sort((a, b) => adj[b].size - adj[a].size)) {
  const used = new Set([...adj[s]].map((k) => states[k].color).filter((v) => v != null));
  let c = (s * 5) % PALETTE;
  for (let k = 0; k < PALETTE && used.has(c); k++) c = (c + 1) % PALETTE;
  states[s].color = c;
}
for (const s of states) s.cells = 0;
for (let i = 0; i < N; i++) if (owner[i]) states[owner[i]].cells++;
for (const k of kept) { const s = states[owner[k.cell]]; if (s && !k.foreign) s.cities = (s.cities || 0) + 1; }

// ---- write --------------------------------------------------------------------------------------------------------
fs.mkdirSync(OUT, { recursive: true });
const b64 = (arr) => Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength).toString('base64');
const statesOut = states.map((s) => ({ name: s.name, abbr: s.abbr, pop: s.pop || 0, color: s.color ?? 0, cells: s.cells || 0, cities: s.cities || 0, ut: UT.has(s.abbr) || undefined }));
const out = {
  meta: {
    region: 'india', title: 'India', generated: new Date().toISOString().slice(0, 10), cols: COLS, rows: ROWS, size: SIZE, x0: X0, y1: Y1,
    projection: { name: 'Albers equal-area conic', ...PROJ, units: 'km' },
    terrain: Object.keys(T), features: Object.keys(F), relief: Object.keys(REL), landcover: LC_NAMES,
    text: {
      subdivision: 'District', subdivisions: 'districts', states: `${statesOut.filter((s) => s.cells && !s.ut).length} states and ${statesOut.filter((s) => s.cells && s.ut).length} union territories`,
      climate: 'WorldClim 2.1, 1970–2000', people: 'District population density (NASA SEDAC GPWv4, 2020)', popYear: 'GPW 2020 estimate',
      cityPop: 'Population', citySource: 'Natural Earth urban agglomeration estimates for cities over 750k; GeoNames (mostly 2011 Census) for smaller towns', foreignSource: 'GeoNames gazetteer',
      rainMax: 3500, borders: 'Borders as officially depicted by India (Survey of India based boundaries; Natural Earth India point of view).',
    },
    camera: { target: [100, 0, 80], position: [100, 4300, 1750] },
  },
  layers: {
    terrain: b64(terrain), feature: b64(feat), relief: b64(relief), elev: b64(elev), elevRange: b64(elevRange), ppt: b64(ppt), tmean: b64(tmean),
    landcover: b64(lc), forest: b64(forestShare), crop: b64(cropShare), urban: b64(urbanShare), owner: b64(owner), foreign: b64(foreignOwner),
    county: b64(county), river: b64(river), lake: b64(lakeId), park: b64(park),
  },
  states: statesOut,
  counties: districts.map((d) => [d.name, d.state, d.pop]),
  foreign: foreign.map((f) => [f.name, f.country]),
  lakes: lakeNames,
  parks: parkNames,
  cities: kept.map((c) => ({ name: c.name, state: c.state || '', country: c.country, pop: c.pop, metro: c.metro, suburbs: c.suburbs?.slice(0, 6), capital: c.capital || 0, cell: c.cell, foreign: !!c.foreign })),
  resources: resList.map((r) => ({ type: r.type, cell: r.cell, name: r.name, detail: r.detail, value: r.value, also: r.also ? [...new Set(r.also)].slice(0, 3) : undefined, source: r.source })),
  improvements,
  wonders,
  rivers,
  labels,
  sources: [
    ['Elevation and bathymetry', 'AWS Terrain Tiles (Mapzen terrarium; SRTM, GMTED2010, ETOPO1)', `${tiles.length} tiles at zoom ${EZ}`],
    ['Land cover', 'NASA GIBS, MODIS Combined L3 IGBP Land Cover Type (annual, 2023)', `${LCG.img.width} × ${LCG.img.height} px`],
    ['Rainfall and temperature', 'WorldClim 2.1 bioclimatic normals, 1970–2000, 5 arc-minutes', 'annual precipitation (bio12), mean temperature (bio1)'],
    ['Population density', 'NASA SEDAC Gridded Population of the World v4, 2020 (via NASA GIBS)', 'summed per hex, district and state'],
    ['States, UTs and districts', 'Official India boundaries (datta07/INDIAN-SHAPEFILES); Natural Earth India point of view for neighbours', `${districts.length - 1} districts`],
    ['Cities', 'Natural Earth populated places (agglomerations ≥ 750k); GeoNames (CC BY 4.0) towns 100k–1M, mostly 2011 Census', `${cities.length} places`],
    ['Estates, parks, peaks, oil fields', 'GeoNames gazetteer (CC BY 4.0)', 'tea and rubber estates, national parks, 7,000 m peaks'],
    ['Power plants', 'WRI Global Power Plant Database v1.3', `${wriN} Indian plants`],
    ['Minerals', 'USGS Mineral Resources Data System (MRDS)', `${mrdsN} Indian deposit records`],
    ['Land, water, rivers, regions', 'Natural Earth 1:10m', `${rivers.length} river lines`],
  ],
};
const json = JSON.stringify(out);
fs.writeFileSync(path.join(OUT, 'india.json'), json);
log(`public/map/india.json ${(json.length / 1048576).toFixed(2)} MB (${(zlib.gzipSync(json).length / 1048576).toFixed(2)} MB gzipped)`);
log(`${[...owner].filter(Boolean).length} Indian hexes, ${kept.filter((c) => !c.foreign).length} Indian cities; state pop total ${(statesOut.reduce((a, s) => a + s.pop, 0) / 1e9).toFixed(3)} bn`);

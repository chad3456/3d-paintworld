// Turns the raw public datasets in data/raw into the hex map the game loads (public/map/map.json).
//
// Every hex is ~24 km across on an Albers equal-area projection of the lower 48. For each hex we sample:
// elevation (AWS Terrain Tiles), land cover (NASA MODIS), 1991–2020 rainfall and temperature (PRISM),
// land and water, state and county (Natural Earth, us-atlas) and then decide terrain, features and yields
// with rules in the spirit of 4X strategy games. Cities come from Census 2024 estimates, resources from EIA
// energy layers and the USGS mineral deposit database.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { fromFile } from 'geotiff';
import * as shapefile from 'shapefile';
import { feature } from 'topojson-client';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(root, 'data/raw');
const OUT = path.join(root, 'public/map');
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s]`, ...a);
const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));

// ---- projection: Albers equal-area conic, the usual one for the lower 48 (km) ------------------------------
const R = 6371.0088, D = Math.PI / 180;
const P1 = 29.5 * D, P2 = 45.5 * D, P0 = 37.5 * D, L0 = -96 * D;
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

// ---- the hex grid (pointy-top, odd rows shifted right) ----------------------------------------------------
const SIZE = 14; // km, centre to corner
const HW = Math.sqrt(3) * SIZE; // width
const HH = 1.5 * SIZE; // row step
const X0 = -2480, X1 = 2420, Y1 = 1640, Y0 = -1620; // map bounds, km
const COLS = Math.floor((X1 - X0) / HW);
const ROWS = Math.floor((Y1 - Y0) / HH);
const N = COLS * ROWS;
const cx = (c, r) => X0 + HW * (c + 0.5 + 0.5 * (r & 1));
const cy = (r) => Y1 - HH * (r + 0.5);
const cellAt = (x, y) => {
  // Nearest hex centre: check the candidate rows and columns around the point.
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
  const r = Math.floor(i / COLS), c = i % COLS;
  const out = [];
  for (const [dc, dr] of r & 1 ? NB_ODD : NB_EVEN) {
    const cc = c + dc, rr = r + dr;
    if (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS) out.push(rr * COLS + cc);
  }
  return out;
};
// Sample offsets inside a hex: the centre, two rings of six.
const SAMPLES = [[0, 0]];
for (let k = 0; k < 6; k++) {
  const a = ((60 * k + 30) * Math.PI) / 180, b = ((60 * k) * Math.PI) / 180;
  SAMPLES.push([Math.cos(a) * SIZE * 0.85, Math.sin(a) * SIZE * 0.85]);
  SAMPLES.push([Math.cos(b) * SIZE * 0.5, Math.sin(b) * SIZE * 0.5]);
}
log(`grid ${COLS} × ${ROWS} = ${N} hexes of ${HW.toFixed(1)} km`);

// ---- a raster in projected space for burning polygons into -------------------------------------------------
const RES = 2; // km per pixel
const RW = Math.ceil((X1 - X0) / RES), RH = Math.ceil((Y1 - Y0) / RES);
const LL_BOX = [-140, 12, -48, 62];
function burn(raster, geometry, value) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  for (const poly of polys) {
    let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
    for (const [lon, lat] of poly[0]) { minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon); minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat); }
    if (maxLon < LL_BOX[0] || minLon > LL_BOX[2] || maxLat < LL_BOX[1] || minLat > LL_BOX[3]) continue;
    const rows = new Map();
    for (const ring of poly) {
      let prev = null;
      for (const [lon, lat] of ring) {
        const [x, y] = project(lon, lat);
        const p = [(x - X0) / RES, (Y1 - y) / RES];
        if (prev) {
          const [ax, ay] = prev, [bx, by] = p;
          if (ay !== by) {
            const yLo = Math.ceil(Math.min(ay, by) - 0.5), yHi = Math.floor(Math.max(ay, by) - 0.5);
            for (let yy = Math.max(0, yLo); yy <= Math.min(RH - 1, yHi); yy++) {
              const sy = yy + 0.5;
              if ((sy >= ay && sy < by) || (sy >= by && sy < ay)) {
                const xx = ax + ((sy - ay) / (by - ay)) * (bx - ax);
                if (!rows.has(yy)) rows.set(yy, []);
                rows.get(yy).push(xx);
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
// The most common non-zero value of a raster across a hex's samples, and how many samples had it.
function majority(raster, i) {
  const r = Math.floor(i / COLS), c = i % COLS, x = cx(c, r), y = cy(r);
  const counts = new Map();
  for (const [dx, dy] of SAMPLES) { const v = rAt(raster, x + dx, y + dy); if (v) counts.set(v, (counts.get(v) || 0) + 1); }
  let best = 0, bn = 0;
  for (const [v, k] of counts) if (k > bn) { best = v; bn = k; }
  return [best, bn];
}

// ---- land, lakes, glaciers -------------------------------------------------------------------------------
const land = new Uint8Array(RW * RH);
for (const f of readJSON('ne/land.geojson').features) burn(land, f.geometry, 1);
const lake = new Uint8Array(RW * RH);
const lakeNames = [''];
for (const file of ['ne/lakes.geojson', 'ne/lakes_na.geojson']) {
  for (const f of readJSON(file).features) {
    if (f.properties.featurecla && /Reservoir|Lake|Alkaline/i.test(f.properties.featurecla) === false) continue;
    const name = f.properties.name || '';
    let id = lakeNames.indexOf(name);
    if (id < 0) { id = lakeNames.length; lakeNames.push(name); }
    burn(lake, f.geometry, Math.min(255, id));
  }
}
const glacier = new Uint8Array(RW * RH);
for (const f of readJSON('ne/glaciers.geojson').features) burn(glacier, f.geometry, 1);
log('land, lakes and glaciers rasterised');

// ---- states and countries ----------------------------------------------------------------------------------
const STATE_ABBR = {};
const statesTopo = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/us-atlas/states-10m.json'), 'utf8'));
const countiesTopo = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/us-atlas/counties-10m.json'), 'utf8'));
const usStates = feature(statesTopo, statesTopo.objects.states).features.filter((f) => !['02', '15', '60', '66', '69', '72', '78'].includes(f.id));
const states = [{ name: '', abbr: '', fips: '' }];
const stateRaster = new Uint8Array(RW * RH);
for (const f of usStates) { const id = states.length; states.push({ name: f.properties.name, abbr: '', fips: f.id, pop: 0 }); burn(stateRaster, f.geometry, id); }
for (const f of readJSON('ne/states.geojson').features) {
  const p = f.properties;
  if (p.iso_a2 === 'US') { const s = states.find((x) => x.name === p.name); if (s) { s.abbr = p.postal; STATE_ABBR[p.name] = p.postal; } }
}
// Canada and Mexico as foreign lands, by province/state.
const foreign = [{ name: '', country: '' }];
const foreignRaster = new Uint8Array(RW * RH);
for (const f of readJSON('ne/states.geojson').features) {
  const p = f.properties;
  if (p.iso_a2 !== 'CA' && p.iso_a2 !== 'MX') continue;
  const id = foreign.length;
  foreign.push({ name: p.name, country: p.iso_a2 === 'CA' ? 'Canada' : 'Mexico' });
  burn(foreignRaster, f.geometry, id);
}
// Counties (Uint16).
const counties = [{ name: '', state: 0, pop: 0, fips: '' }];
const countyRaster = new Uint16Array(RW * RH);
for (const f of feature(countiesTopo, countiesTopo.objects.counties).features) {
  const st = states.findIndex((s) => s.fips === String(f.id).slice(0, 2));
  if (st <= 0) continue;
  const id = counties.length;
  counties.push({ name: f.properties.name, state: st, pop: 0, fips: String(f.id) });
  burn(countyRaster, f.geometry, id);
}
log(`${states.length - 1} states, ${counties.length - 1} counties, ${foreign.length - 1} Canadian and Mexican provinces`);

// ---- national parks, shale plays ---------------------------------------------------------------------------
const parks = [{ name: '' }];
const parkRaster = new Uint8Array(RW * RH);
for (const f of readJSON('ne/parks.geojson').features) {
  const p = f.properties;
  if (p.unit_type !== 'National Park') continue;
  const id = parks.length;
  parks.push({ name: p.unit_name.replace(/ NP$/, ' National Park'), code: p.unit_code, cells: 0 });
  burn(parkRaster, f.geometry, id);
}
const plays = [{ name: '' }];
const playRaster = new Uint8Array(RW * RH);
{
  const src = await shapefile.open(path.join(RAW, 'eia/plays/ShalePlays_US_EIA_Dec2021.shp'), path.join(RAW, 'eia/plays/ShalePlays_US_EIA_Dec2021.dbf'));
  for (let r = await src.read(); !r.done; r = await src.read()) {
    const p = r.value.properties;
    const id = plays.length;
    plays.push({ name: p.Shale_play, basin: p.Basin, lithology: p.Lithology, area: Math.round(p.Area_sq_km) });
    burn(playRaster, r.value.geometry, Math.min(255, id));
  }
}
log(`${parks.length - 1} national parks, ${plays.length - 1} shale plays`);

// ---- elevation: Terrain-RGB tiles mosaic -------------------------------------------------------------------
const EZ = 6, EX0 = 8, EX1 = 22, EY0 = 20, EY1 = 28;
const EW = (EX1 - EX0 + 1) * 256, EH = (EY1 - EY0 + 1) * 256;
const elevGrid = new Float32Array(EW * EH);
for (let tx = EX0; tx <= EX1; tx++) for (let ty = EY0; ty <= EY1; ty++) {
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
log('elevation mosaic', EW, '×', EH);

// ---- MODIS land cover --------------------------------------------------------------------------------------
const LC_NAMES = ['', 'Evergreen needleleaf forest', 'Evergreen broadleaf forest', 'Deciduous needleleaf forest', 'Deciduous broadleaf forest', 'Mixed forest', 'Closed shrubland', 'Open shrubland', 'Woody savanna', 'Savanna', 'Grassland', 'Permanent wetland', 'Cropland', 'Urban and built-up', 'Cropland and natural mosaic', 'Snow and ice', 'Barren', 'Water'];
const lcColors = new Map();
for (const m of fs.readFileSync(path.join(RAW, 'modis/colormap.xml'), 'utf8').matchAll(/rgb="(\d+),(\d+),(\d+)"[^>]*sourceValue="(\d+)"/g)) lcColors.set((+m[1] << 16) | (+m[2] << 8) | +m[3], +m[4]);
const lcPng = PNG.sync.read(fs.readFileSync(path.join(RAW, 'modis/landcover.png')));
const LCB = [-130, 20, -60, 55];
const lcAt = (lon, lat) => {
  const x = Math.floor(((lon - LCB[0]) / (LCB[2] - LCB[0])) * lcPng.width), y = Math.floor(((LCB[3] - lat) / (LCB[3] - LCB[1])) * lcPng.height);
  if (x < 0 || y < 0 || x >= lcPng.width || y >= lcPng.height) return 0;
  const k = (y * lcPng.width + x) * 4;
  if (lcPng.data[k + 3] < 128) return 0;
  return lcColors.get((lcPng.data[k] << 16) | (lcPng.data[k + 1] << 8) | lcPng.data[k + 2]) || 0;
};
log(`MODIS land cover ${lcPng.width} × ${lcPng.height}, ${lcColors.size} classes`);

// ---- PRISM climate normals ---------------------------------------------------------------------------------
async function grid(file) {
  const tif = await fromFile(path.join(RAW, file));
  const img = await tif.getImage();
  const [data] = await img.readRasters();
  const [w0, s0, e0, n0] = img.getBoundingBox();
  const W = img.getWidth(), H = img.getHeight();
  return (lon, lat) => {
    const x = Math.floor(((lon - w0) / (e0 - w0)) * W), y = Math.floor(((n0 - lat) / (n0 - s0)) * H);
    if (x < 0 || y < 0 || x >= W || y >= H) return NaN;
    const v = data[y * W + x];
    return v < -9000 ? NaN : v;
  };
}
const pptAt = await grid('prism/ppt/prism_ppt_us_25m_2020_avg_30y.tif');
const tmeanAt = await grid('prism/tmean/prism_tmean_us_25m_2020_avg_30y.tif');
log('PRISM rainfall and temperature loaded');

// ---- per-hex sampling -------------------------------------------------------------------------------------
const T = { OCEAN: 0, COAST: 1, LAKE: 2, GRASS: 3, PLAINS: 4, DESERT: 5, TUNDRA: 6, SNOW: 7 };
const F = { NONE: 0, FOREST: 1, WETFOREST: 2, MARSH: 3, FLOOD: 4, ICE: 5 };
const REL = { FLAT: 0, HILLS: 1, MOUNTAINS: 2 };
const terrain = new Uint8Array(N), feat = new Uint8Array(N), relief = new Uint8Array(N);
const elev = new Int16Array(N), elevRange = new Uint16Array(N), ppt = new Uint16Array(N), tmean = new Int16Array(N);
const lc = new Uint8Array(N), forestShare = new Uint8Array(N), cropShare = new Uint8Array(N), urbanShare = new Uint8Array(N);
const owner = new Uint8Array(N), foreignOwner = new Uint8Array(N), county = new Uint16Array(N), park = new Uint8Array(N), lakeId = new Uint8Array(N);
const river = new Uint8Array(N);
const lonOf = new Float32Array(N), latOf = new Float32Array(N);

for (let i = 0; i < N; i++) {
  const r = Math.floor(i / COLS), c = i % COLS, x = cx(c, r), y = cy(r);
  const [lon, lat] = unproject(x, y);
  lonOf[i] = lon; latOf[i] = lat;
  let landN = 0, lakeN = 0, glN = 0, e = 0, eMin = Infinity, eMax = -Infinity;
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
  }
  const S = SAMPLES.length;
  elev[i] = Math.round(e / S);
  elevRange[i] = Number.isFinite(eMax) ? Math.round(eMax - eMin) : 0;
  ppt[i] = pN ? Math.round(pSum / pN) : 0;
  tmean[i] = tN ? Math.round((tSum / tN) * 10) : -999;
  let lcBest = 0;
  for (let k = 1; k < 17; k++) if (lcCount[k] > 0 && (lcBest === 0 || lcCount[k] > lcCount[lcBest])) lcBest = k;
  lc[i] = lcBest;
  forestShare[i] = Math.round(((lcCount[1] + lcCount[2] + lcCount[3] + lcCount[4] + lcCount[5] + lcCount[8] * 0.6) / S) * 100);
  cropShare[i] = Math.round(((lcCount[12] + lcCount[14] * 0.6) / S) * 100);
  urbanShare[i] = Math.round((lcCount[13] / S) * 100);
  owner[i] = majority(stateRaster, i)[0];
  foreignOwner[i] = owner[i] ? 0 : majority(foreignRaster, i)[0];
  county[i] = owner[i] ? majority(countyRaster, i)[0] : 0;
  const [pk, pkN] = majority(parkRaster, i);
  park[i] = pkN >= 4 ? pk : 0;
  const [lk, lkN] = majority(lake, i);

  // Terrain.
  if (landN - lakeN < S / 2) {
    if (lakeN >= landN / 2 && lakeN >= 4) { terrain[i] = T.LAKE; lakeId[i] = lk; }
    else terrain[i] = elev[i] > -200 ? T.COAST : T.OCEAN;
    continue;
  }
  const p = pN ? pSum / pN : NaN;
  // Outside the US (no PRISM) estimate temperature from latitude and height, and rainfall from land cover.
  const t = tN ? tSum / tN : 24 - 0.75 * (lat - 25) - 6 * Math.max(0, elev[i]) / 1000;
  if (!tN) tmean[i] = Math.round(t * 10);
  const dry = pN ? p < 280 : lcBest === 16 || lcBest === 7;
  const semi = pN ? p < 620 : lcBest === 6 || lcBest === 9 || lcBest === 10;
  if (glN >= S / 2 || lcBest === 15) { terrain[i] = T.SNOW; feat[i] = F.ICE; }
  else if (t < 1.5) terrain[i] = T.TUNDRA;
  else if (dry || lcBest === 16) terrain[i] = T.DESERT;
  else if (semi) terrain[i] = T.PLAINS;
  else terrain[i] = T.GRASS;
  // Relief from the spread of heights inside the hex.
  const rng = elevRange[i];
  if (rng > 900 || (rng > 550 && elev[i] > 2200)) relief[i] = REL.MOUNTAINS;
  else if (rng > 240 || (rng > 160 && elev[i] > 1500)) relief[i] = REL.HILLS;
  // Features.
  if (terrain[i] !== T.SNOW) {
    if (lcCount[11] >= 3) feat[i] = F.MARSH;
    else if (forestShare[i] >= 45) feat[i] = t > 19 && (pN ? p > 1200 : true) ? F.WETFOREST : F.FOREST;
  }
}
log('hexes sampled');

// Coast: ocean hexes next to land.
const isWater = (t) => t <= T.LAKE;
for (let i = 0; i < N; i++) if (terrain[i] === T.OCEAN && neighbours(i).some((j) => !isWater(terrain[j]))) terrain[i] = T.COAST;

// ---- rivers -----------------------------------------------------------------------------------------------
const rivers = [];
const riverSeen = new Set();
function addRiver(f, from) {
  const p = f.properties;
  if (!/River/.test(p.featurecla || '') || (p.scalerank ?? 99) > 9) return;
  const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
  for (const line of lines) {
    if (!line.some(([lon, lat]) => lon > LL_BOX[0] && lon < LL_BOX[2] && lat > 22 && lat < 55)) continue;
    const pts = [];
    let last = null;
    for (const [lon, lat] of line) {
      const [x, y] = project(lon, lat);
      if (x < X0 - 50 || x > X1 + 50 || y < Y0 - 50 || y > Y1 + 50) continue;
      if (last && Math.hypot(x - last[0], y - last[1]) < 3) continue;
      pts.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
      last = [x, y];
    }
    if (pts.length < 4) continue;
    const key = `${p.name}:${pts.slice(0, 4).join(',')}`;
    if (riverSeen.has(key)) continue;
    riverSeen.add(key);
    // Natural Earth ranks rivers 0 (largest) to 9; 1 = a small river, 6 = the Mississippi.
    const width = Math.max(1, Math.min(6, 10 - (p.scalerank ?? 9)) - 0);
    rivers.push({ name: p.name || '', w: width, pts });
    // Mark the hexes the river runs through.
    for (let k = 2; k < pts.length; k += 2) {
      const ax = pts[k - 2], ay = pts[k - 1], bx = pts[k], by = pts[k + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
      for (let s = 0; s <= steps; s++) {
        const ci = cellAt(ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps);
        if (ci >= 0 && width >= 2) river[ci] = Math.max(river[ci], width);
      }
    }
  }
}
for (const f of readJSON('ne/rivers.geojson').features) addRiver(f, 'world');
for (let i = 0; i < N; i++) if (river[i] && terrain[i] === T.DESERT && relief[i] === REL.FLAT && river[i] >= 2) feat[i] = F.FLOOD;
log(`${rivers.length} river lines`);

// ---- census: counties, states, cities ----------------------------------------------------------------------
function csv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, k) => [h, r[k]])));
}
const latin1 = (f) => fs.readFileSync(path.join(RAW, f)).toString('latin1');
for (const r of csv(latin1('census/co-est2024.csv'))) {
  if (r.SUMLEV === '040') { const s = states.find((x) => x.fips === r.STATE); if (s) s.pop = +r.POPESTIMATE2024; }
  if (r.SUMLEV === '050') { const c = counties.find((x) => x.fips === r.STATE + r.COUNTY); if (c) c.pop = +r.POPESTIMATE2024; }
}
const gazPlaces = new Map();
for (const line of fs.readFileSync(path.join(RAW, 'census/gaz_place/2024_Gaz_place_national.txt'), 'utf8').split('\n').slice(1)) {
  const f = line.split('\t');
  if (f.length > 11) gazPlaces.set(f[1], { lat: +f[10], lon: +f[11].trim(), land: +f[8] });
}
const cities = [];
for (const r of csv(latin1('census/sub-est2024.csv'))) {
  if (r.SUMLEV !== '162') continue;
  const pop = +r.POPESTIMATE2024;
  if (pop < 40000) continue;
  const g = gazPlaces.get(r.STATE + r.PLACE);
  if (!g) continue;
  const name = r.NAME.replace(/ (city|town|village|borough|municipality|CDP|urban county|metropolitan government|consolidated government|unified government|city and borough|\(balance\)|metro government)( \(balance\))?$/, '').replace(/-Davidson.*$/, '').replace(/ city$/, '').replace(/[-/][A-Z][a-z]+ County$/, '').replace(/^Lexington-Fayette$/, 'Lexington').replace(/^Boise City$/, 'Boise').trim();
  cities.push({ name, state: STATE_ABBR[r.STNAME] || r.STNAME, stateName: r.STNAME, pop, pop2020: +r.POPESTIMATE2020, lat: g.lat, lon: g.lon, land: g.land });
}
// State capitals and foreign cities from Natural Earth.
const capitals = new Set();
const foreignCities = [];
for (const f of readJSON('ne/places.geojson').features) {
  const p = f.properties;
  if (p.ADM0NAME === 'United States of America' && (p.FEATURECLA === 'Admin-1 capital' || p.ADM0CAP === 1)) capitals.add(`${p.NAME}|${p.ADM1NAME}`);
  if ((p.ADM0NAME === 'Canada' || p.ADM0NAME === 'Mexico') && p.POP_MAX >= 400000) foreignCities.push({ name: p.NAME, country: p.ADM0NAME, pop: p.POP_MAX, lat: p.LATITUDE, lon: p.LONGITUDE, foreign: true });
}
// Make sure every state capital is in, even the small ones.
for (const r of csv(latin1('census/sub-est2024.csv'))) {
  if (r.SUMLEV !== '162') continue;
  const name = r.NAME.replace(/ (city|town|village|borough|municipality|consolidated government.*|metropolitan government.*|unified government.*|city and borough)( \(balance\))?$/i, '').replace(/-Davidson.*$/, '').trim();
  if (!capitals.has(`${name}|${r.STNAME}`)) continue;
  if (cities.some((c) => c.name === name && c.stateName === r.STNAME)) continue;
  const g = gazPlaces.get(r.STATE + r.PLACE);
  if (g) cities.push({ name, state: STATE_ABBR[r.STNAME] || r.STNAME, stateName: r.STNAME, pop: +r.POPESTIMATE2024, pop2020: +r.POPESTIMATE2020, lat: g.lat, lon: g.lon, land: g.land });
}
for (const c of cities) c.capital = capitals.has(`${c.name}|${c.stateName}`) ? (c.name === 'Washington' ? 2 : 1) : 0;
const dc = cities.find((c) => c.stateName === 'District of Columbia');
if (dc) dc.capital = 2;
// One city per hex: the biggest keeps the hex, the others become its suburbs (their people count towards it).
cities.sort((a, b) => b.pop - a.pop);
const cityAt = new Int16Array(N).fill(-1);
const kept = [];
for (const c of [...cities, ...foreignCities]) {
  const i = cellAtLL(c.lon, c.lat);
  if (i < 0 || (c.lat < 24 && !c.foreign) || c.lon < -126) continue;
  if (cityAt[i] >= 0) {
    const host = kept[cityAt[i]];
    host.metro = (host.metro || host.pop) + c.pop;
    (host.suburbs ||= []).push(c.name);
    if (c.capital) host.capital = Math.max(host.capital || 0, c.capital);
    continue;
  }
  // Cities sit on land: nudge onto the nearest land hex if the point is on a coast hex.
  let j = i;
  if (isWater(terrain[j])) { const land2 = neighbours(i).find((k) => !isWater(terrain[k]) && cityAt[k] < 0); if (land2 !== undefined) j = land2; }
  if (cityAt[j] >= 0) continue;
  cityAt[j] = kept.length;
  kept.push({ ...c, cell: j });
}
log(`${kept.length} cities kept (${cities.length} Census places ≥ 40k plus capitals, ${foreignCities.length} Canadian/Mexican)`);

// ---- resources ---------------------------------------------------------------------------------------------
const resources = [];
const resAt = new Int16Array(N).fill(-1);
const hash = (i, salt = 0) => { let h = (i * 2654435761 + salt * 97) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
function place(i, res, priority) {
  if (i < 0 || isWater(terrain[i]) && !res.water) return false;
  if (cityAt[i] >= 0 && !res.underCity) return false;
  const cur = resAt[i];
  if (cur >= 0 && resources[cur].priority >= priority) {
    // Keep the stronger one; remember the other as a secondary deposit.
    (resources[cur].also ||= []).push(res.type);
    return false;
  }
  if (cur >= 0) resources[cur].dropped = true;
  resAt[i] = resources.length;
  resources.push({ ...res, cell: i, priority });
  return true;
}
const readShp = async (dir, base) => {
  const out = [];
  const src = await shapefile.open(path.join(RAW, `eia/${dir}/${base}.shp`), path.join(RAW, `eia/${dir}/${base}.dbf`));
  for (let r = await src.read(); !r.done; r = await src.read()) out.push(r.value);
  return out;
};
const num = (s) => +String(s ?? '').replace(/,/g, '') || 0;

// Coal: EIA mines, production per hex.
const coalByCell = new Map();
for (const f of await readShp('coal', 'CoalMines_US_2020')) {
  const p = f.properties;
  const i = cellAtLL(p.lon, p.lat);
  if (i < 0) continue;
  const e = coalByCell.get(i) || { tons: 0, mines: [] };
  e.tons += num(p.tot_prod);
  e.mines.push(p.name);
  coalByCell.set(i, e);
}
for (const [i, e] of coalByCell) if (e.tons >= 250000) place(i, { type: 'coal', name: e.mines[0], detail: `${e.mines.length} mine${e.mines.length > 1 ? 's' : ''}, ${(e.tons / 1e6).toFixed(e.tons < 1e7 ? 1 : 0)} million short tons in 2020`, value: e.tons, source: 'EIA coal mines 2020' }, 6 + Math.log10(e.tons));

// Oil and gas: shale and tight oil plays; one deposit in every few hexes of a play, more in bigger plays.
const OIL_PLAYS = /Bakken|Three Forks|Eagle Ford|Wolfcamp|Spraberry|Bone Spring|Niobrara|Woodford|Austin Chalk|Monterey|Mancos|Avalon|Barnett-Woodford|Delaware|Midland|Codell|Tuscaloosa|Uteland|Hermosa/i;
for (let i = 0; i < N; i++) {
  if (isWater(terrain[i]) || !owner[i]) continue;
  const [pl, plN] = majority(playRaster, i);
  if (!pl || plN < 5) continue;
  const play = plays[pl];
  const oil = OIL_PLAYS.test(play.name);
  // Spread deposits out: no two oil or gas hexes side by side.
  if (neighbours(i).some((j) => resAt[j] >= 0 && /oil|gas/.test(resources[resAt[j]].type))) continue;
  if (hash(i, 7) < (oil ? 0.24 : 0.14)) place(i, { type: oil ? 'oil' : 'gas', name: `${play.name} ${play.lithology === 'Shale' ? 'shale' : 'play'}`, detail: `${play.basin} basin · ${play.area.toLocaleString('en-US')} km² play`, source: 'EIA shale and tight oil plays, Dec 2021' }, oil ? 8 : 7);
}

// Minerals: USGS MRDS deposits that produced, weighted by size.
const MINERALS = [
  ['gold', /^Gold/], ['silver', /^Silver/], ['copper', /^Copper/], ['iron', /^Iron/], ['uranium', /^Uranium/],
  ['lead', /^(Lead|Zinc)/], ['molybdenum', /^Molybdenum/], ['phosphate', /^Phosph/], ['potash', /^Potas/], ['salt', /^Salt/],
];
const SIZE_W = { L: 12, M: 4, S: 1, Y: 0.4, N: 0.2, U: 0.3 };
const minByCell = new Map();
{
  const text = fs.readFileSync(path.join(RAW, 'usgs/mrds/mrds.csv'), 'latin1');
  let rows = 0;
  for (const r of csv(text)) {
    rows++;
    if (r.country !== 'United States' || !/Producer|Past Producer/.test(r.dev_stat)) continue;
    const lat = +r.latitude, lon = +r.longitude;
    if (!(lat > 24 && lat < 50 && lon > -125 && lon < -66)) continue;
    const kind = MINERALS.find(([, re]) => re.test(r.commod1 || ''));
    if (!kind) continue;
    const i = cellAtLL(lon, lat);
    if (i < 0) continue;
    const w = (SIZE_W[r.prod_size] ?? 0.3) * (r.dev_stat === 'Producer' ? 1.5 : 1);
    const m = minByCell.get(i) || new Map();
    const e = m.get(kind[0]) || { w: 0, n: 0, best: '', bestW: 0, large: 0 };
    e.w += w; e.n++;
    if (r.prod_size === 'L') e.large++;
    if (w > e.bestW) { e.best = r.site_name; e.bestW = w; }
    m.set(kind[0], e);
    minByCell.set(i, m);
  }
  log(`${rows.toLocaleString('en-US')} USGS deposit records read`);
}
for (const [i, m] of minByCell) {
  let best = null;
  for (const [k, e] of m) if (!best || e.w > best[1].w) best = [k, e];
  const [k, e] = best;
  if (e.w < 12) continue;
  place(i, { type: k, name: e.best, detail: `${e.n} producing or past-producing ${k} deposit${e.n > 1 ? 's' : ''}${e.large ? `, ${e.large} large` : ''}`, value: Math.round(e.w), source: 'USGS Mineral Resources Data System' }, 5 + Math.log10(e.w));
}

// Farming and ranching, from satellite land cover and climate: what grows where.
for (let i = 0; i < N; i++) {
  if (isWater(terrain[i]) || !owner[i] || relief[i] === REL.MOUNTAINS) continue;
  const p = ppt[i], t = tmean[i] / 10, h = hash(i, 3);
  const src = 'Derived: MODIS cropland/grassland + PRISM climate';
  if (cropShare[i] >= 50) {
    if (t > 19 && h < 0.35) place(i, { type: 'citrus', name: 'Citrus groves', detail: `${cropShare[i]}% cropland, ${t.toFixed(1)} °C mean`, source: src }, 3);
    else if (t > 15.5 && p > 900 && h < 0.3) place(i, { type: 'cotton', name: 'Cotton fields', detail: `${cropShare[i]}% cropland, ${p} mm rain`, source: src }, 3);
    else if (p >= 650 && t >= 6 && h < 0.3) place(i, { type: 'corn', name: 'Corn', detail: `${cropShare[i]}% cropland, ${p} mm rain`, source: src }, 2);
    else if (p >= 300 && p < 650 && h < 0.3) place(i, { type: 'wheat', name: 'Wheat', detail: `${cropShare[i]}% cropland, ${p} mm rain`, source: src }, 2);
  } else if ([10, 9, 7, 6].includes(lc[i]) && p >= 250 && p < 800 && h < 0.14) {
    place(i, { type: 'cattle', name: 'Cattle range', detail: `${LC_NAMES[lc[i]].toLowerCase()}, ${p} mm rain`, source: src }, 1);
  }
}
// Fish on the continental shelf by the coast.
for (let i = 0; i < N; i++) if (terrain[i] === T.COAST && elev[i] > -120 && owner[neighbours(i).find((j) => owner[j]) ?? 0] && hash(i, 11) < 0.12) place(i, { type: 'fish', water: true, name: 'Fishing grounds', detail: `continental shelf, ${-elev[i]} m deep`, source: 'Derived: AWS Terrain Tiles bathymetry' }, 1);
const resList = resources.filter((r) => !r.dropped);
// Re-index after dropping.
resAt.fill(-1);
resList.forEach((r, k) => { resAt[r.cell] = k; delete r.priority; });
log(`${resList.length} resources: ${Object.entries(resList.reduce((a, r) => ((a[r.type] = (a[r.type] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', ')}`);

// ---- improvements: big power plants, refineries, ethanol, gas storage ---------------------------------------
const improvements = [];
const powerByCell = new Map();
for (const f of await readShp('power', 'PowerPlants_US_202108')) {
  const p = f.properties;
  const i = cellAtLL(p.Longitude, p.Latitude);
  if (i < 0 || !owner[i]) continue;
  const e = powerByCell.get(i) || { mw: 0, by: {}, top: null };
  e.mw += p.Total_MW || 0;
  e.by[p.PrimSource] = (e.by[p.PrimSource] || 0) + (p.Total_MW || 0);
  if (!e.top || p.Total_MW > e.top.Total_MW) e.top = p;
  powerByCell.set(i, e);
}
for (const [i, e] of powerByCell) {
  const src = Object.entries(e.by).sort((a, b) => b[1] - a[1])[0][0];
  const kind = { nuclear: 'nuclear', hydroelectric: 'hydro', 'pumped storage': 'hydro', wind: 'wind', solar: 'solar', coal: 'coalplant', 'natural gas': 'gasplant', geothermal: 'geothermal' }[src] || 'power';
  const min = { nuclear: 500, hydro: 400, wind: 400, solar: 300, geothermal: 100 }[kind] ?? 1500;
  if (e.by[src] < min) continue;
  improvements.push({ type: kind, cell: i, name: e.top.Plant_Name, detail: `${Math.round(e.mw).toLocaleString('en-US')} MW in this hex (${Object.entries(e.by).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')})`, mw: Math.round(e.mw), source: 'EIA power plants, Aug 2021' });
}
for (const f of await readShp('refineries', 'Petroleum_Refineries_US_2021')) {
  const p = f.properties;
  const i = cellAtLL(p.Longitude, p.Latitude);
  if (i >= 0 && p.AD_Mbpd >= 50) improvements.push({ type: 'refinery', cell: i, name: `${p.Company} ${p.Site}`, detail: `${p.AD_Mbpd} thousand barrels a day`, source: 'EIA refinery capacity, Jan 2021' });
}
for (const f of await readShp('ethanol', 'Ethanol_Plants_US_20210101')) {
  const p = f.properties;
  const i = cellAtLL(p.Longitude, p.Latitude);
  if (i >= 0 && p.Capacity >= 100) improvements.push({ type: 'ethanol', cell: i, name: `${p.Company}, ${p.Site_Name}`, detail: `${p.Capacity} million gallons a year`, source: 'EIA ethanol plants, Jan 2021' });
}
log(`${improvements.length} improvements: ${Object.entries(improvements.reduce((a, r) => ((a[r.type] = (a[r.type] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', ')}`);

// ---- natural wonders: national parks and the highest peaks -------------------------------------------------
const wonders = [];
for (let id = 1; id < parks.length; id++) {
  let best = -1, bestScore = -1;
  for (let i = 0; i < N; i++) if (park[i] === id && !isWater(terrain[i])) { const s = elevRange[i] + hash(i) ; if (s > bestScore) { bestScore = s; best = i; } }
  if (best >= 0) wonders.push({ type: 'park', name: parks[id].name, cell: best, cells: [...park].filter((v) => v === id).length, source: 'Natural Earth (NPS boundaries)' });
}
for (const f of readJSON('ne/peaks.geojson').features) {
  const p = f.properties;
  if (p.featurecla !== 'mountain' || !p.name) continue;
  const [lon, lat] = f.geometry.coordinates;
  const i = cellAtLL(lon, lat);
  if (i < 0 || !owner[i] || p.elevation < 3900) continue;
  if (wonders.some((w) => w.cell === i)) continue;
  wonders.push({ type: 'peak', name: p.name, elevation: p.elevation, cell: i, source: 'Natural Earth elevation points' });
}
log(`${wonders.length} natural wonders`);

// ---- region labels -----------------------------------------------------------------------------------------
const labels = [];
for (const f of readJSON('ne/regions.geojson').features) {
  const p = f.properties;
  if (!/Range\/mtn|Desert|Plain|Plateau|Basin|Valley|Lowland|Depression|Gorge|Delta/.test(p.FEATURECLA) || p.SCALERANK > 5) continue;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let sx = 0, sy = 0, sn = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const poly of polys) for (const [lon, lat] of poly[0]) { const [x, y] = project(lon, lat); sx += x; sy += y; sn++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const x = sx / sn, y = sy / sn;
  const i = cellAt(x, y);
  if (i < 0 || (!owner[i] && !foreignOwner[i])) continue;
  if (x < X0 || x > X1 || y < Y0 || y > Y1) continue;
  labels.push({ name: p.NAME.replace(/Mts\./, 'Mountains'), kind: p.FEATURECLA, x: Math.round(x), y: Math.round(y), span: Math.round(Math.max(maxX - minX, maxY - minY)), rank: p.SCALERANK });
}
log(`${labels.length} region labels`);

// ---- state colours: neighbouring states never share one ----------------------------------------------------
const adj = states.map(() => new Set());
for (let i = 0; i < N; i++) if (owner[i]) for (const j of neighbours(i)) if (owner[j] && owner[j] !== owner[i]) { adj[owner[i]].add(owner[j]); adj[owner[j]].add(owner[i]); }
const PALETTE = 9;
const order = states.map((_, k) => k).slice(1).sort((a, b) => adj[b].size - adj[a].size);
for (const s of order) {
  const used = new Set([...adj[s]].map((k) => states[k].color).filter((v) => v != null));
  let c = (s * 5) % PALETTE;
  for (let k = 0; k < PALETTE && used.has(c); k++) c = (c + 1) % PALETTE;
  states[s].color = c;
}
for (const s of states) { s.cells = 0; }
for (let i = 0; i < N; i++) if (owner[i]) states[owner[i]].cells++;
for (const k of kept) { const s = states[owner[k.cell]]; if (s && !k.foreign) s.cities = (s.cities || 0) + 1; }

// ---- write -------------------------------------------------------------------------------------------------
fs.mkdirSync(OUT, { recursive: true });
const b64 = (arr) => Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength).toString('base64');
const out = {
  meta: {
    generated: new Date().toISOString().slice(0, 10), cols: COLS, rows: ROWS, size: SIZE, x0: X0, y1: Y1,
    projection: { name: 'Albers equal-area conic', lat1: 29.5, lat2: 45.5, lat0: 37.5, lon0: -96, units: 'km' },
    terrain: Object.keys(T), features: Object.keys(F), relief: Object.keys(REL), landcover: LC_NAMES,
  },
  layers: {
    terrain: b64(terrain), feature: b64(feat), relief: b64(relief), elev: b64(elev), elevRange: b64(elevRange), ppt: b64(ppt), tmean: b64(tmean),
    landcover: b64(lc), forest: b64(forestShare), crop: b64(cropShare), urban: b64(urbanShare), owner: b64(owner), foreign: b64(foreignOwner),
    county: b64(county), river: b64(river), lake: b64(lakeId), park: b64(park),
  },
  states: states.map((s) => ({ name: s.name, abbr: s.abbr, pop: s.pop || 0, color: s.color ?? 0, cells: s.cells || 0, cities: s.cities || 0 })),
  counties: counties.map((c) => [c.name, c.state, c.pop]),
  foreign: foreign.map((f) => [f.name, f.country]),
  lakes: lakeNames,
  parks: parks.map((p) => p.name),
  cities: kept.map((c) => ({ name: c.name, state: c.state || '', country: c.country, pop: c.pop, pop2020: c.pop2020, metro: c.metro, suburbs: c.suburbs?.slice(0, 6), capital: c.capital || 0, cell: c.cell, foreign: !!c.foreign })),
  resources: resList.map((r) => ({ type: r.type, cell: r.cell, name: r.name, detail: r.detail, value: r.value, also: r.also ? [...new Set(r.also)].slice(0, 3) : undefined, source: r.source })),
  improvements,
  wonders,
  rivers,
  labels,
  sources: [
    ['Elevation and bathymetry', 'AWS Terrain Tiles (Mapzen terrarium; SRTM, GMTED2010, ETOPO1, NED)', `${(EX1 - EX0 + 1) * (EY1 - EY0 + 1)} tiles at zoom ${EZ}`],
    ['Land cover', 'NASA GIBS, MODIS Combined L3 IGBP Land Cover Type (annual)', `${lcPng.width} × ${lcPng.height} px`],
    ['Rainfall and temperature', 'PRISM Climate Group, Oregon State University, 1991–2020 normals, 4 km', 'annual precipitation and mean temperature'],
    ['Cities', 'US Census Bureau, Vintage 2024 population estimates + 2024 Gazetteer', `${cities.length} places`],
    ['Counties and states', 'US Census Bureau 2024 estimates; us-atlas (Census cartographic boundaries)', `${counties.length - 1} counties`],
    ['Land, water, rivers, parks, regions', 'Natural Earth 1:10m', `${rivers.length} river lines`],
    ['Coal, power, refineries, ethanol, shale plays', 'US Energy Information Administration map layers', `${coalByCell.size} coal hexes, ${powerByCell.size} power hexes`],
    ['Minerals', 'USGS Mineral Resources Data System (MRDS)', `${minByCell.size} hexes with producing deposits`],
  ],
};
const json = JSON.stringify(out);
fs.writeFileSync(path.join(OUT, 'map.json'), json);
log(`public/map/map.json ${(json.length / 1048576).toFixed(2)} MB (${(zlib.gzipSync(json).length / 1048576).toFixed(2)} MB gzipped)`);
const land48 = [...owner].filter(Boolean).length;
log(`${land48} US hexes, ${kept.filter((c) => !c.foreign).length} US cities`);

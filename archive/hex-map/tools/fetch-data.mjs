// Downloads every public dataset the map is built from into data/raw (not committed). Safe to re-run: files
// already on disk are kept. Then run `npm run data:build` to turn them into public/map/*.
import fs from 'node:fs';
import path from 'node:path';
import { execSync, exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(root, 'data/raw');
fs.mkdirSync(RAW, { recursive: true });

const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';
const PRISM = 'https://data.prism.oregonstate.edu/normals/us/4km';
const EIA = 'https://www.eia.gov/maps/map_data';
const POP = 'https://www2.census.gov/programs-surveys/popest/datasets/2020-2024';
const GAZ = 'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer';

export const SOURCES = [
  // Natural Earth (public domain): land, water, rivers, borders, parks, named regions, places.
  ['ne/land.geojson', `${NE}/ne_10m_land.geojson`],
  ['ne/lakes.geojson', `${NE}/ne_10m_lakes.geojson`],
  ['ne/lakes_na.geojson', `${NE}/ne_10m_lakes_north_america.geojson`],
  ['ne/rivers.geojson', `${NE}/ne_10m_rivers_lake_centerlines.geojson`],
  ['ne/rivers_na.geojson', `${NE}/ne_10m_rivers_north_america.geojson`],
  ['ne/states.geojson', `${NE}/ne_10m_admin_1_states_provinces.geojson`],
  ['ne/countries.geojson', `${NE}/ne_10m_admin_0_countries.geojson`],
  ['ne/parks.geojson', `${NE}/ne_10m_parks_and_protected_lands_area.geojson`],
  ['ne/regions.geojson', `${NE}/ne_10m_geography_regions_polys.geojson`],
  ['ne/peaks.geojson', `${NE}/ne_10m_geography_regions_elevation_points.geojson`],
  ['ne/places.geojson', `${NE}/ne_10m_populated_places.geojson`],
  ['ne/glaciers.geojson', `${NE}/ne_10m_glaciated_areas.geojson`],
  ['ne/railroads.geojson', `${NE}/ne_10m_railroads_north_america.geojson`],
  // PRISM 1991–2020 climate normals, 4 km (Oregon State University).
  ['prism/ppt.zip', `${PRISM}/ppt/monthly/prism_ppt_us_25m_2020_avg_30y.zip`],
  ['prism/tmean.zip', `${PRISM}/tmean/monthly/prism_tmean_us_25m_2020_avg_30y.zip`],
  // US Census Bureau: 2024 population estimates and gazetteer coordinates.
  ['census/sub-est2024.csv', `${POP}/cities/totals/sub-est2024.csv`],
  ['census/co-est2024.csv', `${POP}/counties/totals/co-est2024-alldata.csv`],
  ['census/gaz_place.zip', `${GAZ}/2024_Gaz_place_national.zip`],
  ['census/gaz_counties.zip', `${GAZ}/2024_Gaz_counties_national.zip`],
  // US Energy Information Administration map layers.
  ['eia/power.zip', `${EIA}/PowerPlants_US_EIA.zip`],
  ['eia/coal.zip', `${EIA}/CoalMines_US_EIA.zip`],
  ['eia/refineries.zip', `${EIA}/Petroleum_Refineries_US_EIA.zip`],
  ['eia/plays.zip', `${EIA}/TightOil_ShaleGas_Plays_Lower48_EIA.zip`],
  ['eia/ethanol.zip', `${EIA}/Ethanol_Plants_US_EIA.zip`],
  ['eia/gas_storage.zip', `${EIA}/NaturalGas_UndergroundStorage_US_EIA.zip`],
  // USGS Mineral Resources Data System.
  ['usgs/mrds.zip', 'https://mrdata.usgs.gov/mrds/mrds-csv.zip'],
];

// MODIS land cover (NASA GIBS) for North America, one big PNG, and the colour map that decodes it.
export const MODIS_BBOX = [-130, 20, -60, 55];
const MODIS = [
  ['modis/landcover.png', `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual&STYLES=&SRS=EPSG:4326&BBOX=${MODIS_BBOX.join(',')}&WIDTH=4200&HEIGHT=2100&FORMAT=image/png&TIME=2023-01-01`],
  ['modis/colormap.xml', 'https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_IGBP_Land_Cover_Type.xml'],
];

// Terrain-RGB elevation tiles (AWS Open Data, from SRTM, GMTED, ETOPO1 and others), zoom 6 over the map area.
export const ELEV_Z = 6;
export const ELEV_X = [8, 22];
export const ELEV_Y = [20, 28];

// curl, because it follows the HTTPS proxy settings of the machine it runs on.
async function get(rel, url, tries = 4) {
  const out = path.join(RAW, rel);
  if (fs.existsSync(out) && fs.statSync(out).size > 0) return 'kept';
  fs.mkdirSync(path.dirname(out), { recursive: true });
  for (let i = 1; i <= tries; i++) {
    try {
      await new Promise((res, rej) => exec(`curl -sSfL --max-time 600 -A "us-hex-map-builder/1.0" -o "${out}.part" "${url}"`, (e) => (e ? rej(e) : res())));
      fs.renameSync(`${out}.part`, out);
      return `${(fs.statSync(out).size / 1048576).toFixed(1)} MB`;
    } catch (e) {
      fs.rmSync(`${out}.part`, { force: true });
      if (i === tries) throw new Error(`${url}: ${String(e.message).split('\n').slice(-2).join(' ')}`);
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function main() {
  const jobs = [...SOURCES, ...MODIS];
  for (let x = ELEV_X[0]; x <= ELEV_X[1]; x++) for (let y = ELEV_Y[0]; y <= ELEV_Y[1]; y++) jobs.push([`elev/${ELEV_Z}-${x}-${y}.png`, `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ELEV_Z}/${x}/${y}.png`]);
  let done = 0;
  const queue = [...jobs];
  const failed = [];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const [rel, url] = queue.shift();
      try { const r = await get(rel, url); done++; if (!rel.startsWith('elev/')) console.log(`${rel.padEnd(28)} ${r}`); }
      catch (e) { failed.push(e.message); console.warn('FAILED', e.message); }
    }
  }));
  // Unzip what came zipped.
  for (const [rel] of jobs) {
    if (!rel.endsWith('.zip') || !fs.existsSync(path.join(RAW, rel))) continue;
    const dir = path.join(RAW, rel.replace(/\.zip$/, ''));
    if (fs.existsSync(dir)) continue;
    fs.mkdirSync(dir, { recursive: true });
    execSync(`unzip -q -o "${path.join(RAW, rel)}" -d "${dir}"`);
  }
  console.log(`\n${done} of ${jobs.length} files in data/raw${failed.length ? `, ${failed.length} failed` : ''}`);
  if (failed.length) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();

// Downloads the public datasets the India map is built from into data/raw/india (not committed). Safe to re-run.
// Then run `npm run data:build:india`.
import fs from 'node:fs';
import path from 'node:path';
import { execSync, exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(root, 'data/raw/india');
fs.mkdirSync(RAW, { recursive: true });

const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';
const IND = 'https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/INDIA';
const GIBS = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&STYLES=&SRS=EPSG:4326&FORMAT=image/png';

// Map area, lon/lat: India plus its neighbours' edges.
export const BBOX = [66, 5, 99, 38];

export const SOURCES = [
  // Natural Earth (public domain). Country borders as India depicts them (point-of-view edition).
  ['ne/land.geojson', `${NE}/ne_10m_land.geojson`],
  ['ne/lakes.geojson', `${NE}/ne_10m_lakes.geojson`],
  ['ne/rivers.geojson', `${NE}/ne_10m_rivers_lake_centerlines.geojson`],
  ['ne/countries_ind.geojson', `${NE}/ne_10m_admin_0_countries_ind.geojson`],
  ['ne/regions.geojson', `${NE}/ne_10m_geography_regions_polys.geojson`],
  ['ne/peaks.geojson', `${NE}/ne_10m_geography_regions_elevation_points.geojson`],
  ['ne/places.geojson', `${NE}/ne_10m_populated_places.geojson`],
  ['ne/glaciers.geojson', `${NE}/ne_10m_glaciated_areas.geojson`],
  // States, union territories and districts with India's official boundaries.
  ['admin/states.geojson', `${IND}/INDIA_STATES.geojson`],
  ['admin/districts.geojson', `${IND}/INDIA_DISTRICTS.geojson`],
  // WorldClim 2.1 climate normals 1970–2000 at 5 arc-minutes (bio1 mean temperature, bio12 annual rainfall).
  ['worldclim/bio.zip', 'https://geodata.ucdavis.edu/climate/worldclim/2_1/base/wc2.1_5m_bio.zip'],
  // GeoNames gazetteer for India: towns with populations, capitals, peaks, parks, mines, dams, plantations.
  ['geonames/IN.zip', 'https://download.geonames.org/export/dump/IN.zip'],
  ['geonames/admin1.txt', 'https://download.geonames.org/export/dump/admin1CodesASCII.txt'],
  ['geonames/cities15000.zip', 'https://download.geonames.org/export/dump/cities15000.zip'],
  // WRI Global Power Plant Database.
  ['wri/gppd.csv', 'https://raw.githubusercontent.com/wri/global-power-plant-database/master/output_database/global_power_plant_database.csv'],
  // USGS Mineral Resources Data System (worldwide records, India included).
  ['usgs/mrds.zip', 'https://mrdata.usgs.gov/mrds/mrds-csv.zip'],
  // NASA GIBS: MODIS land cover and SEDAC GPWv4 2020 population density, with their colour maps.
  ['modis/landcover.png', `${GIBS}&LAYERS=MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual&BBOX=${BBOX.join(',')}&WIDTH=3960&HEIGHT=3960&TIME=2023-01-01`],
  ['modis/colormap.xml', 'https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_IGBP_Land_Cover_Type.xml'],
  ['gpw/density.png', `${GIBS}&LAYERS=GPW_Population_Density_2020&BBOX=${BBOX.join(',')}&WIDTH=3960&HEIGHT=3960`],
  ['gpw/colormap.xml', 'https://gibs.earthdata.nasa.gov/colormaps/v1.3/GPW_Population_Density_2020.xml'],
  // Economic Survey 2025-26 (Ministry of Finance): the state-wise tables of its Statistical Appendix.
  ...['1.10a', '1.10b', '1.11a', '1.11b', '3.3', '8.1', '8.2', '8.5', '8.6', '8.9a', '8.9b', '8.10', '8.11', '8.12', '8.13', '8.14', '8.15', '8.16', '8.17', '8.18']
    .map((t) => [`es/tab${t}.pdf`, `https://www.indiabudget.gov.in/economicsurvey/doc/stat/tab${t}.pdf`]),
];

// Terrain-RGB elevation tiles (AWS Open Data) at zoom 7 over the map area.
export const ELEV_Z = 7;
const tile = (lon, lat) => {
  const s = 2 ** ELEV_Z, r = (lat * Math.PI) / 180;
  return [Math.floor(((lon + 180) / 360) * s), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * s)];
};
export const ELEV_X = [tile(BBOX[0], 0)[0], tile(BBOX[2], 0)[0]];
export const ELEV_Y = [tile(0, BBOX[3])[1], tile(0, BBOX[1])[1]];

async function get(rel, url, tries = 4) {
  const out = path.join(RAW, rel);
  if (fs.existsSync(out) && fs.statSync(out).size > 0) return 'kept';
  fs.mkdirSync(path.dirname(out), { recursive: true });
  for (let i = 1; i <= tries; i++) {
    try {
      await new Promise((res, rej) => exec(`curl -sSfL --max-time 900 -A "hex-map-builder/1.0" -o "${out}.part" "${url}"`, (e) => (e ? rej(e) : res())));
      fs.renameSync(`${out}.part`, out);
      return `${(fs.statSync(out).size / 1048576).toFixed(1)} MB`;
    } catch (e) {
      fs.rmSync(`${out}.part`, { force: true });
      if (i === tries) throw new Error(`${url}: ${String(e.message).split('\n').slice(-2).join(' ')}`);
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
}

async function main() {
  const jobs = [...SOURCES];
  for (let x = ELEV_X[0]; x <= ELEV_X[1]; x++) for (let y = ELEV_Y[0]; y <= ELEV_Y[1]; y++) jobs.push([`elev/${ELEV_Z}-${x}-${y}.png`, `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ELEV_Z}/${x}/${y}.png`]);
  const queue = [...jobs];
  const failed = [];
  let done = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (queue.length) {
      const [rel, url] = queue.shift();
      try { const r = await get(rel, url); done++; if (!rel.startsWith('elev/')) console.log(`${rel.padEnd(28)} ${r}`); }
      catch (e) { failed.push(e.message); console.warn('FAILED', e.message); }
    }
  }));
  const unzip = (rel, only = '') => {
    const zip = path.join(RAW, rel), dir = zip.replace(/\.zip$/, '');
    if (!fs.existsSync(zip) || fs.existsSync(dir)) return;
    fs.mkdirSync(dir, { recursive: true });
    execSync(`unzip -q -o "${zip}" ${only} -d "${dir}"`);
  };
  unzip('worldclim/bio.zip', '"*_bio_1.tif" "*_bio_12.tif"');
  unzip('geonames/IN.zip');
  unzip('geonames/cities15000.zip');
  unzip('usgs/mrds.zip');
  console.log(`\n${done} of ${jobs.length} files in data/raw/india${failed.length ? `, ${failed.length} failed` : ''}`);
  if (failed.length) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();

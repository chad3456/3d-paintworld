// Parses the state-wise tables of the Economic Survey 2025-26 Statistical Appendix
// (Government of India, Ministry of Finance) into public/map/india-es.json.
//
// Input:  data/raw/india/es/tab*.pdf, downloaded by `npm run data:fetch:india`.
// Needs:  pdftotext (poppler-utils) to turn each PDF table into fixed-width text.
//
// Most tables have one row per state and numbered columns "(1) (2) (3) ...". Values are placed
// by their horizontal position under those column numbers, so blank cells are handled.
// Table 8.9A is transposed (states across, indicators down) and spread over two facing pages;
// it gets its own reader.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIR = path.join(ROOT, 'data/raw/india/es');
const OUT = path.join(ROOT, 'public/map/india-es.json');
const log = (...a) => console.log('[es]', ...a);

function text(table) {
  const pdf = path.join(DIR, `tab${table}.pdf`);
  const txt = path.join(DIR, `tab${table}.txt`);
  if (!fs.existsSync(txt) || fs.statSync(txt).mtimeMs < fs.statSync(pdf).mtimeMs) execFileSync('pdftotext', ['-layout', pdf, txt]);
  return fs.readFileSync(txt, 'utf8').replace(/\t/g, '    ').split('\n');
}

// ---- state names -> the codes the map uses -------------------------------------------
const CODES = {
  'andhra pradesh': 'AP', 'arunachal pradesh': 'AR', assam: 'AS', bihar: 'BR', chhattisgarh: 'CT', goa: 'GA', gujarat: 'GJ', haryana: 'HR',
  'himachal pradesh': 'HP', jharkhand: 'JH', karnataka: 'KA', kerala: 'KL', 'madhya pradesh': 'MP', maharashtra: 'MH', manipur: 'MN',
  meghalaya: 'ML', mizoram: 'MZ', nagaland: 'NL', odisha: 'OR', orissa: 'OR', punjab: 'PB', rajasthan: 'RJ', sikkim: 'SK', 'tamil nadu': 'TN',
  telangana: 'TG', tripura: 'TR', 'uttar pradesh': 'UP', uttarakhand: 'UK', uttaranchal: 'UK', 'west bengal': 'WB',
  'andaman and nicobar': 'AN', 'andaman and nicobar islands': 'AN', 'a and n islands': 'AN', chandigarh: 'CH',
  'dadra and nagar haveli and daman and diu': 'DH', 'dnh and dd': 'DH', delhi: 'DL', 'nct of delhi': 'DL', 'jammu and kashmir': 'JK',
  ladakh: 'LA', lakshadweep: 'LD', puducherry: 'PY', pondicherry: 'PY', 'all india': 'IN', india: 'IN',
};
// Before 2020 these were two union territories, and some tables still list them apart.
// They get codes of their own here, and are only used where a table says one includes the other.
const PART = { 'dadra and nagar haveli': 'DNH', 'd and n haveli': 'DNH', 'daman and diu': 'DD' };
function norm(s) {
  return s.toLowerCase().replace(/&/g, ' and ').replace(/[*#$@]/g, ' ').replace(/-?\s*\(?\but\)?\s*$/i, '').replace(/[^a-z ]/g, ' ')
    .replace(/\s+/g, ' ').trim().replace(/\s(ut|islands?)$/, (m) => (m.trim() === 'ut' ? '' : m)).trim();
}
function code(label) {
  let n = norm(label);
  for (let k = 0; k < 6 && n; k++) {
    if (CODES[n]) return CODES[n];
    if (PART[n]) return PART[n];
    n = n.replace(/\s(ut|[a-z])$/, '').trim(); // footnote letters ("Manipur a") and stray "UT"
  }
  return null;
}

// ---- generic reader for "one row per state" tables ----------------------------------
const TOKEN = /(?<=^|\s)(-?\d[\d,]*(?:\.\d+)?|NA|na|NR|N\.A\.?|-|–)(?=\s|$)/g;
function tokens(line, from = 0) {
  const out = [];
  for (const m of line.matchAll(TOKEN)) {
    if (m.index < from) continue;
    const v = /^-?\d/.test(m[1]) ? Number(m[1].replace(/,/g, '')) : null;
    out.push({ v, at: m.index, mid: m.index + m[1].length / 2, end: m.index + m[1].length });
  }
  return out;
}
function headerOf(line) {
  const cols = [...line.matchAll(/\((\d+)\)/g)].map((m) => ({ n: +m[1], mid: m.index + m[0].length / 2, end: m.index + m[0].length }));
  return cols.length >= 2 && cols[0].n === 1 ? cols : null;
}
// Returns { CODE: { colNo: value } } (plus IN for the all-India row, where printed).
function rows(table) {
  const out = {};
  let head = null;
  let pending = '';
  for (const line of text(table)) {
    const h = headerOf(line);
    if (h) { head = h; pending = ''; continue; }
    if (!head) continue;
    const labelEnd = head[0].end + 2;
    const toks = tokens(line, Math.min(labelEnd, 30));
    const firstAt = toks.length ? toks[0].at : line.length;
    const label = line.slice(0, firstAt).trim();
    if (!toks.length) { pending = label && label.length < 45 ? label : ''; continue; }
    if (/region$/i.test(label) || label === label.toUpperCase() && /[A-Z]{4}/.test(label)) { pending = ''; continue; }
    let c = (label && (code(label) || (pending && code(pending + ' ' + label)))) || (!label && pending && code(pending));
    if (!c && pending && label) c = code(pending + ' ' + label);
    pending = '';
    if (!c) continue;
    const vals = {};
    for (const t of toks) {
      let best = null; let bd = 1e9;
      for (const col of head) { const d = Math.abs(t.end - col.end) * 0.6 + Math.abs(t.mid - col.mid) * 0.4; if (d < bd) { bd = d; best = col; } }
      if (best && best.n > 1 && bd < 9) vals[best.n] = t.v;
    }
    if (!out[c]) out[c] = vals;
  }
  return out;
}

// ---- Table 8.9A: states across, indicators down, over two facing pages ---------------
const LEFT = ['AP', 'AS', 'BR', 'CT', 'GJ', 'HR', 'HP', 'JK'];
const RIGHT = ['JH', 'KA', 'KL', 'MP', 'MH', 'OR', 'PB', 'RJ', 'TN', 'UP', 'UK', 'WB', 'IN'];
function profile() {
  const pages = [];
  let cur = null;
  for (const raw of text('8.9a')) {
    const line = raw.replace(/(?<=\d)\s?\(\d+\)/g, (m) => ' '.repeat(m.length)); // "56.1 (11)": keep the value, drop the rank
    const cols = [...raw.matchAll(/\((\d+)\)/g)];
    if (cols.length >= 5 && !raw.replace(/\(\d+\)/g, '').trim()) {
      const first = +cols[0][1];
      cur = { side: first === 1 ? 'L' : 'R', head: cols.filter((m) => +m[1] > 1).map((m) => ({ n: +m[1], mid: m.index + m[0].length / 2 })), rows: [] };
      pages.push(cur);
      continue;
    }
    if (!cur || /^\s*(Source|Note)\b/.test(line) || /Contd/.test(line)) { if (cur && /^\s*Source/.test(line)) cur = null; continue; }
    const from = cur.side === 'L' ? cur.head[0].mid - 10 : 0;
    const toks = tokens(line, from);
    if (toks.length < 4) continue;
    const label = cur.side === 'L' ? line.slice(0, toks[0].at).trim() : '';
    const vals = {};
    for (const t of toks) {
      let best = null; let bd = 1e9;
      for (const col of cur.head) { const d = Math.abs(t.mid - col.mid); if (d < bd) { bd = d; best = col; } }
      vals[best.n] = t.v;
    }
    cur.rows.push({ label, vals });
  }
  const out = [];
  for (let p = 0; p + 1 < pages.length; p += 2) {
    const L = pages[p]; const R = pages[p + 1];
    if (L.side !== 'L' || R.side !== 'R' || L.rows.length !== R.rows.length) throw new Error(`8.9A pages ${p}: ${L.rows.length} vs ${R.rows.length} rows`);
    L.rows.forEach((row, i) => {
      const v = {};
      LEFT.forEach((c, k) => { v[c] = row.vals[k + 2] ?? null; });
      RIGHT.forEach((c, k) => { v[c] = R.rows[i].vals[k + 10] ?? null; });
      out.push({ label: row.label, v });
    });
  }
  return out;
}

// ---- the indicators -------------------------------------------------------------------
const MAP_CODES = new Set(Object.values(CODES).filter((c) => c !== 'IN'));
const SRC = 'Economic Survey 2025-26, Statistical Appendix';
const indicators = [];
function add(def, values) {
  const clean = {};
  let india = null;
  for (const [c, v] of Object.entries(values)) {
    if (v == null || Number.isNaN(v)) continue;
    if (c === 'IN') india = v;
    else if (MAP_CODES.has(c)) clean[c] = Math.round(v * 1000) / 1000;
  }
  const n = Object.keys(clean).length;
  if (n < 10) throw new Error(`${def.id}: only ${n} states parsed`);
  indicators.push({ ...def, source: `${SRC}, Table ${def.table}`, india, values: clean });
  log(`${def.id.padEnd(14)} ${String(n).padStart(2)} states  e.g. ${Object.entries(clean).slice(0, 4).map(([c, v]) => c + '=' + v).join(' ')}${india != null ? '  India=' + india : ''}`);
}
const pick = (tab, col, fallback) => {
  const out = {}; const years = {};
  for (const [c, r] of Object.entries(tab)) {
    if (r[col] != null) out[c] = r[col];
    else if (fallback && r[fallback] != null) { out[c] = r[fallback]; years[c] = fallback; }
  }
  return { out, years };
};

// Economy
const nsdp = rows('1.10a'); const pcn = rows('1.11a'); const nsdpG = rows('1.10b'); const pcnG = rows('1.11b');
{
  const { out, years } = pick(pcn, 10, 9);
  add({ id: 'pcnsdp', group: 'Economy', label: 'Per capita income (NSDP)', unit: '₹', year: '2024-25', table: '1.11A', better: 'high', fmt: 'inr',
    note: `Per capita net state domestic product at current prices. ${Object.keys(years).length} states and UTs had not reported 2024-25, so their 2023-24 figure is shown.`,
    older: Object.keys(years) }, out);
}
{
  const { out, years } = pick(nsdp, 10, 9);
  for (const c in out) out[c] = out[c] / 1e5; // ₹ crore -> ₹ lakh crore
  add({ id: 'nsdp', group: 'Economy', label: 'Size of economy (NSDP)', unit: '₹ lakh crore', year: '2024-25', table: '1.10A', better: 'high', fmt: 'f2',
    note: 'Net state domestic product at current prices. Where 2024-25 was not reported, 2023-24 is shown.', older: Object.keys(years) }, out);
}
add({ id: 'nsdpgrowth', group: 'Economy', label: 'Economic growth', unit: '%', year: '2023-24', table: '1.10B', better: 'high', fmt: 'f1',
  note: 'Growth of net state domestic product at current prices (nominal).' }, pick(nsdpG, 9).out);
add({ id: 'pcgrowth', group: 'Economy', label: 'Per capita income growth', unit: '%', year: '2023-24', table: '1.11B', better: 'high', fmt: 'f1',
  note: 'Growth of per capita NSDP at current prices (nominal).' }, pick(pcnG, 9).out);
const bank = rows('3.3');
{
  const dep = {}; const cred = {}; const cd = {};
  bank.DH = bank.DNH; // "Figures for Dadra & Nagar Haveli include Daman & Diu from 2020 onward" (Table 3.3, note 3)
  for (const [c, r] of Object.entries(bank)) {
    if (r[7] != null) dep[c] = r[7] / 1e5;
    if (r[13] != null) cred[c] = r[13] / 1e5;
    if (r[7] && r[13] != null) cd[c] = (100 * r[13]) / r[7];
  }
  add({ id: 'deposits', group: 'Money', label: 'Bank deposits', unit: '₹ lakh crore', year: 'March 2025', table: '3.3', better: 'high', fmt: 'f2',
    note: 'Deposits with scheduled commercial banks, by where the branch is.' }, dep);
  add({ id: 'credit', group: 'Money', label: 'Bank credit', unit: '₹ lakh crore', year: 'March 2025', table: '3.3', better: 'high', fmt: 'f2',
    note: 'Credit from scheduled commercial banks, by where it was sanctioned.' }, cred);
  add({ id: 'cdratio', group: 'Money', label: 'Credit–deposit ratio', unit: '%', year: 'March 2025', table: '3.3', better: 'high', fmt: 'f0',
    note: 'Bank credit as a share of bank deposits: how much of what a state saves is lent back in it.' }, cd);
}
const prof = profile();
const row = (re) => {
  const r = prof.find((p) => re.test(p.label));
  if (!r) throw new Error('8.9A row not found: ' + re);
  return r.v;
};
add({ id: 'poverty', group: 'Economy', label: 'Multidimensional poverty', unit: '% of people', year: '2022-23', table: '8.9A', better: 'low', fmt: 'f1',
  note: 'Headcount ratio, NITI Aayog, extrapolated from NFHS 2015-16 and 2019-21. Major states only.' }, row(/^2022-23 \(Extrapolated/));
add({ id: 'mpceRural', group: 'Economy', label: 'Household spending, rural', unit: '₹ per person per month', year: '2023-24', table: '8.9A', better: 'high', fmt: 'inr',
  note: 'Average monthly per capita consumption expenditure (MPCE), Household Consumption Expenditure Survey. Major states only.' }, row(/^Rural Average MPCE 2023-24/));
add({ id: 'mpceUrban', group: 'Economy', label: 'Household spending, urban', unit: '₹ per person per month', year: '2023-24', table: '8.9A', better: 'high', fmt: 'inr',
  note: 'Average monthly per capita consumption expenditure (MPCE), Household Consumption Expenditure Survey. Major states only.' }, row(/^Urban Average MPCE 2023-24/));

// Jobs (PLFS, latest quarter printed)
const job = (t, id, label, better, note) => {
  const r = rows(t);
  add({ id, group: 'Jobs', label, unit: '%', year: 'Jul–Sep 2025', table: t, better, fmt: 'f1', note }, pick(r, 3).out);
};
job('8.10', 'lfpr', 'Labour force participation', 'high', 'Share of people aged 15+ working or seeking work, current weekly status (PLFS).');
job('8.11', 'wpr', 'Worker population ratio', 'high', 'Share of people aged 15+ who are employed, current weekly status (PLFS).');
job('8.12', 'unemployment', 'Unemployment rate', 'low', 'Share of the labour force aged 15+ without work, current weekly status (PLFS).');

// Health
const le = rows('8.1'); const vital = rows('8.2');
add({ id: 'lifeexp', group: 'Health', label: 'Life expectancy at birth', unit: 'years', year: '2019-23', table: '8.1', better: 'high', fmt: 'f1',
  note: 'Sample Registration System abridged life tables. Major states only.' }, pick(le, 7).out);
add({ id: 'tfr', group: 'Health', label: 'Fertility rate', unit: 'children per woman', year: '2023', table: '8.1', better: null, fmt: 'f1',
  note: 'Total fertility rate (SRS). 2.1 keeps a population stable.' }, pick(le, 9).out);
add({ id: 'birthrate', group: 'Health', label: 'Birth rate', unit: 'per 1,000 people', year: '2023', table: '8.2', better: null, fmt: 'f1', note: 'Sample Registration System.' }, pick(vital, 3).out);
add({ id: 'deathrate', group: 'Health', label: 'Death rate', unit: 'per 1,000 people', year: '2023', table: '8.2', better: 'low', fmt: 'f1', note: 'Sample Registration System.' }, pick(vital, 5).out);
add({ id: 'imr', group: 'Health', label: 'Infant mortality', unit: 'per 1,000 live births', year: '2023', table: '8.2', better: 'low', fmt: 'f0', note: 'Sample Registration System.' }, pick(vital, 7).out);
add({ id: 'u5mr', group: 'Health', label: 'Under-five mortality', unit: 'per 1,000 live births', year: '2023', table: '8.9A', better: 'low', fmt: 'f0',
  note: 'Sample Registration System. Major states only.' }, row(/^Total Under-Five Mortality Rates \(2023\)/));
add({ id: 'mmr', group: 'Health', label: 'Maternal mortality', unit: 'per 100,000 live births', year: '2021-23', table: '8.9A', better: 'low', fmt: 'f0',
  note: 'Maternal mortality ratio (SRS). Major states only.' }, row(/^Maternal Mortality Ratio \(2021-23\)/));
add({ id: 'healthindex', group: 'Health', label: 'NITI Health Index', unit: 'score out of 100', year: '2019-20', table: '8.9A', better: 'high', fmt: 'f1',
  note: 'NITI Aayog composite of health outcomes, governance and inputs. Larger states only.' }, row(/^Health Index/));
add({ id: 'sexratio', group: 'Health', label: 'Sex ratio at birth', unit: 'girls per 1,000 boys', year: '2023', table: '8.9A', better: 'high', fmt: 'f0',
  note: 'Sample Registration System. Major states only.' }, row(/^Sex ratio at birth 2023/));
const nfhs = (t, id, label) => add({ id, group: 'Nutrition', label, unit: '% of children under 5', year: '2019-21', table: t, better: 'low', fmt: 'f1',
  note: 'National Family Health Survey (NFHS-5).' }, pick(rows(t), 6).out);
nfhs('8.15', 'stunting', 'Stunted children');
nfhs('8.16', 'wasting', 'Wasted children');
nfhs('8.17', 'underweight', 'Underweight children');

// Education and amenities
add({ id: 'literacy', group: 'Education', label: 'Literacy rate', unit: '%', year: '2011', table: '8.5', better: 'high', fmt: 'f1', note: 'Census 2011, people aged 7 and over.' }, pick(rows('8.5'), 8).out);
add({ id: 'schoolindex', group: 'Education', label: 'School Education Quality Index', unit: 'score out of 100', year: '2016-17', table: '8.9A', better: 'high', fmt: 'f1',
  note: 'NITI Aayog index. Larger states only.' }, row(/^School Education Quality Index/));
add({ id: 'dropout', group: 'Education', label: 'Secondary school drop-out', unit: '%', year: '2024-25', table: '8.9A', better: 'low', fmt: 'f1',
  note: 'Classes IX–XII, UDISE+. Major states only.' }, row(/^Secondary \(Class IX-XII\) Drop-out/));
add({ id: 'water', group: 'Living', label: 'Safe drinking water', unit: '% of households', year: '2011', table: '8.6', better: 'high', fmt: 'f1',
  note: 'Households with tap, hand pump or tube well (Census 2011).' }, pick(rows('8.6'), 8).out);

const doc = {
  title: 'Economic Survey 2025-26',
  publisher: 'Ministry of Finance, Government of India',
  url: 'https://www.indiabudget.gov.in/economicsurvey/',
  released: '2026-01-29',
  indicators,
};
fs.writeFileSync(OUT, JSON.stringify(doc));
log(`${indicators.length} indicators -> ${path.relative(ROOT, OUT)} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);

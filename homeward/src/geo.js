// Small geo helpers: geohash cells for the mesh rooms, distances, bearings and offsets in metres.
const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';
const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;

export function geohash(lat, lng, precision = 4) {
  let latR = [-90, 90], lngR = [-180, 180], hash = '', bit = 0, ch = 0, even = true;
  while (hash.length < precision) {
    const r = even ? lngR : latR, v = even ? lng : lat, mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch |= 16 >> bit; r[0] = mid; } else r[1] = mid;
    even = !even;
    if (++bit === 5) { hash += B32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

export function dist(a, b) {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearing(a, b) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// Move a point east (dx) and north (dy), in metres.
export function offset(p, dx, dy) {
  return { lat: p.lat + (dy / R) * (180 / Math.PI), lng: p.lng + (dx / (R * Math.cos(rad(p.lat)))) * (180 / Math.PI) };
}

// Metres east and north of an origin.
export function toLocal(origin, p) {
  return { x: rad(p.lng - origin.lng) * R * Math.cos(rad(origin.lat)), y: rad(p.lat - origin.lat) * R };
}

// The geohash cells that a circle of radius r around p touches.
export function cellsAround(p, r, precision = 4) {
  const out = new Set();
  const steps = 4;
  for (let i = -steps; i <= steps; i++) for (let j = -steps; j <= steps; j++) {
    if (i * i + j * j > steps * steps) continue;
    const q = offset(p, (i / steps) * r, (j / steps) * r);
    out.add(geohash(q.lat, q.lng, precision));
  }
  return [...out].sort();
}

export function circle(p, r, n = 72) {
  const ring = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; const q = offset(p, Math.cos(a) * r, Math.sin(a) * r); ring.push([q.lng, q.lat]); }
  return ring;
}

export function fmtDist(m) {
  if (m < 950) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(m < 9500 ? 1 : 0)} km`;
}

export function ago(ts, now = Date.now()) {
  const s = Math.max(0, (now - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min ago`;
  return `${Math.round(s / 86400)} d ago`;
}

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const compassPoint = (deg) => POINTS[Math.round(deg / 45) % 8];

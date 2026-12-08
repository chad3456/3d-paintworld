// Everything this phone knows: alerts, sightings, search-grid claims, messages and flags, each checked
// (signature, shape, size) before it is kept. Kept in localStorage so an alert survives a reload.
import { verify } from './crypto.js';
import { KINDS, clip, safePhoto, NS } from './util.js';

const HOURS = 3600 * 1000;
export const ALERT_LIFE = 72 * HOURS;
export const FOUND_LIFE = 6 * HOURS;
const MAX_ACTIVE_PER_PERSON = 3;

const finite = (n, lo, hi) => typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;
const isPoint = (p) => p && finite(p.lat, -85, 85) && finite(p.lng, -180, 180);

export function createStore() {
  const s = {
    alerts: new Map(),
    sightings: new Map(), // alertId -> Map(id -> sighting)
    claims: new Map(), // alertId -> Map(cell -> claim)
    chats: new Map(), // alertId -> Map(id -> message)
    flags: new Map(), // alertId -> Map(by -> flag)
  };
  const sub = (m, k) => { if (!m.has(k)) m.set(k, new Map()); return m.get(k); };

  function cleanAlert(a) {
    if (!a || typeof a.id !== 'string' || a.id.length > 40 || !KINDS[a.kind]) return null;
    if (!isPoint(a.lastSeen) || !finite(a.lastSeen.at, 0, Date.now() + 5 * 60e3)) return null;
    if (!finite(a.radius, 300, 15000) || !finite(a.updatedAt, 0, Date.now() + 5 * 60e3) || !finite(a.createdAt, 0, Date.now() + 5 * 60e3)) return null;
    if (!['active', 'found', 'cancelled'].includes(a.status)) return null;
    if (!clip(a.name, 60)) return null;
    return {
      ...a,
      name: clip(a.name, 60), age: clip(String(a.age ?? ''), 12), height: clip(a.height, 30), clothing: clip(a.clothing, 240),
      features: clip(a.features, 240), needs: clip(a.needs, 240), police: clip(a.police, 40), place: clip(a.place, 80),
      reporter: clip(a.reporter, 40), contact: clip(a.contact, 40), photo: safePhoto(a.photo), drill: !!a.drill,
    };
  }

  // Returns { kind: 'new' | 'update' | 'found' | ... , alert } when the alert is new or changed, else null.
  async function putAlert(raw, { trusted = false } = {}) {
    const a = cleanAlert(raw);
    if (!a) return null;
    if (!trusted && !(await verify(raw))) return null;
    const old = s.alerts.get(a.id);
    if (old && old.by !== a.by) return null; // only the person who raised it can change it
    if (old && old.updatedAt >= a.updatedAt) return null;
    if (!old && a.status === 'active') {
      const theirs = [...s.alerts.values()].filter((x) => x.by === a.by && x.status === 'active').length;
      if (theirs >= MAX_ACTIVE_PER_PERSON) return null;
    }
    if (a.status !== 'active') { a.photo = ''; a.needs = ''; a.features = ''; }
    s.alerts.set(a.id, a);
    save();
    return { change: !old ? 'new' : old.status !== a.status ? a.status : 'update', alert: a, old };
  }

  async function putSighting(raw, { trusted = false } = {}) {
    if (!raw || typeof raw.id !== 'string' || !s.alerts.has(raw.alertId) || !isPoint(raw) || !finite(raw.at, 0, Date.now() + 5 * 60e3) || !finite(raw.seenAt, 0, Date.now() + 5 * 60e3)) return null;
    if (!trusted && !(await verify(raw))) return null;
    const m = sub(s.sightings, raw.alertId);
    if (m.has(raw.id)) return null;
    const v = { ...raw, note: clip(raw.note, 240), byName: clip(raw.byName, 40), sure: raw.sure === 'sure' ? 'sure' : 'maybe', photo: safePhoto(raw.photo), heading: clip(raw.heading, 20) };
    m.set(v.id, v);
    save();
    return v;
  }

  async function putClaim(raw, { trusted = false } = {}) {
    if (!raw || !s.alerts.has(raw.alertId) || typeof raw.cell !== 'string' || !/^-?\d{1,2},-?\d{1,2}$/.test(raw.cell) || !['searching', 'cleared', 'open'].includes(raw.state) || !finite(raw.at, 0, Date.now() + 5 * 60e3)) return null;
    if (!trusted && !(await verify(raw))) return null;
    const m = sub(s.claims, raw.alertId);
    const old = m.get(raw.cell);
    if (old && old.at >= raw.at) return null;
    const v = { ...raw, byName: clip(raw.byName, 40) };
    m.set(raw.cell, v);
    save();
    return v;
  }

  async function putChat(raw, { trusted = false } = {}) {
    if (!raw || typeof raw.id !== 'string' || !s.alerts.has(raw.alertId) || !finite(raw.at, 0, Date.now() + 5 * 60e3) || !clip(raw.text, 400)) return null;
    if (!trusted && !(await verify(raw))) return null;
    const m = sub(s.chats, raw.alertId);
    if (m.has(raw.id)) return null;
    const v = { ...raw, text: clip(raw.text, 400), byName: clip(raw.byName, 40) };
    m.set(v.id, v);
    if (m.size > 300) m.delete(m.keys().next().value);
    save();
    return v;
  }

  async function putFlag(raw, { trusted = false } = {}) {
    if (!raw || !s.alerts.has(raw.alertId) || !finite(raw.at, 0, Date.now() + 5 * 60e3)) return null;
    if (!trusted && !(await verify(raw))) return null;
    const m = sub(s.flags, raw.alertId);
    if (m.has(raw.by)) return null;
    const v = { ...raw, reason: clip(raw.reason, 40) };
    m.set(raw.by, v);
    save();
    return v;
  }

  const flagCount = (id) => s.flags.get(id)?.size || 0;
  const live = (a, now = Date.now()) => (a.status === 'active' ? now - a.updatedAt < ALERT_LIFE : now - a.updatedAt < FOUND_LIFE);

  function prune() {
    const now = Date.now();
    for (const [id, a] of s.alerts) if (!live(a, now)) { s.alerts.delete(id); s.sightings.delete(id); s.claims.delete(id); s.chats.delete(id); s.flags.delete(id); }
  }

  // Everything still worth handing to a neighbour who just connected (drills stay on this phone).
  function syncRecords() {
    prune();
    const out = [];
    for (const a of s.alerts.values()) {
      if (a.drill) continue;
      out.push(['alert', a]);
      for (const v of s.sightings.get(a.id)?.values() || []) out.push(['sighting', v]);
      for (const v of s.claims.get(a.id)?.values() || []) out.push(['claim', v]);
      for (const v of [...(s.chats.get(a.id)?.values() || [])].slice(-60)) out.push(['chat', v]);
      for (const v of s.flags.get(a.id)?.values() || []) out.push(['flag', v]);
    }
    return out;
  }

  let timer = 0;
  function save() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const out = syncRecords();
      try { localStorage.setItem(NS + 'data', JSON.stringify(out)); } catch {
        // Out of room: keep the records but drop the pictures of everything but the newest alerts.
        try { localStorage.setItem(NS + 'data', JSON.stringify(out.map(([t, v]) => [t, t === 'alert' ? { ...v, photo: '' } : { ...v, photo: '' }]))); } catch {}
      }
    }, 400);
  }

  async function load() {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(NS + 'data') || '[]'); } catch {}
    for (const [t, v] of saved) {
      // Already checked when they arrived; check the alerts again anyway, they are what we act on.
      if (t === 'alert') await putAlert(v);
      else if (t === 'sighting') await putSighting(v, { trusted: true });
      else if (t === 'claim') await putClaim(v, { trusted: true });
      else if (t === 'chat') await putChat(v, { trusted: true });
      else if (t === 'flag') await putFlag(v, { trusted: true });
    }
    prune();
  }

  function removeLocal(id) { s.alerts.delete(id); s.sightings.delete(id); s.claims.delete(id); s.chats.delete(id); s.flags.delete(id); save(); }

  return { ...s, putAlert, putSighting, putClaim, putChat, putFlag, flagCount, live, prune, syncRecords, load, save, removeLocal };
}

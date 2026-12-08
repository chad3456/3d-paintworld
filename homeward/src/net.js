// The mesh. There is no server: phones find each other through public Nostr relays (Trystero) and then talk
// directly over WebRTC. Each phone joins a room for every ~20 km geohash cell its notice area touches, so an
// alert reaches the people around it. Records are gossiped: whoever receives an alert passes it on (up to three
// hops), so it also reaches people in the next cell over and people who join later. Tabs on the same device
// also talk over a BroadcastChannel, which makes the whole thing testable on one computer.
import { cellsAround } from './geo.js';

const APP_ID = 'homeward-missing-persons-mesh/v1';
const RELAYED = new Set(['alert', 'sighting', 'claim', 'chat', 'flag']);
const MAX_HOPS = 3;

export function createNet({ onEnvelope, getSync }) {
  const seen = new Map();
  const rooms = new Map();
  let trystero = null;
  let trysteroFailed = false;
  let bc = null;
  const status = { relays: 'starting', rooms: 0, links: 0 };
  const listeners = new Set();

  const remember = (id) => {
    seen.set(id, Date.now());
    if (seen.size > 5000) for (const [k] of [...seen].slice(0, 1000)) seen.delete(k);
  };

  try {
    bc = new BroadcastChannel('homeward-v1');
    bc.onmessage = (e) => receive(e.data, 'tab');
  } catch {}

  function emitStatus() {
    let links = 0;
    for (const r of rooms.values()) { try { links += Object.keys(r.room.getPeers()).length; } catch {} }
    status.links = links;
    status.rooms = rooms.size;
    for (const fn of listeners) fn({ ...status });
  }

  function sendAll(env) {
    try { bc?.postMessage(env); } catch {}
    for (const r of rooms.values()) r.send(env).catch(() => {});
  }

  async function receive(env, via) {
    if (!env || typeof env !== 'object' || typeof env.id !== 'string' || typeof env.t !== 'string') return;
    if (seen.has(env.id)) return;
    remember(env.id);
    let accepted = false;
    try { accepted = await onEnvelope(env, via); } catch (e) { console.warn('[homeward] bad message', e); }
    if (accepted && RELAYED.has(env.t) && (env.hop | 0) < MAX_HOPS) sendAll({ ...env, hop: (env.hop | 0) + 1 });
  }

  function envelope(t, d) {
    const key = d.id && (d.updatedAt || d.at) ? `${t}:${d.id}:${d.updatedAt || d.at}` : `${t}:${Math.random().toString(36).slice(2)}`;
    return { t, id: key, hop: 0, d };
  }

  function publish(t, d) {
    const env = envelope(t, d);
    remember(env.id);
    sendAll(env);
    return env;
  }

  async function loadTrystero() {
    if (trystero || trysteroFailed) return trystero;
    try {
      trystero = await import('trystero');
    } catch (e) {
      trysteroFailed = true;
      status.relays = 'offline';
      emitStatus();
    }
    return trystero;
  }

  // Join the rooms for the cells a circle of radius r around p touches; leave the others.
  async function setArea(p, r) {
    const want = new Set(cellsAround(p, r, 4));
    for (const [cell, entry] of rooms) if (!want.has(cell)) { rooms.delete(cell); entry.room.leave().catch(() => {}); }
    const lib = await loadTrystero();
    if (!lib) return;
    for (const cell of want) {
      if (rooms.has(cell)) continue;
      try {
        const room = lib.joinRoom({ appId: APP_ID }, `cell-${cell}`);
        const action = room.makeAction('hw');
        const entry = { room, send: (env) => action.send(env) };
        action.onMessage((data) => receive(data, 'mesh'));
        room.onPeerJoin(() => {
          emitStatus();
          // A new neighbour: hand over everything still active so they are up to date.
          for (const env of getSync()) action.send(env).catch(() => {});
        });
        room.onPeerLeave(() => emitStatus());
        rooms.set(cell, entry);
        status.relays = 'online';
      } catch (e) {
        console.warn('[homeward] could not join', cell, e);
        status.relays = 'offline';
      }
    }
    emitStatus();
  }

  // Ask tabs on this device for their records too.
  function syncTabs() { for (const env of getSync()) try { bc?.postMessage(env); } catch {} }

  return {
    publish,
    envelope,
    setArea,
    syncTabs,
    onStatus(fn) { listeners.add(fn); fn({ ...status }); return () => listeners.delete(fn); },
    get status() { return { ...status }; },
  };
}

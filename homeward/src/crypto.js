import { NS } from './util.js';
// Every device holds an ECDSA P-256 key. Alerts, sightings, claims and messages are signed with it, so a
// neighbour can check who wrote a record and only the person who raised an alert can close it.
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };
const SIG = { name: 'ECDSA', hash: 'SHA-256' };
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

export async function idOf(pub) {
  return b64u(await crypto.subtle.digest('SHA-256', enc.encode(`${pub.x}.${pub.y}`))).slice(0, 16);
}

let me = null;
export async function identity() {
  if (me) return me;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(NS + 'key') || 'null'); } catch {}
  let priv, pub;
  if (saved?.priv && saved?.pub) {
    priv = await crypto.subtle.importKey('jwk', saved.priv, ALG, false, ['sign']);
    pub = saved.pub;
  } else {
    const pair = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
    const privJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const full = await crypto.subtle.exportKey('jwk', pair.publicKey);
    pub = { kty: 'EC', crv: 'P-256', x: full.x, y: full.y };
    try { localStorage.setItem(NS + 'key', JSON.stringify({ priv: privJwk, pub })); } catch {}
    priv = pair.privateKey;
  }
  me = { id: await idOf(pub), pub, priv };
  return me;
}

export async function sign(record) {
  const { id, pub, priv } = await identity();
  const body = { ...record, by: id, key: pub };
  delete body.sig;
  const sig = b64u(await crypto.subtle.sign(SIG, priv, enc.encode(canon(body))));
  return { ...body, sig };
}

const keys = new Map();
export async function verify(record) {
  try {
    const { sig, key } = record;
    if (typeof sig !== 'string' || !key || typeof key.x !== 'string' || typeof key.y !== 'string') return false;
    if ((await idOf(key)) !== record.by) return false;
    let k = keys.get(key.x + key.y);
    if (!k) {
      k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: key.x, y: key.y, ext: true }, ALG, false, ['verify']);
      keys.set(key.x + key.y, k);
    }
    const body = { ...record };
    delete body.sig;
    return await crypto.subtle.verify(SIG, k, unb64u(sig), enc.encode(canon(body)));
  } catch { return false; }
}

export const rid = () => b64u(crypto.getRandomValues(new Uint8Array(9)));

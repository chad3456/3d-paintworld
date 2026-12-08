// Storage namespace. ?as=2 gives a tab its own identity and data, to play two neighbours on one computer.
const AS = new URLSearchParams(location.search).get('as');
export const NS = AS && /^\w{1,12}$/.test(AS) ? `hw${AS}.` : 'hw.';

// Shared bits: who can be reported, icons, escaping, photo shrinking and the emergency number.
export const KINDS = {
  child: { label: 'Child', title: 'Missing child', color: '#ff4d5a', emoji: '🧒', hint: 'Under 16' },
  senior: { label: 'Older person', title: 'Missing older person', color: '#ff9f1a', emoji: '🧓', hint: 'May be confused or frail' },
  memory: { label: 'Memory loss', title: 'Missing, memory loss', color: '#9b6bff', emoji: '🧠', hint: 'Dementia, Alzheimer’s' },
  care: { label: 'Needs care', title: 'Missing, needs care', color: '#1aa7ff', emoji: '💙', hint: 'Autism, disability, medication' },
  adult: { label: 'Adult at risk', title: 'Missing adult at risk', color: '#12b886', emoji: '🧍', hint: 'Police reference needed' },
};
export const kindOf = (k) => KINDS[k] || KINDS.adult;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Only small JPEG/WebP data URLs we made ourselves are ever shown as pictures.
export const safePhoto = (s) => (typeof s === 'string' && s.length < 260000 && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '');

export const clip = (s, n) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '');

export async function shrinkPhoto(file, max = 360) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.74);
  } finally { URL.revokeObjectURL(url); }
}

export function emergencyNumber() {
  const region = (navigator.language || 'en').split('-')[1]?.toUpperCase() || '';
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (['US', 'CA', 'MX', 'PH'].includes(region) || /^America\/(?!Sao_Paulo|Argentina|Lima|Bogota)/.test(tz)) return '911';
  if (region === 'GB' || tz === 'Europe/London') return '999';
  if (region === 'AU' || tz.startsWith('Australia/')) return '000';
  if (region === 'NZ' || tz === 'Pacific/Auckland') return '111';
  return '112';
}

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${d}</svg>`;
export const ICON = {
  siren: svg('<path d="M6 18v-6a6 6 0 0 1 12 0v6" fill="currentColor"/><rect x="4" y="18" width="16" height="3" rx="1.5" fill="currentColor"/><path d="M12 2v2M4.2 5.2l1.4 1.4M19.8 5.2l-1.4 1.4M2 12h2M20 12h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M10 12a2 2 0 0 1 2-2" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>'),
  list: svg('<circle cx="5" cy="6" r="2" fill="currentColor"/><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="5" cy="18" r="2" fill="currentColor"/><path d="M10 6h10M10 12h10M10 18h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
  locate: svg('<circle cx="12" cy="12" r="4" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  compass: svg('<path d="M12 3 16 13H8z" fill="#ff4d5a"/><path d="M12 21 8 11h8z" fill="currentColor"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/>'),
  search: svg('<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
  check: svg('<path d="m4 12.5 5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>'),
  flag: svg('<path d="M5 21V4M5 4h12l-2 4 2 4H5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>'),
  share: svg('<circle cx="18" cy="5" r="2.6" fill="currentColor"/><circle cx="6" cy="12" r="2.6" fill="currentColor"/><circle cx="18" cy="19" r="2.6" fill="currentColor"/><path d="m8.3 10.8 7.4-4.4M8.3 13.2l7.4 4.4" stroke="currentColor" stroke-width="2"/>'),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" stroke-width="2.2"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
  phone: svg('<path d="M6.6 3.5 9.4 3l1.4 4-2 1.6a11 11 0 0 0 6.6 6.6l1.6-2 4 1.4-.5 2.8A2.5 2.5 0 0 1 18 20 15 15 0 0 1 4 6a2.5 2.5 0 0 1 2.6-2.5z" fill="currentColor"/>'),
  pin: svg('<path d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z" fill="currentColor"/><circle cx="12" cy="9.5" r="2.6" fill="#fff"/>'),
  sound: svg('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  back: svg('<path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  shield: svg('<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="currentColor"/><path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  arrow: svg('<path d="M12 2 19 20 12 16 5 20z" fill="currentColor"/>'),
};

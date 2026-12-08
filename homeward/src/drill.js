// Practice drills: a pretend alert with an illustrated (not real) person, pretend helpers and a pretend
// sighting, all kept on this phone and never sent to anyone. For learning the app and for demos.
import { offset } from './geo.js';

export function portrait({ skin = '#f2c29b', hair = '#3b2a20', shirt = '#ff6b6b', long = false, grey = false, glasses = false } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 240;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 240);
  bg.addColorStop(0, '#bff3ea');
  bg.addColorStop(1, '#7fd8f0');
  g.fillStyle = bg;
  g.fillRect(0, 0, 240, 240);
  const hairC = grey ? '#d9dde3' : hair;
  if (long) { g.fillStyle = hairC; g.beginPath(); g.ellipse(120, 130, 70, 86, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = shirt;
  g.beginPath(); g.ellipse(120, 250, 92, 72, 0, Math.PI, 0); g.fill();
  g.fillStyle = skin;
  g.fillRect(104, 150, 32, 34);
  g.beginPath(); g.ellipse(120, 116, 54, 62, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = hairC;
  g.beginPath(); g.ellipse(120, 78, 58, 34, 0, Math.PI, 0); g.fill();
  g.beginPath(); g.ellipse(120, 70, 50, 28, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a2a33';
  for (const x of [98, 142]) { g.beginPath(); g.ellipse(x, 118, 6, 7.5, 0, 0, Math.PI * 2); g.fill(); }
  if (glasses) { g.strokeStyle = '#334'; g.lineWidth = 4; for (const x of [98, 142]) { g.beginPath(); g.arc(x, 118, 15, 0, Math.PI * 2); g.stroke(); } g.beginPath(); g.moveTo(113, 118); g.lineTo(127, 118); g.stroke(); }
  g.strokeStyle = '#a0524a'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.arc(120, 136, 16, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  g.fillStyle = 'rgba(255,120,120,0.35)';
  for (const x of [88, 152]) { g.beginPath(); g.ellipse(x, 140, 10, 6, 0, 0, Math.PI * 2); g.fill(); }
  return c.toDataURL('image/jpeg', 0.8);
}

export function drillAlerts(at, now = Date.now()) {
  const a = offset(at, 160, 220);
  const b = offset(at, -420, -260);
  return [
    {
      id: 'drill-maya', drill: true, by: 'drill', kind: 'child', name: 'Maya (practice)', age: '7', height: '1.2 m',
      clothing: 'Yellow raincoat, blue wellies, pink backpack with a fox keyring', features: 'Short dark curls, gap in front teeth',
      needs: 'None known. Shy; may hide if called loudly.', police: 'DRILL-0001', place: 'By the playground gate',
      lastSeen: { ...a, at: now - 14 * 60e3 }, radius: 1500, reporter: 'Drill', status: 'active', createdAt: now - 12 * 60e3, updatedAt: now - 12 * 60e3,
      photo: portrait({ shirt: '#ffd43b', hair: '#2b1d16', skin: '#c98d62' }),
    },
    {
      id: 'drill-arthur', drill: true, by: 'drill', kind: 'memory', name: 'Arthur (practice)', age: '81', height: '1.75 m',
      clothing: 'Brown flat cap, beige jacket, slippers', features: 'Walks with a stick, white moustache',
      needs: 'Dementia. Needs heart medication by 6 pm. Answers to “Art”.', police: 'DRILL-0002', place: 'Left his home on foot',
      lastSeen: { ...b, at: now - 55 * 60e3 }, radius: 3000, reporter: 'Drill', status: 'active', createdAt: now - 50 * 60e3, updatedAt: now - 50 * 60e3,
      photo: portrait({ shirt: '#c8a27a', grey: true, glasses: true, skin: '#f0c7a8' }),
    },
  ];
}

// Pretend helpers wander around the first alert.
export function drillWalkers(center) {
  const people = [['Sam', '#f97316'], ['Ade', '#8b5cf6'], ['Lina', '#ec4899']];
  return people.map(([name, color], i) => ({ id: `drill-${name}`, name, color, helping: 'drill-maya', a: (i / 3) * Math.PI * 2, r: 90 + i * 70, center }));
}

export function walkerPos(w, t) {
  const a = w.a + t * (0.05 + w.r / 9000);
  return offset(w.center, Math.cos(a) * w.r, Math.sin(a) * w.r);
}

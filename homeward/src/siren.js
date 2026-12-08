// The siren: a two-tone wail made with Web Audio (no sound files), plus vibration where the phone allows it.
let ctx = null;
let playing = null;

export function unlockAudio() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
}

export function stopSiren() {
  if (!playing) return;
  const { gain, nodes, timer } = playing;
  clearTimeout(timer);
  try {
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    setTimeout(() => nodes.forEach((n) => { try { n.stop(); } catch {} }), 400);
  } catch {}
  playing = null;
  try { navigator.vibrate?.(0); } catch {}
}

export function playSiren({ seconds = 6, volume = 0.22 } = {}) {
  try { navigator.vibrate?.([600, 200, 600, 200, 600, 200, 1200]); } catch {}
  if (!ctx) return;
  stopSiren();
  const t0 = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.15);
  gain.gain.setValueAtTime(volume, t0 + seconds - 0.4);
  gain.gain.linearRampToValueAtTime(0, t0 + seconds);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2600;
  filter.connect(gain).connect(ctx.destination);
  const nodes = [];
  for (const [type, detune, level] of [['sawtooth', 0, 0.5], ['square', 7, 0.25], ['triangle', -1200, 0.6]]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.detune.value = detune;
    g.gain.value = level;
    // Wail: sweep up and down, a cycle every 1.6 s.
    for (let t = 0; t < seconds; t += 1.6) {
      o.frequency.setValueAtTime(620, t0 + t);
      o.frequency.exponentialRampToValueAtTime(1380, t0 + t + 0.8);
      o.frequency.exponentialRampToValueAtTime(620, t0 + t + 1.6);
    }
    o.connect(g).connect(filter);
    o.start(t0);
    o.stop(t0 + seconds + 0.1);
    nodes.push(o);
  }
  playing = { gain, nodes, timer: setTimeout(() => { playing = null; }, seconds * 1000) };
}

// A short bright chime for sightings and good news.
export function chime(good = false) {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const notes = good ? [523.25, 659.25, 783.99, 1046.5] : [880, 1174.66];
  notes.forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0 + i * 0.11);
    g.gain.linearRampToValueAtTime(0.18, t0 + i * 0.11 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.11 + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start(t0 + i * 0.11);
    o.stop(t0 + i * 0.11 + 0.55);
  });
  try { navigator.vibrate?.(good ? [80, 60, 80, 60, 200] : [120]); } catch {}
}

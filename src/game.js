import { STORIES, FAKES, STATES, PANEL } from './stories.js';
import { ROASTS, ROAST_ASK, PEHCHAAN, WHIMS } from './roasts.js';

// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const stage = $('#stage');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

// ---------- sound (tiny Web Audio stings, no files) ----------
let audio = null;
let muted = store.get('bb-muted') === '1';
$('#mute').textContent = muted ? '🔇' : '🔊';
$('#mute').addEventListener('click', () => { muted = !muted; store.set('bb-muted', muted ? '1' : '0'); $('#mute').textContent = muted ? '🔇' : '🔊'; });
function tone(freq, dur = 0.15, type = 'sine', when = 0, vol = 0.18) {
  if (muted) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime + when;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* no audio */ }
}
const sfx = {
  right: () => { tone(660, 0.12, 'triangle'); tone(990, 0.25, 'triangle', 0.1); },
  wrong: () => { tone(140, 0.35, 'sawtooth', 0, 0.12); tone(110, 0.4, 'sawtooth', 0.12, 0.1); },
  sting: () => { [523, 659, 784, 1046].forEach((f, k) => tone(f, 0.18, 'square', k * 0.09, 0.08)); },
  tick: () => tone(1200, 0.04, 'square', 0, 0.05),
  bonus: () => { [784, 988, 1175, 1568].forEach((f, k) => tone(f, 0.12, 'triangle', k * 0.06, 0.12)); },
};

// ---------- the ticker (jokes, clearly fiction) ----------
const TICKER = [
  'Local uncle sends "Good Morning" flower GIF for 3,000th day in a row; family group yet to reply',
  'Every headline in this quiz is real and sourced — except the ones we stamp BAKWAAS',
  'Bengaluru commuter finishes entire web series at one signal',
  'Sharma ji ka beta reportedly also good at this quiz',
  'Scientists confirm "5 minutes" in Indian Standard Time is still being measured',
  'Startup Sid announces pivot to selling pivots',
  'Tauji declares this ticker "sab drama"',
];
$('#ticker').textContent = TICKER.join('   ✦   ');

// ---------- the show ----------
const HOST = '🎙️';
const PANEL_IDS = PANEL.map((p) => p.id);
let S; // game state

const HOST_LINES = {
  right: ['Arre waah! Somebody actually reads the news.', 'Correct! Put this person on prime time.', 'Sahi jawab! The nation is impressed. Mildly.', 'Correct! Your WhatsApp uncle could never.'],
  wrong: ['Galat! But confidently galat, which is very Indian.', 'Nope. Please uninstall your news app and reinstall your brain.', 'Wrong! Even Pinky Aunty is judging you, and she shares everything.', 'Arre nahi! But honestly, who could guess this country?'],
  slow: ['Time up! Was the answer buffering?', 'Too slow! Even the Bengaluru traffic moved faster.', 'Time\'s up! Indian Standard Time does not apply here.'],
};

const ROUNDS = [
  { key: 'rf', no: 1, title: 'Sach Ya Bakwaas?', blurb: 'One headline. Did it really happen in India, or did our writers make it up? Choose wisely. Both options are believable.' },
  { key: 'roast', no: 2, title: 'Sahi Kaun? Galat Kaun?', blurb: 'Pick a category off the board. Warning: no category is about what it says. Behind each one, a neta, a filmstar or a billionaire, and four options. Sometimes you find the one that really happened, sometimes the one we made up. Pick our funniest fake and the host may pay you for the bit.' },
  { key: 'fill', no: 3, title: 'Khabar Poori Karo', blurb: 'Real headline, one word missing. Fill the blank. Every option sounds wrong, because this is India.' },
  { key: 'state', no: 4, title: 'Kahaan Pe Hua?', blurb: 'Here\'s the headline. Name the state. No, "obviously Bihar" is not always correct.' },
  { key: 'rapid', no: 5, title: 'Rapid Fire Bakwaas', blurb: '40 seconds. Real or bakwaas? As many as you can. +5 each. Think fast, forward later.' },
  { key: 'final', no: 6, title: 'Pehchaan Kaun?', blurb: 'The finale. First, bet some of your points. Then guess the famous person from clues that get easier one at a time. Guess early for more. Guess wrong and the bet is gone.' },
];

function newGame(name) {
  const real = shuffle(STORIES);
  const fakes = shuffle(FAKES);
  const rf = shuffle([...real.splice(0, 3).map((s) => ({ kind: 'real', s })), ...fakes.splice(0, 2).map((f) => ({ kind: 'fake', f }))]);
  const fill = real.splice(0, 3);
  // State round: pick stories with different states so the answers don't repeat.
  const state = [];
  for (const s of [...real]) if (state.length < 2 && !state.some((x) => x.state === s.state)) { state.push(s); real.splice(real.indexOf(s), 1); }
  // Roast round: mix "which is true?" and "which is made up?" questions.
  const rs = shuffle(ROASTS);
  const roast = shuffle([...rs.filter((x) => x.type === 'true').slice(0, 4), ...rs.filter((x) => x.type === 'false').slice(0, 2)]);
  const rapid = shuffle([...real.map((s) => ({ kind: 'real', s })), ...fakes.map((f) => ({ kind: 'fake', f }))]);
  S = {
    name: name || 'You', scores: { me: 0, pinky: 0, sid: 0, tauji: 0 }, streak: 0, best: 0, correct: 0, asked: 0,
    life: { forward: true, tauji: true }, used: [], roasts: [], plan: { rf, roast, fill, state, rapid, final: pick(PEHCHAAN) },
  };
  strip();
  run();
}

async function run() {
  for (const r of ROUNDS) {
    await roundCard(r);
    if (r.key === 'rapid') { await rapidFire(r); continue; }
    if (r.key === 'final') { await finale(r); continue; }
    if (r.key === 'roast') {
      const left = [...S.plan.roast];
      const n = left.length - 1;
      for (let k = 0; k < n; k++) { const it = await board(r, left, k, n); left.splice(left.indexOf(it), 1); await question(r, it, k, n); }
      continue;
    }
    const list = S.plan[r.key];
    for (let k = 0; k < list.length; k++) await question(r, list[k], k, list.length);
  }
  results();
}

// ---------- scoreboard ----------
function strip() {
  const people = [{ id: 'me', face: '🫵', name: S.name }, ...PANEL];
  $('#score-strip').innerHTML = people.map((p) => `<span class="${p.id === 'me' ? 'me' : ''}">${p.face} ${esc(p.id === 'me' ? S.name : p.name.split(' ')[0])} <b>${S.scores[p.id]}</b></span>`).join('');
}
function deskHtml() {
  const me = `<div class="seat me" data-id="me"><div class="who"><span class="face">🫵</span><div><div class="nm">${esc(S.name)}</div><div class="tg">Contestant, brave</div></div></div><span class="pts">${S.scores.me}</span><div class="say"></div></div>`;
  return `<div class="desk">${me}${PANEL.map((p) => `<div class="seat" data-id="${p.id}"><div class="who"><span class="face">${p.face}</span><div><div class="nm">${p.name}</div><div class="tg">${p.tag}</div></div></div><span class="pts">${S.scores[p.id]}</span><div class="say"><i>${esc(pick(p.think))}</i></div></div>`).join('')}</div>`;
}
const hostHtml = (html) => `<div class="host"><div class="mic">${HOST}</div><div class="bubble">${html}</div></div>`;

// ---------- round title card ----------
function roundCard(r) {
  sfx.sting();
  stage.innerHTML = `<section class="screen round"><div class="no">ROUND ${r.no} OF ${ROUNDS.length}</div><h2>${r.title}</h2><p>${r.blurb}</p>${hostHtml(roundIntro(r))}<button class="cta" id="go">${r.key === 'rapid' ? 'Start the clock' : 'Let\'s go'}</button></section>`;
  return new Promise((res) => { $('#go').addEventListener('click', res, { once: true }); $('#go').focus(); });
}
function roundIntro(r) {
  const leader = Object.entries(S.scores).sort((a, b) => b[1] - a[1])[0];
  const lead = leader[1] === 0 ? 'Nobody has scored yet. Just like my career.' : leader[0] === 'me' ? `<b>${esc(S.name)}</b> is leading. The panel is pretending not to care.` : `<b>${PANEL.find((p) => p.id === leader[0]).name}</b> is leading. ${esc(S.name)}, please do something.`;
  return { rf: `Welcome to <b>Breaking Bakwaas</b>, the only quiz where the news is weirder than the jokes. ${lead}`, roast: `${lead} Now we roast the famous. Every "real" option is real and sourced, so if you're offended, please take it up with the news.`, final: `${lead} Last round. Time to bet. Remember: in India, the house always wins, and tonight I am the house.`, fill: lead, state: `${lead} Geography time. Your school teacher is watching.`, rapid: `${lead} Final round. Points double the stress, not the score.` }[r.key];
}

// ---------- a question ----------
function build(r, item) {
  if (r.key === 'rf') {
    const real = item.kind === 'real';
    const it = real ? item.s : item.f;
    return { kicker: 'SACH YA BAKWAAS? · Real news or made up?', hl: `<span class="who">${esc(it.cat)}</span><span class="tease">${esc(it.tease)}</span><span class="headline">“${esc(it.headline)}”</span>`, options: ['Sach hai (real)', 'Bakwaas (made up)'], answer: real ? 0 : 1, binary: true, story: real ? item.s : null, fake: real ? null : item.f };
  }
  if (r.key === 'roast') {
    const opts = shuffle(item.options);
    return { kicker: ROAST_ASK[item.type], hl: `<span class="who">${esc(item.cat)} · <i>${esc(item.twist)}</i></span>${esc(item.prompt)}`, options: opts, answer: opts.indexOf(item.options[0]), funny: item.funny === undefined ? -1 : opts.indexOf(item.options[item.funny]), roast: item, long: true };
  }
  if (r.key === 'fill') {
    const opts = shuffle(item.fill.options);
    return { kicker: 'KHABAR POORI KARO', hl: esc(item.fill.text).replace('___', '<span class="blank">?</span>'), options: opts, answer: opts.indexOf(item.fill.options[0]), story: item };
  }
  const opts = shuffle([item.state, ...shuffle(STATES.filter((x) => x !== item.state)).slice(0, 3)]);
  return { kicker: `KAHAAN PE HUA? · ${item.year}`, hl: esc(item.headline), options: opts, answer: opts.indexOf(item.state), story: item };
}

// How each panellist answers: their skill, plus Pinky believes everything and Tauji believes nothing.
function panelPick(p, q) {
  if (q.binary) {
    if (p.believer && Math.random() < 0.6) return 0;
    if (p.sceptic && Math.random() < 0.35) return 1;
  }
  if (Math.random() < p.skill) return q.answer;
  return pick(q.options.map((_, k) => k).filter((k) => k !== q.answer));
}

async function question(r, item, k, n) {
  const q = build(r, item);
  S.asked++;
  const T = 20;
  const keys = ['A', 'B', 'C', 'D'];
  stage.innerHTML = `<section class="screen">
    <div class="qhead"><span>Round ${r.no} · ${r.title}</span><span>Q ${k + 1}/${n}</span></div>
    <div class="timer"><i id="bar"></i></div>
    <div class="lower3"><span class="kicker">${q.kicker}</span><div class="hl">${q.hl}</div></div>
    <div class="opts ${q.binary ? 'rf' : ''} ${q.long ? 'long' : ''}">${q.options.map((o, i) => `<button class="opt ${q.binary ? (i ? 'fake' : 'real') : ''}" data-i="${i}" data-k="${keys[i]}">${esc(o)}</button>`).join('')}</div>
    <div class="lifelines">
      <button class="life" id="l-forward" ${!S.life.forward || q.binary ? 'disabled' : ''} title="Removes two wrong answers. Once per game.">📲 Aunty ka Forward (50:50)</button>
      <button class="life" id="l-tauji" ${!S.life.tauji ? 'disabled' : ''} title="Tauji whispers his guess. He is usually right. Usually. Once per game.">👴 Ask Tauji</button>
    </div>
    ${deskHtml()}
    <div id="after"></div>
  </section>`;
  const picks = Object.fromEntries(PANEL.map((p) => [p.id, panelPick(p, q)]));
  const t0 = performance.now();
  let mine = -1;
  const answered = new Promise((res) => {
    const choose = (i) => { if (mine !== -1) return; mine = i; res(); };
    stage.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => choose(+b.dataset.i)));
    S.onKey = (e) => {
      const i = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3, r: 0, s: 0, f: 1 }[e.key.toLowerCase()];
      if (i !== undefined && i < q.options.length && !stage.querySelector(`.opt[data-i="${i}"]`).classList.contains('gone')) choose(i);
    };
    $('#l-forward').addEventListener('click', () => {
      S.life.forward = false; $('#l-forward').disabled = true;
      const wrong = shuffle(q.options.map((_, i) => i).filter((i) => i !== q.answer)).slice(0, 2);
      wrong.forEach((i) => { const b = stage.querySelector(`.opt[data-i="${i}"]`); b.classList.add('gone'); b.disabled = true; });
      $('.seat[data-id="pinky"] .say').innerHTML = '<i>Beta, I forwarded you the answer. Two of these are fake, I read it somewhere.</i>';
    });
    $('#l-tauji').addEventListener('click', () => {
      S.life.tauji = false; $('#l-tauji').disabled = true;
      const g = Math.random() < 0.8 ? q.answer : pick(q.options.map((_, i) => i).filter((i) => i !== q.answer));
      $('.seat[data-id="tauji"] .say').innerHTML = `<i>Psst… go with <b>${esc(q.options[g])}</b>. Trust me. Or don't.</i>`;
    });
  });
  // The clock.
  let left = T;
  const bar = $('#bar');
  bar.style.transition = `transform ${T}s linear`;
  requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transform = 'scaleX(0)'; }));
  let tickTimer;
  const timeout = new Promise((res) => {
    tickTimer = setInterval(() => { left--; if (left <= 5 && left > 0) sfx.tick(); if (left <= 0) res(); }, 1000);
  });
  await Promise.race([answered, timeout]);
  clearInterval(tickTimer);
  S.onKey = null;
  const secs = (performance.now() - t0) / 1000;
  const cs = getComputedStyle(bar).transform; bar.style.transition = 'none'; bar.style.transform = cs;
  stage.querySelectorAll('.opt').forEach((b) => { b.disabled = true; });

  // Score everyone.
  const ok = mine === q.answer;
  let gained = 0;
  if (ok) {
    gained = 10 + (secs < T / 2 ? 5 : 0);
    S.streak++; S.correct++;
    S.best = Math.max(S.best, S.streak);
    if (S.streak % 3 === 0) gained += 10;
  } else S.streak = 0;
  const forTheBit = !ok && mine >= 0 && mine === q.funny;
  if (forTheBit) gained += 5;
  S.scores.me += gained;
  if (mine >= 0) stage.querySelector(`.opt[data-i="${mine}"]`).classList.add('mine');
  stage.querySelector(`.opt[data-i="${q.answer}"]`).classList.add('right');
  if (mine >= 0 && !ok) stage.querySelector(`.opt[data-i="${mine}"]`).classList.add('wrong');
  ok ? sfx.right() : sfx.wrong();
  if (ok && S.streak % 3 === 0) setTimeout(sfx.bonus, 300);

  const meSeat = $('.seat[data-id="me"]');
  meSeat.classList.add(ok ? 'ok' : 'no');
  meSeat.querySelector('.say').innerHTML = `<span class="pick">${mine >= 0 ? esc(q.options[mine]) : '⏰ no answer'}</span>`;
  if (gained) meSeat.insertAdjacentHTML('beforeend', `<span class="plus">+${gained}</span>`);
  meSeat.querySelector('.pts').textContent = S.scores.me;
  for (const [k2, p] of PANEL.entries()) {
    await wait(260);
    const g = picks[p.id], right = g === q.answer;
    const pts = right ? 10 + (Math.random() < 0.45 ? 5 : 0) : 0;
    S.scores[p.id] += pts;
    const seat = $(`.seat[data-id="${p.id}"]`);
    seat.classList.add(right ? 'ok' : 'no');
    seat.querySelector('.say').innerHTML = `<span class="pick">${esc(q.options[g])}</span><br><i>${esc(pick(right ? p.right : p.wrong))}</i>`;
    if (pts) seat.insertAdjacentHTML('beforeend', `<span class="plus">+${pts}</span>`);
    seat.querySelector('.pts').textContent = S.scores[p.id];
  }
  // Sometimes the host hands out points for no good reason.
  let whimLine = '';
  if (q.roast && Math.random() < 0.55) {
    const [amt, why] = pick(WHIMS);
    const who = pick(['me', ...PANEL_IDS]);
    S.scores[who] += Number(amt);
    const seat = $(`.seat[data-id="${who}"]`);
    seat.querySelector('.pts').textContent = S.scores[who];
    seat.insertAdjacentHTML('beforeend', `<span class="plus whim">${amt}</span>`);
    const nm = who === 'me' ? S.name : PANEL.find((p) => p.id === who).name;
    whimLine = hostHtml(`<b>Host's whim:</b> ${amt} to <b>${esc(nm)}</b> ${esc(why)}. No, there is no appeal.`);
  }
  strip();

  // The reveal: what really happened, and the receipt.
  const verdict = mine < 0 ? pick(HOST_LINES.slow) : pick(ok ? HOST_LINES.right : HOST_LINES.wrong);
  let body;
  if (q.roast) {
    const x = q.roast;
    S.roasts.push(x);
    const lead = x.type === 'true'
      ? `<span class="stamp real">SACH</span> ${esc(x.options[0])}`
      : `<span class="stamp fake">BAKWAAS</span> ${esc(x.options[0])} <small>— we made that one up. The other three really happened.</small>`;
    body = `<div class="real">${lead}</div>
      <div class="fact">${esc(x.fact)}</div>
      ${hostHtml(esc(x.host))}
      <div class="src">Saboot (source): ${x.src.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</div>`;
  } else if (q.story) {
    const s = q.story;
    S.used.push(s);
    body = `<div class="real"><span class="stamp real">REAL NEWS</span> ${esc(s.headline)} <small>(${esc(s.state)}, ${s.year})</small></div>
      <div class="fact">${esc(s.fact)}</div>
      ${hostHtml(esc(s.host))}
      <div class="src">Saboot (source): <a href="${s.source[1]}" target="_blank" rel="noopener">${esc(s.source[0])}</a></div>`;
  } else {
    body = `<div class="real"><span class="stamp fake">BAKWAAS</span> We made this one up. It never happened… yet.</div>${hostHtml(esc(q.fake.host))}`;
  }
  const bitNote = forTheBit ? ' <b>Wrong, but that was our funniest fake. +5 for committing to the bit.</b>' : '';
  const streakNote = ok && S.streak % 3 === 0 ? ` <b>Hat-trick! +10 bonus.</b>` : ok && secs < T / 2 ? ' <b>+5 for speed.</b>' : '';
  $('#after').innerHTML = `<div class="reveal"><div class="verdict ${ok ? 'good' : 'bad'}">${ok ? 'SAHI JAWAB!' : mine < 0 ? 'TIME UP!' : 'GALAT JAWAB!'}</div>${hostHtml(`${esc(verdict)}${streakNote}${bitNote}`)}${whimLine}${body}<div class="next"><button class="cta alt" id="next">Next khabar ▸</button></div></div>`;
  $('#after').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  await new Promise((res) => {
    $('#next').addEventListener('click', res, { once: true });
    S.onKey = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); res(); } };
  });
  S.onKey = null;
}

// ---------- rapid fire ----------
async function rapidFire(r) {
  const deck = S.plan.rapid;
  const T = 40;
  let left = T, idx = 0, hits = 0;
  const log = [];
  stage.innerHTML = `<section class="screen">
    <div class="qhead"><span>Round ${r.no} · Rapid Fire Bakwaas</span><span id="rfcount"></span></div>
    <div class="rfclock" id="clock">${T}</div>
    <div class="lower3"><span class="kicker">SACH YA BAKWAAS?</span><div class="hl" id="rfhl"></div></div>
    <div class="opts rf"><button class="opt real" data-i="0">Sach ✔</button><button class="opt fake" data-i="1">Bakwaas ✘</button></div>
    <div class="rflog" id="rflog"></div>
    <p class="fine">Keys: R = real, F = bakwaas.</p>
  </section>`;
  const show = () => { const c = deck[idx]; $('#rfhl').textContent = c.kind === 'real' ? c.s.headline : c.f.headline; $('#rfcount').textContent = `${idx + 1}/${deck.length}`; };
  show();
  await new Promise((done) => {
    const answer = (i) => {
      if (idx >= deck.length || left <= 0) return;
      const c = deck[idx], ok = (i === 0) === (c.kind === 'real');
      if (ok) { hits++; sfx.right(); } else sfx.wrong();
      log.push({ c, ok });
      $('#rflog').insertAdjacentHTML('beforeend', `<span class="${ok ? 'y' : 'n'}">${ok ? '✔' : '✘'}</span>`);
      idx++;
      if (idx >= deck.length) finish(); else show();
    };
    stage.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => answer(+b.dataset.i)));
    S.onKey = (e) => { const i = { r: 0, s: 0, 1: 0, a: 0, f: 1, b: 1, 2: 1 }[e.key.toLowerCase()]; if (i !== undefined) answer(i); };
    const timer = setInterval(() => {
      left--;
      $('#clock').textContent = left;
      if (left <= 10) { $('#clock').classList.add('hurry'); sfx.tick(); }
      if (left <= 0) finish();
    }, 1000);
    function finish() { clearInterval(timer); S.onKey = null; done(); }
  });
  const seen = log.length;
  S.scores.me += hits * 5;
  S.correct += hits; S.asked += seen;
  for (const l of log) if (l.c.kind === 'real') S.used.push(l.c.s);
  // The panel plays the same deck at their own pace.
  const panel = PANEL.map((p) => { const n = Math.min(deck.length, 6 + Math.floor(Math.random() * 5)); let h = 0; for (let k = 0; k < n; k++) if (Math.random() < p.skill) h++; S.scores[p.id] += h * 5; return { p, h, n }; });
  strip();
  stage.innerHTML = `<section class="screen">
    <div class="round" style="padding:10px 0"><div class="no">RAPID FIRE RESULT</div><h2>${hits}/${seen}</h2></div>
    ${hostHtml(hits >= 7 ? 'Bas karo! Ye toh news anchor nikla.' : hits >= 4 ? 'Not bad! You could moderate a family WhatsApp group.' : 'Hmm. Please do not forward anything for the next 24 hours.')}
    <div class="desk">${panel.map(({ p, h, n }) => `<div class="seat"><div class="who"><span class="face">${p.face}</span><div class="nm">${p.name}</div></div><div class="say"><span class="pick">${h}/${n}</span> +${h * 5}</div></div>`).join('')}<div class="seat me"><div class="who"><span class="face">🫵</span><div class="nm">${esc(S.name)}</div></div><div class="say"><span class="pick">${hits}/${seen}</span> +${hits * 5}</div></div></div>
    <div class="reveal"><b>The answers</b>${log.map((l) => `<div class="fact">${l.ok ? '✔' : '✘'} <span class="stamp ${l.c.kind}">${l.c.kind === 'real' ? 'REAL' : 'BAKWAAS'}</span> ${esc(l.c.kind === 'real' ? l.c.s.headline : l.c.f.headline)}${l.c.kind === 'real' ? ` · <a href="${l.c.s.source[1]}" target="_blank" rel="noopener">${esc(l.c.s.source[0])}</a>` : ''}</div>`).join('') || '<div class="fact">You did not answer any. Bold strategy.</div>'}</div>
    <div class="next"><button class="cta alt" id="next">On to the finale ▸</button></div>
  </section>`;
  await new Promise((res) => $('#next').addEventListener('click', res, { once: true }));
}

// ---------- the category board ----------
function board(r, left, k, n) {
  const all = S.plan.roast;
  stage.innerHTML = `<section class="screen">
    <div class="qhead"><span>Round ${r.no} · ${r.title}</span><span>Pick ${k + 1}/${n}</span></div>
    ${hostHtml(k === 0 ? 'Pick a category. I promise you it is <b>not</b> about what it says.' : pick(['Pick again. Trust nothing.', 'Next category. Choose with your heart, not your brain. Your brain has let you down tonight.', 'Pick one. Every tile on this board is lying to you.']))}
    <div class="board">${all.map((it, i) => `<button class="tile" data-i="${i}" ${left.includes(it) ? '' : 'disabled'}><span>${esc(it.cat)}</span></button>`).join('')}</div>
    ${deskHtml()}
  </section>`;
  return new Promise((res) => {
    stage.querySelectorAll('.tile:not([disabled])').forEach((b) => b.addEventListener('click', () => { sfx.tick(); res(all[+b.dataset.i]); }));
    stage.querySelector('.tile:not([disabled])').focus();
  });
}

// ---------- finale: wager, then Pehchaan Kaun? ----------
async function finale(r) {
  const P = S.plan.final;
  const pot = Math.max(0, S.scores.me);
  const steps = [0, Math.round(pot / 4), Math.round(pot / 2), pot].filter((v, i, a) => a.indexOf(v) === i);
  stage.innerHTML = `<section class="screen">
    <div class="qhead"><span>Round ${r.no} · ${r.title}</span><span>The bet</span></div>
    ${hostHtml(`You have <b>${pot}</b> points. How many will you bet? Right answer: you win the bet <i>plus</i> clue points. Wrong answer: the bet is gone. ${pot === 0 ? 'You have nothing to bet. Freedom!' : ''}`)}
    <div class="wager">${steps.map((v) => `<button class="cta ${v === pot && v ? '' : 'alt'}" data-v="${v}">${v === 0 ? 'Bet nothing (coward)' : v === pot ? `All in: ${v}` : `Bet ${v}`}</button>`).join('')}</div>
    ${deskHtml()}
  </section>`;
  const bet = await new Promise((res) => stage.querySelectorAll('.wager button').forEach((b) => b.addEventListener('click', () => res(+b.dataset.v))));
  // The panel bets too, in character.
  const pBets = Object.fromEntries(PANEL.map((p) => [p.id, Math.round(Math.max(0, S.scores[p.id]) * (p.id === 'pinky' ? 1 : p.id === 'sid' ? 0.75 : 0.25))]));
  sfx.sting();
  const opts = shuffle(P.options);
  const answer = opts.indexOf(P.options[0]);
  const clueVal = [40, 30, 20, 10];
  let shown = 1;
  stage.innerHTML = `<section class="screen">
    <div class="qhead"><span>Round ${r.no} · ${r.title}</span><span>Bet: ${bet}</span></div>
    <div class="lower3"><span class="kicker">PEHCHAAN KAUN? · WHO AM I?</span><div class="hl" id="clues"></div></div>
    <div class="opts">${opts.map((o, i) => `<button class="opt" data-i="${i}" data-k="${'ABCD'[i]}">${esc(o)}</button>`).join('')}</div>
    <div class="lifelines"><button class="life" id="more">🔍 Next clue (worth less)</button><span class="fine" id="worth"></span></div>
    ${deskHtml()}
    <div id="after"></div>
  </section>`;
  const paint = () => {
    $('#clues').innerHTML = P.clues.slice(0, shown).map((c, i) => `<div class="clue"><b>${i + 1}.</b> ${esc(c)}</div>`).join('');
    $('#worth').textContent = `Right now a correct answer is worth ${clueVal[shown - 1]} + your bet.`;
    if (shown >= P.clues.length) $('#more').disabled = true;
  };
  paint();
  $('#more').addEventListener('click', () => { if (shown < P.clues.length) { shown++; sfx.tick(); paint(); } });
  const mine = await new Promise((res) => {
    stage.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => res(+b.dataset.i)));
    S.onKey = (e) => { const i = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 }[e.key.toLowerCase()]; if (i !== undefined) res(i); };
  });
  S.onKey = null;
  stage.querySelectorAll('.opt, #more').forEach((b) => { b.disabled = true; });
  const ok = mine === answer;
  S.asked++;
  const delta = ok ? bet + clueVal[shown - 1] : -bet;
  if (ok) S.correct++;
  S.scores.me += delta;
  stage.querySelector(`.opt[data-i="${answer}"]`).classList.add('right');
  stage.querySelector(`.opt[data-i="${mine}"]`).classList.add('mine');
  if (!ok) stage.querySelector(`.opt[data-i="${mine}"]`).classList.add('wrong');
  ok ? sfx.right() : sfx.wrong();
  const me = $('.seat[data-id="me"]');
  me.classList.add(ok ? 'ok' : 'no');
  me.querySelector('.say').innerHTML = `<span class="pick">${esc(opts[mine])}</span><br><i>after ${shown} clue${shown > 1 ? 's' : ''}</i>`;
  me.insertAdjacentHTML('beforeend', `<span class="plus">${delta >= 0 ? '+' : ''}${delta}</span>`);
  me.querySelector('.pts').textContent = S.scores.me;
  for (const p of PANEL) {
    await wait(300);
    const at = 1 + Math.floor(Math.random() * 4);
    const right = Math.random() < p.skill * (0.6 + at * 0.12);
    const d = right ? pBets[p.id] + clueVal[at - 1] : -pBets[p.id];
    S.scores[p.id] += d;
    const seat = $(`.seat[data-id="${p.id}"]`);
    seat.classList.add(right ? 'ok' : 'no');
    seat.querySelector('.say').innerHTML = `<span class="pick">${esc(right ? P.options[0] : pick(P.options.slice(1)))}</span><br><i>bet ${pBets[p.id]}, after ${at} clue${at > 1 ? 's' : ''}</i>`;
    seat.insertAdjacentHTML('beforeend', `<span class="plus">${d >= 0 ? '+' : ''}${d}</span>`);
    seat.querySelector('.pts').textContent = S.scores[p.id];
  }
  strip();
  $('#after').innerHTML = `<div class="reveal"><div class="verdict ${ok ? 'good' : 'bad'}">${ok ? 'PEHCHAAN LIYA!' : 'GALAT PEHCHAAN!'}</div>
    ${hostHtml(`${ok ? `Correct after ${shown} clue${shown > 1 ? 's' : ''}! +${clueVal[shown - 1]} and your bet of ${bet}.` : `It was <b>${esc(P.options[0])}</b>. ${bet ? `Your ${bet} points have left the building.` : 'Luckily you bet nothing. Cowardice pays.'}`} ${esc(P.host)}`)}
    <div class="fact">All four clues: ${P.clues.map((c) => esc(c)).join(' · ')}</div>
    <div class="src">Saboot (source): ${P.src.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</div>
    <div class="next"><button class="cta alt" id="next">See the final scores ▸</button></div></div>`;
  $('#after').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  await new Promise((res) => $('#next').addEventListener('click', res, { once: true }));
}

// ---------- results ----------
function results() {
  const rows = [{ id: 'me', face: '🫵', name: S.name, tag: 'Contestant' }, ...PANEL].map((p) => ({ ...p, pts: S.scores[p.id] })).sort((a, b) => b.pts - a.pts);
  const place = rows.findIndex((r) => r.id === 'me') + 1;
  const pct = S.asked ? S.correct / S.asked : 0;
  const title = pct >= 0.8 ? ['Prime Time Pundit 🏆', 'You know India\'s weird news better than India does.'] : pct >= 0.6 ? ['Breaking News Pro 📺', 'Sharp. The panel is quietly updating their LinkedIn.'] : pct >= 0.4 ? ['WhatsApp University Senior 📲', 'Half right, fully confident. Classic.'] : ['Forward-Before-Reading Champion 🙈', 'Please check the sources below before the next family dinner.'];
  if (place === 1) confetti();
  const best = Number(store.get('bb-best') || 0);
  if (S.scores.me > best) store.set('bb-best', String(S.scores.me));
  const uniq = [...new Map(S.used.map((s) => [s.id, s])).values()];
  stage.innerHTML = `<section class="screen">
    <div class="round" style="padding:10px 0"><div class="no">FINAL SCORES</div></div>
    <div class="title-card"><div class="t">${esc(title[0])}</div><p>${esc(title[1])}</p></div>
    ${hostHtml(place === 1 ? `<b>${esc(S.name)}</b> wins! The panel demands a recount. Request denied.` : `<b>${rows[0].name}</b> takes it. ${esc(S.name)}, you finished #${place}. ${place === 4 ? 'Even Pinky Aunty beat you, and she believes the moon landing was on a Tuesday.' : 'Respectable. Your relatives will still ask about your marks.'}`)}
    <div class="podium">${rows.map((r, i) => `<div class="row ${r.id === 'me' ? 'me' : ''}"><span class="pos">#${i + 1}</span><span class="face">${r.face}</span><span><b>${esc(r.name)}</b><br><small>${esc(r.tag)}</small></span><span class="pts">${r.pts}</span></div>`).join('')}</div>
    <p class="fine">${S.correct} right out of ${S.asked} · best streak ${S.best}${best ? ` · your best ever: ${Math.max(best, S.scores.me)}` : ''}</p>
    <div class="actions"><button class="cta" id="again">Play again (new headlines)</button><button class="cta alt" id="share">Challenge a friend</button></div>
    <div class="saboot"><h3>Saboot: every real story you saw</h3><ol>${uniq.map((s) => `<li>${esc(s.headline)} <small>(${esc(s.state)}, ${s.year})</small> — <a href="${s.source[1]}" target="_blank" rel="noopener">${esc(s.source[0])}</a></li>`).join('')}</ol>
    ${S.roasts.length ? `<h3>Saboot: the roasts</h3><ol>${S.roasts.map((x) => `<li><b>${esc(x.who)}</b>: ${esc(x.type === 'true' ? x.options[0] : `${x.options.slice(1).join('; ')}`)} — ${x.src.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</li>`).join('')}</ol>` : ''}
    <p class="fine">Headlines are paraphrased from the linked reports. Panellists and the host are fictional. BAKWAAS headlines and the joke options in the roast round were made up for the game.</p></div>
  </section>`;
  $('#again').addEventListener('click', () => newGame(S.name));
  $('#share').addEventListener('click', async () => {
    const text = `I scored ${S.scores.me} on Breaking Bakwaas and got "${title[0]}". ${place === 1 ? 'Beat the panel too.' : `Tauji beat me. Can you beat Tauji?`}`;
    const url = location.href.split('#')[0];
    try {
      if (navigator.share) await navigator.share({ title: 'Breaking Bakwaas', text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); $('#share').textContent = 'Copied! Paste it in the family group'; }
    } catch { /* share cancelled */ }
  });
}

function confetti() {
  const colors = ['#ff2e4d', '#ffd23f', '#2de2b5', '#ff5fb4', '#ffffff'];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = pick(colors);
    c.style.animationDuration = `${2 + Math.random() * 2.5}s`;
    c.style.animationDelay = `${Math.random() * 0.8}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5500);
  }
}

addEventListener('keydown', (e) => { if (S?.onKey && e.target.tagName !== 'INPUT') S.onKey(e); });

// ---------- intro ----------
function intro() {
  const best = store.get('bb-best');
  stage.innerHTML = `<section class="screen">
    <div class="hero">
      <h1><span class="a">BREAKING</span><br><span class="b">BAKWAAS</span></h1>
      <p class="tag">The comedy quiz built on India's weirdest <b>real</b> headlines. Beat the panel, spot the fakes, and find out how well you know this beautiful, bizarre country.</p>
    </div>
    ${hostHtml('Namaskar! I\'m your host. Tonight\'s panel has a WhatsApp aunty, a startup bro and a Tauji who trusts nobody. You versus them. <b>Ready?</b>')}
    <div class="desk">${PANEL.map((p) => `<div class="seat"><div class="who"><span class="face">${p.face}</span><div><div class="nm">${p.name}</div><div class="tg">${p.tag}</div></div></div><div class="say"><i>${esc(p.think[0])}</i></div></div>`).join('')}<div class="seat me"><div class="who"><span class="face">🫵</span><div><div class="nm">You</div><div class="tg">The nation's hope</div></div></div></div></div>
    <div class="rules">
      <div><b>1 · Sach Ya Bakwaas?</b><small>Real headline or one our writers made up?</small></div>
      <div><b>2 · Sahi Kaun? Galat Kaun?</b><small>A board of lying categories. Behind each: a neta, filmstar or billionaire. Spot the true one, or the fake one.</small></div>
      <div><b>3 · Khabar Poori Karo</b><small>Fill in the missing word of a real headline.</small></div>
      <div><b>4 · Kahaan Pe Hua?</b><small>Guess which state it happened in.</small></div>
      <div><b>5 · Rapid Fire</b><small>40 seconds of real-or-bakwaas.</small></div>
      <div><b>6 · Pehchaan Kaun?</b><small>Bet your points, then guess who from clues that get easier.</small></div>
    </div>
    <p class="fine">+10 per right answer · +5 if you answer in under 10 seconds · +10 for every 3 in a row · two lifelines · the host also gives and takes points on a whim</p>
    <form class="join" id="join"><input id="name" maxlength="18" placeholder="Your name" autocomplete="nickname" value="${esc(store.get('bb-name') || '')}" /><button class="cta" type="submit">Start the show</button></form>
    <p class="fine">${STORIES.length} real headlines and ${ROASTS.length} celebrity roasts, every fact linked to the news report it came from.${best ? ` Your best score: ${best}.` : ''}</p>
  </section>`;
  $('#join').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#name').value.trim().slice(0, 18) || 'You';
    store.set('bb-name', name);
    tone(0, 0.001); // unlock audio on the first tap
    newGame(name);
  });
}
intro();

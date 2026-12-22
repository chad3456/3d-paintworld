import { AXES, LIKERT, ACTS, FORMATS, CHARACTERS, FIGURES, ARCHETYPES, SOURCE } from './data.js';
import { startScene } from './scene.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const stage = $('#stage');
const fx = startScene($('#bg'));
const SRC_TAG = { film: 'IN THE FILM', comics: 'IN THE COMICS', history: 'IN OUR WORLD' };

// ---------- saved progress (per browser; the page works without it) ----------
const KEY = 'doom-trials-v2';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch { /* private mode */ } };
let DB = load(); // { spoilers, answers: { id: { i, ms } }, done: { formatId: true } }
DB.answers ||= {}; DB.done ||= {};

// Pairs played by a format, in act order.
const pairsOf = (f) => ACTS.flatMap((a) => a.pairs.slice(0, f.pairsPerAct).map((p) => ({ ...p, act: a })));
const oathS = (p) => { const a = DB.answers[p.oath.id]; return a ? LIKERT[a.i].k * p.oath.pol : null; };
const testO = (p) => { const a = DB.answers[p.test.id]; return a ? p.test.opts[a.i] : null; };
const answered = (f) => pairsOf(f).reduce((n, p) => n + !!DB.answers[p.oath.id] + !!DB.answers[p.test.id], 0);

// ---------- scoring ----------
function profile(pairs, kind) {
  const acc = Object.fromEntries(AXES.map((a) => [a.key, { sum: 0, w: 0 }]));
  for (const p of pairs) {
    if (kind === 'say') { const s = oathS(p); if (s != null) { acc[p.axis].sum += s; acc[p.axis].w += 1; } continue; }
    const o = testO(p); if (!o) continue;
    acc[p.axis].sum += o.s; acc[p.axis].w += 1;
    for (const [k, v] of Object.entries(o.v || {})) { acc[k].sum += v * 0.5; acc[k].w += 0.5; }
  }
  return Object.fromEntries(AXES.map((a) => [a.key, acc[a.key].w ? Math.max(0, Math.min(100, Math.round(50 + 25 * (acc[a.key].sum / acc[a.key].w)))) : null]));
}
// Actions count for more than words.
const blend = (say, act) => Object.fromEntries(AXES.map(({ key }) => [key, say[key] == null ? act[key] : act[key] == null ? say[key] : Math.round(act[key] * 0.65 + say[key] * 0.35)]));
function similarity(p, target) {
  let s = 0, n = 0;
  for (const { key } of AXES) if (p[key] != null && target[key] != null) { s += (p[key] - target[key]) ** 2; n++; }
  return n ? Math.max(0, Math.round(100 - Math.sqrt(s / n) * 1.15)) : 0;
}
function judge(f) {
  const pairs = pairsOf(f);
  const say = profile(pairs, 'say'), act = profile(pairs, 'do'), all = blend(say, act);
  const picks = {};
  for (const p of pairs) { const o = testO(p); if (o?.who) picks[o.who] = (picks[o.who] || 0) + 1; }
  const chars = CHARACTERS.map((c) => ({ ...c, m: Math.min(99, similarity(all, c.p) + Math.min(12, (picks[c.id] || 0) * 2)), picks: picks[c.id] || 0 })).sort((a, b) => b.m - a.m);
  const figs = FIGURES.map((x) => ({ ...x, m: similarity(all, x.p) })).sort((a, b) => b.m - a.m);
  const arch = ARCHETYPES.map((a) => ({ ...a, m: similarity(all, a.p) })).sort((a, b) => b.m - a.m)[0];
  const cons = pairs.filter((p) => oathS(p) != null && testO(p)).map((p) => {
    const a = DB.answers[p.test.id];
    return { p, d: Math.abs(oathS(p) - testO(p).s), said: LIKERT[DB.answers[p.oath.id].i].t, did: testO(p).t, ms: a.ms, oms: DB.answers[p.oath.id].ms };
  });
  const hyp = cons.length ? Math.round((cons.reduce((s, c) => s + c.d, 0) / cons.length / 4) * 100) : 0;
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  return { say, act, all, chars, figs, arch, cons, hyp, oathT: avg(cons.map((c) => c.oms)), testT: avg(cons.map((c) => c.ms)) };
}

// ---------- charts ----------
function radar({ say, act }) {
  const W = 460, C = W / 2, R = 160, n = AXES.length;
  const pt = (i, v) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [C + Math.cos(a) * R * (v / 100), C + Math.sin(a) * R * (v / 100)]; };
  const poly = (p) => AXES.map((a, i) => pt(i, p[a.key] ?? 50).join(',')).join(' ');
  const rings = [25, 50, 75, 100].map((v) => `<polygon points="${AXES.map((_, i) => pt(i, v).join(',')).join(' ')}" class="ring ${v === 50 ? 'mid' : ''}"/>`).join('');
  const spokes = AXES.map((_, i) => { const [x, y] = pt(i, 100); return `<line x1="${C}" y1="${C}" x2="${x}" y2="${y}" class="spoke"/>`; }).join('');
  const labels = AXES.map((a, i) => {
    const [x, y] = pt(i, 124); const anchor = x < C - 10 ? 'end' : x > C + 10 ? 'start' : 'middle';
    return `<text x="${x}" y="${y - 6}" text-anchor="${anchor}" class="lbl">${esc(a.name)}</text><text x="${x}" y="${y + 13}" text-anchor="${anchor}" class="lbl2">vs ${esc(a.low)}</text>`;
  }).join('');
  const dots = (p, cls) => AXES.map((a, i) => { const [x, y] = pt(i, p[a.key] ?? 50); return `<circle cx="${x}" cy="${y}" r="4" class="${cls}"><title>${esc(a.name)}: ${p[a.key] ?? '—'}</title></circle>`; }).join('');
  return `<svg viewBox="-130 -30 ${W + 260} ${W + 60}" class="radar" role="img" aria-label="Radar chart of your stated beliefs and your actual choices on eight moral axes">
    ${rings}${spokes}<polygon points="${poly(say)}" class="say"/><polygon points="${poly(act)}" class="do"/>${dots(say, 'sd')}${dots(act, 'dd')}${labels}
  </svg>
  <div class="legend"><span class="k say"></span> What you <b>swore</b> (oaths) <span class="k do"></span> What you <b>did</b> (trials) <span class="fine">· the dashed ring is neutral</span></div>`;
}

function web(J) {
  const W = 640, H = 520, cx = W / 2, cy = H / 2;
  const chars = J.chars.slice(0, 4), figs = J.figs.slice(0, 4);
  const doom = J.chars.find((c) => c.id === 'doom');
  if (!chars.includes(doom)) chars[3] = doom;
  const nodes = [
    ...chars.map((c, i) => ({ ...c, kind: 'char', a: -Math.PI / 2 + (i - 1.5) * 0.62, r: 165 })),
    ...figs.map((x, i) => ({ ...x, kind: 'fig', a: Math.PI / 2 + (i - 1.5) * 0.62, r: 185 })),
  ].map((nd) => ({ ...nd, x: cx + Math.cos(nd.a) * nd.r * 1.35, y: cy + Math.sin(nd.a) * nd.r }));
  const links = [];
  for (const a of nodes) for (const b of nodes) if (a.kind === 'char' && b.kind === 'fig') { const s = similarity(a.p, b.p); if (s >= 72) links.push({ a, b, s }); }
  const line = (x1, y1, x2, y2, s, cls) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}" style="stroke-width:${Math.max(0.5, 0.5 + ((s - 40) / 60) * 5).toFixed(2)};opacity:${(0.25 + (s / 100) * 0.7).toFixed(2)}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="web" role="img" aria-label="Web of your closest Doomsday characters and real historical figures">
    ${[60, 120, 180, 240].map((r) => `<ellipse cx="${cx}" cy="${cy}" rx="${r * 1.35}" ry="${r}" class="wr"/>`).join('')}
    ${links.map((l) => line(l.a.x, l.a.y, l.b.x, l.b.y, l.s, 'side')).join('')}
    ${nodes.map((nd) => line(cx, cy, nd.x, nd.y, nd.m, nd.kind === 'char' ? 'lc' : 'lf')).join('')}
    ${nodes.map((nd) => `<g class="node ${nd.kind}"><circle cx="${nd.x}" cy="${nd.y}" r="${10 + nd.m / 12}"/><text x="${nd.x}" y="${nd.y + (nd.kind === 'char' ? -22 - nd.m / 12 : 26 + nd.m / 12)}" text-anchor="middle">${esc(nd.name)}</text><text x="${nd.x}" y="${nd.y + 5}" text-anchor="middle" class="pct">${nd.m}%</text></g>`).join('')}
    <g class="node you"><circle cx="${cx}" cy="${cy}" r="30"/><text x="${cx}" y="${cy + 6}" text-anchor="middle">YOU</text></g>
    <text x="14" y="22" class="cap">DOOMSDAY CHARACTERS ▲</text><text x="14" y="${H - 12}" class="cap">▼ HISTORY'S MINDS</text>
  </svg>
  <p class="fine">The closer the match, the thicker the line from you. Faint dotted threads link a character to a historical figure who thinks alike (72% or more).</p>`;
}

// ---------- screens ----------
function shell(html) { stage.innerHTML = html; scrollTo({ top: 0, behavior: 'instant' }); }

function gate() {
  fx.mood(0);
  shell(`<section class="panel gate">
    <div class="sigil-mark">ᛟ</div>
    <h1>THE DOOMSDAY TRIALS</h1>
    <p class="sub">Swear what you believe about democracy, free will, loneliness, power, God, grief and sacrifice. Then Doom puts every oath on trial.</p>
    <blockquote class="voice">“Everyone believes they are the hero. Doom merely asks you to prove it.”<cite>Doom's voice, written for this quiz</cite></blockquote>
    <div class="warn"><b>⚠ Full spoilers for Avengers: Doomsday (2026)</b>, including the ending and who dies, plus classic Doctor Doom comics storylines.</div>
    <div class="row"><button class="btn" id="enter">I accept. Begin.</button></div>
    <p class="fine">A fan-made game. Not affiliated with Marvel Studios or Disney. Film facts follow <a href="${SOURCE[1]}" target="_blank" rel="noopener">Wikipedia's plot summary</a>.</p>
  </section>`);
  $('#enter').addEventListener('click', () => { DB.spoilers = true; save(); fx.pulse(2); hub(); });
}

function hub() {
  fx.mood(0);
  shell(`<section class="panel">
    <div class="eyebrow">CHOOSE YOUR ORDEAL</div>
    <h2>First you swear. Then you are tested.</h2>
    <p class="sub">Every <b>oath</b> is a belief you commit to. Later, a <b>trial</b> drawn from the film and the comics tests that exact belief, with no comfortable answer. At the end, Doom shows you the distance between the person you claim to be and the person you are.</p>
    <div class="cards two-up">${FORMATS.map((f) => {
      const n = answered(f);
      return `<button class="card" data-f="${f.id}"><span class="rune">${f.n === 28 ? 'ᛉ' : 'ᛟ'}</span><span class="no">${f.n} QUESTIONS</span><b>${esc(f.title)}</b><small>${esc(f.sub)}</small><span class="state">${DB.done[f.id] ? '✓ Judged · see your judgment' : n ? `${n}/${f.n} answered · continue` : 'Begin'}</span></button>`;
    }).join('')}</div>
    <p class="fine">Your answers carry over: finish the 28 and only 28 new questions stand between you and the full gauntlet.</p>
    <h3>The Seven Acts</h3>
    <ol class="acts">${ACTS.map((a) => `<li><span class="rune">${a.rune}</span><div><b>Act ${a.no} · ${esc(a.title)}</b> <small>${esc(a.theme)}</small><q>${esc(a.voice)}</q></div></li>`).join('')}</ol>
    ${Object.keys(DB.answers).length ? '<div class="row"><button class="btn ghost" id="reset">Erase my answers and start over</button></div>' : ''}
  </section>`);
  stage.querySelectorAll('.card').forEach((b) => b.addEventListener('click', () => { const f = FORMATS.find((x) => x.id === b.dataset.f); DB.done[f.id] ? result(f) : run(f); }));
  $('#reset')?.addEventListener('click', () => { if (confirm('Erase all your answers?')) { DB = { spoilers: true, answers: {}, done: {} }; save(); hub(); } });
}

async function run(f) {
  fx.pulse(1);
  const pairs = pairsOf(f);
  let idx = answered(f);
  for (const act of ACTS) {
    const mine = pairs.filter((p) => p.act === act);
    if (mine.every((p) => DB.answers[p.oath.id] && DB.answers[p.test.id])) continue;
    await card(`<div class="eyebrow">ACT ${act.no} OF VII · ${esc(act.theme.toUpperCase())}</div><div class="act-rune">${act.rune}</div><h2>${esc(act.title)}</h2>
      <blockquote class="voice">“${esc(act.voice)}”<cite>Doom speaks</cite></blockquote>
      <p class="sub">First, ${mine.length} oaths. Answer as the person you believe you are. Don't think too long.</p>`, 'Swear');
    for (const p of mine) if (!DB.answers[p.oath.id]) await oath(f, act, p, idx++);
    await card(`<div class="eyebrow">ACT ${act.no} · THE TRIAL</div><h2>Now prove it.</h2><p class="sub">You just swore ${mine.length} oaths. Each of the next ${mine.length} scenes tests one of them.</p>`, 'Face the trial');
    for (const p of mine) if (!DB.answers[p.test.id]) await trial(f, act, p, idx++);
  }
  DB.done[f.id] = true; save();
  result(f);
}

function card(inner, cta) {
  shell(`<section class="panel">${inner}<div class="row"><button class="btn" id="go">${cta}</button><button class="btn ghost" id="back">Leave (progress is saved)</button></div></section>`);
  return new Promise((res) => { $('#go').addEventListener('click', res); $('#go').focus(); $('#back').addEventListener('click', hub); });
}

const head = (f, act, kind, idx) => `<div class="qhead"><span>ACT ${act.no} · ${kind}</span><span>${idx + 1} / ${f.n}</span></div><div class="bar"><i style="width:${(idx / f.n) * 100}%"></i></div>`;

function choices(opts, onPick) {
  const t0 = performance.now();
  stage.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => pick(+b.dataset.i)));
  function pick(i) {
    if (stage.querySelector('.opt.mine')) return;
    onkeydown = null;
    stage.querySelectorAll('.opt').forEach((b, j) => { b.disabled = true; if (j === i) b.classList.add('mine'); });
    onPick(i, Math.round(performance.now() - t0));
  }
  onkeydown = (e) => { const i = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 }[e.key.toLowerCase()]; if (i !== undefined && i < opts) pick(i); };
}

function oath(f, act, p, idx) {
  shell(`<section class="panel q oath">${head(f, act, 'OATH', idx)}
    <div class="eyebrow">DO YOU SWEAR…</div><h2 class="stmt">“${esc(p.oath.q)}”</h2>
    <div class="opts likert">${LIKERT.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span>${esc(o.t)}</button>`).join('')}</div>
  </section>`);
  return new Promise((res) => choices(4, (i, ms) => { DB.answers[p.oath.id] = { i, ms }; save(); fx.pulse(0.7); setTimeout(res, 380); }));
}

function trial(f, act, p, idx) {
  const t = p.test;
  shell(`<section class="panel q trial">${head(f, act, 'TRIAL', idx)}
    <div class="eyebrow">${esc(t.title.toUpperCase())}</div><p class="scene">${esc(t.scene)}</p><h2 class="stmt">${esc(t.q)}</h2>
    <div class="opts">${t.opts.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span>${esc(o.t)}</button>`).join('')}</div>
    <div id="after"></div>
  </section>`);
  return new Promise((res) => choices(4, (i, ms) => {
    DB.answers[t.id] = { i, ms }; save();
    fx.pulse(1.4);
    const o = t.opts[i], s = oathS(p);
    const d = s == null ? 0 : Math.abs(s - o.s);
    const swore = s == null ? '' : `You swore: <q>${esc(p.oath.q)}</q> → <b>${esc(LIKERT[DB.answers[p.oath.id].i].t)}</b>`;
    const verdict = s == null ? '' : d >= 3
      ? `<div class="mirror broke"><div class="tag">⚠ OATH BROKEN</div>${swore}<br>Then you chose: <b>${esc(o.t)}</b><br><small>Your words and your actions point in opposite directions.</small></div>`
      : d === 2
        ? `<div class="mirror bent"><div class="tag">≈ OATH BENT</div>${swore}<br><small>Under pressure, you leaned the other way.</small></div>`
        : `<div class="mirror kept"><div class="tag">✓ OATH KEPT</div>${swore}<br><small>You acted as you swore. Doom notes it, and is not impressed yet.</small></div>`;
    $('#after').innerHTML = `<div class="reveal">
      <div class="doomspeaks"><span class="tag">DOOM SPEAKS</span><p class="retort">${esc(o.r)}</p></div>
      ${verdict}
      ${t.src ? `<div class="film"><span class="tag">${SRC_TAG[t.src[0]]}</span>${esc(t.src[1])}</div>` : ''}
      <p class="fine">You decided in ${(ms / 1000).toFixed(1)} s.</p>
      <div class="row"><button class="btn" id="next">${idx + 1 === f.n ? 'Receive judgment' : 'Continue'}</button></div>
    </div>`;
    $('#after').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#next').focus();
    $('#next').addEventListener('click', res);
  }));
}

function result(f) {
  fx.mood(1); fx.pulse(2);
  const J = judge(f);
  const top = J.chars[0];
  const gaps = AXES.map((a) => ({ a, g: J.say[a.key] != null && J.act[a.key] != null ? J.act[a.key] - J.say[a.key] : 0 })).sort((x, y) => Math.abs(y.g) - Math.abs(x.g));
  const broken = J.cons.filter((c) => c.d >= 3).sort((a, b) => b.d - a.d);
  const bent = J.cons.filter((c) => c.d === 2).length;
  const slow = [...J.cons].sort((a, b) => b.ms - a.ms)[0];
  const hypText = J.hyp >= 45 ? 'You swear as one person and act as another. Most people do. Few are shown it this plainly.'
    : J.hyp >= 28 ? 'Your oaths hold until the stakes turn personal. Then they bend.'
    : 'Unusually consistent. You do what you swear. That is rarer, and more dangerous, than it sounds.';
  const pole = (a, v) => (v == null ? '—' : v >= 60 ? a.name : v <= 40 ? a.low : 'Torn');
  const g0 = gaps[0];
  const other = FORMATS.find((x) => x.id !== f.id);
  shell(`<section class="panel result">
    <div class="eyebrow">THE JUDGMENT OF DOOM · ${f.n} QUESTIONS</div>
    <div class="verdict">
      <div class="seal">${esc(top.name[0])}</div>
      <div>
        <small>You are most like</small>
        <h1>${esc(top.name)}</h1>
        <div class="role">${esc(top.role)} · ${top.m}% match${top.picks ? ` · you chose as they did ${top.picks}×` : ''}</div>
        <p>${esc(top.verdict)}</p>
        <p class="fine"><b>In the film:</b> ${esc(top.line)}</p>
      </div>
    </div>
    <div class="ideo"><span class="tag">YOUR IDEOLOGY</span><h2>${esc(J.arch.name)}</h2><p>${esc(J.arch.text)}</p></div>

    <h3>The Web of Your Soul</h3>
    <div class="two"><div>${radar(J)}</div>
      <div class="axes">${AXES.map((a) => `<div class="axrow"><span>${esc(a.low)}</span><div class="track"><i class="s" style="left:${J.say[a.key] ?? 50}%"></i><i class="d" style="left:${J.act[a.key] ?? 50}%"></i></div><span>${esc(a.name)}</span><b>${pole(a, J.all[a.key])}</b></div>`).join('')}
        <p class="fine">○ hollow = what you swore · ● solid = what you did</p></div></div>

    <h3>Oath vs Deed</h3>
    <div class="hyp"><div class="meter"><i style="--h:${J.hyp}%"></i></div><div><b>Hypocrisy index: ${J.hyp}/100</b> · ${broken.length} oaths broken, ${bent} bent, ${J.cons.length - broken.length - bent} kept
      <p>${hypText}</p>
      ${Math.abs(g0.g) >= 15 ? `<p>Your widest gap is on <b>${esc(g0.a.name)} vs ${esc(g0.a.low)}</b>. In words you stand at ${J.say[g0.a.key]}; in deeds you stand at ${J.act[g0.a.key]}. You are more ${esc(g0.g > 0 ? g0.a.name : g0.a.low).toLowerCase()} than you admit.</p>` : ''}
      <p>Your oaths took you ${(J.oathT / 1000).toFixed(1)} s on average; your trials took ${(J.testT / 1000).toFixed(1)} s.${J.testT > J.oathT * 2 ? ' Beliefs are cheap until they cost something.' : ''}</p>
      ${slow ? `<p>You hesitated longest over <b>${esc(slow.p.test.title)}</b> (${(slow.ms / 1000).toFixed(1)} s). Whatever you were weighing there is close to who you are.</p>` : ''}</div></div>
    ${broken.length ? `<div class="broken"><b>The oaths you broke</b>${broken.map((c) => `<div class="bk"><div>You swore <q>${esc(c.p.oath.q)}</q> → <b>${esc(c.said)}</b></div><div>In “${esc(c.p.test.title)}”, you chose → <b>${esc(c.did)}</b></div></div>`).join('')}</div>` : '<p class="fine">You did not break a single oath. Either you are very honest, or very good at predicting yourself.</p>'}

    <h3>Your Constellation</h3>
    ${web(J)}

    <h3>Who you are in our world</h3>
    <div class="figs">${J.figs.slice(0, 3).map((x, i) => `<div class="fig"><span class="pct">${x.m}%</span><b>${i === 0 ? '★ ' : ''}${esc(x.name)}</b><small>${esc(x.era)}</small><p>${esc(x.idea)}</p></div>`).join('')}</div>
    <p class="fine">Least like you: <b>${esc(J.figs.at(-1).name)}</b> (${J.figs.at(-1).m}%) and, from the film, <b>${esc(J.chars.at(-1).name)}</b> (${J.chars.at(-1).m}%).</p>

    <h3>Every character, ranked</h3>
    <div class="rank">${J.chars.map((c) => `<div class="rk"><span>${esc(c.name)}</span><div class="track2"><i style="width:${c.m}%"></i></div><b>${c.m}%</b></div>`).join('')}</div>

    <div class="row">
      ${f.n === 28 && !DB.done[other.id] ? `<button class="btn" id="more">Face the full gauntlet (+28 questions)</button>` : ''}
      ${DB.done[other.id] ? `<button class="btn ghost" id="other">See your ${other.n}-question judgment</button>` : ''}
      <button class="btn ghost" id="share">Share my judgment</button>
      <button class="btn ghost" id="hub">Back to the start</button>
    </div>
    <p class="fine">This is a game, not a psychological assessment. Character and thinker placements are our own interpretation. Film facts: <a href="${SOURCE[1]}" target="_blank" rel="noopener">${esc(SOURCE[0])}</a>. Comics references are paraphrased storylines; "Doom speaks" lines are written for this quiz.</p>
  </section>`);
  $('#more')?.addEventListener('click', () => run(other));
  $('#other')?.addEventListener('click', () => result(other));
  $('#hub').addEventListener('click', hub);
  $('#share').addEventListener('click', async () => {
    const text = `Doom judged me: I'm ${top.name} (${top.m}%), ideology "${J.arch.name}", hypocrisy index ${J.hyp}/100, ${broken.length} oaths broken. In our world: ${J.figs[0].name}. Can you keep your oaths?`;
    const url = location.href.split('#')[0];
    try {
      if (navigator.share) await navigator.share({ title: 'The Doomsday Trials', text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); $('#share').textContent = 'Copied!'; }
    } catch { /* cancelled */ }
  });
}

DB.spoilers ? hub() : gate();

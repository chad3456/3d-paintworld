import { AXES, QUIZZES, CHARACTERS, FIGURES, ARCHETYPES, SOURCE } from './data.js';
import { startScene } from './scene.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const stage = $('#stage');
const fx = startScene($('#bg'));

// ---------- saved progress (per browser; the page works without it) ----------
const KEY = 'doom-trials-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch { /* private mode */ } };
let DB = load(); // { spoilers: true, answers: { qid: { i, ms } }, done: { quizId: true } }
DB.answers ||= {}; DB.done ||= {};

const ALLQ = Object.fromEntries(QUIZZES.flatMap((z) => [...z.creed.map((q) => [q.id, { ...q, kind: 'creed', quiz: z.id }]), ...z.trial.map((q) => [q.id, { ...q, kind: 'trial', quiz: z.id }])]));

// ---------- scoring ----------
// Each axis: 50 is neutral; the primary stance counts fully, side effects count half.
function profile(quizIds, kind) {
  const acc = Object.fromEntries(AXES.map((a) => [a.key, { sum: 0, w: 0 }]));
  for (const [qid, a] of Object.entries(DB.answers)) {
    const q = ALLQ[qid];
    if (!q || !quizIds.includes(q.quiz) || (kind && q.kind !== kind)) continue;
    const o = q.opts[a.i];
    acc[q.axis].sum += o.s; acc[q.axis].w += 1;
    for (const [k, v] of Object.entries(o.v || {})) { acc[k].sum += v * 0.5; acc[k].w += 0.5; }
  }
  return Object.fromEntries(AXES.map((a) => [a.key, acc[a.key].w ? Math.max(0, Math.min(100, Math.round(50 + 25 * (acc[a.key].sum / acc[a.key].w)))) : null]));
}
function blend(say, act) {
  // Actions count for more than words.
  return Object.fromEntries(AXES.map(({ key }) => [key, say[key] == null ? act[key] : act[key] == null ? say[key] : Math.round(act[key] * 0.6 + say[key] * 0.4)]));
}
function similarity(p, target) {
  let s = 0, n = 0;
  for (const { key } of AXES) if (p[key] != null && target[key] != null) { s += (p[key] - target[key]) ** 2; n++; }
  return n ? Math.max(0, Math.round(100 - Math.sqrt(s / n) * 1.15)) : 0;
}
function picksBy(quizIds) {
  const c = {};
  for (const [qid, a] of Object.entries(DB.answers)) { const q = ALLQ[qid]; if (q && quizIds.includes(q.quiz)) { const w = q.opts[a.i].who; if (w) c[w] = (c[w] || 0) + 1; } }
  return c;
}
function contradictions(quizIds) {
  const out = [];
  for (const z of QUIZZES) {
    if (!quizIds.includes(z.id)) continue;
    for (const t of z.trial) {
      const at = DB.answers[t.id], ac = DB.answers[t.pair];
      if (!at || !ac) continue;
      const c = z.creed.find((x) => x.id === t.pair);
      const d = Math.abs(c.opts[ac.i].s - t.opts[at.i].s);
      out.push({ d, axis: t.axis, said: c.q, saidA: c.opts[ac.i].t, did: t.title, didA: t.opts[at.i].t, ms: at.ms });
    }
  }
  return out;
}
function judge(quizIds) {
  const say = profile(quizIds, 'creed'), act = profile(quizIds, 'trial'), all = blend(say, act);
  const picks = picksBy(quizIds);
  const chars = CHARACTERS.map((c) => ({ ...c, m: Math.min(99, similarity(all, c.p) + Math.min(12, (picks[c.id] || 0) * 3)), picks: picks[c.id] || 0 })).sort((a, b) => b.m - a.m);
  const figs = FIGURES.map((f) => ({ ...f, m: similarity(all, f.p) })).sort((a, b) => b.m - a.m);
  const arch = ARCHETYPES.map((a) => ({ ...a, m: similarity(all, a.p) })).sort((a, b) => b.m - a.m)[0];
  const cons = contradictions(quizIds);
  const hyp = cons.length ? Math.round((cons.reduce((s, c) => s + c.d, 0) / cons.length / 4) * 100) : 0;
  return { say, act, all, chars, figs, arch, cons, hyp };
}

// ---------- charts ----------
function radar({ say, act }) {
  const W = 460, C = W / 2, R = 160, n = AXES.length;
  const pt = (i, v) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [C + Math.cos(a) * R * (v / 100), C + Math.sin(a) * R * (v / 100)]; };
  const poly = (p) => AXES.map((a, i) => pt(i, p[a.key] ?? 50).join(',')).join(' ');
  const rings = [25, 50, 75, 100].map((v) => `<polygon points="${AXES.map((_, i) => pt(i, v).join(',')).join(' ')}" class="ring ${v === 50 ? 'mid' : ''}"/>`).join('');
  const spokes = AXES.map((_, i) => { const [x, y] = pt(i, 100); return `<line x1="${C}" y1="${C}" x2="${x}" y2="${y}" class="spoke"/>`; }).join('');
  const labels = AXES.map((a, i) => {
    const [x, y] = pt(i, 128); const anchor = x < C - 10 ? 'end' : x > C + 10 ? 'start' : 'middle';
    return `<text x="${x}" y="${y - 6}" text-anchor="${anchor}" class="lbl">${esc(a.name)}</text><text x="${x}" y="${y + 10}" text-anchor="${anchor}" class="lbl2">vs ${esc(a.low)}</text>`;
  }).join('');
  const dots = (p, cls) => AXES.map((a, i) => { const [x, y] = pt(i, p[a.key] ?? 50); return `<circle cx="${x}" cy="${y}" r="4" class="${cls}"><title>${esc(a.name)}: ${p[a.key] ?? '—'}</title></circle>`; }).join('');
  return `<svg viewBox="-90 -20 ${W + 180} ${W + 40}" class="radar" role="img" aria-label="Radar chart of your stated beliefs and your actual choices on six moral axes">
    ${rings}${spokes}
    <polygon points="${poly(say)}" class="say"/>
    <polygon points="${poly(act)}" class="do"/>
    ${dots(say, 'sd')}${dots(act, 'dd')}
    ${labels}
  </svg>
  <div class="legend"><span class="k say"></span> What you <b>say</b> (the Creed) <span class="k do"></span> What you <b>do</b> (the Trial) <span class="fine">· 50 = the centre ring, neutral</span></div>`;
}

// You in the middle; characters and historical figures around you; lines get bolder the closer the match.
function web(J) {
  const W = 640, H = 520, cx = W / 2, cy = H / 2;
  const chars = J.chars.slice(0, 4), figs = J.figs.slice(0, 4);
  const doom = J.chars.find((c) => c.id === 'doom');
  if (!chars.includes(doom)) chars[3] = doom;
  const nodes = [
    ...chars.map((c, i) => ({ ...c, kind: 'char', a: -Math.PI / 2 + (i - 1.5) * 0.62 - Math.PI / 2 * 0 , r: 165 })),
    ...figs.map((f, i) => ({ ...f, kind: 'fig', a: Math.PI / 2 + (i - 1.5) * 0.62, r: 185 })),
  ].map((n) => ({ ...n, x: cx + Math.cos(n.a) * n.r * 1.35, y: cy + Math.sin(n.a) * n.r }));
  const links = [];
  for (const a of nodes) for (const b of nodes) if (a.kind === 'char' && b.kind === 'fig') { const s = similarity(a.p, b.p); if (s >= 72) links.push({ a, b, s }); }
  const line = (x1, y1, x2, y2, s, cls) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}" style="stroke-width:${(0.5 + ((s - 40) / 60) * 5).toFixed(2)};opacity:${(0.25 + (s / 100) * 0.7).toFixed(2)}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="web" role="img" aria-label="Web of your closest Doomsday characters and real historical figures">
    ${[60, 120, 180, 240].map((r) => `<ellipse cx="${cx}" cy="${cy}" rx="${r * 1.35}" ry="${r}" class="wr"/>`).join('')}
    ${links.map((l) => line(l.a.x, l.a.y, l.b.x, l.b.y, l.s, 'side')).join('')}
    ${nodes.map((n) => line(cx, cy, n.x, n.y, n.m, n.kind === 'char' ? 'lc' : 'lf')).join('')}
    ${nodes.map((n) => `<g class="node ${n.kind}"><circle cx="${n.x}" cy="${n.y}" r="${10 + n.m / 12}"/><text x="${n.x}" y="${n.y + (n.kind === 'char' ? -22 - n.m / 12 : 26 + n.m / 12)}" text-anchor="middle">${esc(n.name)}</text><text x="${n.x}" y="${n.y + 5}" text-anchor="middle" class="pct">${n.m}%</text></g>`).join('')}
    <g class="node you"><circle cx="${cx}" cy="${cy}" r="30"/><text x="${cx}" y="${cy + 6}" text-anchor="middle">YOU</text></g>
    <text x="14" y="22" class="cap">DOOMSDAY CHARACTERS ▲</text><text x="14" y="${H - 12}" class="cap">▼ HISTORY'S THINKERS</text>
  </svg>
  <p class="fine">Lines from you get thicker the closer the match. Faint side-threads link a character to a historical figure who thinks alike (72%+).</p>`;
}

// ---------- screens ----------
function shell(html) { stage.innerHTML = html; stage.scrollTop = 0; scrollTo({ top: 0, behavior: 'instant' }); }

function gate() {
  fx.mood(0);
  shell(`<section class="panel gate">
    <div class="sigil-mark">ᛟ</div>
    <h1>THE DOOMSDAY TRIALS</h1>
    <p class="sub">Three moral trials set in the end of the multiverse. Find out what you would really do, which <i>Avengers: Doomsday</i> character you are, and which real thinkers share your mind.</p>
    <div class="warn"><b>⚠ Full spoilers for Avengers: Doomsday (2026).</b> Every trial is built on what happens in the film, including the ending and who dies.</div>
    <div class="row"><button class="btn" id="enter">I accept the spoilers. Enter.</button></div>
    <p class="fine">A fan-made quiz. Not affiliated with Marvel Studios or Disney. Plot facts follow <a href="${SOURCE[1]}" target="_blank" rel="noopener">Wikipedia's plot summary</a>.</p>
  </section>`);
  $('#enter').addEventListener('click', () => { DB.spoilers = true; save(); fx.pulse(2); hub(); });
}

function hub() {
  fx.mood(0);
  const done = QUIZZES.filter((z) => DB.done[z.id]);
  shell(`<section class="panel">
    <div class="eyebrow">CHOOSE YOUR TRIAL</div>
    <h2>Three trials. One judgment.</h2>
    <p class="sub">Each trial has two parts. <b>The Creed</b>: say what you believe, quickly. <b>The Trial</b>: decide what you would actually do, in scenes from the film. Then the mirror shows you where the two don't match.</p>
    <div class="cards">${QUIZZES.map((z) => {
      const n = [...z.creed, ...z.trial].filter((q) => DB.answers[q.id]).length;
      return `<button class="card" data-z="${z.id}"><span class="rune">${z.rune}</span><span class="no">TRIAL ${z.no}</span><b>${esc(z.title)}</b><small>${esc(z.tag)}</small><span class="state">${DB.done[z.id] ? '✓ Judged · see result' : n ? `${n}/14 answered · continue` : '14 questions'}</span></button>`;
    }).join('')}</div>
    <div class="row">
      <button class="btn ${done.length ? '' : 'ghost'}" id="final" ${done.length ? '' : 'disabled'}>${done.length === 3 ? 'The Final Judgment (all three trials)' : done.length ? `Judgment so far (${done.length}/3 trials)` : 'Finish a trial to unlock your judgment'}</button>
      ${Object.keys(DB.answers).length ? '<button class="btn ghost" id="reset">Start over</button>' : ''}
    </div>
  </section>`);
  stage.querySelectorAll('.card').forEach((b) => b.addEventListener('click', () => { const z = QUIZZES.find((x) => x.id === b.dataset.z); DB.done[z.id] ? result([z.id], z) : run(z); }));
  $('#final').addEventListener('click', () => result(done.map((z) => z.id)));
  $('#reset')?.addEventListener('click', () => { if (confirm('Erase all your answers?')) { DB = { spoilers: true, answers: {}, done: {} }; save(); hub(); } });
}

async function run(z) {
  fx.pulse(1);
  await card(`<div class="eyebrow">TRIAL ${z.no}</div><h2>${esc(z.title)}</h2><p class="sub">${esc(z.intro)}</p>
    <div class="steps"><div><b>Part 1 · The Creed</b><small>7 statements. Answer fast, as you believe.</small></div><div><b>Part 2 · The Trial</b><small>7 scenes from the film. Decide what you would do. We'll check it against your creed.</small></div></div>`, 'Begin the Creed');
  for (let k = 0; k < z.creed.length; k++) if (!DB.answers[z.creed[k].id]) await ask(z, z.creed[k], 'creed', k);
  await card(`<div class="eyebrow">PART 2</div><h2>The Trial</h2><p class="sub">Words are cheap. Now you're inside the story. Every scene really happens in <i>Avengers: Doomsday</i>. After each choice you'll see what the characters did, and whether you just broke your own creed.</p>`, 'Face the Trial');
  for (let k = 0; k < z.trial.length; k++) if (!DB.answers[z.trial[k].id]) await ask(z, z.trial[k], 'trial', k);
  DB.done[z.id] = true; save();
  result([z.id], z);
}

function card(inner, cta) {
  shell(`<section class="panel">${inner}<div class="row"><button class="btn" id="go">${cta}</button><button class="btn ghost" id="back">Back</button></div></section>`);
  return new Promise((res) => { $('#go').addEventListener('click', res); $('#go').focus(); $('#back').addEventListener('click', hub); });
}

function ask(z, q, kind, k) {
  const total = z.creed.length + z.trial.length;
  const idx = (kind === 'creed' ? 0 : z.creed.length) + k;
  const t0 = performance.now();
  const head = `<div class="qhead"><span>TRIAL ${z.no} · ${kind === 'creed' ? 'THE CREED' : 'THE TRIAL'}</span><span>${idx + 1} / ${total}</span></div><div class="bar"><i style="width:${(idx / total) * 100}%"></i></div>`;
  const ax = AXES.find((a) => a.key === q.axis);
  shell(`<section class="panel q ${kind}">
    ${head}
    ${kind === 'creed'
      ? `<div class="eyebrow">DO YOU BELIEVE…</div><h2 class="stmt">“${esc(q.q)}”</h2>`
      : `<div class="eyebrow">${esc(q.title.toUpperCase())}</div><p class="scene">${esc(q.scene)}</p><h2 class="stmt">${esc(q.q)}</h2>`}
    <div class="opts">${q.opts.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span>${esc(o.t)}</button>`).join('')}</div>
    <div class="axis-hint">Tests: <b>${esc(ax.name)}</b> vs <b>${esc(ax.low)}</b></div>
    <div id="after"></div>
  </section>`);
  return new Promise((res) => {
    const choose = (i) => {
      if (stage.querySelector('.opt.mine')) return;
      const ms = Math.round(performance.now() - t0);
      DB.answers[q.id] = { i, ms }; save();
      fx.pulse(kind === 'trial' ? 1.4 : 0.7);
      stage.querySelectorAll('.opt').forEach((b, j) => { b.disabled = true; if (j === i) b.classList.add('mine'); });
      onkeydown = null;
      if (kind === 'creed') { setTimeout(res, 380); return; }
      const o = q.opts[i];
      const c = z.creed.find((x) => x.id === q.pair), ca = DB.answers[q.pair];
      const d = ca ? Math.abs(c.opts[ca.i].s - o.s) : 0;
      const verdict = !ca ? '' : d >= 3
        ? `<div class="mirror broke"><div class="tag">⚠ CREED BROKEN</div>You said: <q>${esc(c.q)}</q> → <b>${esc(c.opts[ca.i].t)}</b><br>Then you chose: <b>${esc(o.t)}</b><br><small>Your words and your actions point in opposite directions.</small></div>`
        : d === 2
          ? `<div class="mirror bent"><div class="tag">≈ CREED BENT</div>You said: <q>${esc(c.q)}</q> → <b>${esc(c.opts[ca.i].t)}</b><br>Under pressure, you leaned the other way.</div>`
          : `<div class="mirror kept"><div class="tag">✓ CREED KEPT</div>Consistent with what you said: <b>${esc(c.opts[ca.i].t)}</b></div>`;
      $('#after').innerHTML = `<div class="reveal">
        <p class="retort">${esc(o.r)}</p>
        ${verdict}
        <div class="film"><span class="tag">IN THE FILM</span>${esc(q.film)}</div>
        <p class="fine">You decided in ${(ms / 1000).toFixed(1)} s.</p>
        <div class="row"><button class="btn" id="next">${k === z.trial.length - 1 ? 'Receive judgment' : 'Next scene'}</button></div>
      </div>`;
      $('#after').scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#next').focus();
      $('#next').addEventListener('click', res);
    };
    stage.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => choose(+b.dataset.i)));
    onkeydown = (e) => { const i = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 }[e.key.toLowerCase()]; if (i !== undefined) choose(i); };
  });
}

function result(quizIds, z) {
  fx.mood(1); fx.pulse(2);
  const J = judge(quizIds);
  const top = J.chars[0];
  const scope = quizIds.length === 3 ? 'THE FINAL JUDGMENT' : z ? `JUDGMENT OF TRIAL ${z.no}` : `JUDGMENT SO FAR · ${quizIds.length} OF 3 TRIALS`;
  const gaps = AXES.map((a) => ({ a, g: J.say[a.key] != null && J.act[a.key] != null ? Math.abs(J.say[a.key] - J.act[a.key]) : 0 })).sort((x, y) => y.g - x.g);
  const broken = J.cons.filter((c) => c.d >= 2).sort((a, b) => b.d - a.d);
  const slow = [...J.cons].sort((a, b) => b.ms - a.ms)[0];
  const hypText = J.hyp >= 45 ? 'You preach one person and act as another. Most people do — few see it this clearly.' : J.hyp >= 25 ? 'Your words and deeds mostly agree, until the stakes get personal.' : 'Unusually consistent. You do what you say. That is rarer, and more dangerous, than it sounds.';
  const pole = (a, v) => (v == null ? '—' : v >= 60 ? a.name : v <= 40 ? a.low : 'Balanced');
  shell(`<section class="panel result">
    <div class="eyebrow">${scope}</div>
    <div class="verdict">
      <div class="seal">${esc(top.name.split(' ')[0][0])}</div>
      <div>
        <small>You match most with</small>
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
        <p class="fine">○ hollow = what you said · ● solid = what you did</p></div></div>

    <h3>Say vs Do</h3>
    <div class="hyp"><div class="meter"><i style="--h:${J.hyp}%"></i></div><div><b>Hypocrisy index: ${J.hyp}/100</b><p>${hypText}</p>
      ${gaps[0].g >= 15 ? `<p>Your biggest gap is on <b>${esc(gaps[0].a.name)} vs ${esc(gaps[0].a.low)}</b>: you <i>say</i> ${J.say[gaps[0].a.key]}, but you <i>act</i> ${J.act[gaps[0].a.key]}.</p>` : ''}
      ${slow ? `<p>You hesitated longest over <b>${esc(slow.did)}</b> (${(slow.ms / 1000).toFixed(1)} s).</p>` : ''}</div></div>
    ${broken.length ? `<div class="broken"><b>Where you broke your own creed</b>${broken.slice(0, 6).map((c) => `<div class="bk"><div>You said <q>${esc(c.said)}</q> → <b>${esc(c.saidA)}</b></div><div>In “${esc(c.did)}”, you chose → <b>${esc(c.didA)}</b></div></div>`).join('')}</div>` : '<p class="fine">You did not break a single creed. Either you are very honest, or very good at predicting yourself.</p>'}

    <h3>Your Constellation</h3>
    ${web(J)}

    <h3>Who you are in our world</h3>
    <div class="figs">${J.figs.slice(0, 3).map((f, i) => `<div class="fig"><span class="pct">${f.m}%</span><b>${i === 0 ? '★ ' : ''}${esc(f.name)}</b><small>${esc(f.era)}</small><p>${esc(f.idea)}</p></div>`).join('')}</div>
    <p class="fine">Least like you: <b>${esc(J.figs.at(-1).name)}</b> (${J.figs.at(-1).m}%) and, among the heroes, <b>${esc(J.chars.at(-1).name)}</b> (${J.chars.at(-1).m}%).</p>

    <h3>Every character, ranked</h3>
    <div class="rank">${J.chars.map((c) => `<div class="rk"><span>${esc(c.name)}</span><div class="track2"><i style="width:${c.m}%"></i></div><b>${c.m}%</b></div>`).join('')}</div>

    <div class="row">
      ${QUIZZES.filter((x) => !DB.done[x.id]).slice(0, 1).map((x) => `<button class="btn" data-next="${x.id}">Next: Trial ${x.no} · ${esc(x.title)}</button>`).join('')}
      ${quizIds.length < 3 && Object.keys(DB.done).length > quizIds.length ? `<button class="btn" id="all">See combined judgment</button>` : ''}
      <button class="btn ghost" id="share">Share my result</button>
      <button class="btn ghost" id="hub">All trials</button>
      ${z ? `<button class="btn ghost" id="retake">Retake this trial</button>` : ''}
    </div>
    <p class="fine">This is a game, not a psychological assessment. Character and thinker placements are our own interpretation. Plot facts: <a href="${SOURCE[1]}" target="_blank" rel="noopener">${esc(SOURCE[0])}</a>.</p>
  </section>`);
  stage.querySelector('[data-next]')?.addEventListener('click', (e) => run(QUIZZES.find((x) => x.id === e.target.dataset.next)));
  $('#all')?.addEventListener('click', () => result(QUIZZES.filter((x) => DB.done[x.id]).map((x) => x.id)));
  $('#hub').addEventListener('click', hub);
  $('#retake')?.addEventListener('click', () => { for (const q of [...z.creed, ...z.trial]) delete DB.answers[q.id]; delete DB.done[z.id]; save(); run(z); });
  $('#share').addEventListener('click', async () => {
    const text = `The Doomsday Trials judged me: I'm ${top.name} (${top.m}%), ideology "${J.arch.name}", hypocrisy index ${J.hyp}/100. In our world: ${J.figs[0].name}. What would you do at the end of the multiverse?`;
    const url = location.href.split('#')[0];
    try {
      if (navigator.share) await navigator.share({ title: 'The Doomsday Trials', text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); $('#share').textContent = 'Copied!'; }
    } catch { /* cancelled */ }
  });
}

DB.spoilers ? hub() : gate();

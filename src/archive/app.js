import { DOSSIER, ERAS, MOMENTS, QUOTES, MASK, POWERS, LEGACY } from './data.js';
import { startScene } from '../doom/scene.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fx = startScene($('#bg'));
const QK = { all: 'All', comics: 'Comics', film: 'Film', anim: 'Animation & games', creators: 'Creators' };

$('#archive').innerHTML = `
  <section class="hero">
    <div class="hero-rune">ᛟ</div>
    <p class="eyebrow">MONARCH · SCIENTIST · SORCERER · GOD EMPEROR</p>
    <h1 class="title">DOCTOR DOOM</h1>
    <p class="hero-sub">Sixty-four years of the Marvel villain who rules a nation, fights the Devil for his mother's soul every year, keeps every promise and has twice made himself God.</p>
    <blockquote class="hero-q" id="heroq"></blockquote>
    <div class="row center"><a class="btn" href="#moments">Enter the archive</a><a class="btn ghost" href="/doomsday/">Which Doomsday character are you? ▸</a></div>
    <div class="scroll-cue" aria-hidden="true">▼</div>
  </section>

  <section class="panel sect reveal" id="dossier">
    <div class="eyebrow">FILE 01 · DOSSIER</div>
    <h2>Victor von Doom</h2>
    <div class="dossier">${DOSSIER.map(([k, v]) => `<div class="drow"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
    <p class="lede">A Romani boy whose mother was killed and whose father froze to death fleeing a baron's soldiers. He became a genius, a sorcerer and the absolute ruler of the country that persecuted his people. He blames Reed Richards for the scar under his mask, and for almost everything else.</p>
  </section>

  <section class="sect reveal" id="moments">
    <div class="panel">
      <div class="eyebrow">FILE 02 · THE GREATEST MOMENTS</div>
      <h2>From Fantastic Four #5 to the end of the multiverse</h2>
      <div class="chips" id="eras">${ERAS.map((e, i) => `<button class="chip ${i ? '' : 'on'}" data-era="${e.id}">${esc(e.name)}</button>`).join('')}</div>
    </div>
    <ol class="timeline" id="timeline"></ol>
  </section>

  <section class="panel sect reveal" id="quotes">
    <div class="eyebrow">FILE 03 · IN HIS OWN WORDS</div>
    <h2>The Quotes</h2>
    <div class="chips" id="qk">${Object.entries(QK).map(([k, v], i) => `<button class="chip ${i ? '' : 'on'}" data-k="${k}">${v}</button>`).join('')}<button class="chip rnd" id="rnd">✦ Summon a random quote</button></div>
    <div class="quotes" id="qwall"></div>
  </section>

  <section class="panel sect reveal" id="mask">
    <div class="eyebrow">FILE 04 · THE MASK</div>
    <h2>What is under the iron?</h2>
    <p class="lede">The most argued-about face in comics. Every era has answered differently.</p>
    <div class="mask-grid">${MASK.map((m, i) => `<div class="mask-card"><span class="mn">${['I', 'II', 'III', 'IV'][i]}</span><b>${esc(m.who)}</b><p>${esc(m.t)}</p></div>`).join('')}</div>
  </section>

  <section class="panel sect reveal" id="powers">
    <div class="eyebrow">FILE 05 · ARSENAL</div>
    <h2>Science and sorcery</h2>
    <div class="powers">${POWERS.map((p) => `<div class="power"><span class="pr">ᛟ</span><b>${esc(p.n)}</b><p>${esc(p.t)}</p></div>`).join('')}</div>
  </section>

  <section class="panel sect reveal" id="latveria">
    <div class="eyebrow">FILE 06 · LATVERIA</div>
    <h2>The kingdom of one man</h2>
    <div class="two-col">
      <p>Doom is Latveria's absolute monarch. He renamed its capital Doomstadt and its castle after himself, watches his citizens from Castle Doom, keeps order with Doombots, and controls the economy, the army and every resource. From outside it looks like tyranny. Inside, many stories show Latverians who adore him.</p>
      <p>Writers have used Latveria to argue about power for sixty years. Critics have read it as American views of Stalinism and as a permanent state of emergency. Ryan North called <i>One World Under Doom</i> a story about "the dangerous anti-democratic fantasy" of one perfect leader who can fix everything.</p>
    </div>
  </section>

  <section class="panel sect reveal" id="legacy">
    <div class="eyebrow">FILE 07 · LEGACY</div>
    <h2>Why Doom endures</h2>
    <div class="powers">${LEGACY.map((p) => `<div class="power"><b>${esc(p.t)}</b><p>${esc(p.d)}</p></div>`).join('')}</div>
  </section>

  <section class="panel sect reveal final">
    <div class="hero-rune small">ᛟ</div>
    <h2>Now stand before him.</h2>
    <p class="lede">Swear what you believe about democracy, free will, grief and God, then face 28 or 56 trials drawn from Avengers: Doomsday and the comics. Find out which character you really are.</p>
    <div class="row center"><a class="btn" href="/doomsday/">Take the Doomsday Trials ▸</a></div>
  </section>

  <footer class="foot">A fan-made archive, not affiliated with Marvel or Disney, and using no official artwork. Facts follow Wikipedia's <a href="https://en.wikipedia.org/wiki/Doctor_Doom" target="_blank" rel="noopener">Doctor Doom</a> article. Quotes are brief excerpts credited to their sources, taken from that article and from Wikiquote: <a href="https://en.wikiquote.org/wiki/Doctor_Doom" target="_blank" rel="noopener">Doctor Doom</a>, <a href="https://en.wikiquote.org/wiki/Fantastic_Four_(2005_film)" target="_blank" rel="noopener">Fantastic Four (2005)</a>, <a href="https://en.wikiquote.org/wiki/Fantastic_Four:_Rise_of_the_Silver_Surfer" target="_blank" rel="noopener">Rise of the Silver Surfer</a>, <a href="https://en.wikiquote.org/wiki/Fantastic_Four_(2015_film)" target="_blank" rel="noopener">Fantastic Four (2015)</a>, <a href="https://en.wikiquote.org/wiki/Avengers:_Doomsday" target="_blank" rel="noopener">Avengers: Doomsday</a>, <a href="https://en.wikiquote.org/wiki/Fantastic_Four_(1994_TV_series)" target="_blank" rel="noopener">Fantastic Four (1994 TV)</a>, <a href="https://en.wikiquote.org/wiki/The_Avengers:_Earth's_Mightiest_Heroes" target="_blank" rel="noopener">Earth's Mightiest Heroes</a>, <a href="https://en.wikiquote.org/wiki/Marvel:_Ultimate_Alliance" target="_blank" rel="noopener">Marvel: Ultimate Alliance</a>.</footer>
`;

// Timeline with era filter.
function drawTimeline(era) {
  const list = MOMENTS.filter((m) => era === 'all' || m.era === era);
  $('#timeline').innerHTML = list.map((m, i) => `<li class="moment ${m.era === 'screen' ? 'screen' : ''} ${i % 2 ? 'right' : 'left'}">
    <div class="node"></div><div class="mcard"><span class="yr">${esc(m.y)}</span><b>${esc(m.t)}</b><small>${esc(m.w)}</small><p>${esc(m.d)}</p></div></li>`).join('');
  observe($('#timeline').querySelectorAll('.moment'));
}
$('#eras').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  $('#eras').querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
  drawTimeline(b.dataset.era); fx.pulse(1);
});

// Quote wall with filter and random summon.
function drawQuotes(k) {
  $('#qwall').innerHTML = QUOTES.filter((q) => k === 'all' || q.k === k).map((q) => `<figure class="qcard ${q.k}"><span class="qk">${QK[q.k]}</span><blockquote>“${esc(q.q)}”</blockquote><figcaption><b>${esc(q.who)}</b><small>${esc(q.src)}</small></figcaption></figure>`).join('');
}
$('#qk').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b || b.id === 'rnd') return;
  $('#qk').querySelectorAll('.chip:not(.rnd)').forEach((c) => c.classList.toggle('on', c === b));
  drawQuotes(b.dataset.k);
});
$('#rnd').addEventListener('click', () => {
  const cards = [...$('#qwall').querySelectorAll('.qcard')];
  cards.forEach((c) => c.classList.remove('lit'));
  const c = cards[Math.floor(Math.random() * cards.length)];
  c.classList.add('lit'); c.scrollIntoView({ behavior: 'smooth', block: 'center' }); fx.pulse(2);
});

// Rotating hero quote (Doom's own lines only).
const own = QUOTES.filter((q) => q.k !== 'creators' && /Doom/.test(q.who) && !/Werner/.test(q.who) && q.q.length < 140);
let qi = 0;
function heroQuote() {
  const q = own[qi++ % own.length];
  const el = $('#heroq');
  el.classList.remove('in'); void el.offsetWidth;
  el.innerHTML = `“${esc(q.q)}”<cite>${esc(q.src)}</cite>`;
  el.classList.add('in');
}
heroQuote();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(heroQuote, 6500);

// Reveal-on-scroll; the runes flare as sections arrive.
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); fx.pulse(0.4); } }), { threshold: 0, rootMargin: '0px 0px -8% 0px' }) : null;
function observe(els) { els.forEach((el) => (io ? io.observe(el) : el.classList.add('seen'))); }
observe(document.querySelectorAll('.reveal'));

// Camera closes in as you scroll deeper into the archive.
addEventListener('scroll', () => { fx.mood(Math.min(1, scrollY / (document.body.scrollHeight - innerHeight || 1)) * 0.8); }, { passive: true });

drawTimeline('all');
drawQuotes('all');

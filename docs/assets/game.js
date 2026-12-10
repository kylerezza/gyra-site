/* gyra's pounce game: catch fireflies. Shared by the home page (bottom) and /play.
   mountGame(section, { assets, heading, onRun }) builds the HUD, arena and cards inside the section. */
export function mountGame(root, opts = {}) {
const A_ = opts.assets || 'assets/', H = opts.heading || 'h2', onRun = opts.onRun || (() => {});
root.innerHTML = `  <div class="hud">
    <${H} class="disp" id="gH">Out-hunt her.</${H}>
    <div class="stat"><span id="rnd">10 pounces</span><span class="dots" id="dots" aria-hidden="true"></span><span class="score">You <b id="sc">0</b><span class="vs"> in 10 · Her 6 in 10 · Lion 1 in 4</span></span></div>
  </div>

  <div class="arena" id="arena" role="application" aria-roledescription="game" tabindex="0" aria-label="Hunting field. Click or tap the firefly when it lights up. Keyboard: arrow keys aim, Space or Enter pounces, Escape pauses." aria-describedby="howto">
    <div class="fx" id="fx"></div>
    <div class="kret" id="kret" aria-hidden="true"></div>
  </div>

  <div class="card" id="startCard" role="dialog" aria-labelledby="sH">
    <h2 class="disp" id="sH">Can you out&#8209;hunt her?</h2>
    <p>She lands 6 in 10. A lion, 1 in 4. Ten pounces.</p>
    <p class="how">Watch the grass. When a firefly lights up, tap it and she leaps.</p><p class="vh" id="howto">Keyboard: arrows aim (hold Shift to go slow), Space or Enter pounces, Esc pauses.</p>
    <div class="row"><button class="btn" type="button" id="start">Start the hunt</button><label class="easy"><input type="checkbox" id="easy"> Easy mode</label></div>
  </div>

  <div class="card" id="endCard" role="dialog" aria-labelledby="eH" hidden>
    <h2 class="disp" id="eH"><span id="res">0 in 10</span></h2>
    <p class="tier" id="tier"></p>
    <div class="jar"><div class="glass" id="jar" aria-hidden="true"></div><p id="jarT"></p></div>
    <div class="bars">
      <div class="bar you"><span>You</span><span class="t"><i id="bY"></i></span><span id="bYt">0%</span></div>
      <div class="bar"><span>Her</span><span class="t"><i id="bC"></i></span><span>6 in 10</span></div>
      <div class="bar"><span>A lion</span><span class="t"><i id="bL"></i></span><span>1 in 4</span></div>
    </div>
    <div class="row"><button class="btn" type="button" id="again">Play again</button><button class="btn ghost" type="button" id="copy">Copy my score</button></div>
    <p class="note" id="cnote" aria-live="polite"></p>
  </div>
  <div class="paused" id="paused" hidden>Paused. Press Esc to carry on.</div>
  <p class="vh" id="live" aria-live="polite"></p>`;
const $ = id => root.querySelector('#' + id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);
const quad = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, sine = t => -(Math.cos(Math.PI * t) - 1) / 2;


const arena = $('arena'), fx = $('fx'), kret = $('kret'), live = $('live');
const ROUNDS = 10;
const TIERS = [[10, 'A perfect night. You out-hunted her.'], [8, 'Are you sure you are not the cat?'], [6, 'Six or more. You hunt like her.'], [4, 'Better than a lion. Not yet a cat.'], [2, 'Lion-tier. Respectable.'], [0, 'The mice send their thanks.']];
const say = t => { live.textContent = ''; setTimeout(() => live.textContent = t, 30) };

/* the firefly: a lime lamp with a soft halo, wings buzzing */
const MOUSE = `<svg viewBox="-10 0 76 40" aria-hidden="true"><defs><radialGradient id="ffg"><stop offset="0" stop-color="#eaff8a" stop-opacity=".95"/><stop offset=".35" stop-color="#d9ff3b" stop-opacity=".45"/><stop offset="1" stop-color="#d9ff3b" stop-opacity="0"/></radialGradient></defs>
<circle class="halo" cx="27" cy="27" r="26" fill="url(#ffg)"/>
<ellipse class="wing" cx="33" cy="20" rx="9" ry="4.5" fill="#fbf1dc" opacity=".55" transform="rotate(-24 33 20)"/><ellipse class="wing" cx="35" cy="21" rx="8" ry="4" fill="#cbdee7" opacity=".45" transform="rotate(-8 35 21)"/>
<ellipse class="lamp" cx="25" cy="28" rx="8.5" ry="5.8" fill="#eaff8a"/><ellipse cx="36" cy="26.5" rx="6" ry="4.6" fill="#16110f"/><circle cx="42.5" cy="25.5" r="3.4" fill="#16110f"/><circle cx="43" cy="24.5" r="1.1" fill="#e0461f"/>
<path d="M44 23C47 18 50 16 53 15M44.5 24C48 21 51 20 54 20" stroke="#16110f" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>`;
const GHOST = `<svg viewBox="-10 0 76 40" aria-hidden="true"><circle cx="30" cy="27" r="13" fill="none" stroke="#d9ff3b" stroke-width="2" stroke-dasharray="3 4" opacity=".8"/></svg>`;
const BODY = { cx: 30, cy: 27, vbx: -10, vbw: 76, vbh: 40 }; // body centre in the mouse's viewBox

let A = { w: 800, h: 300 };
const measure = () => { const r = arena.getBoundingClientRect(); A = { w: r.width, h: r.height, x: r.left, y: r.top } };
new ResizeObserver(measure).observe(arena); measure();

/* game state */
let G = null, easy = false, paused = false, kb = false, pointerType = 'mouse';
const K = { x: .5, y: .5, keys: new Set() };
const ring = []; // recent mouse positions: {t, x, y, vis}

function mk(cls, html) { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; fx.append(d); return d }
function popText(txt, x, y, good) { const d = mk('pop' + (good ? ' good' : ''), ''); d.textContent = txt; d.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; d.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0', offset: .2 }, { opacity: 1, translate: '0 -6px', offset: .75 }, { opacity: 0, translate: '0 -14px' }], { duration: RM ? 900 : 1000, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => d.remove() }

function params(r) {
  const k = r / (ROUNDS - 1), boost = (RM ? 1.4 : 1) * (easy ? 1.5 : 1) * (G.assist ? 1.2 : 1);
  const L = Math.max(pointerType === 'touch' ? 56 : 0, lerp(64, 48, k));
  return { win: lerp(900, 450, k) * boost, tele: lerp(220, 120, k) * (RM ? 1.4 : 1), speed: lerp(.5, 1.1, k) * (RM ? .7 : 1), L, pops: Math.round(lerp(3, 2, k)), decoy: r >= 5 };
}
const pick = (L, avoid) => { let p, n = 0; do { p = { x: rnd(L * .9, A.w - L * .9), y: rnd(L * .7, A.h - L * .55) }; n++ } while (avoid && Math.hypot(p.x - avoid.x, p.y - avoid.y) < A.w * .22 && n < 30); return p };

/* the mouse element */
function placeMouse(m) { const w = m.L * 1.2, h = w * BODY.vbh / BODY.vbw; m.el.style.width = w + 'px'; m.el.style.height = h + 'px';
  const ox = (BODY.cx - BODY.vbx) / BODY.vbw * w, oy = BODY.cy / BODY.vbh * h; const sq = m.crouch ? ' scale(1.06,.86)' : '';
  m.el.style.transform = `translate(${m.x - ox}px,${m.y - oy}px) scaleX(${m.dir})${sq}`; m.el.style.transformOrigin = `${ox}px ${h}px`; }
function rustle(from, to, dur, decoy) {
  const el = mk('rustle', `<svg width="60" height="40" viewBox="-30 -40 60 40">${[-16, -8, 0, 8, 16].map((x, i) => `<path d="M${x} 0Q${x + 2} -18 ${x + (i % 2 ? 4 : -3)} ${-24 - (i % 3) * 7}" stroke="#e8dcc4" stroke-width="2.8" fill="none" stroke-linecap="round" opacity=".95"/>`).join('')}${decoy ? '' : '<circle class="glint" cx="0" cy="-10" r="5" fill="#d9ff3b" opacity=".55"/>'}</svg>`);
  return { el, from, to, dur, t0: G.gt, decoy, blades: [...el.querySelectorAll('path')] };
}

function startGame() {
  onRun(true);
  G = { round: 0, score: 0, results: [], gt: 0, assist: false, misses: 0, busy: false };
  $('startCard').hidden = true; $('endCard').hidden = true; $('sc').textContent = '0';
  arena.classList.add('live'); arena.focus({ preventScroll: true }); renderDots();
  setTimeout(nextRound, 350);
}
function renderDots() { $('dots').innerHTML = Array.from({ length: ROUNDS }, (_, i) => `<i class="${G && G.results[i] === 1 ? 'hit' : G && G.results[i] === 0 ? 'miss' : G && i === G.round - 1 && G.phase !== 'done' ? 'cur' : ''}"></i>`).join('') }
function nextRound() {
  if (!G) return; G.round++; if (G.round > ROUNDS) return finish();
  const P = params(G.round - 1); G.P = P; G.pounced = false; G.ended = false;
  const start = pick(P.L), end = pick(P.L, start);
  G.m = { el: mk('mouse', MOUSE), x: end.x, y: end.y, L: P.L, dir: Math.random() < .5 ? 1 : -1, vis: false, crouch: false, pops: P.pops };
  G.m.el.style.opacity = '0'; placeMouse(G.m);
  G.rs = [rustle(start, end, rnd(600, 1200), false)];
  if (P.decoy) { const a = pick(P.L), b = pick(P.L, a); G.rs.push(rustle(a, b, rnd(600, 1000), true)) }
  G.phase = 'rustle'; G.t0 = G.gt; $('rnd').textContent = `Pounce ${G.round} of ${ROUNDS}`; renderDots(); say(`Round ${G.round} of ${ROUNDS}. Watch the grass.`);
}
function setPhase(ph) { G.phase = ph; G.t0 = G.gt; const m = G.m;
  if (ph === 'popup') { m.vis = true; m.crouch = false; m.el.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 140, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' }); m.el.style.opacity = '1' }
  if (ph === 'tele') { m.crouch = true; m.el.classList.remove('flick'); void m.el.offsetWidth; m.el.classList.add('flick') }
  if (ph === 'dart') { m.crouch = false; m.from = { x: m.x, y: m.y }; m.to = pick(m.L, m); m.dir = m.to.x >= m.x ? 1 : -1; m.dur = Math.max(180, Math.hypot(m.to.x - m.x, m.to.y - m.y) / (G.P.speed * A.w) * 1000);
    if (RM) { m.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }); m.vis = false } }
  placeMouse(m);
}
function escape(label) { const m = G.m; G.ended = true; m.vis = false; m.el.animate([{ opacity: 1, transform: m.el.style.transform }, { opacity: 0, transform: m.el.style.transform + ' translateY(14px) scale(.6)' }], { duration: 200, fill: 'forwards' });
  roundResult(false, label, m.x, m.y - m.L * .4) }
function roundResult(hit, label, x, y) {
  G.results[G.round - 1] = hit ? 1 : 0; if (hit) { G.score++; G.misses = 0; G.assist = false } else { G.misses++; G.assist = G.misses >= 2 }
  if (!hit && G.m) G.m.el.animate([{ opacity: getComputedStyle(G.m.el).opacity }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
  $('sc').textContent = G.score; renderDots(); popText(label, x, y, hit);
  say(`${hit ? 'Caught' : label.replace('.', '')}. ${G.score} of ${G.round}.`);
  G.phase = 'gap'; G.t0 = G.gt; G.gapLen = hit ? 1000 : 850;
}

/* pounce: judged at the instant of input, against where the mouse was over the last 90ms */
function pounce(x, y, ts, mode) {
  if (!G || paused || G.pounced || G.ended || !['rustle', 'popup', 'tele', 'dart'].includes(G.phase)) return;
  G.pounced = true; arena.classList.add('snap'); setTimeout(() => arena.classList.remove('snap'), 60);
  const m = G.m, R = (mode === 'touch' ? m.L + 8 : mode === 'key' ? m.L * 1.2 : m.L * .8) * (easy ? 1.25 : 1);
  let best = Infinity, bestP = null;
  for (const s of ring) if (s.vis && s.t >= ts - 90 && s.t <= ts + 16) { const d = Math.hypot(s.x - x, s.y - y); if (d < best) { best = d; bestP = s } }
  if (m.vis) { const d = Math.hypot(m.x - x, m.y - y); if (d < best) { best = d; bestP = { x: m.x, y: m.y } } }
  const hit = best <= R, near = !hit && best <= 2 * R;
  if (hit) { m.x = bestP.x; m.y = bestP.y; G.phase = 'caught'; m.crouch = false; m.el.classList.add('flat'); placeMouse(m) }
  else { // she misses: the mouse bolts
    if (near && bestP) { const g = mk('mghost', GHOST); const w = m.L * 1.2, h = w * BODY.vbh / BODY.vbw; g.style.width = w + 'px'; g.style.height = h + 'px'; g.style.transform = `translate(${bestP.x - (BODY.cx - BODY.vbx) / BODY.vbw * w}px,${bestP.y - BODY.cy / BODY.vbh * h}px) scaleX(${m.dir})`; g.animate([{ opacity: .9 }, { opacity: 0 }], { duration: 250, delay: 80 }).onfinish = () => g.remove() }
    if (m.vis) { G.phase = 'flee'; G.t0 = G.gt; m.from = { x: m.x, y: m.y }; m.to = { x: m.x < A.w / 2 ? -m.L * 2 : A.w + m.L * 2, y: m.y + rnd(-20, 20) }; m.dir = m.to.x > m.x ? 1 : -1; m.dur = 260 }
    else { G.phase = 'flee'; G.t0 = G.gt; m.from = m.to = { x: m.x, y: m.y }; m.dur = 1 }
  }
  leap(hit ? { x: m.x, y: m.y } : { x, y }, hit, near ? 'Whisker close.' : 'Missed.');
}

/* her leap: from the nearer bottom corner to exactly the target */
function leap(T, hit, missLabel) {
  const cw = clamp(A.w * .2, 150, 270), right = T.x > A.w / 2;
  const P0 = { x: right ? A.w + cw * .1 : -cw * .1, y: A.h + 40 }, dx = T.x - P0.x, dist = Math.hypot(dx, T.y - P0.y);
  const apex = Math.max(60, Math.abs(dx) * .35), P1 = { x: (P0.x + T.x) / 2, y: Math.min(P0.y, T.y) - apex };
  const dur = clamp(180 + .25 * dist, 220, 340), dir = dx >= 0 ? 1 : -1;
  const cat = mk('cat', `<img src="${A_}cats/gyra-leap.webp" alt="" width="1060" height="520">`); cat.style.width = cw + 'px';
  const ch = cw * 520 / 1060, trails = RM ? [] : [.22, .09].map(o => { const t = mk('trail cat', `<img src="${A_}cats/gyra-leap.webp" alt="">`); t.style.width = cw + 'px'; t.style.opacity = o; return t });
  const sh = mk('shadow'); sh.style.width = cw * .7 + 'px'; const past = [];
  const land = () => {
    cat.remove(); trails.forEach(t => t.remove()); sh.remove();
    const cr = mk('cat', `<img src="${A_}cats/gyra-crouch.webp" alt="" width="1022" height="376">`); const w2 = cw * .95, h2 = w2 * 376 / 1022; cr.style.width = w2 + 'px';
    const fx2 = dir > 0 ? T.x - w2 * .86 : T.x - w2 * .14; cr.style.transform = `translate(${fx2}px,${T.y - h2 * .82}px) scaleX(${dir})`;
    cr.animate(RM ? [{ opacity: 0 }, { opacity: 1 }] : [{ scale: '1.08 .8', transformOrigin: '50% 100%' }, { scale: '1 1', transformOrigin: '50% 100%' }], { duration: RM ? 120 : 260, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    setTimeout(() => cr.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => cr.remove(), hit ? 700 : 450);
    if (hit) { if (!RM) for (let i = 0; i < 12; i++) { const sp = mk('spark'), a = i / 12 * 6.283 + Math.random() * .4, d = 30 + Math.random() * 46; sp.style.transform = `translate(${T.x}px,${T.y}px)`;
        sp.animate([{ transform: `translate(${T.x}px,${T.y}px) scale(1)`, opacity: 1 }, { transform: `translate(${T.x + Math.cos(a) * d}px,${T.y + Math.sin(a) * d - 14}px) scale(.2)`, opacity: 0 }], { duration: 520 + Math.random() * 300, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => sp.remove() }
      const r = mk('ring'); r.style.width = r.style.height = G.m.L * 1.6 + 'px'; r.style.transform = `translate(${T.x - G.m.L * .8}px,${T.y - G.m.L * .8}px)`; r.animate([{ scale: .2, opacity: .9 }, { scale: 1.6, opacity: 0 }], { duration: 350, easing: 'ease-out' }).onfinish = () => r.remove();
      G.m.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: 120, fill: 'forwards' }); roundResult(true, ['Caught.', 'Got it.', 'Clean.', 'Lights out.'][Math.floor(Math.random() * 4)], T.x, T.y - G.m.L * .6) }
    else if (!G.ended) { G.ended = true; roundResult(false, missLabel, T.x, T.y - 30) }
  };
  if (RM) { cat.remove(); land(); return }
  const t0 = performance.now();
  (function step(now) {
    const k = clamp((now - t0) / dur, 0, 1), e = quad(k), u = 1 - e;
    const x = u * u * P0.x + 2 * u * e * P1.x + e * e * T.x, y = u * u * P0.y + 2 * u * e * P1.y + e * e * T.y;
    const tx = 2 * u * (P1.x - P0.x) + 2 * e * (T.x - P1.x), ty = 2 * u * (P1.y - P0.y) + 2 * e * (T.y - P1.y), tl = Math.hypot(tx, ty) || 1;
    let ang = dir > 0 ? Math.atan2(ty, tx) : Math.atan2(-ty, -tx); ang = clamp(ang * 57.3, -38, 38);
    const cx = x - tx / tl * cw * .4, cy = y - ty / tl * cw * .4;
    const tf = `translate(${cx - cw / 2}px,${cy - ch / 2}px) rotate(${ang}deg) scaleX(${dir})`; cat.style.transform = tf;
    past.unshift(tf); if (past.length > 7) past.pop(); trails.forEach((t, i) => t.style.transform = past[Math.min(past.length - 1, 3 + i * 3)]);
    const gy = lerp(P0.y, T.y, e) + ch * .3; sh.style.transform = `translate(${cx - cw * .35}px,${gy}px) scale(${clamp(1 - Math.abs(y - gy) / 400, .4, 1)})`; sh.style.opacity = .4 + .6 * e;
    if (k < 1) requestAnimationFrame(step); else land();
  })(t0);
}

/* the loop: game time only runs when not paused */
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(50, now - last); last = now;
  if (!G || paused) return;
  G.gt += dt; const m = G.m, el = G.gt - G.t0;
  // keyboard reticle
  if (kb) { const sp = (K.keys.has('Shift') ? .2 : .6) * A.h / 1000 * dt; if (K.keys.has('ArrowLeft')) K.x -= sp / A.w; if (K.keys.has('ArrowRight')) K.x += sp / A.w; if (K.keys.has('ArrowUp')) K.y -= sp / A.h; if (K.keys.has('ArrowDown')) K.y += sp / A.h; K.x = clamp(K.x, 0, 1); K.y = clamp(K.y, 0, 1); kret.style.transform = `translate(${K.x * A.w}px,${K.y * A.h}px)` }
  if (m && G.rs) for (const r of G.rs) { const k = clamp((G.gt - r.t0) / r.dur, 0, 1), x = lerp(r.from.x, r.to.x, sine(k)), y = lerp(r.from.y, r.to.y, sine(k));
    r.el.style.transform = `translate(${x - 30}px,${y - 34}px)`; r.el.style.opacity = k >= 1 ? '0' : '1';
    if (!RM) r.blades.forEach((b, i) => b.style.transform = `rotate(${Math.sin(G.gt / 45 + i * 1.7) * 14 * (1 - k * .3)}deg)`) }
  if (G.phase === 'rustle' && el >= G.rs[0].dur) { G.rs.forEach(r => r.el.remove()); G.rs = null; setPhase('popup') }
  else if (G.phase === 'popup' && el >= G.P.win) { if (m.pops <= 1) escape('Too slow.'); else setPhase('tele') }
  else if (G.phase === 'tele' && el >= G.P.tele) setPhase('dart');
  else if (G.phase === 'dart') { const k = clamp(el / m.dur, 0, 1); m.x = lerp(m.from.x, m.to.x, sine(k)); m.y = lerp(m.from.y, m.to.y, sine(k)); placeMouse(m);
    if (k >= 1) { m.pops--; if (RM) { m.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: 'forwards' }) } setPhase('popup') } }
  else if (G.phase === 'flee') { const k = clamp(el / m.dur, 0, 1); m.x = lerp(m.from.x, m.to.x, k * k); m.y = lerp(m.from.y, m.to.y, k); placeMouse(m); m.vis = false; if (k >= 1) m.el.style.opacity = '0' }
  else if (G.phase === 'gap' && el >= G.gapLen) { m.el.remove(); fx.querySelectorAll('.rustle').forEach(r => r.remove()); nextRound() }
  // remember where the mouse really was, for a fair verdict
  if (m) { ring.push({ t: now, x: m.x, y: m.y, vis: m.vis && (G.phase === 'popup' || G.phase === 'tele' || G.phase === 'dart') }); while (ring.length && ring[0].t < now - 150) ring.shift() }
}
requestAnimationFrame(tick);

function finish() {
  onRun(false);
  G.phase = 'done'; arena.classList.remove('live'); renderDots(); $('rnd').textContent = 'Night over';
  const s = G.score; $('res').textContent = `${s} in 10`; $('tier').textContent = TIERS.find(([k]) => s >= k)[1];
  $('bY').style.width = '0'; $('bC').style.width = '0'; $('bL').style.width = '0'; $('bYt').textContent = s + ' in 10'; $('cnote').textContent = '';
  const jar = $('jar'); jar.innerHTML = ''; for (let i = 0; i < s; i++) { const f = document.createElement('i'); f.style.left = 8 + (i * 37 % 52) + 'px'; f.style.bottom = 8 + Math.floor(i / 3) * 14 + (i % 2) * 5 + 'px'; f.style.animationDelay = `${i * 90}ms, ${500 + i * 90}ms`; jar.append(f) }
  $('jarT').textContent = s ? `${s} firefl${s === 1 ? 'y' : 'ies'} in the jar. They go free when you close the page.` : 'An empty jar. The fireflies are laughing.';
  $('endCard').hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => { $('bY').style.width = s * 10 + '%'; $('bC').style.width = '60%'; $('bL').style.width = '25%' }));
  say(`Night over. You landed ${s} in 10. She lands 6. A lion, 1 in 4.`); $('again').focus();
}

/* scrolled away mid-game: pause, and carry on when it is back */
let autoPaused = false;
new IntersectionObserver(es => { const v = es[0].isIntersecting;
  if (!v && G && G.phase !== 'done' && !paused) { paused = autoPaused = true }
  else if (v && autoPaused) { paused = autoPaused = false; last = performance.now() } }, { threshold: .35 }).observe(root);

/* input */
arena.addEventListener('pointerdown', e => { pointerType = e.pointerType === 'touch' ? 'touch' : 'mouse'; if (kb) { kb = false; arena.classList.remove('kb') } const r = arena.getBoundingClientRect(); pounce(e.clientX - r.left, e.clientY - r.top, e.timeStamp, pointerType) });
arena.addEventListener('keydown', e => {
  if (e.key === 'Escape' && G && G.phase !== 'done') { paused = !paused; $('paused').hidden = !paused; say(paused ? 'Paused.' : 'Carrying on.'); return }
  if (e.key.startsWith('Arrow') || e.key === 'Shift') { if (!kb) { kb = true; arena.classList.add('kb') } K.keys.add(e.key); e.preventDefault() }
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!kb) { kb = true; arena.classList.add('kb') } pounce(K.x * A.w, K.y * A.h, e.timeStamp, 'key') }
});
arena.addEventListener('keyup', e => K.keys.delete(e.key));
arena.addEventListener('blur', () => K.keys.clear());
$('start').addEventListener('click', () => { easy = $('easy').checked; startGame() });
$('again').addEventListener('click', () => { fx.querySelectorAll('.mouse,.rustle,.spark').forEach(n => n.remove()); startGame() });
$('copy').addEventListener('click', async () => { const t = `I landed ${G ? G.score : 0} in 10 on gyra.io. The black-footed cat lands 6. A lion, 1 in 4.`; try { await navigator.clipboard.writeText(t); $('cnote').textContent = 'Copied.' } catch (e) { $('cnote').textContent = `Copy is blocked here. Your score: ${G ? G.score : 0} in 10.` } });
renderDots();
window.__game = { get G() { return G }, get A() { return A } };
return { get running() { return !!(G && G.phase !== 'done') } };
}

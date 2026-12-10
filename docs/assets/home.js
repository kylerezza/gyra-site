/* gyra home: scroll is nightfall. No libraries. */
import { createField } from './field.js';
import { SIT } from './sil.js';
import { mountGame } from './game.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* reveals: one entrance, once */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' });
$$('.rv').forEach(el => io.observe(el));

/* the field */
const stage = $('.stage'), canvas = $('#field');
const ss = t => t * t * (3 - 2 * t), win = (p, a, b, fade) => ss(clamp((p - a) / fade)) * (1 - ss(clamp((p - b) / fade)));
const field = createField(canvas, { lookY: 3.2, onFirstFrame: () => stage.classList.add('live'),
  // camera tilt: look up for the stars and the moon, then back down into the grass to find her
  up: p => ss(clamp((p - .45) / .08)) * (1 - ss(clamp((p - .6) / .06)) * .85) });
if (field) {
  /* scroll -> time of day and weather, anchored to the page */
  let anchors = [];
  const measure = () => {
    const vh = innerHeight, top = el => el.getBoundingClientRect().top + scrollY, B = k => $(`.beat[data-beat=${k}]`);
    const game = $('#play'), end = document.documentElement.scrollHeight - vh;
    anchors = [[0, 0], [$('.hero').offsetHeight, .12], [top(B('wind')) - vh * .6, .17], [top(B('storm')) - vh * .4, .32], [top(B('clear')) - vh * .4, .47],
      [top(B('eyes')) - vh * .4, .62], [top(B('pounce')) - vh * .2, .8], [top(game) - vh * .3, .93], [top(game), 1], [end, 1]];
  };
  const progress = y => { for (let i = 0; i < anchors.length - 1; i++) { const [y0, p0] = anchors[i], [y1, p1] = anchors[i + 1]; if (y <= y1) return lerp(p0, p1, clamp((y - y0) / Math.max(1, y1 - y0))) } return 1 };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body);
  addEventListener('scroll', () => field.setProgress(progress(scrollY)), { passive: true }); field.jump(progress(scrollY));

  /* only draw while a window onto the field is on screen */
  const vis = new Set(); const wio = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)); field.setActive(vis.size > 0) }, { rootMargin: '10% 0px' });
  ['.hero', '.journey', '.game', '.foot'].forEach(s => wio.observe($(s)));

  /* her silhouette in front of the sun */
  const D = 9, Hc = 1.5;
  const sil = field.sprite(SIT({ w: 520, whisk: '#fbf1dc' }), [0, .3, 0], [Hc * 731 / 966, Hc]);

  /* her at night, in the grass: crouched, sitting, then the pounce. Lit by your torch; her eyes shine back. */
  const stalk = field.sprite('assets/cats/gyra-stalk.webp', [0, 0, 0], [.74, .64], { lit: true, clip: true, eyes: [.322, .618, .51, .618] });
  const sitc = field.sprite('assets/cats/gyra-sit.webp', [0, 0, 0], [.66, 1.05], { lit: true, clip: true, eyes: [.594, .198, .814, .198] });
  const leapc = field.sprite('assets/cats/gyra-leap.webp', [0, 0, 0], [1.2, .59], { lit: true, clip: true });
  [stalk, sitc, leapc].forEach(c => c.a = 0);
  const glows = [0, 1].map(() => { const g = document.createElement('i'); g.className = 'eyeshine'; g.setAttribute('aria-hidden', 'true'); stage.appendChild(g); return g });
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  let tx = innerWidth * .7, ty = innerHeight * .7, lx = tx, ly = ty, lastMove = -9, nextBolt = 3;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) { tx = e.clientX; ty = e.clientY; lastMove = field.state.t } }, { passive: true });
  addEventListener('pointerdown', e => { tx = e.clientX; ty = e.clientY; lastMove = field.state.t;
    const st = field.state; if (!RM && (st.rain > .25 || st.cloud > .55) && !e.target.closest('a,button,input,label,.app,.game')) field.strike(e.clientX / innerWidth * 2 - 1) }, { passive: true });

  field.onFrame((st, K, dt) => {
    const p = st.pc, portrait = innerWidth < innerHeight;
    // the sun cat
    const sd = field.sunDir, l = Math.hypot(sd[0], sd[2]) || 1;
    sil.pos = [sd[0] / l * D, .3, 6 + sd[2] / l * D]; sil.a = 1 - clamp((p - .1) / .05);
    // weather
    st.cloud = win(p, .17, .47, .09) * .92; st.rain = win(p, .33, .45, .04); st.wind = 1 + st.cloud * 1.4 + st.rain * .6;
    st.meteor = win(p, .5, .61, .03); st.amb = [.2, .19, .33];
    if (!RM && st.rain > .6 && st.t > nextBolt) { field.strike(Math.random() * 1.4 - .7); nextBolt = st.t + 2.6 + Math.random() * 3 }
    // torch
    const tw = win(p, .62, .9, .025);
    if (!fine && st.t - lastMove > 2.5) { tx = innerWidth * (.62 + Math.sin(st.t * .5) * .22); ty = innerHeight * (.68 + Math.sin(st.t * .8) * .1) }
    lx += (tx - lx) * (RM ? 1 : .18); ly += (ty - ly) * (RM ? 1 : .18);
    st.torch = [lx, ly, (portrait ? 120 : 160), tw];
    // her staging
    const eyeZ = 6 - p * 9, qe = clamp((p - .62) / .18), qp = clamp((p - .8) / .13);
    const x = portrait ? .25 : 1.05, z = eyeZ - lerp(4.6, 3.7, qe);
    stalk.a = p > .6 && qe < .62 ? 1 : 0; sitc.a = qe >= .62 && qp <= 0 ? 1 : 0; leapc.a = qp > 0 && qp < .97 ? 1 : 0;
    stalk.pos = [x, lerp(-.2, 0, ss(clamp((qe - .25) / .3))), z];
    sitc.pos = [x, lerp(-.35, 0, ss(clamp((qe - .62) / .16))), z];
    const arc = Math.sin(Math.PI * qp);
    leapc.pos = [x + qp * (portrait ? 1.6 : 2.8), .05 + arc * .8, z - qp * .6]; leapc.rot = lerp(.38, -.42, qp);
    // eyeshine: always a little, more when the light finds her
    const C = st.cam, show = stalk.a ? stalk : sitc.a ? sitc : null;
    glows.forEach((g, i) => {
      if (!show || !C || RM && false) { g.style.opacity = 0; return }
      const u = show.eyes[i * 2], v = show.eyes[i * 2 + 1], [w, h] = show.size;
      const wx = show.pos[0] + C.R[0] * (u - .5) * w, wy = show.pos[1] + (1 - v) * h, wz = show.pos[2] + C.R[2] * (u - .5) * w;
      const sp = field.project(wx, wy, wz); const near = clamp(1 - Math.hypot(sp.x - lx, sp.y - ly) / 220) * tw;
      const k = (wy > .02 && !sp.behind ? 1 : 0) * clamp((p - .6) / .03) * (.55 + .45 * near);
      show.eyeK = k; const d = Math.hypot(wx - C.eye[0], wz - C.eye[2]), sz = clamp(4 / d, .5, 1.6);
      g.style.opacity = k.toFixed(2); g.style.transform = `translate(${sp.x.toFixed(1)}px,${sp.y.toFixed(1)}px) scale(${(sz * (.8 + near * .7)).toFixed(2)})`;
    });
    birds(st);
  });

  /* a small flock crossing the sunset; it scatters if you come close */
  const flock = document.createElement('div'); flock.className = 'flock'; flock.setAttribute('aria-hidden', 'true'); stage.appendChild(flock);
  const B = Array.from({ length: 7 }, (_, i) => { const el = document.createElement('i'); el.innerHTML = '<svg viewBox="0 0 40 16"><path class="w" d="M20 10C15 3 7 2 1 6C7 5 14 7 20 12C26 7 33 5 39 6C33 2 25 3 20 10Z"/></svg>'; flock.appendChild(el); return { el, dx: (i % 4) * 34 + (i > 3 ? 16 : 0), dy: (i % 3) * 18 + (i > 3 ? 26 : 0), vy: 0, s: .7 + (i % 3) * .18, ph: i * .7 } });
  let fx = -300, fy = 0, scatter = 0, nextPass = 2, mx2 = -999, my2 = -999;
  addEventListener('pointermove', e => { mx2 = e.clientX; my2 = e.clientY }, { passive: true });
  function birds(st) {
    const sun = st.sunScreen, dusk = st.pc < .2 && !RM;
    flock.style.opacity = dusk ? 1 : 0; if (!dusk || !sun) return;
    if (st.t > nextPass && fx < -250) { fx = -220; fy = sun.y - innerHeight * (.18 + Math.random() * .12); scatter = 0; B.forEach(b => b.vy = 0) }
    if (fx > -250) {
      fx += (1.1 + scatter * 3) * (innerWidth / 900);
      const cx = fx + 60, cy = fy + 20; if (Math.hypot(mx2 - cx, my2 - cy) < 140) scatter = Math.min(1, scatter + .08);
      B.forEach(b => { b.vy -= scatter * .35; const x = fx + b.dx, y = fy + b.dy + Math.sin(st.t * 1.6 + b.ph) * 4 + b.vy * 6;
        b.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${b.s})`; b.el.style.setProperty('--flap', (scatter > .2 ? .18 : .42) + 's') });
      if (fx > innerWidth + 60) { fx = -300; nextPass = st.t + 9 + Math.random() * 8 }
    }
  }
} else {
  document.documentElement.classList.add('no-gl');
}

/* captions hand over: each one fades as its scene ends, so two never talk at once */
{ const caps = $$('.beat').map(b => [b, b.querySelector('.cap')]), pill = $('.vpill'), jr = $('.journey');
  const upd = () => { const vh = innerHeight;
    for (const [b, c] of caps) { const rb = b.getBoundingClientRect(), rc = c.getBoundingClientRect(); c.style.opacity = clamp((rb.bottom - rc.bottom) / (vh * .1)).toFixed(3) }
    const r = jr.getBoundingClientRect(); pill.classList.toggle('on', r.top < vh * .5 && r.bottom > vh * .6) };
  addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd() }

/* the game lives at the bottom of the page: scroll up and you are home */
mountGame($('#play'), { assets: 'assets/', heading: 'h2', onRun: r => { if (field) field.state.pOn = !r } });

/* Meet gyra: guess, then reveal */
{
  const meet = $('#meet');
  if (meet) {
    meet.classList.remove('revealed');
    const verdict = $('#verdict'), names = { tiger: 'tiger', lion: 'lion', leopard: 'leopard', cheetah: 'cheetah' };
    $$('#lineup button').forEach(b => b.addEventListener('click', () => {
      const pick = b.closest('li').dataset.cat;
      $$('#lineup li').forEach(li => li.classList.toggle('picked', li.dataset.cat === pick));
      meet.classList.add('revealed');
      verdict.textContent = pick === 'gyra' ? 'You got it. She ties the cheetah for the best record, at a thirtieth of the weight.'
        : pick === 'cheetah' ? 'Half right. The cheetah ties the smallest cat here, at about thirty times her weight.'
        : `Not the ${names[pick]}. The smallest cat here ties the cheetah for the best record.`;
    }));
  }
}

/* the Outnerd mock answers back */
{
  const box = $('#hAns'), note = $('#hNote');
  if (box) box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const ok = b.hasAttribute('data-ok');
    [...box.children].forEach(x => x.classList.remove('ok', 'no')); b.classList.add(ok ? 'ok' : 'no'); $('#hYou').textContent = ok ? '3' : '2';
    note.textContent = ok ? "That's one question. Six more in the app." : 'Not quite. Try again.' });
}

/* the little duel on the Outnerd card */
{ const secs = $('#secs'), arc = $('#arc'); let s = 70; if (secs) setInterval(() => { s = s <= 0 ? 70 : s - 1; secs.textContent = s; arc.style.strokeDashoffset = 213.6 * (1 - s / 70) }, RM ? 4000 : 1000) }

/* copy address */
$('#copyMail').addEventListener('click', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText('hello@gyra.io'); b.textContent = 'Copied' } catch (err) { b.textContent = 'hello@gyra.io' } setTimeout(() => b.textContent = 'Copy address', 1800) });

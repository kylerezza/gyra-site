/* gyra home: scroll is nightfall. No libraries. */
import { createField } from './field.js';
import { SIT } from './sil.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* reveals: one entrance, once */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' });
$$('.rv').forEach(el => io.observe(el));

/* the field */
const stage = $('.stage'), canvas = $('#field');
const field = createField(canvas, { lookY: 3.2, onFirstFrame: () => stage.classList.add('live') });
if (field) {
  const n = $('#cBlades'); if (n) n.textContent = field.max.toLocaleString('en-US');

  /* scroll -> time of day, anchored to the page's windows */
  let anchors = [];
  const measure = () => {
    const vh = innerHeight, top = el => el.getBoundingClientRect().top + scrollY;
    const hero = $('.hero'), night = $('.nightfall'), end = document.documentElement.scrollHeight - vh;
    anchors = [[0, 0], [hero.offsetHeight, .16], [top(night) - vh * .2, .6], [top(night) + night.offsetHeight - vh, .86], [end, 1]];
  };
  const progress = y => { for (let i = 0; i < anchors.length - 1; i++) { const [y0, p0] = anchors[i], [y1, p1] = anchors[i + 1]; if (y <= y1) return lerp(p0, p1, clamp((y - y0) / Math.max(1, y1 - y0))) } return 1 };
  measure(); addEventListener('resize', measure); new ResizeObserver(measure).observe(document.body);
  addEventListener('scroll', () => field.setProgress(progress(scrollY)), { passive: true }); field.jump(progress(scrollY));

  /* only draw while a window onto the field is on screen */
  const vis = new Set(); const wio = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)); field.setActive(vis.size > 0) }, { rootMargin: '10% 0px' });
  ['.hero', '.nightfall', '.foot'].forEach(s => wio.observe($(s)));

  /* her: a small silhouette sitting in front of the sun, in the world, so the grass hides her feet */
  const D = 9, Hc = 1.5;
  const cat = field.sprite(SIT({ w: 520, whisk: '#fbf1dc' }), [0, .3, 0], [Hc * 731 / 966, Hc]);
  field.onFrame(st => {
    const s = field.sunDir, l = Math.hypot(s[0], s[2]) || 1;           // keep her in front of the sun, even after a rotate
    cat.pos = [s[0] / l * D, .3, 6 + s[2] / l * D];
    cat.a = 1 - clamp((st.pc - .1) / .05);                              // she drops into the grass as the sun goes
  });
} else {
  document.documentElement.classList.add('no-gl');
}

/* the portrait at night: your pointer is a torch; her eyes catch the light (eyeshine) even in the dark */
{
  const fig = $('#torch'), fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  if (fig) {
    let x = 30, y = 70, r = 0, tx = 30, ty = 70, tr = 0, inside = false, dragging = false, t0 = performance.now(), visible = false;
    const eyesAt = [[54.1, 31.8], [70.1, 31.8]];
    const set = (e) => { const b = fig.getBoundingClientRect(); tx = (e.clientX - b.left) / b.width * 100; ty = (e.clientY - b.top) / b.height * 100 };
    fig.addEventListener('pointerenter', e => { inside = true; set(e) });
    fig.addEventListener('pointermove', e => { set(e); if (e.pointerType !== 'mouse') dragging = true });
    fig.addEventListener('pointerdown', e => { set(e); dragging = true; inside = true });
    fig.addEventListener('pointerleave', () => { inside = false; dragging = false });
    new IntersectionObserver(es => visible = es[0].isIntersecting).observe(fig);
    if (RM) { fig.style.setProperty('--r', '900px') } else (function tick(now) {
      requestAnimationFrame(tick); if (!visible) return;
      const t = (now - t0) / 1000;
      if (!inside && !dragging) { tx = 50 + Math.sin(t * .45) * 30; ty = 48 + Math.sin(t * .7) * 16; tr = 70 } else tr = fine ? 120 : 150;
      x += (tx - x) * .12; y += (ty - y) * .12; r += (tr - r) * .08;
      fig.style.setProperty('--x', x.toFixed(2) + '%'); fig.style.setProperty('--y', y.toFixed(2) + '%'); fig.style.setProperty('--r', r.toFixed(1) + 'px');
      const near = Math.max(...eyesAt.map(([ex, ey]) => Math.max(0, 1 - Math.hypot(ex - x, ey - y) / 22)));
      fig.style.setProperty('--glow', (.7 + near * .6).toFixed(2));
    })(t0);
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

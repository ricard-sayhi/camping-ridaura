// Mobile-home page: gallery filter with smooth reflow, lightbox, and the live 3D interior.
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tr = (k, v) => (window.ridaura ? window.ridaura.t(k, v) : k);

// ---------- gallery filter: items glide to their new places (FLIP) ----------
const items = [...document.querySelectorAll('.gal__item')];
document.querySelector('.gal__chips').addEventListener('click', e => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  b.parentElement.querySelectorAll('[data-f]').forEach(c => c.setAttribute('aria-pressed', c === b));
  const f = b.dataset.f, before = new Map(items.map(i => [i, i.getBoundingClientRect()]));
  items.forEach(i => { i.hidden = f !== 'all' && i.dataset.g !== f; });
  if (REDUCE) return;
  for (const i of items) {
    if (i.hidden) continue;
    const a = before.get(i), z = i.getBoundingClientRect();
    const was = a.width > 0;
    i.animate(was ? [{ transform: `translate(${a.left - z.left}px, ${a.top - z.top}px) scale(${a.width / z.width}, ${a.height / z.height})` }, { transform: 'none' }]
      : [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
});

// ---------- lightbox: the photo grows out of its thumbnail ----------
const lb = document.querySelector('.lb'), lbImg = lb.querySelector('.lb__img'), lbCount = lb.querySelector('.lb__count');
let cur = 0, from = null;
const visible = () => items.filter(i => !i.hidden);
function show(i, dir = 0) {
  const v = visible(); cur = (i + v.length) % v.length;
  const img = v[cur].querySelector('img');
  lbImg.src = img.src; lbImg.alt = img.alt;
  lbCount.textContent = tr('lb_of', { i: cur + 1, n: v.length });
  if (dir && !REDUCE) lbImg.animate([{ opacity: 0, transform: `translateX(${dir * 40}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
items.forEach(it => it.querySelector('button').addEventListener('click', async () => {
  from = it.querySelector('img');
  show(visible().indexOf(it)); lb.showModal();
  if (REDUCE) return;
  await lbImg.decode().catch(() => {});
  const a = from.getBoundingClientRect(), z = lbImg.getBoundingClientRect();
  lbImg.animate([{ transform: `translate(${a.left + a.width / 2 - (z.left + z.width / 2)}px, ${a.top + a.height / 2 - (z.top + z.height / 2)}px) scale(${a.width / z.width})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' });
}));
lb.querySelector('.lb__prev').onclick = () => show(cur - 1, -1);
lb.querySelector('.lb__next').onclick = () => show(cur + 1, 1);
lb.querySelector('.lb__close').onclick = () => lb.close();
lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(cur - 1, -1); if (e.key === 'ArrowRight') show(cur + 1, 1); });
let sx = null;
lb.addEventListener('pointerdown', e => { sx = e.clientX; });
lb.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 50) show(cur + (e.clientX < sx ? 1 : -1), e.clientX < sx ? 1 : -1); sx = null; });
lb.addEventListener('close', () => from?.closest('button').focus({ preventScroll: true }));

// ---------- 3D interior, loaded when the section comes near ----------
const stage = document.getElementById('iv');
let iv = null;
new IntersectionObserver(async ([e], o) => {
  if (!e.isIntersecting) return; o.disconnect();
  try {
    const { mountInterior } = await import('./interior.js');
    iv = mountInterior(stage.querySelector('.iv-stage__view'), { labels: true, start: 'outside' });
    stage.classList.add('is-live');
  } catch { stage.classList.add('no-webgl'); }
}, { rootMargin: '300px' }).observe(stage);
stage.querySelector('.iv-rooms').addEventListener('click', e => {
  const b = e.target.closest('[data-room]'); if (!b || !iv) return;
  stage.querySelectorAll('[data-room]').forEach(c => c.setAttribute('aria-pressed', c === b));
  iv.flyTo(b.dataset.room || null);
});
stage.querySelectorAll('[data-room]').forEach((c, i) => c.setAttribute('aria-pressed', i === 0));
// the original render swaps over the live model and back
const ref = stage.querySelector('.iv-ref__btn');
ref.addEventListener('click', () => { const on = stage.classList.toggle('show-ref'); ref.setAttribute('aria-pressed', on); });

// ---------- hero slideshow: the 3:2 photos, one every 5 s; pauses on hover, focus, hidden tab or by button ----------
const sl = document.querySelector('.mh-slides');
if (sl) {
  const slides = [...sl.querySelectorAll('.mh-slide')], dots = sl.querySelector('.mh-slides__dots'), pauseBtn = sl.querySelector('.mh-slides__pause');
  let cur = 0, timer = 0, held = false, hover = false;
  dots.innerHTML = slides.map((_, i) => `<button type="button" class="mh-dot" data-i="${i}"></button>`).join('');
  const dotEls = [...dots.children];
  sl.classList.add('is-live');
  const label = () => {
    dotEls.forEach((d, i) => { d.setAttribute('aria-label', tr('mh_slide_n', { n: i + 1, t: slides.length })); d.setAttribute('aria-current', i === cur); });
    pauseBtn.setAttribute('aria-label', tr('mh_pause'));
  };
  function go(i, dir = 1) {
    const prev = cur; cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('is-on', k === cur);
      s.classList.toggle('is-out', k === prev && k !== cur);
      s.style.setProperty('--dir', dir);
      s.setAttribute('aria-hidden', k !== cur);
    });
    label();
  }
  const tick = () => { clearTimeout(timer); if (!held && !hover && !document.hidden) timer = setTimeout(() => { go(cur + 1); tick(); }, 5000); };
  dots.addEventListener('click', e => { const d = e.target.closest('.mh-dot'); if (d) { go(+d.dataset.i, +d.dataset.i > cur ? 1 : -1); tick(); } });
  pauseBtn.addEventListener('click', () => { held = !held; pauseBtn.setAttribute('aria-pressed', held); tick(); });
  sl.addEventListener('pointerenter', () => { hover = true; tick(); });
  sl.addEventListener('pointerleave', () => { hover = false; tick(); });
  sl.addEventListener('focusin', () => { hover = true; tick(); });
  sl.addEventListener('focusout', () => { hover = false; tick(); });
  document.addEventListener('visibilitychange', tick);
  document.addEventListener('ridaura:lang', label);
  // swipe on touch screens
  let x0 = null;
  sl.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') x0 = e.clientX; });
  sl.addEventListener('pointerup', e => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) { go(cur + (e.clientX < x0 ? 1 : -1), e.clientX < x0 ? 1 : -1); tick(); } x0 = null; });
  go(0); tick();
}

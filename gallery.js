// Serveis: autoplaying photo strips and the shared full-screen gallery across all sections.
// Without JS the strips are plain scroll-snap rows; everything here is an enhancement.
import { t } from './app.js';
import { icon } from './icons.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const canHover = matchMedia('(hover: hover)');
const DWELL = 3000;   // time a photo stays before the strip moves on
const HOLD = 8000;    // quiet time after the visitor touches a strip
const TWEEN = 800;    // one-photo slide
const REWIND = 1100;  // last photo back to the first
const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); // ease-in-out (cubic)
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const ms = name => parseFloat(css(name)) || 0;

const strips = [];   // one controller per [data-strip]
const photos = [];   // every strip photo in page order: { img, btn, area, strip, i }
let gvOpen = false;

// ---------- strips ----------
document.querySelectorAll('[data-strip]').forEach((root, n) => {
  const track = root.querySelector('.strip__track');
  const count = root.querySelector('.strip__count');
  const [prev, next] = root.querySelectorAll('.strip__btn');
  const items = [...track.children];
  if (!items.length) return;
  const area = root.closest('.area');

  // each photo becomes a real button that opens the gallery; only the current one is in the tab order
  const btns = items.map((li, i) => {
    const img = li.querySelector('img');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'strip__open'; b.tabIndex = -1;
    b.setAttribute('aria-haspopup', 'dialog');
    li.replaceChild(b, img); b.append(img);
    const p = { img, btn: b, area, strip: null, i, at: photos.length };
    photos.push(p);
    b.addEventListener('click', () => openGallery(p.at, b));
    return p;
  });
  track.removeAttribute('tabindex'); // the photo buttons carry focus now

  const s = { root, track, items, btns, index: 0, raf: 0, pressing: false, visible: false, due: 0, offset: n * 650 };
  btns.forEach(p => { p.strip = s; });
  strips.push(s);

  const pos = i => items[i].offsetLeft - items[0].offsetLeft;
  s.at = () => {
    const w = items[0].offsetWidth + parseFloat(getComputedStyle(track).columnGap || 0);
    return Math.min(items.length - 1, Math.max(0, Math.round(track.scrollLeft / w)));
  };
  const sync = () => {
    const i = s.raf ? s.index : s.at();
    if (!s.raf) s.index = i;
    count.textContent = `${i + 1} / ${items.length}`;
    prev.disabled = i === 0;
    next.disabled = i === items.length - 1;
    btns.forEach((p, k) => { p.btn.tabIndex = k === i ? 0 : -1; });
  };
  s.sync = sync;

  const stop = () => {
    if (!s.raf) return;
    cancelAnimationFrame(s.raf); s.raf = 0;
    track.style.scrollSnapType = '';
  };
  // eased scrollLeft tween; scroll-snap is off while it runs so the browser does not fight it
  s.go = (i, { focus = false } = {}) => {
    i = Math.min(items.length - 1, Math.max(0, i));
    const from = track.scrollLeft, to = pos(i);
    stop();
    s.index = i;
    if (reduce.matches || Math.abs(to - from) < 1) {
      track.scrollLeft = to; sync();
    } else {
      const dur = Math.abs(to - from) > items[0].offsetWidth * 1.5 ? REWIND : TWEEN;
      const t0 = performance.now();
      track.style.scrollSnapType = 'none';
      const step = now => {
        const k = Math.min(1, (now - t0) / dur);
        track.scrollLeft = from + (to - from) * ease(k);
        if (k < 1) { s.raf = requestAnimationFrame(step); return; }
        s.raf = 0; track.style.scrollSnapType = ''; sync();
      };
      s.raf = requestAnimationFrame(step);
      sync();
    }
    if (focus) btns[i].btn.focus({ preventScroll: true });
  };

  // the visitor is in charge: anything they do holds autoplay for HOLD ms
  const touched = () => { s.due = Math.max(s.due, performance.now() + HOLD); };
  const grab = () => { stop(); s.pressing = true; touched(); };
  const release = () => { if (s.pressing) { s.pressing = false; touched(); } };
  track.addEventListener('pointerdown', grab);
  track.addEventListener('touchstart', grab, { passive: true });
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  addEventListener('touchend', release); addEventListener('touchcancel', release);
  track.addEventListener('wheel', () => { stop(); touched(); }, { passive: true });

  [prev, next].forEach(b => b.addEventListener('click', () => {
    touched();
    s.go(s.index + Number(b.dataset.dir));
  }));
  root.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (!track.contains(e.target)) return;
    e.preventDefault(); touched();
    s.go(s.index + (e.key === 'ArrowRight' ? 1 : -1), { focus: true });
  });
  track.addEventListener('scroll', () => { if (!s.raf) requestAnimationFrame(sync); }, { passive: true });
  addEventListener('resize', () => { stop(); track.scrollLeft = pos(s.index); sync(); });
  sync();
});

// ---------- autoplay ----------
// One quiet clock for every strip; each strip keeps its own due time, offset so they never move together.
function playable(s) {
  return !reduce.matches && !document.hidden && !gvOpen && s.visible && !s.pressing
    && !(canHover.matches && s.root.matches(':hover'))
    && !s.root.querySelector(':focus-visible');
}
if (strips.length) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    const s = strips.find(x => x.root === e.target);
    if (s) s.visible = e.isIntersecting;
  }), { threshold: 0.35 });
  const start = performance.now();
  strips.forEach(s => { s.due = start + DWELL + s.offset; io.observe(s.root); });
  setInterval(() => {
    const now = performance.now();
    for (const s of strips) {
      if (!playable(s)) { s.due = Math.max(s.due, now + DWELL + s.offset % 1300); continue; }
      if (s.raf || now < s.due) continue;
      s.go(s.index === s.items.length - 1 ? 0 : s.index + 1);
      s.due = now + DWELL + TWEEN;
    }
  }, 200);
}

// ---------- gallery ----------
let gv, cur = 0, opener = null, swapTok = 0;
const E = {};

function buildGallery() {
  gv = document.createElement('dialog');
  gv.className = 'gv';
  gv.innerHTML = `
    <div class="gv__head">
      <p class="gv__meta" aria-live="polite" aria-atomic="true"><span class="gv__sec"></span><span class="gv__pos" aria-hidden="true"></span><span class="visually-hidden gv__sr"></span></p>
      <button type="button" class="gv__btn gv__close">${icon('close')}</button>
    </div>
    <div class="gv__stage">
      <img class="gv__img" alt="" decoding="async">
      <button type="button" class="gv__btn gv__nav gv__prev">${icon('chevron_left')}</button>
      <button type="button" class="gv__btn gv__nav gv__next">${icon('chevron_right')}</button>
    </div>
    <p class="gv__cap"></p>`;
  document.body.append(gv);
  for (const k of ['sec', 'pos', 'sr', 'close', 'stage', 'img', 'prev', 'next', 'cap']) E[k] = gv.querySelector(`.gv__${k}`);
  labels();

  E.prev.addEventListener('click', () => show(cur - 1, -1));
  E.next.addEventListener('click', () => show(cur + 1, 1));
  E.close.addEventListener('click', closeGallery);
  gv.addEventListener('cancel', e => { e.preventDefault(); closeGallery(); });
  gv.addEventListener('close', afterClose);
  gv.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1, 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1, -1); }
  });
  // a click that lands on the dialog box itself, outside the panel content, is the backdrop
  gv.addEventListener('click', e => {
    if (e.target !== gv) return;
    const r = gv.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeGallery();
  });
  // swipe on the photo
  let x0 = null, y0 = 0;
  E.stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { x0 = e.clientX; y0 = e.clientY; } });
  E.stage.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
  E.stage.addEventListener('pointercancel', () => { x0 = null; });
}

function labels() {
  if (!gv) return;
  gv.setAttribute('aria-label', t('sv_gal_label'));
  E.close.setAttribute('aria-label', t('sv_gal_close'));
  E.prev.setAttribute('aria-label', t('sv_gal_prev'));
  E.next.setAttribute('aria-label', t('sv_gal_next'));
  if (gv.open) paintMeta();
}
function stripLabels() {
  for (const p of photos) p.btn.setAttribute('aria-label', `${t('sv_gal_open')}: ${p.img.alt}`);
}

const sectionName = p => (p.area?.querySelector('h2')?.textContent || '').trim();
function paintMeta() {
  const p = photos[cur];
  E.sec.textContent = sectionName(p);
  E.pos.textContent = `${cur + 1} / ${photos.length}`;
  E.sr.textContent = `, ${t('sv_gal_pos', { n: cur + 1, t: photos.length })}`;
  E.cap.textContent = p.img.alt;
}
const wrap = i => (i + photos.length) % photos.length;
const preload = i => { const im = new Image(); im.decoding = 'async'; im.src = photos[wrap(i)].img.currentSrc || photos[wrap(i)].img.src; };

async function show(i, dir = 0) {
  i = wrap(i);
  const tok = ++swapTok, p = photos[i], src = p.img.currentSrc || p.img.src;
  cur = i;
  paintMeta();
  preload(i + 1); preload(i - 1);
  const img = E.img;
  img.getAnimations().forEach(a => a.cancel());
  if (!dir || reduce.matches) {
    img.src = src; img.alt = p.img.alt;
    if (dir) img.animate({ opacity: [0.4, 1] }, { duration: 150, easing: 'linear' });
    return;
  }
  const shift = 28 * dir;
  const out = img.animate({ opacity: [1, 0], transform: ['translateX(0)', `translateX(${-shift}px)`] },
    { duration: ms('--dur-micro'), easing: css('--ease-in'), fill: 'forwards' });
  const next = new Image(); next.src = src;
  await Promise.all([out.finished.catch(() => {}), next.decode().catch(() => {})]);
  if (tok !== swapTok) return;
  img.src = src; img.alt = p.img.alt;
  out.cancel();
  img.animate({ opacity: [0, 1], transform: [`translateX(${shift}px)`, 'translateX(0)'] },
    { duration: ms('--dur-short'), easing: css('--ease-out') });
}

function openGallery(i, from) {
  if (!gv) buildGallery();
  if (gv.open) return;
  opener = from;
  gvOpen = true;
  gv.classList.remove('is-closing');
  show(i);
  gv.showModal();
  E.next.focus();
  if (!reduce.matches) {
    gv.animate({ opacity: [0, 1], transform: ['scale(.96)', 'scale(1)'] }, { duration: ms('--dur-long'), easing: css('--ease-out') });
  } else {
    gv.animate({ opacity: [0, 1] }, { duration: 150, easing: 'linear' });
  }
}

let closing = false;
function closeGallery() {
  if (!gv?.open || closing) return;
  closing = true;
  gv.classList.add('is-closing');
  const dur = reduce.matches ? 150 : Math.round(ms('--dur-long') * 0.65);
  const kf = reduce.matches ? { opacity: [1, 0] } : { opacity: [1, 0], transform: ['scale(1)', 'scale(.96)'] };
  const a = gv.animate(kf, { duration: dur, easing: reduce.matches ? 'linear' : css('--ease-in'), fill: 'forwards' });
  a.finished.catch(() => {}).then(() => { gv.close(); a.cancel(); });
}
function afterClose() {
  closing = false;
  gv.classList.remove('is-closing');
  gvOpen = false;
  // land the strip on the photo the visitor last looked at, then give focus back to it
  // (only when it is the strip the gallery was opened from; otherwise focus goes back to the opener)
  const p = photos[cur], s = p.strip;
  const same = opener && s.root.contains(opener);
  if (same) { s.go(p.i); s.due = performance.now() + HOLD; }
  const back = same ? p.btn : opener;
  back?.focus({ preventScroll: true });
  opener = null;
}

stripLabels();
document.addEventListener('ridaura:lang', () => { labels(); stripLabels(); });

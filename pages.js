// Serveis and Entorn pages: scroll reveals, gentle photo parallax, partner article feeds.
import './i18n-pages.js';
import { t } from './app.js';
import { icon, paintIcons } from './icons.js';
import { FEED } from './entorn-feed.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const tr = (k, v) => t(k, v);

// Reveal on scroll: content is visible without JS; html.js + .rv-wait hides it only until it enters.
const io = 'IntersectionObserver' in window && !reduce.matches ? new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
}, { rootMargin: '0px 0px -12% 0px', threshold: 0.05 }) : null;
function watch(root = document) {
  if (!io) return;
  root.querySelectorAll('[data-reveal]:not(.is-in), .strip:not(.is-in), .post:not(.is-in), .place__photo:not(.is-in), .area .strip:not(.is-in)').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight * 0.9) { el.classList.add('is-in'); return; }
    el.classList.add('rv-wait'); io.observe(el);
  });
}

// Parallax: images drift a few percent inside their frame while the frame crosses the viewport.
const par = [...document.querySelectorAll('[data-parallax]')];
let ticking = false;
function drift() {
  ticking = false;
  for (const img of par) {
    const r = img.parentElement.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) continue;
    const p = (r.top + r.height / 2 - innerHeight / 2) / (innerHeight / 2 + r.height / 2); // -1..1
    img.style.transform = `translate3d(0, ${(p * -4).toFixed(2)}%, 0) scale(1.1)`;
  }
}
if (par.length && !reduce.matches) {
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }, { passive: true });
  addEventListener('resize', drift); drift();
}

// Photo strips live in gallery.js (serveis only).

// Partner feeds: three latest items from each official site, as cards that open the original article.
function renderFeeds() {
  const lang = document.documentElement.lang || 'ca';
  const fmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' });
  document.querySelectorAll('[data-feed]').forEach(box => {
    const f = FEED[box.dataset.feed];
    if (!f || !f.items.length) { box.hidden = true; return; }
    const head = tr(f.kind === 'agenda' ? 'en_agenda' : 'en_latest', { src: f.src });
    box.innerHTML = `<h3 class="feed__h">${icon(f.kind === 'agenda' ? 'event' : 'newspaper')}${head}</h3>
      <ul class="feed__list">${f.items.map(it => {
        const host = new URL(it.u).hostname.replace(/^www\./, '');
        // no date published: leave the date out rather than say so
        const when = it.d ? `<time datetime="${it.d}">${fmt.format(new Date(it.d + 'T12:00:00'))}</time>` : '';
        // the article's own language; a small tag when it is not the language the page is read in
        const al = 'lang' in it ? it.lang : f.lang;
        const tag = al && al !== lang ? `<span class="post__lang">${tr('feed_in_' + al)}</span>` : '';
        return `<li class="post${al && al !== lang ? ' post--other-lang' : ''}"><a href="${it.u}" target="_blank" rel="noopener">
          <span class="post__who"><span class="post__av" aria-hidden="true">${host[0].toUpperCase()}</span><span class="post__src">${host}</span>${tag}${when}</span>
          <span class="post__t"${al ? ` lang="${al}"` : ''}>${it.t}</span>
          <span class="post__go">${tr('en_read', { src: host })}${icon('open_in_new')}<span class="visually-hidden">, ${tr('ext_new')}</span></span>
        </a></li>`;
      }).join('')}</ul>`;
  });
  watch();
}
renderFeeds();
document.addEventListener('ridaura:lang', () => { renderFeeds(); paintIcons(); });
paintIcons(); watch();

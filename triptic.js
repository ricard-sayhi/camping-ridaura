// Tríptic prototype: renders the Entorn content onto the six faces of a tri-fold leaflet; drag to turn, slider to fold.
import './i18n-pages.js';
import { t } from './app.js';
import { icon } from './icons.js';
import { FEED } from './entorn-feed.js';

const tri = document.querySelector('.tri'), stage = document.querySelector('.tp__stage');
const range = document.querySelector('.tp__range input');
const btns = [...document.querySelectorAll('.tp__btn')];
const face = n => document.querySelector(`[data-face="${n}"]`);
const link = (u, s) => `<a href="${u}" target="_blank" rel="noopener">${s}${icon('open_in_new')}</a>`;
const mini = (k, img, f) => `<div class="place-mini"><img src="img/entorn/${img}" alt="" loading="lazy"><h3>${t(k + '_h')}</h3><p>${t(k + '_p')}</p>${link(FEED[f].url, FEED[f].src)}</div>`;

function render() {
  const lang = document.documentElement.lang || 'ca';
  const fmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short' });
  face('cover').classList.add('face--cover');
  face('cover').innerHTML = `<div class="cover__img"><img src="img/entorn/costa-brava-entorn.jpg" alt=""></div>
    <div class="cover__txt"><img class="logo" src="img/logo.png" alt="Camping Ridaura"><h2>${t('en_h')}</h2><p class="face__k">${t('en_title')} · Llagostera, Costa Brava</p></div>`;
  face('in-l').innerHTML = mini('en_cb', 'costa-brava-entorn.jpg', 'costabrava') + mini('en_gi', 'girona-entorn-min.jpg', 'girona');
  face('in-c').innerHTML = mini('en_px', 'pirinexus.jpg', 'pirinexus') + mini('en_ga', '200721-SHOTS-GIRONA_-814-min-min.jpg', 'gastro');
  const cb = FEED.costabrava;
  face('in-r').innerHTML = mini('en_bc', 'barcelona.jpg', 'bcn') +
    `<div class="place-mini"><h3>${t('en_latest', { src: cb.src })}</h3><ul class="news">${cb.items.map(i => `<li><a href="${i.u}" target="_blank" rel="noopener" lang="ca">${i.t}</a><small>${fmt.format(new Date(i.d + 'T12:00:00'))}</small></li>`).join('')}</ul></div>`;
  face('flap').innerHTML = mini('en_fe', 'caproig-min.jpeg', 'fest') + mini('en_sm', 'santa-market-min.jpeg', 'santa') +
    `<div class="place-mini"><h3>${t('en_pa_h')}</h3><p>${t('en_pa_p')}</p>${link(FEED.parcart.url, FEED.parcart.src)}</div>`;
  const days = [['d_mon', 'Blanes, Santa Coloma de Farners, Torroella de Montgrí'], ['d_tue', 'Girona, Palamós, Caldes de Malavella'], ['d_wed', 'Cassà de la Selva'], ['d_thu', 'Llagostera, l’Estartit'], ['d_fri', 'Castell-Platja d’Aro'], ['d_sat', 'Santa Cristina d’Aro, Santa Coloma de Farners'], ['d_sun', 'Sant Feliu de Guíxols']];
  face('back').innerHTML = `<h3>${t('en_mk_h')}</h3><ul class="mk">${days.map(([d, p]) => `<li><b>${t(d)}</b> ${p}</li>`).join('')}</ul>
    <div class="place-mini" style="margin-top:auto"><h3>Camping Ridaura</h3><p>Crta. Girona-Platja d’Aro (C-65), km 6,5<br>17240 Llagostera, Girona</p><p><a href="tel:+34639434557">+34 639 434 557</a><br><a href="mailto:info@campingridaura.com">info@campingridaura.com</a></p><p class="face__k">GPS 41.82757, 2.95819</p></div>`;
}

// state: fold 0 (open) .. 1 (closed); yaw in degrees
let fold = 1, yaw = -14;
function apply() {
  tri.style.setProperty('--fold', fold);
  tri.style.setProperty('--yaw', `${yaw}deg`);
  range.value = Math.round(fold * 100);
}
const STATES = { closed: [1, -14], flap: [.5, -6], open: [0, 0], back: [1, 166] };
btns.forEach(b => b.addEventListener('click', () => {
  [fold, yaw] = STATES[b.dataset.go]; apply();
  btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
range.addEventListener('input', () => { fold = range.value / 100; apply(); btns.forEach(x => x.setAttribute('aria-pressed', 'false')); });

// drag to turn (one finger or mouse); horizontal movement turns, vertical is ignored
let drag = null;
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('a')) return;
  drag = { x: e.clientX, yaw }; tri.classList.add('is-drag'); stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', e => { if (!drag) return; yaw = drag.yaw + (e.clientX - drag.x) * 0.45; apply(); });
const end = () => { if (!drag) return; drag = null; tri.classList.remove('is-drag'); btns.forEach(x => x.setAttribute('aria-pressed', 'false')); };
stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
stage.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { yaw += e.key === 'ArrowRight' ? 15 : -15; apply(); } });
stage.tabIndex = 0;

render(); apply();
document.addEventListener('ridaura:lang', render);

import { LANGS, T } from './i18n.js';
import './i18n-pages.js';
import { enhanceDates } from './ui.js';
import { paintIcons } from './icons.js';

// ---------- language ----------
const saved = localStorage.getItem('ridaura.lang');
const guess = (navigator.languages || [navigator.language]).map(l => l.slice(0, 2)).find(l => l in LANGS);
// pages built per language (the FAQ) fix their language; switching goes to the sibling page
const fixed = document.documentElement.dataset.fixedLang;
const langPages = fixed ? JSON.parse(document.documentElement.dataset.langPages || '{}') : null;
let lang = fixed in LANGS ? fixed : saved in LANGS ? saved : (guess || 'ca');
export const t = (k, vars = {}) => (T[lang][k] ?? T.ca[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
window.ridaura = { t, get lang() { return lang; } };

// Flags are drawn as small SVGs (3:2, cropped to the chip). Catalan: the senyera.
let fid = 0;
const FLAG = {
  ca: () => `<svg viewBox="0 0 27 18" preserveAspectRatio="xMidYMid slice"><rect width="27" height="18" fill="#FCDD09"/>${[2, 6, 10, 14].map(y => `<rect y="${y}" width="27" height="2" fill="#DA121A"/>`).join('')}</svg>`,
  es: () => '<svg viewBox="0 0 3 2" preserveAspectRatio="xMidYMid slice"><rect width="3" height="2" fill="#AA151B"/><rect y=".5" width="3" height="1" fill="#F1BF00"/></svg>',
  en: () => { const i = ++fid; return `<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice"><clipPath id="uk${i}"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath><rect width="60" height="30" fill="#012169"/><path d="M0 0l60 30M60 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30M60 0L0 30" clip-path="url(#uk${i})" stroke="#C8102E" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/></svg>`; },
  nl: () => '<svg viewBox="0 0 9 6" preserveAspectRatio="xMidYMid slice"><rect width="9" height="6" fill="#21468B"/><rect width="9" height="4" fill="#fff"/><rect width="9" height="2" fill="#AE1C28"/></svg>',
  fr: () => '<svg viewBox="0 0 3 2" preserveAspectRatio="xMidYMid slice"><rect width="3" height="2" fill="#CE1126"/><rect width="2" height="2" fill="#fff"/><rect width="1" height="2" fill="#002654"/></svg>',
};
const sel = document.getElementById('lang');
for (const [code, name] of Object.entries(LANGS)) sel.add(new Option(name, code));
sel.value = lang;
sel.addEventListener('change', () => setLang(sel.value));
function setLang(v) { if (!(v in LANGS)) return; if (langPages && v !== fixed && langPages[v]) { localStorage.setItem('ridaura.lang', v); location.href = langPages[v]; return; } lang = v; sel.value = v; localStorage.setItem('ridaura.lang', v); render(); paintLang(); }
// bespoke menu: a button and a listbox, keyboard and pointer, the native select stays for no-script
const box = document.createElement('div'); box.className = 'lang';
box.innerHTML = `<button class="lang__btn" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="lang-list"><span class="flag"></span><span class="lang__code"></span><svg class="lang__chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
<ul class="lang__list" id="lang-list" role="listbox" tabindex="-1">${Object.entries(LANGS).map(([c, n], i) => `<li role="option" id="lang-${c}" data-v="${c}" style="--i:${i}"><span class="flag">${FLAG[c]()}</span><span>${n}</span><svg class="lang__tick" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.5l2.6 2.5L11 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></li>`).join('')}</ul>`;
sel.after(box);
const lbtn = box.querySelector('.lang__btn'), list = box.querySelector('.lang__list'), opts = [...list.children];
let act = 0;
function paintLang() {
  lbtn.querySelector('.flag').innerHTML = FLAG[lang]();
  lbtn.querySelector('.lang__code').textContent = lang.toUpperCase();
  // the name starts with the visible code (WCAG 2.5.3 label in name): "EN, change language"
  lbtn.setAttribute('aria-label', `${lang.toUpperCase()}, ${t('lang_change')}`);
  lbtn.title = LANGS[lang];
  opts.forEach(o => o.setAttribute('aria-selected', o.dataset.v === lang));
}
function mark(i) { act = (i + opts.length) % opts.length; opts.forEach((o, k) => o.classList.toggle('is-active', k === act)); list.setAttribute('aria-activedescendant', opts[act].id); }
function openLang() { box.classList.add('is-open'); lbtn.setAttribute('aria-expanded', 'true'); mark(opts.findIndex(o => o.dataset.v === lang)); list.focus({ preventScroll: true }); }
function closeLang(focus = true) { if (!box.classList.contains('is-open')) return; box.classList.remove('is-open'); lbtn.setAttribute('aria-expanded', 'false'); if (focus) lbtn.focus({ preventScroll: true }); }
lbtn.addEventListener('click', () => (box.classList.contains('is-open') ? closeLang() : openLang()));
lbtn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openLang(); } });
list.addEventListener('keydown', e => {
  const k = e.key;
  if (k === 'ArrowDown') mark(act + 1); else if (k === 'ArrowUp') mark(act - 1);
  else if (k === 'Home') mark(0); else if (k === 'End') mark(opts.length - 1);
  else if (k === 'Enter' || k === ' ') { setLang(opts[act].dataset.v); closeLang(); }
  else if (k === 'Escape' || k === 'Tab') { closeLang(k === 'Escape'); return; }
  else { const j = opts.findIndex(o => o.textContent.trim().toLowerCase().startsWith(k.toLowerCase())); if (j >= 0) mark(j); else return; }
  e.preventDefault();
});
list.addEventListener('pointermove', e => { const o = e.target.closest('[role=option]'); if (o) mark(opts.indexOf(o)); });
list.addEventListener('click', e => { const o = e.target.closest('[role=option]'); if (o) { setLang(o.dataset.v); closeLang(); } });
document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) closeLang(false); });
paintLang();

function render() {
  document.documentElement.lang = lang;
  // <html data-title-key="sv_title"> gives "Serveis · Camping Ridaura"; data-title-full uses the key's text as the whole title
  const tk = document.documentElement.dataset.titleKey;
  if (tk) document.title = 'titleFull' in document.documentElement.dataset ? t(tk) : `${t(tk)} · Camping Ridaura`;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
  // photo buttons named by their picture: "Zoom the photo: <alt>"
  document.querySelectorAll('[data-i18n-zoom]').forEach(el => { const alt = el.querySelector('img')?.alt; el.setAttribute('aria-label', alt ? `${t('sv_gal_open')}: ${alt}` : t('sv_gal_open')); });
  document.querySelectorAll('[data-cta]').forEach(el => { el.textContent = now < OPEN ? t('cta_save') : t('cta_book'); });
  status();
  back();
  calc();
  paintIcons();
  const FAQ = { ca: 'faq.html', es: 'faq-es.html', en: 'faq-en.html', nl: 'faq-nl.html', fr: 'faq-fr.html' };
  document.querySelectorAll('[data-faq-link]').forEach(l => { l.href = FAQ[lang] || FAQ.ca; });
  document.dispatchEvent(new CustomEvent('ridaura:lang'));
}

// ---------- season ----------
// Known: reopening 12 March 2027; 2026 high season 13 Jul to 23 Aug (assumed to repeat in 2027, to confirm).
const OPEN = new Date(2027, 2, 12);
const now = new Date();
function status() { const s = document.getElementById('status'); if (s) s.textContent = now < OPEN ? t('status_closed') : t('status_open'); }

// ---------- returning guest ----------
function back() {
  const pitch = localStorage.getItem('ridaura.pitch');
  const box = document.getElementById('back');
  if (!box) return;
  if (!pitch) { box.hidden = true; return; }
  box.hidden = false;
  box.querySelector('[data-back-body]').textContent = t('back_body', { p: pitch });
  box.querySelector('[data-back-cta]').textContent = t('back_cta', { p: pitch });
}
document.addEventListener('ridaura:pitch', back);

// ---------- price calculator ----------
// 2026 rates per night, VAT included, everyone aged 4+. Source: campingridaura.com.
const RATES = { low: [31.51, 45.71, 59.91, 74.11, 88.31], high: [48.40, 62.60, 76.80, 91.00, 105.20], car: 15 };
const isHigh = d => { const m = d.getMonth(), day = d.getDate(); return (m === 6 && day >= 13) || (m === 7 && day <= 23); };
const fmt = n => new Intl.NumberFormat(lang === 'en' ? 'en-IE' : lang + '-ES', { style: 'currency', currency: 'EUR' }).format(n);
const calcForm = document.getElementById('calc'), quick = document.getElementById('quick');
const totalEl = document.getElementById('total'), detailEl = document.getElementById('detail');

// One quote, shared by the price section and the map card. Returns { total, detail }.
function quote(inV, outV, peopleV, type, car = false) {
  const a = inV && new Date(inV + 'T12:00'), b = outV && new Date(outV + 'T12:00');
  const people = Math.max(1, Math.min(6, +peopleV || 1));
  if (type === 'mh') return { total: '', detail: t('p_mh') };
  if (!a || !b || b <= a) return { total: '', detail: t('p_pick') };
  let low = 0, high = 0, sum = 0;
  for (let d = new Date(a); d < b; d.setDate(d.getDate() + 1)) {
    const hi = isHigh(d); hi ? high++ : low++;
    sum += RATES[hi ? 'high' : 'low'][Math.max(0, people - 2)] + (car ? RATES.car : 0);
  }
  const n = low + high, parts = [`${n} ${t(n === 1 ? 'night' : 'nights')}`];
  if (low) parts.push(`${low} ${t('low')}`);
  if (high) parts.push(`${high} ${t('high')}`);
  // line items for a breakdown: nights × nightly rate per season, then the extra car
  const r = s => RATES[s][Math.max(0, people - 2)], lines = [];
  if (low) lines.push({ label: `${low} ${t(low === 1 ? 'night' : 'nights')}, ${t('low')} × ${fmt(r('low'))}`, value: fmt(low * r('low')) });
  if (high) lines.push({ label: `${high} ${t(high === 1 ? 'night' : 'nights')}, ${t('high')} × ${fmt(r('high'))}`, value: fmt(high * r('high')) });
  if (car) lines.push({ label: `${t('p_car')}, ${n} × ${fmt(RATES.car)}`, value: fmt(n * RATES.car) });
  return { total: fmt(sum), detail: `${parts.join(', ')}. ${people < 2 ? t('one') + ' ' : ''}${t('p_tax')}`, lines,
    note: `${people < 2 ? t('one') + ' ' : ''}${t('p_tax')}` };
}
window.ridauraQuote = quote;
// nightly rate for a party size, low and high season, extra car included: for the map card
window.ridauraNightly = (peopleV, car = false) => {
  const i = Math.max(0, Math.min(6, +peopleV || 1) - 2), c = car ? RATES.car : 0;
  return { low: fmt(RATES.low[i] + c), high: fmt(RATES.high[i] + c), lowN: RATES.low[i] + c };
};
function calc() {
  if (!calcForm) return;
  const f = calcForm.elements, q = quote(f.in.value, f.out.value, f.people.value, f.type.value, f.car.checked);
  totalEl.textContent = q.total; detailEl.textContent = q.detail;
}
if (calcForm) {
calcForm.addEventListener('input', calc);
window.ridauraT = t;
window.ridauraOpen = `${OPEN.getFullYear()}-${String(OPEN.getMonth() + 1).padStart(2, '0')}-${String(OPEN.getDate()).padStart(2, '0')}`;
enhanceDates(quick); enhanceDates(calcForm);

// Hero form hands its values to the calculator.
const today = [new Date().toISOString().slice(0, 10), window.ridauraOpen].sort().pop();
for (const fm of [quick, calcForm]) { fm.elements.in.min = today; fm.elements.out.min = today; }
quick.addEventListener('submit', e => {
  e.preventDefault();
  for (const k of ['in', 'out', 'people', 'type']) calcForm.elements[k].value = quick.elements[k].value;
  calc();
  document.getElementById('preus').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});
quick.elements.in.addEventListener('change', () => { quick.elements.out.min = quick.elements.in.value; });
calcForm.elements.in.addEventListener('change', () => { calcForm.elements.out.min = calcForm.elements.in.value; });

// ---------- save your dates (no backend yet: opens a prefilled email) ----------
document.getElementById('save').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements, msg = document.getElementById('save-msg'), c = calcForm.elements;
  if (!f.email.checkValidity() || !f.email.value || !f.consent.checked) { msg.textContent = t('save_err'); f.email.focus(); return; }
  const pitch = localStorage.getItem('ridaura.pitch');
  const body = [`${t('save_name')}: ${f.name.value}`, `${t('save_email')}: ${f.email.value}`,
    `${t('f_in')}: ${c.in.value || '-'}`, `${t('f_out')}: ${c.out.value || '-'}`, `${t('f_people')}: ${c.people.value}`,
    `${t('f_type')}: ${c.type.options[c.type.selectedIndex].text}`, pitch ? `${t('m_parcel')}: ${pitch}` : '',
    `${t('p_total')}: ${totalEl.textContent}`].filter(Boolean).join('\n');
  location.href = `mailto:info@campingridaura.com?subject=${encodeURIComponent(t('save_h'))}&body=${encodeURIComponent(body)}`;
  msg.textContent = t('save_done');
});

}

// ---------- nav ----------
const burger = document.querySelector('.nav__burger'), menu = document.getElementById('menu');
burger?.addEventListener('click', () => { const o = menu.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
menu?.addEventListener('click', e => { if (e.target.tagName === 'A') { menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });

render();

// Entorn, weekly markets: marks today's weekday and, on hover, lights the same town on its other days.
// The schedule is complete in the HTML; this only adds the "today" label and the hover link.
import { t } from './app.js';

const wk = document.querySelector('.wk');
if (wk) {
  // Today: getDay() is 0 for Sunday, matching data-dow on each day.
  const day = wk.querySelector(`.wk__day[data-dow="${new Date().getDay()}"]`);
  if (day) {
    day.classList.add('is-today');
    day.setAttribute('aria-current', 'date');
    const tag = document.createElement('span');
    tag.className = 'wk__today';
    tag.dataset.i18n = 'en_mk_today'; // app.js render() keeps it translated on language change
    tag.textContent = t('en_mk_today');
    day.querySelector('.wk__head').append(tag);
  }

  // Towns that hold a market on more than one day.
  const count = {};
  wk.querySelectorAll('.wk__town').forEach(el => { count[el.dataset.town] = (count[el.dataset.town] || 0) + 1; });
  wk.querySelectorAll('.wk__town').forEach(el => { if (count[el.dataset.town] > 1) el.classList.add('wk__town--again'); });

  let lit = null;
  const light = town => {
    if (town === lit) return;
    lit = town;
    if (town) wk.dataset.spot = town; else delete wk.dataset.spot;
    wk.querySelectorAll('.wk__town').forEach(el => el.classList.toggle('is-match', !!town && el.dataset.town === town));
  };
  wk.addEventListener('pointerover', e => {
    const chip = e.target.closest('.wk__town--again');
    light(chip ? chip.dataset.town : null);
  });
  wk.addEventListener('pointerleave', () => light(null));
}

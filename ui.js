// Branded controls layered over native ones. The native <input type="date"> pair and <select>
// stay in the DOM (hidden) and keep the value, so forms and existing listeners keep working:
// every pick writes the native value and fires its 'input' and 'change' events.

const loc = () => document.documentElement.lang || 'ca';
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => (s ? new Date(s + 'T12:00') : null);
const fire = el => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
const ICON_CAL = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" stroke="currentColor" stroke-width="1.4"/></svg>';
const CHEV = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

// ---------- one popover at a time, positioned by its trigger ----------
let openPop = null;
function closePop(focusBack = false) {
  if (!openPop) return;
  const { pop, trigger, onClose } = openPop; openPop = null;
  pop.classList.remove('is-open'); trigger.setAttribute('aria-expanded', 'false');
  setTimeout(() => pop.remove(), 160); onClose?.();
  if (focusBack) trigger.focus();
}
function place(pop, trigger) {
  const r = trigger.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, m = 8;
  let left = Math.min(Math.max(m, r.left), innerWidth - w - m), top = r.bottom + 6;
  if (top + h > innerHeight - m && r.top - h - 6 > m) top = r.top - h - 6;
  pop.style.left = `${left}px`; pop.style.top = `${Math.max(m, Math.min(top, innerHeight - h - m))}px`;
}
function showPop(pop, trigger, onClose) {
  closePop(); document.body.appendChild(pop); place(pop, trigger);
  openPop = { pop, trigger, onClose }; trigger.setAttribute('aria-expanded', 'true');
  void pop.offsetWidth; pop.classList.add('is-open');
}
addEventListener('pointerdown', e => { if (openPop && !openPop.pop.contains(e.target) && !openPop.trigger.contains(e.target)) closePop(); }, true);
addEventListener('resize', () => closePop());
addEventListener('scroll', e => { if (openPop && !openPop.pop.contains(e.target)) closePop(); }, true);

// ---------- date range ----------
// enhanceDates(scope): finds input[name=in] and input[name=out] inside scope and adds the calendar.
export function enhanceDates(scope) {
  const a = scope.querySelector('input[name="in"]'), b = scope.querySelector('input[name="out"]');
  if (!a || !b || a.dataset.ui) return;
  a.dataset.ui = b.dataset.ui = '1';
  const mk = input => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dp-field'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
    input.classList.add('dp-native'); input.tabIndex = -1; input.setAttribute('aria-hidden', 'true');
    input.after(btn); return btn;
  };
  const fa = mk(a), fb = mk(b);
  const label = (btn, input) => {
    const d = parse(input.value), ph = btn.closest('label')?.querySelector('span')?.textContent || '';
    btn.innerHTML = `${ICON_CAL}<span class="${d ? '' : 'is-empty'}">${d ? d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }) : ph}</span>`;
    btn.setAttribute('aria-label', `${ph}: ${d ? d.toLocaleDateString(loc(), { dateStyle: 'full' }) : '—'}`);
  };
  const refresh = () => { label(fa, a); label(fb, b); };
  refresh();
  for (const el of [a, b]) el.addEventListener('input', refresh);
  document.addEventListener('ridaura:lang', refresh);
  // stop the <label> wrapping the hidden input from opening the native picker
  for (const btn of [fa, fb]) btn.closest('label')?.addEventListener('click', e => { if (e.target !== btn && !btn.contains(e.target)) e.preventDefault(); });
  fa.addEventListener('click', () => calendar('in'));
  fb.addEventListener('click', () => calendar('out'));

  function calendar(which) {
    if (openPop?.trigger === (which === 'in' ? fa : fb)) return closePop();
    // earliest bookable day: today, or the season's reopening day if that is later
    const today = new Date(Math.max(+parse(iso(new Date())), +(parse(window.ridauraOpen) || 0)));
    let start = parse(a.value), end = parse(b.value), stage = which, hover = null;
    let view = new Date((which === 'out' && end) || start || today); view.setDate(1);
    let focus = parse(which === 'out' ? b.value : a.value) || (which === 'out' && start ? new Date(+start + 864e5) : today);
    const pop = document.createElement('div');
    pop.className = 'dp'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'false');
    const trigger = which === 'in' ? fa : fb;
    const fmtM = new Intl.DateTimeFormat(loc(), { month: 'long', year: 'numeric' });
    const wd = [...Array(7)].map((_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(loc(), { weekday: 'narrow' })); // 1 Jan 2024 is a Monday
    const nights = () => (start && end ? Math.round((end - start) / 864e5) : 0);
    const T = window.ridauraT || (k => k);
    function draw() {
      const y = view.getFullYear(), m = view.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      const lo = start, hi = end || (stage === 'out' && start && hover && hover > start ? hover : null);
      let cells = '';
      for (let i = 0; i < first; i++) cells += '<span></span>';
      for (let d = 1; d <= days; d++) {
        const dt = new Date(y, m, d, 12), k = iso(dt), past = dt < today || (stage === 'out' && start && dt <= start);
        const cls = ['dp-day', iso(dt) === iso(new Date()) && 'is-today', lo && +dt === +lo && 'is-start', end && +dt === +end && 'is-end',
          lo && end && dt > lo && dt < end && 'is-range', !end && hi && +dt === +hi && 'is-preview', !end && hi && dt > lo && dt < hi && 'is-soft'].filter(Boolean).join(' ');
        cells += `<button type="button" class="${cls}" data-d="${k}" ${past ? 'disabled' : ''} tabindex="${+dt === +focus ? 0 : -1}" aria-pressed="${!!((lo && +dt === +lo) || (end && +dt === +end))}" aria-label="${dt.toLocaleDateString(loc(), { dateStyle: 'full' })}">${d}</button>`;
      }
      const n = nights();
      pop.innerHTML = `
        <div class="dp-head">
          <button type="button" class="dp-nav" data-nav="-1" aria-label="${T('dp_prev')}" ${y * 12 + m <= today.getFullYear() * 12 + today.getMonth() ? 'disabled' : ''}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M9 2.5L4.5 7 9 11.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
          <strong aria-live="polite">${fmtM.format(view)}</strong>
          <button type="button" class="dp-nav" data-nav="1" aria-label="${T('dp_next')}"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M5 2.5L9.5 7 5 11.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
        </div>
        <div class="dp-week" aria-hidden="true">${wd.map(w => `<span>${w}</span>`).join('')}</div>
        <div class="dp-grid">${cells}</div>
        <div class="dp-foot"><span>${stage === 'in' ? T('dp_pick_in') : n ? `${n} ${T(n === 1 ? 'night' : 'nights')}` : T('dp_pick_out')}</span>
          <button type="button" class="dp-clear" ${start ? '' : 'hidden'}>${T('dp_clear')}</button></div>`;
    }
    function commit() {
      a.value = start ? iso(start) : ''; b.value = end ? iso(end) : '';
      if (start) b.min = iso(new Date(+start + 864e5));
      fire(a); fire(b);
    }
    function pickDay(dt) {
      if (stage === 'in' || !start || dt <= start) { start = dt; if (end && end <= start) end = null; stage = 'out'; commit(); focus = new Date(+dt + 864e5); draw(); focusDay(); }
      else { end = dt; commit(); closePop(true); }
    }
    const focusDay = () => pop.querySelector(`[data-d="${iso(focus)}"]`)?.focus();
    pop.addEventListener('click', e => {
      const nav = e.target.closest('[data-nav]'), day = e.target.closest('.dp-day'), clr = e.target.closest('.dp-clear');
      if (nav) { view.setMonth(view.getMonth() + +nav.dataset.nav); draw(); place(pop, trigger); }
      else if (day && !day.disabled) pickDay(parse(day.dataset.d));
      else if (clr) { start = end = null; stage = 'in'; commit(); draw(); }
    });
    pop.addEventListener('pointerover', e => { const d = e.target.closest('.dp-day:not(:disabled)'); const h = d ? parse(d.dataset.d) : null; if (stage === 'out' && +h !== +hover) { hover = h; draw(); } });
    pop.addEventListener('pointerleave', () => { if (hover) { hover = null; draw(); } });
    pop.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); return closePop(true); }
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -30, PageDown: 30 }[e.key];
      if (!step || !e.target.classList.contains('dp-day')) return;
      e.preventDefault();
      const nf = new Date(+focus + step * 864e5); if (nf < today) return;
      focus = nf; if (stage === 'out') hover = nf;
      if (nf.getMonth() !== view.getMonth() || nf.getFullYear() !== view.getFullYear()) { view = new Date(nf.getFullYear(), nf.getMonth(), 1); }
      draw(); focusDay();
    });
    draw(); showPop(pop, trigger); focusDay();
  }
}

// ---------- listbox over a <select>, with a search field for long lists ----------
export function enhanceSelect(select, { search = false, placeholder = '', grid = false } = {}) {
  if (select.dataset.ui) return; select.dataset.ui = '1';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'ls-field'; btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
  select.classList.add('ls-native'); select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
  select.after(btn);
  const lab = document.querySelector(`label[for="${select.id}"]`); if (lab) lab.htmlFor = '';
  const refresh = () => {
    const o = select.selectedOptions[0];
    const txt = o && o.value ? (o.parentElement.tagName === 'OPTGROUP' ? `${o.parentElement.label} · ${o.text}` : o.text) : (select.options[0]?.text || placeholder);
    btn.innerHTML = `<span class="${o && o.value ? '' : 'is-empty'}">${txt}</span>${CHEV}`;
    btn.setAttribute('aria-label', lab ? `${lab.textContent}: ${txt}` : txt);
  };
  refresh();
  select.addEventListener('change', refresh);
  new MutationObserver(refresh).observe(select, { childList: true, subtree: true });
  const setVal = v => { select.value = v; select.dispatchEvent(new Event('change', { bubbles: true })); refresh(); };
  // the map writes .value directly when a parcel is picked on the 3D view; poll-free sync on its event
  document.addEventListener('ridaura:pitch', refresh);
  btn.addEventListener('click', () => {
    if (openPop?.trigger === btn) return closePop();
    const pop = document.createElement('div'); pop.className = grid ? 'ls ls--grid' : 'ls';
    const id = `ls-${Math.random().toString(36).slice(2, 7)}`;
    pop.innerHTML = `${search ? `<div class="ls-search">${'<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 10.5l3.5 3.5" stroke="currentColor" stroke-width="1.5"/></svg>'}<input type="text" inputmode="numeric" autocomplete="off" placeholder="${placeholder}" aria-controls="${id}" aria-label="${placeholder}"></div>` : ''}<ul role="listbox" id="${id}" tabindex="-1"></ul>`;
    const ul = pop.querySelector('ul'), q = pop.querySelector('input');
    let active = -1, items = [];
    const draw = () => {
      const f = (q?.value || '').trim().toLowerCase();
      let html = '';
      for (const node of select.children) {
        const opts = node.tagName === 'OPTGROUP' ? [...node.children] : [node];
        const vis = opts.filter(o => o.value && (!f || o.text.toLowerCase().includes(f) || (node.label || '').toLowerCase().includes(f)));
        if (!vis.length) continue;
        if (node.tagName === 'OPTGROUP') html += `<li class="ls-group" role="presentation">${node.label}</li>`;
        const tiles = vis.map(o => `<${grid ? 'span' : 'li'} role="option" class="ls-opt" data-v="${o.value}" aria-selected="${o.value === select.value}">${o.text}</${grid ? 'span' : 'li'}>`).join('');
        html += grid ? `<li class="ls-chips" role="presentation">${tiles}</li>` : tiles;
      }
      ul.innerHTML = html || `<li class="ls-empty" role="presentation">—</li>`;
      items = [...ul.querySelectorAll('.ls-opt')];
      active = Math.max(0, items.findIndex(li => li.dataset.v === select.value));
      mark(false);
    };
    const mark = (scroll = true) => {
      items.forEach((li, i) => { li.classList.toggle('is-active', i === active); if (i === active) li.id = `${id}-a`; else li.removeAttribute('id'); });
      (q || ul).setAttribute('aria-activedescendant', items[active] ? `${id}-a` : '');
      if (scroll || active >= 0) items[active]?.scrollIntoView({ block: 'nearest' });
    };
    const choose = li => { if (!li) return; setVal(li.dataset.v); closePop(true); };
    ul.addEventListener('click', e => choose(e.target.closest('.ls-opt')));
    ul.addEventListener('pointermove', e => { const li = e.target.closest('.ls-opt'); const i = items.indexOf(li); if (li && i !== active) { active = i; mark(false); } });
    const keys = e => {
      if (e.key === 'Escape') { e.preventDefault(); return closePop(true); }
      if (grid && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        if (e.target === q && q.value) return; // let the caret move inside the search text
        e.preventDefault(); active = Math.max(0, Math.min(items.length - 1, active + (e.key === 'ArrowRight' ? 1 : -1))); mark(); return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!grid) { active = Math.max(0, Math.min(items.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))); return mark(); }
        // grid: the nearest tile in the next row up or down, by position on screen
        const r = items[active]?.getBoundingClientRect(); if (!r) return;
        const down = e.key === 'ArrowDown', cx = r.left + r.width / 2;
        let best = -1, bestRow = Infinity, bestDx = Infinity;
        items.forEach((li, i) => {
          const b = li.getBoundingClientRect(), dy = down ? b.top - r.top : r.top - b.top;
          if (dy < 4) return;
          const dx = Math.abs(b.left + b.width / 2 - cx);
          if (dy < bestRow - 4 || (Math.abs(dy - bestRow) <= 4 && dx < bestDx)) { best = i; bestRow = dy; bestDx = dx; }
        });
        if (best >= 0) { active = best; mark(); }
      }
      if (e.key === 'Enter') { e.preventDefault(); choose(items[active]); }
    };
    pop.addEventListener('keydown', keys);
    q?.addEventListener('input', () => { draw(); active = 0; mark(); });
    draw(); showPop(pop, btn);
    pop.style.minWidth = `${btn.offsetWidth}px`; place(pop, btn);
    (q || ul).focus();
  });
  btn.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); btn.click(); } });
  return { refresh };
}

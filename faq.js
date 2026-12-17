// FAQ page: live search over questions and answers, and open the question named in the URL hash.
const items = [...document.querySelectorAll('.faqp__q')], secs = [...document.querySelectorAll('.faqp__sec')];
const input = document.querySelector('.faqp__search input'), none = document.querySelector('.faqp__none');
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const text = new Map(items.map(d => [d, norm(d.textContent)]));
input?.addEventListener('input', () => {
  const q = norm(input.value.trim()), words = q.split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const d of items) {
    const hit = !words.length || words.every(w => text.get(d).includes(w));
    d.hidden = !hit; if (hit) shown++;
    if (words.length && hit) d.open = true; else if (!words.length) d.open = false;
  }
  for (const s of secs) s.hidden = !s.querySelector('.faqp__q:not([hidden])');
  none.hidden = shown > 0;
});
function openHash() {
  const el = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (el?.matches('.faqp__q')) { el.open = true; el.scrollIntoView({ block: 'center' }); }
}
openHash(); addEventListener('hashchange', openHash);
// keep a shareable link to the open question
items.forEach(d => d.addEventListener('toggle', () => { if (d.open) history.replaceState(null, '', `#${d.id}`); }));

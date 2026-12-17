// Branded page transition (wipe with the logo) and the first-screen entrance on pages other than the landing page.
// The reveal on load and the entrance are pure CSS (motion.css). This file only plays the cover in before leaving for another page.
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const page = p => p.replace(/\/index\.html$/, '/');
let leaving = false, gone = false;

function reset() { leaving = false; root.classList.remove('is-leaving'); }

function leave(href) {
  if (leaving) return;
  leaving = true;
  let done = false;
  const go = () => { if (done) return; done = true; location.href = href; };
  const end = e => { if (e.animationName === 'pt-in' && e.pseudoElement === '::after') { document.body.removeEventListener('animationend', end); go(); } };
  document.body.addEventListener('animationend', end);
  root.classList.add('is-leaving');
  setTimeout(go, 650); // the sweep takes 530ms; navigate even if animationend never fires
  setTimeout(() => { if (!gone) reset(); }, 4000); // navigation cancelled or stalled: never leave the cover up
}

document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href]');
  if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
  if (page(url.pathname) === page(location.pathname) && url.search === location.search) return; // same page: hash links scroll
  if (reduce.matches) return;
  e.preventDefault();
  leave(url.href);
});

addEventListener('pagehide', () => { gone = true; });
// back/forward cache: drop the leaving state, which also replays the sweep out
addEventListener('pageshow', e => { gone = false; if (e.persisted) reset(); });

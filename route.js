// "Com arribar" route planner: pick a starting point, preview the Google Maps route in place, or open it in Google Maps.
// The Google iframe loads only when the visitor asks for it (no third-party request before that).
const form = document.getElementById('route-plan');
if (form) {
  const DEST = '41.8275682551463,2.958187479864103';
  const t = (k, v = {}) => (window.ridauraT ? window.ridauraT(k, v) : k);
  const input = form.elements.from, status = form.querySelector('.rp__status'), open = form.querySelector('.rp__open');
  const map = form.querySelector('.rp__map'), loadBtn = form.querySelector('.rp__load');
  let origin = '', label = '';

  const dirUrl = () => `https://www.google.com/maps/dir/?api=1${origin ? `&origin=${encodeURIComponent(origin)}` : ''}&destination=${DEST}&travelmode=driving`;
  const embedUrl = () => origin
    ? `https://maps.google.com/maps?saddr=${encodeURIComponent(origin)}&daddr=${DEST}&output=embed`
    : `https://maps.google.com/maps?q=${DEST}&z=13&output=embed`;

  function show() {
    open.href = dirUrl();
    let f = map.querySelector('iframe');
    if (!f) {
      f = document.createElement('iframe');
      f.title = 'Google Maps'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
      f.setAttribute('allowfullscreen', '');
      map.prepend(f); map.classList.add('is-live');
    }
    f.src = embedUrl();
    status.textContent = origin ? t('rp_showing', { from: label || origin }) : '';
  }
  function setOrigin(value, name) {
    origin = value.trim(); label = name || origin;
    open.href = dirUrl();
    form.querySelectorAll('.rp__quick button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.from === origin)));
  }

  form.querySelectorAll('.rp__quick button').forEach(b => {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { input.value = b.textContent.trim(); setOrigin(b.dataset.from, b.textContent.trim()); show(); });
  });
  input.addEventListener('input', () => setOrigin(input.value));
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!origin) { status.textContent = t('rp_need'); input.focus(); return; }
    show();
  });
  loadBtn.addEventListener('click', show);
  form.querySelector('.rp__me').addEventListener('click', () => {
    if (!navigator.geolocation) { status.textContent = t('rp_geo_err'); return; }
    status.textContent = t('rp_locating');
    navigator.geolocation.getCurrentPosition(p => {
      const ll = `${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`;
      input.value = t('rp_here'); setOrigin(ll, t('rp_here')); show();
    }, () => { status.textContent = t('rp_geo_err'); input.focus(); }, { timeout: 10000, maximumAge: 600000 });
  });
}

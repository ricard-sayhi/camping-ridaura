// Camping Ridaura · 3D campsite map, the lead of the site.
// Geometry traced from the campsite's own plan (parcels.js); aerial photo ICGC (CC BY 4.0), aligned by eye.
// Scale: 1 plan px ≈ 0.325 m (derived from the ICGC tile: 0.666 m per wide px × S 0.488).
import * as THREE from 'three';
import { PLAN, GROUPS, PARCELS, FACILITIES } from './parcels.js';
import { enhanceDates, enhanceSelect } from './ui.js';
import { icon } from './icons.js';

const root = document.getElementById('map3d');
const stage = document.getElementById('inici');
const canvasBox = root.querySelector('.m-canvas');
const labelBox = root.querySelector('.m-labels');
const card = root.querySelector('.m-card');
const pick = document.getElementById('m-pick');
const legend = root.querySelector('.m-legend');
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const M_PER_PX = 0.325;
const tr = (k, v) => (window.ridaura ? window.ridaura.t(k, v) : k);
const wx = x => x - PLAN.w / 2, wz = y => y - PLAN.h / 2;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// ---------- renderer (falls back to the aerial image already in the markup) ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch { root.classList.add('no-webgl'); throw new Error('WebGL unavailable: static aerial image kept'); }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const el = renderer.domElement;
el.tabIndex = 0;
el.setAttribute('role', 'application');
el.setAttribute('aria-roledescription', 'mapa 3D');
canvasBox.appendChild(el);

const scene = new THREE.Scene();
const BG = new THREE.Color('#e9ebe4');
scene.background = BG;
scene.fog = new THREE.Fog(BG, 1500, 3200);
const camera = new THREE.PerspectiveCamera(36, 1, 1, 8000);

scene.add(new THREE.HemisphereLight('#ffffff', '#c8c3b4', 1.6));
const sun = new THREE.DirectionalLight('#fff3df', 2.1);
sun.position.set(-520, 820, 380); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -820, right: 820, top: 460, bottom: -460, far: 2400 });
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004;
scene.add(sun);

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .92, ...o });
const modelOnly = [];
let bucket = null;
const add = (geo, mat, x, y, z, shadow = true, parent = scene) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m);
  if (bucket) bucket.push(m); return m;
};

// ---------- ICGC orthophoto ----------
// wide-image px o -> plan px: plan = POOL_P + (1/S)·R(-TH)·(o - POOL_O)
const S = 0.488, TH = THREE.MathUtils.degToRad(-3.5), POOL_P = [745, 377], POOL_O = [820, 560];
const CAMP_FILE = { src: 'img/ortho-camping.jpg', X0: 380, Y0: 330, X1: 1460, Y1: 700, w: 2880 };
const loader = new THREE.TextureLoader();
const satGroup = new THREE.Group(); scene.add(satGroup);
function ortho(src, X0, Y0, X1, Y1, y) {
  const t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const ox = (X0 + X1) / 2 - POOL_O[0], oy = (Y0 + Y1) / 2 - POOL_O[1];
  const c = Math.cos(-TH), s = Math.sin(-TH);
  const px = POOL_P[0] + (c * ox - s * oy) / S, py = POOL_P[1] + (s * ox + c * oy) / S;
  const m = new THREE.Mesh(new THREE.PlaneGeometry((X1 - X0) / S, (Y1 - Y0) / S), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m); g.position.set(wx(px), y, wz(py)); g.rotation.y = TH;
  satGroup.add(g);
}
ortho('img/ortho-entorn.jpg', 0, 0, 1800, 1200, -0.5);
ortho(CAMP_FILE.src, CAMP_FILE.X0, CAMP_FILE.Y0, CAMP_FILE.X1, CAMP_FILE.Y1, 0.2);

// ---------- modelled terrain (shown in "Maqueta") ----------
bucket = modelOnly;
add(new THREE.PlaneGeometry(5000, 3600), std('#e3e6dc'), 0, -1, 0, false).rotation.x = -Math.PI / 2;
const plot = (pts, color, depth) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(wx(x), -wz(y))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
  return add(g, std(color), 0, 0, 0, false);
};
plot([[150, 98], [1112, 95], [1112, 300], [1098, 462], [160, 468], [8, 372]], '#f1ecdf', 2);
plot([[1140, 95], [1390, 95], [1395, 462], [1140, 462]], '#ebe5d6', 2);
function strip(pts, w, mat, y, h = .4) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], len = Math.hypot(x2 - x1, y2 - y1);
    const m = add(new THREE.BoxGeometry(len + (h > 1 ? 0 : w), h, w), mat, wx((x1 + x2) / 2), y, wz((y1 + y2) / 2), h > 1);
    m.rotation.y = -Math.atan2(y2 - y1, x2 - x1);
  }
}
const laneMat = std('#fbf9f3');
[[[95, 161], [884, 161], 12], [[30, 300], [700, 292], 12], [[80, 318], [690, 318], 8], [[80, 429], [465, 429], 8],
 [[884, 100], [884, 460], 10], [[890, 160], [1095, 160], 8], [[890, 220], [1100, 220], 8], [[890, 302], [1120, 302], 14],
 [[1126, 95], [1126, 462], 14]].forEach(([a, b, w]) => strip([a, b], w, laneMat, 2.2));
strip([[0, 73], [1400, 73]], 12, std('#cfae86'), .3);
strip([[0, 496], [1400, 496]], 22, std('#9a9e98'), .3);
const hedgeMat = std('#6e9659');
[[[120, 152], [875, 152]], [[40, 308], [700, 300]], [[893, 154], [1085, 154]], [[893, 216], [1095, 216]],
 [[990, 272], [1110, 272]], [[150, 92], [1112, 89]]].forEach(p => strip(p, 4, hedgeMat, 6, 8));
bucket = null;

// ---------- facilities ----------
const wcs = [];
for (const f of FACILITIES) {
  const cx = wx(f.x + f.w / 2), cz = wz(f.y + f.h / 2);
  bucket = modelOnly;
  if (f.water) {
    add(new THREE.BoxGeometry(f.w + 6, 3, f.h + 6), std('#f7f4ec'), cx, 3.5, cz);
    add(new THREE.BoxGeometry(f.w, .6, f.h), new THREE.MeshStandardMaterial({ color: '#46b3df', roughness: .05, metalness: .1 }), cx, 5.2, cz, false);
  } else if (f.name === 'Recinte piscina') {
    add(new THREE.BoxGeometry(f.w, 1.5, f.h), std('#f2ede1'), cx, 2.8, cz, false);
  } else if (f.z <= 3) {
    add(new THREE.BoxGeometry(f.w, 1.6, f.h), std(f.color), cx, 3, cz, false);
  } else {
    add(new THREE.BoxGeometry(f.w, f.z, f.h), std('#fbf8f1'), cx, 2 + f.z / 2, cz);
    add(new THREE.BoxGeometry(f.w + 3, 2, f.h + 3), std('#5d6660'), cx, 2 + f.z + 1, cz);
  }
  bucket = null;
  if (f.wc) wcs.push(f);
}

// ---------- parcels: plates with crisp outlines, heights animated ----------
// ---------- pitch numbers: one spec for every plate ----------
// Each texture is drawn at the plate's own aspect ratio (so nothing is stretched), at a fixed scale of
// NUM.px canvas px per world unit. The type size is one value for all plates: the largest that fits the
// tightest plate inside NUM.pad on every side (EV04). Same face, weight, tracking, colour and optical centre.
const NUM = { px: 12, pad: 1.4, track: 0.02, face: 'Manrope, system-ui, sans-serif', weight: 700, ink: '#1d211e', paper: '#ffffff', gap: 2.5 };
// Each plate is its parcel's traced outline, inset by NUM.gap / 2 on every side. p.lx, p.ly is the
// centre of the area where the shared size fits with NUM.pad clear of every edge (parcels.js);
// p.fit is the largest size that fits there, so the shared size is the smallest fit. 217 stands upright, as on the plan.
const NUM_SIZE = PARCELS.reduce((s, p) => Math.min(s, p.fit), Infinity);
function inset(pts, d) { // miter offset towards the inside
  const n = pts.length; let a = 0;
  for (let i = 0; i < n; i++) { const [x1, y1] = pts[(i + n - 1) % n], [x2, y2] = pts[i]; a += x2 * y1 - x1 * y2; }
  const sg = a > 0 ? 1 : -1;
  const nrm = (p, q) => { const vx = q[0] - p[0], vy = q[1] - p[1], L = Math.hypot(vx, vy) || 1; return [-vy / L * sg, vx / L * sg]; };
  return pts.map((b, i) => {
    const n1 = nrm(pts[(i + n - 1) % n], b), n2 = nrm(b, pts[(i + 1) % n]);
    let mx = n1[0] + n2[0], my = n1[1] + n2[1]; const L = Math.hypot(mx, my) || 1; mx /= L; my /= L;
    const k = d / Math.max(.35, mx * n1[0] + my * n1[1]);
    return [b[0] + mx * k, b[1] + my * k];
  });
}
function plate(p) { // inset outline, its box and centre in plan px
  const pts = inset(p.pts, NUM.gap / 2), xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  return { pts, x0, y0, w, h, cx: x0 + w / 2, cy: y0 + h / 2 };
}
function numberTex(p, pl) { // drawn over the plate's box; the cap face only shows the outline's part of it
  const W = Math.round(pl.w * NUM.px), H = Math.round(pl.h * NUM.px);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), fpx = NUM_SIZE * NUM.px;
  x.fillStyle = NUM.paper; x.fillRect(0, 0, W, H);
  x.font = `${NUM.weight} ${fpx}px ${NUM.face}`;
  if ('letterSpacing' in x) x.letterSpacing = `${NUM.track * fpx}px`;
  const cap = x.measureText('0').actualBoundingBoxAscent || fpx * .72;
  x.fillStyle = NUM.ink; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.translate((p.lx - pl.x0) * W / pl.w, (p.ly - pl.y0) * H / pl.h);
  if (p.rot) x.rotate(-Math.PI / 2);
  // tracking adds space after the last glyph too: shift left by half of it to stay optically centred
  x.fillText(p.id, NUM.track * fpx / 2, cap / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// cap UVs span the plate's box, so the texture lands where it was drawn; walls carry no texture
const V0 = new THREE.Vector2();
const capUV = pl => ({
  generateTopUV: (g, v, a, b, c) => [a, b, c].map(i => new THREE.Vector2((v[i * 3] + pl.w / 2) / pl.w, (v[i * 3 + 1] + pl.h / 2) / pl.h)),
  generateSideWallUV: () => [V0, V0, V0, V0],
});
function plateGeo(pl) { // 1 unit tall, centred on y like a box, so scale.y sets the height
  const shape = new THREE.Shape(pl.pts.map(([x, y]) => new THREE.Vector2(x - pl.cx, -(y - pl.cy))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, UVGenerator: capUV(pl) });
  geo.rotateX(-Math.PI / 2); geo.translate(0, -.5, 0);
  return geo;
}
const BASE_H = 1.6;
const meshes = [];
const edgeMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9 });
for (const p of PARCELS) {
  const g = GROUPS[p.group], pl = plate(p);
  const side = std(g.color, { transparent: true });
  const top = std('#ffffff', { transparent: true, map: numberTex(p, pl) });
  const geo = plateGeo(pl);
  const m = add(geo, [top, side], wx(pl.cx), 2, wz(pl.cy));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat); m.add(edges);
  m.userData = { p, pl, side, top, h: BASE_H, hGoal: BASE_H, col: new THREE.Color(g.color), colGoal: new THREE.Color(g.color),
    topCol: new THREE.Color('#ffffff'), topGoal: new THREE.Color('#ffffff'), op: .6, opGoal: .6, delay: 0 };
  meshes.push(m);
}
// selection pulse
const pulse = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
pulse.rotation.x = -Math.PI / 2; pulse.position.y = 2.6; scene.add(pulse);
let pulseT = -1;

// ---------- HTML labels (crisp text, faded by distance) ----------
// zone and place names follow the page language
const zName = k => tr('zn_' + k), zShort = k => zName(k).split(' (')[0].split(' · ')[0];
const FA = { 'Piscina': 'pool', 'Recepció': 'rec', 'Parc infantil': 'play', 'Petanca': 'pet' };
const fName = f => FA[f.name] ? tr('fa_' + FA[f.name]) : f.name.split(' · ')[0];
const labels = [];
function label(text, x, z, kind, y = 10) {
  const get = typeof text === 'function' ? text : null;
  const n = Object.assign(document.createElement('span'), { className: `m-label m-label--${kind}`, textContent: get ? get() : text });
  labelBox.appendChild(n); labels.push({ n, v: new THREE.Vector3(x, y, z), kind, get }); return n;
}
document.addEventListener('ridaura:lang', () => labels.forEach(l => { if (l.get) l.n.textContent = l.get(); }));
label('Via Verda', wx(640), wz(73), 'road');
label('C-65', wx(640), wz(496), 'road');
for (const f of FACILITIES) if (f.name !== 'Recinte piscina') label(() => fName(f), wx(f.x + f.w / 2), wz(f.y + f.h / 2), 'place', (f.z || 3) + 8);
Object.entries(GROUPS).forEach(([k, g]) => {
  const ps = PARCELS.filter(p => p.group === k);
  const cx = ps.reduce((a, p) => a + p.x + p.w / 2, 0) / ps.length, cy = ps.reduce((a, p) => a + p.y + p.h / 2, 0) / ps.length;
  label(() => zShort(k), wx(cx), wz(cy), 'zone', 14).dataset.g = k;
});
const hoverChip = Object.assign(document.createElement('span'), { className: 'm-chip' });
labelBox.appendChild(hoverChip);

// ---------- camera rig: goal state, critically damped follow, inertia ----------
const BOUNDS = { x: 760, z: 380 }, D_MIN = 55, D_MAX = 1500, POL_3D = .9, POL_MAX = 1.3;
const cur = { t: new THREE.Vector3(), d: 760, az: 0, pol: POL_3D };
const goal = { t: new THREE.Vector3(), d: 760, az: 0, pol: POL_3D };
const vel = new THREE.Vector2();
let smooth = 9, mode = '3d';
function clampGoal() {
  goal.t.x = THREE.MathUtils.clamp(goal.t.x, -BOUNDS.x, BOUNDS.x);
  goal.t.z = THREE.MathUtils.clamp(goal.t.z, -BOUNDS.z, BOUNDS.z);
  goal.d = THREE.MathUtils.clamp(goal.d, D_MIN, D_MAX);
  goal.pol = mode === '2d' ? .001 : THREE.MathUtils.clamp(goal.pol, .05, POL_MAX);
}
function place(cam, s) {
  const sp = Math.sin(s.pol);
  cam.position.set(s.t.x + s.d * sp * Math.sin(s.az), s.t.y + s.d * Math.cos(s.pol), s.t.z + s.d * sp * Math.cos(s.az));
  cam.lookAt(s.t);
}
function flyTo({ t, d, az, pol }, speed = 4) {
  if (t) goal.t.copy(t); if (d) goal.d = d; if (az !== undefined) goal.az = az; if (pol !== undefined) goal.pol = pol;
  vel.set(0, 0); smooth = speed; clampGoal();
}
const northAz = () => Math.round(goal.az / (2 * Math.PI)) * 2 * Math.PI;
const HOME = () => ({ t: new THREE.Vector3(30, 0, 10), d: innerWidth < 720 ? 1150 : 780, az: northAz(), pol: mode === '2d' ? .001 : POL_3D });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function groundAt(cx, cy) {
  const r = el.getBoundingClientRect();
  ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(groundPlane, new THREE.Vector3());
}
function zoomAt(cx, cy, f) {
  smooth = 12;
  const p = groundAt(cx, cy);
  const nd = THREE.MathUtils.clamp(goal.d * f, D_MIN, D_MAX), k = nd / goal.d;
  if (p) { goal.t.sub(p).multiplyScalar(k).add(p); goal.t.y = 0; }
  goal.d = nd; clampGoal();
}
function panPx(dx, dy) {
  smooth = 14;
  const h = el.clientHeight || 1, wpp = 2 * goal.d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / h;
  const tilt = 1 / Math.max(.35, Math.cos(goal.pol));
  const c = Math.cos(goal.az), s = Math.sin(goal.az);
  goal.t.x += (-dx * c - dy * s * tilt) * wpp;
  goal.t.z += (dx * s - dy * c * tilt) * wpp;
  clampGoal();
}
// turn the view about the ground point under a screen position, so that point stays under the finger
function rotateAt(cx, cy, dAz) {
  const p = groundAt(cx, cy);
  if (p) {
    const c = Math.cos(dAz), s = Math.sin(dAz), vx = goal.t.x - p.x, vz = goal.t.z - p.z;
    goal.t.x = p.x + vx * c + vz * s; goal.t.z = p.z + vz * c - vx * s;
  }
  orbitBy(dAz, 0);
}
const wrapPi = a => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI)); // into [-π, π): never a 360° jump
function orbitBy(dAz, dPol) { if (mode !== '3d') dPol = 0; smooth = 12; goal.az += dAz; goal.pol += dPol; clampGoal(); }

// ---------- explore mode: the site steps aside, the map takes the screen ----------
let exploring = false;
function enterExplore() {
  if (exploring) return;
  exploring = true;
  const top = stage.getBoundingClientRect().top + scrollY;
  if (Math.abs(scrollY - top) > 2) scrollTo({ top, behavior: REDUCE ? 'auto' : 'smooth' });
  document.documentElement.classList.add('is-exploring');
  root.classList.add('is-exploring');
  el.focus({ preventScroll: true });
  if (goal.d > 700) flyTo({ d: goal.d * .82 }, 3);
}
function exitExplore() {
  if (!exploring) return;
  exploring = false;
  document.documentElement.classList.remove('is-exploring');
  root.classList.remove('is-exploring');
  closeCard(); help(false);
}
document.querySelectorAll('[data-explore]').forEach(b => b.addEventListener('click', enterExplore));
root.querySelector('.m-exit').addEventListener('click', exitExplore);

// ---------- selection and paint ----------
let selected = null, activeGroup = null, hover = null, sat = true;
const DIM = new THREE.Color('#cfcac0'), WHITE = new THREE.Color('#ffffff'), SEL = new THREE.Color('#24513c');
function paint() {
  const sp = selected && meshes.find(m => m.userData.p === selected);
  for (const m of meshes) {
    const u = m.userData, g = u.p.group, inG = activeGroup === g, isSel = selected === u.p, dim = activeGroup && !inG, isHover = hover === m;
    u.colGoal.copy(isSel ? SEL : dim ? DIM : new THREE.Color(GROUPS[g].color));
    u.topGoal.copy(isSel ? WHITE : dim ? DIM : WHITE.clone().lerp(new THREE.Color(GROUPS[g].color), inG ? .35 : .12));
    u.hGoal = isSel ? 9 : inG ? 3.2 : isHover ? 4 : BASE_H;
    u.opGoal = sat ? (isSel ? 1 : inG ? .9 : dim ? .18 : isHover ? .95 : .62) : (dim ? .55 : 1);
    u.delay = sp && inG && !isSel ? m.position.distanceTo(sp.position) * 1.2 : 0;
  }
  legend.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.g === activeGroup)));
}
const nearestWC = p => {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  return wcs.reduce((a, f) => { const d = Math.hypot(f.x + f.w / 2 - cx, f.y + f.h / 2 - cy); return d < a.d ? { f, d } : a; }, { d: 1e9 });
};
const fmtEur = n => { const l = window.ridaura?.lang || 'ca'; return new Intl.NumberFormat(l === 'en' ? 'en-IE' : `${l}-ES`, { style: 'currency', currency: 'EUR' }).format(n); };

// aerial crop of the exact parcel, cut from the ICGC tile with the same alignment as the 3D scene
const campImg = new Image(); campImg.src = CAMP_FILE.src;
function aerialOf(p) {
  const c = document.createElement('canvas'), W = 560, H = 360; c.width = W; c.height = H;
  const x = c.getContext('2d');
  const span = Math.max(p.w, p.h) * 3.2, k = W / span;
  const cxp = p.x + p.w / 2, cyp = p.y + p.h / 2;
  const F = CAMP_FILE.w / (CAMP_FILE.X1 - CAMP_FILE.X0), co = Math.cos(-TH), si = Math.sin(-TH), a = k / (S * F);
  const bx = POOL_P[0] + (co * (CAMP_FILE.X0 - POOL_O[0]) - si * (CAMP_FILE.Y0 - POOL_O[1])) / S;
  const by = POOL_P[1] + (si * (CAMP_FILE.X0 - POOL_O[0]) + co * (CAMP_FILE.Y0 - POOL_O[1])) / S;
  const draw = () => {
    x.setTransform(a * co, a * si, -a * si, a * co, k * (bx - cxp) + W / 2, k * (by - cyp) + H / 2);
    x.drawImage(campImg, 0, 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.setLineDash([8, 6]);
    x.beginPath(); p.pts.forEach(([px, py]) => x.lineTo(W / 2 + (px - cxp) * k, H / 2 + (py - cyp) * k)); x.closePath(); x.stroke();
  };
  campImg.complete ? draw() : campImg.addEventListener('load', draw, { once: true });
  return c;
}
function selectParcel(p, fly = true) {
  selected = p; activeGroup = p.group; paint();
  pulseT = 0;
  try { localStorage.setItem('ridaura.pitch', p.id); } catch {}
  document.dispatchEvent(new CustomEvent('ridaura:pitch', { detail: { id: p.id } }));
  renderCard(p);
  pick.value = p.id; pickUI?.refresh();
  if (fly) {
    const cx = wx(p.x + p.w / 2), cz = wz(p.y + p.h / 2);
    // keep the parcel clear of the card on wide screens: aim a little to its right on screen
    // frame about 115 m of ground across the visible width, whatever the aspect ratio
    const halfH = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const visW = 360, d = THREE.MathUtils.clamp((visW / 2) / Math.tan(halfH), 220, 900);
    const wide = el.clientWidth > 900, shift = wide ? visW * .27 : 0, down = wide ? 0 : d * .25;
    const c = Math.cos(goal.az), s = Math.sin(goal.az);
    // card on the right (desktop) or a bottom sheet (phones): move the parcel left or up on screen
    flyTo({ t: new THREE.Vector3(cx + shift * c + down * s, 0, cz - shift * s + down * c), d, pol: mode === '2d' ? .001 : .95 }, 3.2);
  }
}
// booking choices persist while the visitor hops between parcels
const isoDay = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const bk = { in: '', out: '', people: 4, car: false };
function renderCard(p) {
  liveInterior(false);
  const g = GROUPS[p.group], same = PARCELS.filter(q => q.group === p.group).length, wc = nearestWC(p);
  const wcM = Math.max(5, Math.round(wc.d * M_PER_PX / 5) * 5);
  const cf = document.getElementById('calc')?.elements;
  if (cf && !bk.in && cf.in.value) { bk.in = cf.in.value; bk.out = cf.out.value; bk.people = Math.max(1, Math.min(6, +cf.people.value || 4)); }
  card.style.setProperty('--gc', g.color);
  card.innerHTML = `
    <div class="m-card__media">${shotsOf(g).map((s, i) => shotHTML(s, i, g)).join('')}</div>
    <div class="m-card__body">
      <header><span class="m-dot"></span><span>${zName(p.group)}</span><button class="m-x" aria-label="${tr('m_close')}"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.6"/></svg></button></header>
      <h3><small>${tr('m_parcel')}</small>${p.id}</h3>
      ${g.pitch ? `
      <dl class="m-facts">
        <div><dt>${icon('straighten')}${tr('m_size')}</dt><dd>${tr('m_size_v')}</dd></div>
        <div><dt>${icon('group')}${tr('m_cap')}</dt><dd>${tr('m_cap_v')}</dd></div>
        <div><dt>${icon('electric_bolt')}${tr('m_elec')}</dt><dd>CETAC</dd></div>
        <div><dt>${icon('wc')}${tr('m_wc')}</dt><dd>${wc.f.name}, ${tr('m_approx', { m: wcM })}</dd></div>
      </dl>
      <div class="m-prices">
        <div><span>${tr('m_low')}</span><strong data-rate="low">${fmtEur(31.51)}</strong><em data-per>${tr('m_per', { n: 2 })}</em></div>
        <div><span>${tr('m_high')}</span><strong data-rate="high">${fmtEur(48.40)}</strong><em data-per>${tr('m_per', { n: 2 })}</em></div>
      </div>
      <p class="m-note">${tr('m_note')}</p>`
      : `<p class="m-note m-warn">${tr('zt_' + p.group)}</p>
      <dl class="m-facts"><div><dt>${icon('wc')}${tr('m_wc')}</dt><dd>${wc.f.name}, ${tr('m_approx', { m: wcM })}</dd></div></dl>`}
      <form class="m-book" id="m-book-form" novalidate>
        <div class="m-book__dates">
          <label><span>${tr('f_in')}</span><input type="date" name="in" min="${[isoDay(), window.ridauraOpen || ''].sort().pop()}" value="${bk.in}"></label>
          <label><span>${tr('f_out')}</span><input type="date" name="out" min="${bk.in || isoDay()}" value="${bk.out}"></label>
        </div>
        <div class="m-book__people"><span id="m-ppl-l">${tr('f_people')}</span>
          <div class="m-step" role="group" aria-labelledby="m-ppl-l">
            <button type="button" data-d="-1" aria-label="${tr('m_less')}">&minus;</button>
            <output name="people" aria-live="polite">${bk.people}</output>
            <button type="button" data-d="1" aria-label="${tr('m_more')}">+</button>
          </div>
        </div>
        ${g.pitch ? `<label class="m-book__car"><input type="checkbox" name="car" ${bk.car ? 'checked' : ''}><span class="m-switch" aria-hidden="true"></span><span>${tr('p_car')}</span></label>` : ''}
        <div class="m-est" aria-live="polite">
          <p class="m-est__label">${tr('p_total')}</p>
          <ul class="m-est__lines"></ul>
          <p class="m-est__total"><strong></strong></p>
          <p class="m-est__note"></p>
        </div>
      </form>
      <p class="m-foot">${tr('m_count', { n: same })}</p>
    </div>
    <div class="m-go${g.pitch ? '' : ' m-go--plain'}">
      <p class="m-go__sum" aria-live="polite"><span class="m-go__k"></span><strong></strong><span class="m-go__v"></span></p>
      <button class="m-cta" type="submit" form="m-book-form">${tr('m_book_this')}</button>
    </div>`;
  card.querySelector('[data-shot="aerial"]').prepend(aerialOf(p));
  card.querySelectorAll('.m-swap').forEach(b => b.addEventListener('click', () => swapShots(b.closest('.m-shot'))));
  card.classList.add('is-open'); card.setAttribute('aria-hidden', 'false');
  root.classList.add('has-card');
  card.querySelector('.m-x').onclick = clearSel;
  const bf = card.querySelector('.m-book'), type = g.pitch ? 'pitch' : 'mh';
  const sync = () => {
    bk.in = bf.elements.in.value; bk.out = bf.elements.out.value;
    if (bk.in) bf.elements.out.min = bk.in;
    if (bk.in && bk.out && bk.out <= bk.in) { const d = new Date(bk.in + 'T12:00'); d.setDate(d.getDate() + 1); bk.out = bf.elements.out.value = isoDay(d); }
    bf.querySelector('output').textContent = bk.people;
    bf.querySelector('[data-d="-1"]').disabled = bk.people <= 1; bf.querySelector('[data-d="1"]').disabled = bk.people >= 6;
    bk.car = !!bf.elements.car?.checked;
    const q = window.ridauraQuote ? window.ridauraQuote(bk.in, bk.out, bk.people, type, bk.car) : { total: '', detail: '' };
    const est = bf.querySelector('.m-est');
    est.classList.toggle('has-total', !!q.total);
    est.hidden = p.group === 'ev'; // EV row: type and price unknown, the note above already says so
    est.querySelector('.m-est__lines').innerHTML = (q.lines || []).map(l => `<li><span>${l.label}</span><span>${l.value}</span></li>`).join('');
    est.querySelector('.m-est__total strong').textContent = q.total;
    est.querySelector('.m-est__note').textContent = q.total ? q.note : q.detail;
    // the price bar under the card: the total once both dates are in, else the nightly rate for this party
    const go = card.querySelector('.m-go'), r = window.ridauraNightly?.(bk.people, bk.car);
    if (type === 'pitch' && r) {
      card.querySelectorAll('[data-rate]').forEach(e => { e.textContent = r[e.dataset.rate]; });
      card.querySelectorAll('[data-per]').forEach(e => { e.textContent = bk.people === 1 ? tr('m_per1') : tr('m_per', { n: bk.people }); });
      const n = q.total ? Math.round((new Date(bk.out + 'T12:00') - new Date(bk.in + 'T12:00')) / 864e5) : 0;
      go.querySelector('.m-go__k').textContent = q.total ? tr('p_total') : tr('m_go_from');
      go.querySelector('strong').textContent = q.total || r.low;
      go.querySelector('.m-go__v').textContent = q.total ? (n === 1 ? tr('m_go_night1') : tr('m_go_nights', { n })) : tr('m_go_night');
      go.classList.toggle('has-total', !!q.total);
    }
  };
  enhanceDates(bf);
  bf.addEventListener('input', sync);
  bf.querySelectorAll('.m-step button').forEach(b => b.onclick = () => { bk.people = Math.max(1, Math.min(6, bk.people + +b.dataset.d)); sync(); });
  sync();
  bf.onsubmit = e => {
    e.preventDefault();
    const f = document.getElementById('calc');
    if (f) { f.elements.in.value = bk.in; f.elements.out.value = bk.out; f.elements.people.value = bk.people; f.elements.type.value = type; f.elements.car.checked = bk.car && type === 'pitch'; f.dispatchEvent(new Event('input')); }
    exitExplore();
    requestAnimationFrame(() => document.getElementById('preus').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' }));
  };
}
// ---------- card media: a main view and one or two thumbnails that swap into it ----------
// Pitches: photo and aerial. Mobile homes: photo, the live 3D interior, and aerial.
const shotsOf = g => (g.pitch ? ['photo', 'aerial'] : ['photo', 'iv', 'aerial']);
function shotHTML(s, i, g) {
  const cap = { photo: tr('m_ref'), aerial: tr('m_aerial'), iv: tr('m_iv') }[s];
  const lab = { photo: tr('m_show_photo'), aerial: tr('m_show_aerial'), iv: tr('m_show_iv') }[s];
  const inner = s === 'photo' ? `<img src="${g.pitch ? 'img/CAMPINGRIDAURA2024-101.jpg' : 'img/mh/CAMPINGRIDAURA2024-81.jpg'}" alt="" width="701" height="467">`
    : s === 'iv' ? '<img class="m-shot__poster" src="img/mh/MH_Croquis_0001.jpg" alt="" width="942" height="638"><div class="m-iv"></div><span class="m-shot__badge">3D</span>' : '';
  return `<figure class="m-shot" data-shot="${s}" data-slot="${i}">${inner}<figcaption>${cap}</figcaption><button class="m-swap" type="button" aria-label="${lab}"${i ? '' : ' tabindex="-1"'}></button></figure>`;
}
let iv = null, ivLoad = null;
async function liveInterior(on) {
  const fig = card.querySelector('[data-shot="iv"]');
  if (!on || !fig) { iv?.dispose(); iv = null; fig?.classList.remove('is-live'); return; }
  if (iv) return;
  ivLoad ||= import('./interior.js');
  const { mountInterior } = await ivLoad;
  if (fig.dataset.slot !== '0' || !fig.isConnected) return;
  iv = mountInterior(fig.querySelector('.m-iv'), { labels: true });
  fig.classList.add('is-live');
}
// the clicked thumbnail grows into the main view; the main view shrinks into the thumbnail's place
function swapShots(fig) {
  if (fig.dataset.slot === '0') return;
  const main = card.querySelector('.m-shot[data-slot="0"]'), slot = fig.dataset.slot;
  fig.classList.add('is-rising');
  main.dataset.slot = slot; fig.dataset.slot = '0';
  main.querySelector('.m-swap').tabIndex = 0; fig.querySelector('.m-swap').tabIndex = -1;
  let ended = false;
  const done = () => { if (ended) return; ended = true; fig.classList.remove('is-rising'); liveInterior(fig.dataset.shot === 'iv' && fig.dataset.slot === '0'); };
  setTimeout(done, 700); // if transitionend never fires (hidden tab, interrupted)
  if (main.dataset.shot === 'iv') liveInterior(false);
  if (REDUCE) done();
  else { const h = e => { if (e.target === fig && e.propertyName === 'transform') { fig.removeEventListener('transitionend', h); done(); } }; fig.addEventListener('transitionend', h); }
  main.querySelector('.m-swap').focus({ preventScroll: true });
}
function closeCard() { liveInterior(false); card.classList.remove('is-open'); card.setAttribute('aria-hidden', 'true'); root.classList.remove('has-card'); }
document.addEventListener('ridaura:lang', () => { if (selected && card.classList.contains('is-open')) renderCard(selected); });
function selectGroup(gid) { selected = null; activeGroup = activeGroup === gid ? null : gid; closeCard(); pick.value = ''; pickUI?.refresh(); paint(); }
function clearSel() { selected = null; activeGroup = null; closeCard(); pick.value = ''; pickUI?.refresh(); paint(); }
function frameAll() { flyTo(HOME(), 3); }

const pickRay = new THREE.Raycaster(), pp = new THREE.Vector2();
function hitAt(cx, cy) {
  const r = el.getBoundingClientRect();
  pp.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
  pickRay.setFromCamera(pp, camera); return pickRay.intersectObjects(meshes, false)[0]?.object || null;
}

// ---------- pointer input: mouse, pen, touch (one finger pan, two fingers pinch/twist/tilt) ----------
// Touch: the first finger down is the anchor. The map stays pinned under it (it pans the map when it moves);
// the second finger turns and zooms the map around it. Two fingers sliding up or down together tilt.
const pts = new Map(), order = [];
let drag = null, lastMove = 0;
el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('pointerdown', e => {
  enterExplore();
  el.setPointerCapture(e.pointerId);
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); order.push(e.pointerId);
  vel.set(0, 0);
  const orbit = mode === '3d' && (e.button === 2 || e.button === 1 || e.altKey);
  if (pts.size > 2) return; // a third finger is ignored
  drag = { kind: pts.size === 2 ? 'touch2' : orbit ? 'orbit' : 'pan', moved: 0 };
  if (pts.size === 2) drag.two = twoState();
  root.classList.add('is-dragging');
});
function twoState() {
  const a = pts.get(order[0]), b = pts.get(order[1]);
  return { ax: a.x, ay: a.y, d: Math.hypot(b.x - a.x, b.y - a.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
}
el.addEventListener('pointermove', e => {
  if (!drag || !pts.has(e.pointerId)) { hoverAt(e); return; }
  const prev = pts.get(e.pointerId), dx = e.clientX - prev.x, dy = e.clientY - prev.y;
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.kind === 'touch2') {
    if (e.pointerId !== order[0] && e.pointerId !== order[1]) return;
    const s = twoState(), o = drag.two, dAng = wrapPi(s.ang - o.ang), f = o.d / s.d;
    // both fingers going up or down together, spacing and angle unchanged: tilt
    drag.vy = drag.vy || {}; drag.vy[e.pointerId] = Math.abs(dy) > Math.abs(dx) * 1.5 ? Math.sign(dy) : 0;
    const together = drag.vy[order[0]] && drag.vy[order[0]] === drag.vy[order[1]] && Math.abs(s.d - o.d) < 4;
    if (mode === '3d' && together) orbitBy(0, -(s.my - o.my) * .006);
    else {
      if (e.pointerId === order[0]) panPx(s.ax - o.ax, s.ay - o.ay); // the anchor drags the map
      if (Math.abs(f - 1) > 1e-4) zoomAt(s.ax, s.ay, f);
      if (Math.abs(dAng) > 1e-4) rotateAt(s.ax, s.ay, dAng);
    }
    drag.two = s;
  } else if (drag.kind === 'orbit') orbitBy(-dx * .006, -dy * .005);
  else if (drag.kind === 'pan') {
    panPx(dx, dy);
    const now = performance.now(), dt = Math.max(8, now - lastMove); lastMove = now;
    vel.lerp(new THREE.Vector2(dx / dt, dy / dt), .5);
  }
});
function endPointer(e) {
  pts.delete(e.pointerId);
  const i = order.indexOf(e.pointerId); if (i >= 0) order.splice(i, 1); // the next finger becomes the anchor
  if (!drag) return;
  if (drag.moved < 6 && e.type === 'pointerup' && pts.size === 0) {
    const hit = hitAt(e.clientX, e.clientY); hit ? selectParcel(hit.userData.p) : clearSel();
  }
  if (pts.size === 0) {
    if (drag.kind !== 'pan' || performance.now() - lastMove > 80) vel.set(0, 0);
    drag = null; root.classList.remove('is-dragging');
  } else if (pts.size === 1) drag = { kind: 'pan', moved: 99 };
  else if (i < 2) drag = { kind: 'touch2', moved: 99, two: twoState() };
}
el.addEventListener('pointerup', endPointer);
el.addEventListener('pointercancel', endPointer);
function hoverAt(e) {
  const hit = e.pointerType === 'mouse' ? hitAt(e.clientX, e.clientY) : null;
  if (hit === hover) return;
  hover = hit; paint();
  el.style.cursor = hover ? 'pointer' : '';
  hoverChip.classList.toggle('show', !!hover);
  if (hover) hoverChip.textContent = `${hover.userData.p.id}  ${zShort(hover.userData.p.group)}`;
}
el.addEventListener('pointerleave', () => { if (hover) { hover = null; paint(); hoverChip.classList.remove('show'); } });

// wheel: the page scrolls until the visitor is exploring; then the mouse wheel zooms to the cursor,
// trackpad two-finger scroll pans, pinch zooms, Alt or Shift + scroll orbits
el.addEventListener('wheel', e => {
  if (!exploring && !e.ctrlKey) return;
  e.preventDefault();
  if (!exploring) enterExplore();
  const px = e.deltaMode === 1 ? 16 : 1, dx = e.deltaX * px, dy = e.deltaY * px;
  const notch = e.deltaMode === 1 || (dx === 0 && Math.abs(dy) >= 50 && Number.isInteger(dy));
  if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(dy * .011));
  else if (notch) zoomAt(e.clientX, e.clientY, Math.exp(Math.sign(dy) * .2));
  else if (e.altKey || e.shiftKey) orbitBy(-dx * .006, -dy * .004);
  else panPx(-dx, -dy);
}, { passive: false });
let gs = 1, gr = 0;
el.addEventListener('gesturestart', e => { e.preventDefault(); enterExplore(); gs = e.scale; gr = e.rotation; });
el.addEventListener('gesturechange', e => {
  e.preventDefault(); zoomAt(e.clientX, e.clientY, gs / e.scale); gs = e.scale;
  orbitBy(THREE.MathUtils.degToRad(e.rotation - gr), 0); gr = e.rotation;
});
el.addEventListener('dblclick', e => {
  const hit = hitAt(e.clientX, e.clientY);
  if (hit) return selectParcel(hit.userData.p);
  const p = groundAt(e.clientX, e.clientY); if (p) flyTo({ t: p, d: goal.d * .5 }, 3.5);
});

// ---------- keyboard: held keys move continuously, Shift = faster ----------
const held = new Set();
const MOVE_KEYS = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd', 'q', 'e', 'r', 'f', '+', '=', '-', '_', 'pageup', 'pagedown'];
el.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (e.metaKey || e.ctrlKey) return;
  if (k === 'enter' && !exploring) { e.preventDefault(); return enterExplore(); }
  if (MOVE_KEYS.includes(k)) { e.preventDefault(); if (!exploring) enterExplore(); held.add(k); return; }
  const once = {
    n: () => flyTo({ az: northAz() }, 4),
    c: () => (selected ? selectParcel(selected) : frameAll()),
    h: frameAll, home: frameAll, '0': frameAll,
    '2': () => setMode('2d'), '3': () => setMode('3d'),
    m: () => setLook(!sat),
    escape: () => (help(null) ? null : selected ? clearSel() : exitExplore()),
    '?': () => help(true), '/': () => help(true),
  };
  if (once[k]) { e.preventDefault(); once[k](); }
});
el.addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
el.addEventListener('blur', () => { for (const k of [...held]) if (k !== 'shift') held.delete(k); });
addEventListener('keydown', e => {
  if (e.key === 'Shift') held.add('shift');
  if (e.key === 'Escape' && exploring && document.activeElement !== el && !help(null)) exitExplore();
});
addEventListener('keyup', e => { if (e.key === 'Shift') held.delete('shift'); });
function keyStep(dt) {
  if (!held.size) return;
  const H = k => (held.has(k) ? 1 : 0), fast = held.has('shift') ? 2.4 : 1, pan = 520 * dt * fast;
  const x = H('arrowright') + H('d') - H('arrowleft') - H('a'), y = H('arrowdown') + H('s') - H('arrowup') - H('w');
  if (x || y) panPx(-x * pan, -y * pan);
  const rot = H('q') - H('e'); if (rot) orbitBy(rot * 1.5 * dt * fast, 0);
  const tilt = H('f') - H('r') + H('pagedown') - H('pageup'); if (tilt) orbitBy(0, tilt * .9 * dt);
  const z = H('-') + H('_') - H('+') - H('='); if (z) { goal.d *= Math.exp(z * 1.4 * dt * fast); clampGoal(); smooth = 10; }
}

// ---------- toolbar, look, mode, help ----------
let lookT = 1;
function setLook(v) {
  sat = v; root.classList.toggle('is-sat', sat);
  root.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.look === 'sat') === sat)));
  lookT = 0; paint();
}
function setMode(m) {
  mode = m;
  root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  flyTo({ pol: mode === '2d' ? .001 : POL_3D, az: mode === '2d' ? northAz() : goal.az }, 4);
}
const helpEl = root.querySelector('.m-help');
function help(v) {
  if (v === null) { const was = helpEl.classList.contains('is-open'); if (was) help(false); return was; }
  const open = v ?? !helpEl.classList.contains('is-open');
  helpEl.classList.toggle('is-open', open); helpEl.setAttribute('aria-hidden', String(!open));
  root.querySelector('[data-act="help"]').setAttribute('aria-expanded', String(open));
  return open;
}
helpEl.querySelector('.m-x').addEventListener('click', () => help(false));
root.querySelector('.m-bar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mode) return setMode(b.dataset.mode);
  if (b.dataset.look) return setLook(b.dataset.look === 'sat');
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  ({ in: () => zoomAt(cx, cy, .6), out: () => zoomAt(cx, cy, 1.6), left: () => orbitBy(Math.PI / 6, 0), right: () => orbitBy(-Math.PI / 6, 0),
     reset: frameAll, help: () => help() })[b.dataset.act]?.();
});
root.querySelector('.m-compass').addEventListener('click', () => flyTo({ az: northAz() }, 4));

// picker + zones
const sorted = [...PARCELS].sort((a, b) => a.id.localeCompare(b.id, 'ca', { numeric: true }));
function fillPicker() {
  pick.innerHTML = `<option value="">${tr('m_find')}</option>` + Object.entries(GROUPS).map(([k, g]) =>
    `<optgroup label="${zName(k)}">${sorted.filter(p => p.group === k).map(p => `<option>${p.id}</option>`).join('')}</optgroup>`).join('');
  if (selected) pick.value = selected.id;
  pickUI?.refresh();
}
let pickUI = null;
fillPicker(); document.addEventListener('ridaura:lang', fillPicker);
pickUI = enhanceSelect(pick, { search: true, grid: true, placeholder: tr('m_find') });
pick.addEventListener('change', () => { const p = PARCELS.find(q => q.id === pick.value); p ? selectParcel(p) : clearSel(); });
legend.innerHTML = Object.entries(GROUPS).map(([k, g]) =>
  `<li><button data-g="${k}" aria-pressed="false"><i style="background:${g.color}"></i><span>${zName(k)}</span></button></li>`).join('');
document.addEventListener('ridaura:lang', () => legend.querySelectorAll('button[data-g] > span').forEach(s => { s.textContent = zName(s.parentElement.dataset.g); }));
legend.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  selectGroup(b.dataset.g);
  if (activeGroup) {
    const ps = PARCELS.filter(p => p.group === activeGroup);
    const xs = ps.map(p => p.x + p.w / 2), ys = ps.map(p => p.y + p.h / 2);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const span = Math.max(Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * 2);
    flyTo({ t: new THREE.Vector3(wx(cx), 0, wz(cy)), d: THREE.MathUtils.clamp(span * 1.6, 220, 900) }, 3);
  }
});

// ---------- scale bar (true metres) ----------
const scaleEl = root.querySelector('.m-scale'), scaleBar = scaleEl.querySelector('i'), scaleTxt = scaleEl.querySelector('span');
let lastNice = 0;
function updateScale() {
  const h = el.clientHeight || 1, mpp = 2 * cur.d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / h * M_PER_PX;
  const nice = [5, 10, 20, 25, 50, 100, 200, 250, 500].find(v => v / mpp >= 60) || 500;
  scaleBar.style.transform = `scaleX(${(nice / mpp / 120).toFixed(3)})`;
  if (nice !== lastNice) { scaleTxt.textContent = `${nice} m`; lastNice = nice; }
}

// ---------- frame loop ----------
const needle = root.querySelector('.m-compass i'), tmp = new THREE.Vector3();
let last = performance.now(), idle = 0, visible = true;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!visible) return;
  keyStep(dt);
  if (!drag && vel.lengthSq() > 1e-4) { panPx(vel.x * 16, vel.y * 16); vel.multiplyScalar(Math.exp(-dt * 5)); }
  idle = drag || held.size || exploring ? 0 : idle + dt;
  if (!REDUCE && !exploring && idle > 2.5) goal.az += dt * .035;
  const k = REDUCE ? 1 : 1 - Math.exp(-dt * smooth);
  cur.t.lerp(goal.t, k); cur.d += (goal.d - cur.d) * k; cur.az += (goal.az - cur.az) * k; cur.pol += (goal.pol - cur.pol) * k;
  if (Math.abs(goal.d - cur.d) < .5 && cur.t.distanceToSquared(goal.t) < .25) smooth = 9;
  place(camera, cur);
  const pk = REDUCE ? 1 : 1 - Math.exp(-dt * 10);
  for (const m of meshes) {
    const u = m.userData;
    if (u.delay > 0) { u.delay -= dt * 1000; continue; }
    u.h += (u.hGoal - u.h) * pk; m.scale.y = u.h; m.position.y = 2 + u.h / 2;
    u.col.lerp(u.colGoal, pk); u.side.color.copy(u.col);
    u.topCol.lerp(u.topGoal, pk); u.top.color.copy(u.topCol);
    u.op += (u.opGoal - u.op) * pk; u.side.opacity = u.op; u.top.opacity = Math.min(1, u.op + .08);
  }
  lookT = Math.min(1, lookT + dt * (REDUCE ? 99 : 3));
  satGroup.visible = sat; modelOnly.forEach(m => { m.visible = !sat; });
  edgeMat.opacity = sat ? .9 : .45;
  if (pulseT >= 0 && selected) {
    pulseT += dt;
    const u = (pulseT % 1.1) / 1.1, s = Math.max(selected.w, selected.h) * (.7 + u * 1.6);
    pulse.position.set(wx(selected.x + selected.w / 2), 2.4, wz(selected.y + selected.h / 2));
    pulse.scale.set(s, s, s); pulse.material.opacity = (1 - u) * .9;
    if (pulseT > 3.3 || REDUCE) { pulseT = -1; pulse.material.opacity = 0; }
  }
  const w = el.clientWidth, h = el.clientHeight;
  for (const L of labels) {
    tmp.copy(L.v).project(camera);
    const on = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
    let o = 0;
    if (on) o = L.kind === 'zone' ? (activeGroup ? (L.n.dataset.g === activeGroup && !selected ? 1 : 0) : THREE.MathUtils.smoothstep(cur.d, 950, 1150))
      : L.kind === 'place' ? 1 - THREE.MathUtils.smoothstep(cur.d, 900, 1150) : 1;
    L.n.style.opacity = o.toFixed(2);
    if (o > 0) L.n.style.transform = `translate3d(${((tmp.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tmp.y) / 2 * h).toFixed(1)}px, 0) translate(-50%, -50%)`;
  }
  if (hover) {
    tmp.set(hover.position.x, 4 + hover.userData.h, hover.position.z).project(camera);
    hoverChip.style.transform = `translate3d(${((tmp.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tmp.y) / 2 * h).toFixed(1)}px, 0) translate(-50%, -140%)`;
  }
  needle.style.transform = `rotate(${THREE.MathUtils.radToDeg(cur.az).toFixed(1)}deg)`;
  updateScale();
  renderer.render(scene, camera);
}
function size() { const { clientWidth: w, clientHeight: h } = canvasBox; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
new ResizeObserver(size).observe(canvasBox); size();
const h0 = HOME();
goal.t.copy(h0.t); goal.d = h0.d; goal.az = h0.az; goal.pol = h0.pol;
cur.t.copy(h0.t); cur.d = REDUCE ? h0.d : h0.d * 1.4; cur.az = REDUCE ? 0 : -.5; cur.pol = REDUCE ? h0.pol : .5;
smooth = 1.6; // opening fly-in
setLook(true);
try { const mine = PARCELS.find(p => p.id === localStorage.getItem('ridaura.pitch')); if (mine) { selected = mine; activeGroup = mine.group; } else localStorage.removeItem('ridaura.pitch'); } catch {}
paint();
renderer.setAnimationLoop(frame);
document.fonts.load(`${NUM.weight} 48px Manrope`).then(() => {
  for (const mm of meshes) { const old = mm.userData.top.map; mm.userData.top.map = numberTex(mm.userData.p, mm.userData.pl); mm.userData.top.needsUpdate = true; old.dispose(); }
  window.ridauraMap.numSize = NUM_SIZE;
});
root.querySelectorAll('.m-chrome, .m-help').forEach(n => { n.hidden = false; });
root.classList.add('ready');
window.ridauraMap = { _s: { cur, goal }, _ground: groundAt, select: id => { const p = PARCELS.find(q => q.id === id); if (p) { enterExplore(); selectParcel(p); } }, enterExplore, exitExplore };
if (location.hash === '#mapa-mh') setTimeout(() => { enterExplore(); legend.querySelector('button[data-g="mh"]')?.click(); }, REDUCE ? 0 : 600);
document.querySelectorAll('[data-explore-link]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); enterExplore(); }));

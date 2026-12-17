// Mobile-home interior, modelled piece by piece on the campsite's cutaway render (img/mh/MH_Croquis_0001.jpg).
// About 8.4 × 4 m. Layout read from the render: bathroom front-left, double bedroom back-left with the beige
// headboard wall, navy L-sofa and dining table in the middle, kitchen peninsula with hob, sink and fridge,
// WC behind it, twin room at the right end. Walls facing the camera drop to 1 m, as in the render.
// mountInterior(container, { interactive, labels, autoRotate }) → { dispose, flyTo(room) }
// flyTo(room) also focuses the room: the room stays solid, walls drop to about half, the rest fades.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tr = (k, v) => (window.ridaura ? window.ridaura.t(k, v) : k);

export const ROOMS = {
  bath: { x: -3.4, z: 1.15, k: 'r_bath' },
  double: { x: -2.6, z: -1.0, k: 'r_double' },
  living: { x: -0.2, z: -0.4, k: 'r_living' },
  kitchen: { x: 1.65, z: -0.1, k: 'r_kitchen' },
  wc: { x: 1.42, z: -1.45, k: 'r_wc' },
  twin: { x: 3.3, z: -0.6, k: 'r_twin' },
};
// floor area of each room [x0, x1, z0, z1]; checked in this order
const AREAS = [
  ['bath', -4.3, -2.6, .35, 2.1], ['double', -4.3, -1.25, -2.1, .35], ['wc', 1.0, 1.85, -2.1, -.9],
  ['kitchen', 1.0, 2.38, -2.1, 2.1], ['twin', 2.38, 4.3, -2.1, 2.1], ['living', -2.6, 1.0, -2.1, 2.1],
];
const areaAt = (x, z) => (AREAS.find(([, x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1) || ['living'])[0];

const L = 8.4, W = 4, H = 2.3, T = 0.1, CUT = 1.0;

// ---------- canvas textures ----------
function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
// CC0 scanned materials from Poly Haven (colour, surface relief and shine maps), shared across meshes
const PBR = new URL('img/pbr/', import.meta.url).href, texLoader = new THREE.TextureLoader(), pbrCache = {};
// HDRIs ship as PNGs carrying raw RGBE bytes (alpha = shared exponent); read the bytes directly,
// since a canvas would premultiply alpha and corrupt them. The converter writes one unfiltered IDAT chunk.
async function loadRGBE(url) {
  const b = new Uint8Array(await (await fetch(url)).arrayBuffer()), v = new DataView(b.buffer);
  let p = 8, w = 0, h = 0; const parts = [];
  while (p < b.length) {
    const len = v.getUint32(p), type = String.fromCharCode(...b.subarray(p + 4, p + 8));
    if (type === 'IHDR') { w = v.getUint32(p + 8); h = v.getUint32(p + 12); }
    if (type === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + len));
    p += 12 + len;
  }
  const raw = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const f = new Uint16Array(w * h * 4), row = w * 4 + 1, half = THREE.DataUtils.toHalfFloat, one = half(1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * row + 1 + x * 4, o = (y * w + x) * 4, e = raw[i + 3], m = e ? Math.pow(2, e - 136) : 0;
    f[o] = half(Math.min(65000, raw[i] * m)); f[o + 1] = half(Math.min(65000, raw[i + 1] * m)); f[o + 2] = half(Math.min(65000, raw[i + 2] * m)); f[o + 3] = one;
  }
  const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.flipY = true;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
function pbr(name, rx, ry, rot = 0, maps = ['diff', 'nor', 'rough']) {
  const out = {};
  for (const k of maps) {
    const key = name + k;
    let entry = pbrCache[key];
    if (!entry) { entry = pbrCache[key] = { copies: [], base: null }; entry.base = texLoader.load(`${PBR}${name}_${k}_512.jpg`, () => entry.copies.forEach(c => { c.image = entry.base.image; c.needsUpdate = true; })); }
    const t = entry.base.clone(); if (!entry.base.image) entry.copies.push(t); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.rotation = rot; t.center.set(.5, .5); t.anisotropy = 8;
    if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace;
    out[{ diff: 'map', nor: 'normalMap', rough: 'roughnessMap' }[k]] = t;
  }
  return out;
}
function textures() {
  return {
    tile: canvasTex(256, (x, s) => { // 60 cm dark grey tiles, light grout, faint mottling
      x.fillStyle = '#5d5f60'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${rnd(.02, .06)})`; x.fillRect(rnd(0, s), rnd(0, s), rnd(2, 9), rnd(2, 9)); }
      x.strokeStyle = '#9a9b99'; x.lineWidth = 3; x.strokeRect(0, 0, s, s);
    }, L / 0.6, W / 0.6),
    clad: canvasTex(256, (x, s) => { // light oak cladding, 15 cm planks
      for (let i = 0; i < 8; i++) {
        x.fillStyle = `hsl(30, ${rnd(32, 40)}%, ${rnd(62, 69)}%)`; x.fillRect(0, i * s / 8, s, s / 8);
        for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(150,120,90,${rnd(.05, .14)})`; x.beginPath(); const y = i * s / 8 + rnd(2, s / 8 - 2); x.moveTo(0, y); x.bezierCurveTo(s / 3, y + rnd(-2, 2), 2 * s / 3, y + rnd(-2, 2), s, y); x.stroke(); }
        x.fillStyle = 'rgba(110,90,70,.35)'; x.fillRect(0, (i + 1) * s / 8 - 2, s, 2);
      }
    }),
    wood: canvasTex(256, (x, s) => { // pale washed wood
      x.fillStyle = '#e9dfcd'; x.fillRect(0, 0, s, s);
      for (let k = 0; k < 70; k++) { x.strokeStyle = `rgba(160,135,105,${rnd(.05, .16)})`; x.lineWidth = rnd(.5, 1.6); x.beginPath(); const y = rnd(0, s); x.moveTo(0, y); x.bezierCurveTo(s / 3, y + rnd(-4, 4), 2 * s / 3, y + rnd(-4, 4), s, y + rnd(-2, 2)); x.stroke(); }
    }),
    whitewood: canvasTex(256, (x, s) => { // white-washed cabinet fronts
      x.fillStyle = '#efece6'; x.fillRect(0, 0, s, s);
      for (let k = 0; k < 60; k++) { x.strokeStyle = `rgba(150,140,125,${rnd(.04, .1)})`; x.beginPath(); const xx = rnd(0, s); x.moveTo(xx, 0); x.bezierCurveTo(xx + rnd(-3, 3), s / 3, xx + rnd(-3, 3), 2 * s / 3, xx, s); x.stroke(); }
    }),
    speckle: canvasTex(256, (x, s) => { // speckled light grey table top and drainer
      x.fillStyle = '#d9dad8'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '90,90,90' : '255,255,255'},${rnd(.15, .4)})`; x.fillRect(rnd(0, s), rnd(0, s), 1.4, 1.4); }
    }),
    stripes: canvasTex(128, (x, s) => { // living-room curtain: white, greys, a yellow thread
      const cols = ['#f3f2ee', '#9fa3a6', '#f3f2ee', '#d8b43a', '#f3f2ee', '#6f7477', '#e6e4de', '#b8bcbf'];
      cols.forEach((c, i) => { x.fillStyle = c; x.fillRect(i * s / cols.length, 0, s / cols.length + 1, s); });
    }, 3, 1),
    sand: canvasTex(256, (x, s) => { // sandy pine-needle ground
      x.fillStyle = '#cfbb98'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '120,95,60' : '255,250,235'},${rnd(.05, .18)})`; x.fillRect(rnd(0, s), rnd(0, s), rnd(1, 3), rnd(1, 3)); }
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(110,130,70,${rnd(.08, .2)})`; x.beginPath(); x.arc(rnd(0, s), rnd(0, s), rnd(6, 22), 0, 7); x.fill(); }
    }, 10, 10),
    net: canvasTex(64, (x, s) => { // knitted shade net
      x.fillStyle = 'rgba(70,74,78,.82)'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < s; i += 4) for (let j = 0; j < s; j += 4) if ((i + j) % 8) { x.clearRect(i, j, 2, 2); }
    }, 18, 10),
    concrete: canvasTex(256, (x, s) => {
      x.fillStyle = '#c9c7c2'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 2000; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '90,90,90' : '255,255,255'},${rnd(.03, .09)})`; x.fillRect(rnd(0, s), rnd(0, s), rnd(1, 4), rnd(1, 4)); }
    }, 3, 2),
    linen: canvasTex(128, (x, s) => {
      x.fillStyle = '#cdbfa4'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(255,255,255,${rnd(.03, .1)})`; x.fillRect(rnd(0, s), rnd(0, s), rnd(1, 3), 1); }
    }, 3, 3),
  };
}

function buildScene() {
  const tx = textures();
  const scene = new THREE.Scene();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
  const mat = {
    floor: M('#b9b9b7', { ...pbr('large_floor_tiles_02', (L - .2) / 2.4, (W - .2) / 2.4), roughness: .8, normalScale: new THREE.Vector2(.6, .6) }),
    wall: M('#f6f5f2', { roughness: .9 }), cap: M('#ffffff', { roughness: .7 }),
    beige: M('#cbbba3', { roughness: .95 }), yellow: M('#d6b84a'), headboard: M('#bdbcb8', { roughness: .9 }),
    sofa: M('#2b5873', { ...pbr('denmin_fabric_02', 2, 2, 0, ['nor', 'rough']), roughness: 1 }), plinth: M('#e6dccb', { roughness: .8 }),
    bed: M('#ffffff', { map: tx.linen, roughness: 1 }), pillow: M('#d4c7ad', { roughness: 1 }), mattress: M('#ece6da', { roughness: 1 }),
    white: M('#fbfbf9', { roughness: .35 }), whitewood: M('#ffffff', { map: tx.whitewood, roughness: .7 }),
    wood: M('#ffffff', { map: tx.wood, roughness: .75 }), chair: M('#e6d8bd', { roughness: .7 }),
    speckle: M('#ffffff', { map: tx.speckle, roughness: .6 }), top: M('#5c5f61', { roughness: .45 }),
    steel: M('#c9ccce', { metalness: .85, roughness: .28 }), black: M('#1f2224', { roughness: .5 }), dark: M('#2b3134', { roughness: .6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#dfe9ec', roughness: .05, transparent: true, opacity: .28, depthWrite: false }),
    pane: new THREE.MeshPhysicalMaterial({ color: '#cfdde2', roughness: .1, transparent: true, opacity: .45, depthWrite: false }),
    smoked: new THREE.MeshPhysicalMaterial({ color: '#2a2e30', roughness: .1, transparent: true, opacity: .55, depthWrite: false }),
    ghost: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .32, depthWrite: false }),
    line: new THREE.LineBasicMaterial({ color: '#1e2224' }),
    curtainDark: M('#6c6b66', { roughness: 1, side: THREE.DoubleSide }), curtain: M('#ffffff', { map: tx.stripes, roughness: 1, side: THREE.DoubleSide }),
    plant: M('#4f7d3e', { roughness: .9 }), pot: M('#f2f1ee', { roughness: .5 }),
    sand: M('#e3d6bf', { ...pbr('forrest_ground_01', 9, 9), roughness: 1 }), concrete: M('#ffffff', { ...pbr('concrete_floor_02', 1.4, .8), roughness: 1, normalScale: new THREE.Vector2(.5, .5) }),
    timber: M('#b58a5c', { map: tx.wood, roughness: .8 }), anthracite: M('#33373a', { roughness: .6 }), roof: M('#4a4f53', { roughness: .7 }),
    net: new THREE.MeshStandardMaterial({ map: tx.net, transparent: true, alphaTest: .05, side: THREE.DoubleSide, roughness: 1, depthWrite: false }),
    bark: M('#6e5b4a', { roughness: 1 }), pine: M('#4a6638', { roughness: 1 }), cypress: M('#4d6b3a', { roughness: 1, flatShading: true }),
    outdoor: M('#3c4144', { roughness: .55 }),
  };
  const cladMat = (w, h) => M('#fff3e2', { ...pbr('laminate_floor_02', h / 1.6, w / 1.6, Math.PI / 2), roughness: 1, normalScale: new THREE.Vector2(1.2, 1.2) });

  const house = new THREE.Group(); scene.add(house);
  const mesh = (geo, m, x, y, z, parent = house) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const B = (w, h, d, m, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const R = (w, h, d, r, m, x, y, z, p) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z, p);
  const C = (rt, rb, h, m, x, y, z, p, seg = 32) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, p);
  // see-through cabinet with a dark outline, as the render draws wall units and the fridge
  const ghost = (w, h, d, x, y, z, shelves = 0, p = house) => {
    const g = new THREE.BoxGeometry(w, h, d), o = new THREE.Mesh(g, mat.ghost); o.position.set(x, y, z); o.renderOrder = 2; p.add(o);
    o.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), mat.line));
    for (let i = 1; i <= shelves; i++) { const ln = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, .001, d)), mat.line); ln.position.y = -h / 2 + i * h / (shelves + 1); o.add(ln); }
    return o;
  };

  // ---------- floor, chassis, soft drop shadow ----------
  B(L + .06, .22, W + .06, mat.plinth, 0, -.12, 0).userData.keep = true;
  B(L - 2 * T, .02, W - 2 * T, mat.floor, 0, 0, 0).userData.keep = true;
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .16 }));
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = -.23; catcher.receiveShadow = true; scene.add(catcher);

  // ---------- outer walls: a lower band always, the upper band folds down when the wall faces the camera ----------
  const walls = [];
  function outerWall(len, holes, place, extra) {
    const g = new THREE.Group(); g.userData.struct = true; place(g); house.add(g);
    const lower = new THREE.Group(), upper = new THREE.Group(); upper.position.y = CUT; g.add(lower, upper);
    const seg = (u0, u1, y0, y1, parent) => {
      if (u1 - u0 < .005 || y1 - y0 < .005) return;
      const w = u1 - u0, h = y1 - y0, oy = parent === upper ? CUT : 0;
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, T), [mat.wall, mat.wall, mat.cap, mat.wall, mat.wall, cladMat(w, h)]);
      o.position.set((u0 + u1) / 2, (y0 + y1) / 2 - oy, 0); o.castShadow = o.receiveShadow = true; parent.add(o);
    };
    let u = -len / 2;
    for (const [a, b, sill, head] of [...[...holes].sort((p, q) => p[0] - q[0]), [len / 2, len / 2, 0, 0]]) {
      seg(u, a, 0, CUT, lower); seg(u, a, CUT, H, upper);
      if (b > a) {
        if (sill > 0) { seg(a, b, 0, Math.min(sill, CUT), lower); seg(a, b, CUT, sill, upper); }
        seg(a, b, Math.max(head, CUT), H, upper);
        frame(a, b, sill, head, lower, upper);
      }
      u = Math.max(u, b);
    }
    extra?.(lower, upper);
    walls.push({ upper, s: 1 });
  }
  // white PVC frames and glass; windows tilt their sash inward a little, as in the render
  function frame(a, b, sill, head, lower, upper) {
    const put = (w, h, d, m, x, y, z) => { const p = y >= CUT ? upper : lower; B(w, h, d, m, x, y - (p === upper ? CUT : 0), z, p); };
    const f = .05, cx = (a + b) / 2, w = b - a;
    if (sill === 0) { // door: posts and head, glazed leaves split at the cut
      for (const x of [a + f / 2, b - f / 2]) { put(f, CUT, T + .02, mat.cap, x, CUT / 2, 0); put(f, head - CUT, T + .02, mat.cap, x, (CUT + head) / 2, 0); }
      put(w, f, T + .02, mat.cap, cx, head - f / 2, 0);
      if (w > 1) { put(f, CUT, T, mat.cap, cx, CUT / 2, 0); put(f, head - CUT, T, mat.cap, cx, (CUT + head) / 2, 0); }
      put(w - 2 * f, CUT - .02, .02, mat.pane, cx, CUT / 2, 0); put(w - 2 * f, head - CUT - f, .02, mat.pane, cx, (CUT + head) / 2, 0);
      return;
    }
    const h = head - sill, my = (sill + head) / 2;
    put(w, f, T + .03, mat.cap, cx, sill + f / 2, 0); put(w, f, T + .03, mat.cap, cx, head - f / 2, 0);
    put(f, h, T + .03, mat.cap, a + f / 2, my, 0); put(f, h, T + .03, mat.cap, b - f / 2, my, 0);
    const sash = new THREE.Group(); sash.position.set(cx, sill + f - CUT, .03); sash.rotation.x = .16; upper.add(sash);
    const sw = w - 2 * f, sh = h - 2 * f, sf = .045;
    B(sw, sf, .04, mat.cap, 0, sf / 2, 0, sash); B(sw, sf, .04, mat.cap, 0, sh - sf / 2, 0, sash);
    B(sf, sh, .04, mat.cap, -sw / 2 + sf / 2, sh / 2, 0, sash); B(sf, sh, .04, mat.cap, sw / 2 - sf / 2, sh / 2, 0, sash);
    B(sw - 2 * sf, sh - 2 * sf, .01, mat.pane, 0, sh / 2, 0, sash);
  }
  // curtain: a wavy panel hanging from a black rod, on the interior side (local +z), beside the window
  function curtain(parent, u0, u1, top, drop, m, gather = 1) {
    const rod = C(.012, .012, u1 - u0 + .3, mat.black, (u0 + u1) / 2, top - CUT, .12, parent, 10); rod.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) C(.022, .022, .03, mat.black, (u0 + u1) / 2 + s * ((u1 - u0) / 2 + .15), top - CUT, .12, parent, 12).rotation.z = Math.PI / 2;
    const w = .34 * gather, geo = new THREE.PlaneGeometry(w, drop, 24, 6), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin((x / w) * Math.PI * 7) * .035 * (1 - (y / drop - .5) * .25)); }
    geo.computeVertexNormals();
    const c = new THREE.Mesh(geo, m); c.position.set(u0 - .02, top - drop / 2 - .03 - CUT, .13); c.castShadow = true; parent.add(c);
  }

  // back wall (z = -2): beige headboard wall, yellow strip, striped-curtain window, small WC window, twin window
  outerWall(L, [[-.62, .38, CUT, 2.0], [1.15, 1.62, 1.25, 2.0], [2.95, 3.85, CUT, 2.0]], g => { g.position.set(0, 0, -W / 2 + T / 2); }, (lo, up) => {
    B(2.05, CUT, .012, mat.beige, -2.37, CUT / 2, T / 2 + .006, lo); B(2.05, H - CUT, .012, mat.beige, -2.37, (H - CUT) / 2, T / 2 + .006, up);
    B(.16, CUT, .014, mat.yellow, -1.27, CUT / 2, T / 2 + .007, lo); B(.16, H - CUT, .014, mat.yellow, -1.27, (H - CUT) / 2, T / 2 + .007, up);
    B(1.75, .55, .04, mat.headboard, -2.37, .78, T / 2 + .03, lo);
    B(.5, .03, .14, mat.dark, -2.85, 1.72 - CUT, T / 2 + .07, up); B(.5, .03, .14, mat.dark, -1.9, 1.6 - CUT, T / 2 + .07, up);
    curtain(up, -.62, .38, 2.12, 1.05, mat.curtain, 1.3);
    curtain(up, 2.95, 3.85, 2.12, 1.15, mat.curtainDark);
  });
  // front wall (z = +2): local u runs from +x to -x
  outerWall(L, [[-.75, .45, 0, 2.05], [-2.0, -1.2, CUT, 1.95], [.9, 1.75, CUT, 1.95], [3.05, 3.65, 1.45, 1.95], [-3.9, -3.05, CUT, 1.95]], g => { g.position.set(0, 0, W / 2 - T / 2); g.rotation.y = Math.PI; });
  // left end (x = -4.2): bedroom window with a dark curtain; local u = -z
  outerWall(W, [[.65, 1.4, CUT, 2.0]], g => { g.position.set(-L / 2 + T / 2, 0, 0); g.rotation.y = Math.PI / 2; }, (lo, up) => { curtain(up, .65, 1.4, 2.12, 1.15, mat.curtainDark); });
  // right end (x = +4.2): twin-room window; local u = z
  outerWall(W, [[-.55, .25, CUT, 2.0]], g => { g.position.set(L / 2 - T / 2, 0, 0); g.rotation.y = -Math.PI / 2; });

  // ---------- partitions, cut at 1 m like the render, with open white doors ----------
  const part = (x1, z1, x2, z2, gaps = []) => {
    const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
    const g = new THREE.Group(); g.userData.struct = true; g.position.set(x1, 0, z1); g.rotation.y = -ang; house.add(g);
    let u = 0;
    for (const [a, b] of [...gaps, [len, len]]) { if (a > u) B(a - u, CUT, .07, mat.wall, (u + a) / 2, CUT / 2, 0, g); u = b; }
    return g;
  };
  const door = (g, u, open, w = .68, side = 1) => {
    const h = new THREE.Group(); h.position.set(u, 0, 0); h.rotation.y = open; g.add(h);
    B(w, CUT - .02, .035, mat.white, side * w / 2, (CUT - .02) / 2, 0, h);
    C(.012, .012, .1, mat.steel, side * (w - .07), .9, .04, h, 8).rotation.z = Math.PI / 2;
  };
  door(part(-4.15, .35, -1.25, .35, [[1.25, 1.95]]), 1.95, -1.25, .68, -1);
  part(-1.25, -1.95, -1.25, .35);
  door(part(-2.6, .35, -2.6, 1.95, [[.65, 1.35]]), 1.35, 1.05, .68, -1);
  part(1.0, -1.95, 1.0, -.9);
  door(part(1.0, -.9, 1.85, -.9, [[.1, .72]]), .1, -1.1);
  part(1.85, -1.95, 1.85, -.9);
  door(part(2.38, -1.05, 2.38, 1.95, [[2.1, 2.85]]), 2.85, -1.35, .7, -1);

  // ---------- bathroom: black-framed shower, basin unit, mirror cabinet ----------
  const sx = -3.72, sz = 1.48, sw = .85, fr = .03;
  B(sw, .06, sw, mat.white, sx, .04, sz);
  for (const [x, z] of [[sx + sw / 2, sz - sw / 2], [sx + sw / 2, sz + sw / 2], [sx - sw / 2 + .02, sz - sw / 2]]) B(fr, 2.0, fr, mat.black, x, 1.06, z);
  B(sw, fr, fr, mat.black, sx, 2.05, sz - sw / 2); B(fr, fr, sw, mat.black, sx + sw / 2, 2.05, sz);
  B(sw - fr, 1.95, .008, mat.glass, sx, 1.05, sz - sw / 2);
  const sd = new THREE.Group(); sd.position.set(sx + sw / 2, 0, sz + sw / 2); sd.rotation.y = .65; house.add(sd);
  B(.012, 1.9, sw * .6, mat.smoked, 0, 1.05, -sw * .3, sd);
  C(.07, .07, .015, mat.steel, sx - .2, 1.98, sz - .1, house, 20);
  R(.62, .58, .42, .02, mat.whitewood, -3.02, .5, 1.68); B(.6, .12, .4, mat.wood, -3.02, .3, 1.68);
  R(.58, .1, .44, .03, mat.white, -3.02, .84, 1.66);
  C(.012, .012, .16, mat.steel, -3.02, .95, 1.84, house, 8).rotation.x = .4;
  ghost(.55, .55, .14, -3.02, 1.55, 1.84);
  B(.34, .02, .16, mat.glass, -3.55, 1.25, .45);

  // ---------- double bedroom ----------
  R(1.42, .34, 1.95, .05, mat.mattress, -2.37, .26, -.95);
  R(1.48, .1, 1.6, .04, mat.bed, -2.37, .45, -.8);
  for (const x of [-2.72, -2.02]) R(.58, .14, .34, .06, mat.pillow, x, .5, -1.7);
  for (const x of [-3.3, -1.45]) ghost(.34, .02, .24, x, .62, -1.78);
  ghost(.38, .02, .2, -3.6, .9, -.1);

  // ---------- living: navy L-sofa on a pale plinth, round table ----------
  const s0 = -1.15, s1 = .95;
  B(s1 - s0, .12, .78, mat.plinth, (s0 + s1) / 2, .06, -1.53);
  B(.72, .12, .95, mat.plinth, s0 + .36, .06, -.66);
  for (let x = s0 + .72; x < s1 - .05; x += .66) { const w = Math.min(.65, s1 - x); R(w, .2, .6, .05, mat.sofa, x + w / 2, .23, -1.45); }
  R(.7, .2, .7, .05, mat.sofa, s0 + .36, .23, -1.5);
  R(.6, .2, .66, .05, mat.sofa, s0 + .39, .23, -.82);
  for (let x = s0 + .2; x < s1 - .1; x += .58) { const w = Math.min(.56, s1 - x); R(w, .44, .17, .06, mat.sofa, x + w / 2, .55, -1.82); }
  for (const z of [-1.2, -.66]) R(.17, .44, .52, .06, mat.sofa, s0 + .1, .55, z);
  R(.72, .5, .18, .05, mat.sofa, s0 + .36, .37, -.22);
  C(.36, .36, .03, mat.dark, .2, .44, -.62, house, 48);
  for (let i = 0; i < 3; i++) { const a = i * 2.094, l = C(.014, .01, .45, mat.dark, .2 + Math.cos(a) * .2, .21, -.62 + Math.sin(a) * .2, house, 8); l.rotation.set(Math.sin(a) * .25, 0, -Math.cos(a) * .25); }

  // ---------- dining: speckled table along z, four slatted chairs, a plant ----------
  const tX = -.55, tZ = .95;
  B(.8, .035, 1.25, mat.speckle, tX, .755, tZ); B(.82, .03, 1.27, mat.steel, tX, .725, tZ);
  for (const [dx, dz] of [[-.36, -.58], [.36, -.58], [-.36, .58], [.36, .58]]) B(.025, .72, .025, mat.steel, tX + dx, .36, tZ + dz);
  const chair = (x, z, r) => {
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = r; house.add(c);
    R(.44, .04, .42, .015, mat.chair, 0, .46, 0, c);
    for (const [a, b] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) B(.03, .46, .03, mat.chair, a, .23, b, c).rotation.x = b > 0 ? -.06 : .06;
    for (const a of [-.19, .19]) B(.03, .46, .03, mat.chair, a, .7, -.2, c);
    for (let i = 0; i < 4; i++) R(.4, .045, .022, .008, mat.chair, 0, .56 + i * .1, -.205, c);
  };
  chair(tX - .62, tZ - .3, Math.PI / 2); chair(tX - .62, tZ + .3, Math.PI / 2);
  chair(tX + .62, tZ - .3, -Math.PI / 2); chair(tX + .62, tZ + .3, -Math.PI / 2);
  C(.06, .05, .1, mat.pot, tX, .82, tZ, house, 16);
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = rnd(.02, .1); mesh(new THREE.SphereGeometry(rnd(.035, .055), 8, 6), mat.plant, tX + Math.cos(a) * r, .9 + rnd(0, .1), tZ + Math.sin(a) * r).scale.y = .6; }

  // ---------- kitchen peninsula: hob, sink, cabinets; outlined fridge and wall unit; open shelves ----------
  const kx0 = 1.02, kx1 = 2.34, kz = -.48;
  B(kx1 - kx0, .82, .6, mat.whitewood, (kx0 + kx1) / 2, .43, kz);
  for (let x = kx0 + .44; x < kx1 - .1; x += .44) B(.006, .7, .005, mat.dark, x, .45, kz + .302);
  B(kx1 - kx0, .02, .005, mat.dark, (kx0 + kx1) / 2, .7, kz + .302);
  R(kx1 - kx0 + .06, .04, .66, .015, mat.top, (kx0 + kx1) / 2, .86, kz);
  const hx = 1.33;
  B(.52, .008, .46, mat.steel, hx, .885, kz);
  for (let i = 0; i < 4; i++) B(.5, .018, .012, mat.black, hx, .9, kz - .2 + i * .133);
  for (let i = 0; i < 4; i++) B(.012, .018, .44, mat.black, hx - .24 + i * .16, .9, kz);
  for (const [a, b] of [[-.12, -.1], [.12, -.1], [-.12, .1], [.12, .1]]) C(a < 0 ? .05 : .04, .05, .02, mat.black, hx + a, .9, kz + b, house, 18);
  B(.38, .012, .36, mat.steel, 1.86, .883, kz); B(.3, .1, .28, mat.steel, 1.86, .84, kz);
  B(.26, .004, .32, mat.speckle, 2.15, .884, kz);
  C(.013, .013, .28, mat.steel, 1.86, 1.02, kz - .25, house, 10);
  mesh(new THREE.TorusGeometry(.08, .012, 8, 20, Math.PI), mat.steel, 1.86, 1.16, kz - .17).rotation.y = Math.PI / 2;
  ghost(.6, .62, .6, 2.03, .77, .3, 1);
  ghost(.6, .5, .34, 1.33, 1.6, -.72, 1);
  const shX = 2.12, shZ = -1.76;
  for (const y of [.95, 1.85]) B(.42, .02, .3, mat.wood, shX, y, shZ);
  for (const y of [1.25, 1.55]) B(.38, .02, .28, mat.wood, shX, y, shZ);
  for (const s of [-1, 1]) B(.02, .92, .3, mat.wood, shX + s * .2, 1.4, shZ);

  // ---------- WC ----------
  C(.16, .13, .38, mat.white, 1.42, .19, -1.6, house, 28);
  R(.36, .06, .46, .08, mat.white, 1.42, .41, -1.55);
  R(.36, .36, .16, .03, mat.white, 1.42, .6, -1.86);
  ghost(.5, .4, .25, 1.42, 1.4, -1.8);

  // ---------- twin room: two singles in an L ----------
  R(1.72, .3, .82, .04, mat.mattress, 3.28, .24, -1.5); R(1.74, .08, .84, .03, mat.bed, 3.28, .42, -1.5);
  R(.82, .3, 1.85, .04, mat.mattress, 3.72, .24, -.12); R(.84, .08, 1.87, .03, mat.bed, 3.72, .42, -.12);
  R(.5, .12, .36, .05, mat.mattress, 3.9, .51, -1.5);
  R(.36, .12, .5, .05, mat.mattress, 3.72, .51, .62);
  ghost(.9, .45, .32, 3.4, 1.4, -1.78);
  ghost(.32, .02, .22, 3.95, .95, -.9); ghost(.3, .02, .2, 4.0, 1.5, .55);

  // ================= outside, from the photos =================
  // chassis and wooden steps (always shown); terrace slab with table and chairs
  const base = new THREE.Group(); base.userData.outside = true; house.add(base);
  B(L - .6, .35, W - .8, mat.anthracite, 0, -.42, 0, base);
  for (const [x, z] of [[-3.4, -1.5], [3.4, -1.5], [-3.4, 1.5], [3.4, 1.5], [0, -1.5], [0, 1.5]]) B(.16, .3, .16, mat.concrete, x, -.45, z, base);
  B(3.6, .05, .42, mat.timber, .1, -.18, 2.24, base); B(3.6, .05, .36, mat.timber, .1, -.36, 2.6, base);
  for (const x of [-1.6, 1.8]) { B(.06, .2, .4, mat.timber, x, -.27, 2.24, base); B(.06, .18, .36, mat.timber, x, -.45, 2.6, base); }
  const GY = -.6, slabTop = GY + .1;
  B(6.4, .1, 3.7, mat.concrete, .1, GY + .05, 3.95, base);
  // anthracite table and four slatted chairs
  const tbl = new THREE.Group(); tbl.position.set(.35, slabTop, 3.85); base.add(tbl);
  B(1.6, .03, .9, mat.outdoor, 0, .74, 0, tbl);
  for (const [a, b] of [[-.74, -.38], [.74, -.38], [-.74, .38], [.74, .38]]) B(.035, .73, .035, mat.outdoor, a, .365, b, tbl);
  const armchair = (x, z, r) => {
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = r; tbl.add(c);
    R(.5, .04, .46, .02, mat.outdoor, 0, .45, 0, c);
    for (const [a, b] of [[-.22, -.2], [.22, -.2], [-.22, .2], [.22, .2]]) B(.035, .45, .035, mat.outdoor, a, .225, b, c);
    for (const a of [-.24, .24]) { B(.04, .04, .44, mat.outdoor, a, .66, 0, c); B(.035, .24, .035, mat.outdoor, a, .55, .2, c); }
    for (let i = 0; i < 4; i++) R(.48, .05, .02, .008, mat.outdoor, 0, .55 + i * .1, -.22, c);
    for (const a of [-.22, .22]) B(.035, .5, .035, mat.outdoor, a, .7, -.23, c);
  };
  armchair(-.42, -.72, 0); armchair(.42, -.72, 0); armchair(-.42, .72, Math.PI); armchair(.42, .72, Math.PI);

  // shown in the outside view only: roof, trims, pergola, ground, trees
  const roof = new THREE.Group(); roof.userData.outside = true; roof.position.y = H; house.add(roof);
  B(L + .16, .14, W + .16, mat.roof, 0, .07, 0, roof);
  B(L + .2, .1, .02, mat.anthracite, 0, .05, W / 2 + .09, roof); B(L + .2, .1, .02, mat.anthracite, 0, .05, -W / 2 - .09, roof);
  B(.02, .1, W + .2, mat.anthracite, L / 2 + .09, .05, 0, roof); B(.02, .1, W + .2, mat.anthracite, -L / 2 - .09, .05, 0, roof);
  const trims = new THREE.Group(); trims.userData.outside = true; house.add(trims);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(.13, H + .05, .13, mat.anthracite, x * (L / 2 + .01), H / 2, z * (W / 2 + .01), trims);
  B(.03, .5, .04, mat.anthracite, 2.0, 1.7, W / 2 + .03, trims); // wall lamp by the door
  const perg = new THREE.Group(); perg.userData.outside = true; perg.position.y = slabTop; house.add(perg);
  const px0 = -2.55, px1 = 2.75, pz0 = 2.1, pz1 = 5.45, ph = 2.7;
  for (const [x, z] of [[px0, pz1], [px1, pz1], [px0, pz0 + .05], [px1, pz0 + .05]]) {
    B(.12, ph, .12, mat.timber, x, ph / 2, z, perg); B(.16, .14, .16, mat.steel, x, .07, z, perg);
  }
  for (const z of [pz0 + .05, pz1]) B(px1 - px0 + .5, .16, .08, mat.timber, (px0 + px1) / 2, ph - .08, z, perg);
  for (const x of [px0, px1]) B(.08, .16, pz1 - pz0 + .3, mat.timber, x, ph - .08, (pz0 + pz1) / 2, perg);
  for (let i = 1; i < 7; i++) B(.06, .12, pz1 - pz0 + .2, mat.timber, px0 + i * (px1 - px0) / 7, ph + .06, (pz0 + pz1) / 2, perg);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0 + .3, pz1 - pz0 + .2), mat.net); net.rotation.x = -Math.PI / 2; net.position.set((px0 + px1) / 2, ph + .125, (pz0 + pz1) / 2); perg.add(net);
  C(.025, .025, 1.2, mat.white, -.4, ph - .2, 3.3, perg, 10).rotation.z = Math.PI / 2; // strip light, as in the photos
  const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 64), mat.sand); ground.rotation.x = -Math.PI / 2; ground.position.y = GY; ground.receiveShadow = true;
  const garden = new THREE.Group(); garden.userData.outside = true; garden.add(ground); house.add(garden);
  const outside = { roof, rise: [perg, trims], pop: garden };

  house.traverse(o => { if (o.isMesh && o.material?.transparent) o.castShadow = false; });
  return { scene, walls, house, outside };
}

// ---------- room focus: each part gets its own materials so it can fade on its own ----------
function prepFocus(house) {
  house.updateMatrixWorld(true);
  const items = [], box = new THREE.Box3(), c = new THREE.Vector3();
  house.traverse(o => {
    if (!o.isMesh && !o.isLineSegments) return;
    let struct = false; for (let p = o; p; p = p.parent) if (p.userData.struct) struct = true;
    box.setFromObject(o.isLineSegments && o.parent.isMesh ? o.parent : o).getCenter(c);
    let out = false; for (let p = o; p; p = p.parent) if (p.userData.outside) out = true;
    const room = o.userData.keep ? 'keep' : out ? 'outside' : struct ? 'struct' : areaAt(c.x, c.z);
    const ms = (Array.isArray(o.material) ? o.material : [o.material]).map(m => { const n = m.clone(); n.userData = { base: m.transparent ? m.opacity : 1, wasT: m.transparent, dw: m.depthWrite }; return n; });
    o.material = Array.isArray(o.material) ? ms : ms[0];
    items.push({ o, ms, room, op: 1, shadow: o.castShadow });
  });
  return items;
}

export function mountInterior(container, opts = {}) {
  const { interactive = true, labels = true, autoRotate = false, start = null } = opts;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const el = renderer.domElement; el.className = 'iv-canvas';
  container.appendChild(el);
  const { scene, walls, house, outside } = buildScene();
  const parts = prepFocus(house);
  // the render's look: light grey studio, soft sky, a gentle key light, ambient occlusion
  const bgCss = getComputedStyle(container.closest('.iv-stage, .m-shot') || container).backgroundColor;
  const px = document.createElement('canvas').getContext('2d'); px.fillStyle = bgCss || '#ecebe8'; px.fillRect(0, 0, 1, 1);
  const d = px.getImageData(0, 0, 1, 1).data;
  scene.background = new THREE.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envs = { inside: pmrem.fromScene(new RoomEnvironment(), .04).texture, outside: null };
  scene.environment = envs.inside; scene.environmentIntensity = .55;
  const hemi = new THREE.HemisphereLight('#ffffff', '#c9c4ba', 1.25); scene.add(hemi);
  scene.fog = new THREE.Fog(scene.background.clone(), 60, 90);
  let disposed = false;
  for (const [k, f] of [['outside', 'pretoria_gardens'], ['inside', 'studio_small_09']]) // HDRIs, CC0, Poly Haven
    loadRGBE(`${PBR}${f}_1k.rgbe.png`).then(t => { if (disposed) return t.dispose(); envs[k] = pmrem.fromEquirectangular(t).texture; envs[k].userData.hdr = true; t.dispose(); }).catch(() => {});
  const sun = new THREE.DirectionalLight('#fff6ea', 1.6);
  sun.position.set(5, 14, 9); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 6;
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  let composer = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera, 1, 1);
    ao.updateGtaoMaterial({ radius: .35, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples: 12 });
    ao.blendIntensity = .9; composer.addPass(ao);
    composer.addPass(new OutputPass());
  } catch { composer = null; }

  // camera rig, as on the campsite map: a goal the view follows smoothly. Home: the render's angle.
  const HOME = { t: new THREE.Vector3(0, .4, .2), d: 10.2, az: .5, pol: .86 };
  const cur = { t: HOME.t.clone(), d: 15, az: .1, pol: .65 };
  const goal = { t: HOME.t.clone(), d: HOME.d, az: HOME.az, pol: HOME.pol };
  const OUT = { t: new THREE.Vector3(.3, 1.3, 1.6), d: 17.5, az: .5, pol: 1.25 };
  let smooth = 2.6, focus = null, fading = false, mode = start === 'outside' ? 'outside' : 'inside', ext = mode === 'outside' ? 1 : 0;
  if (mode === 'outside') { goal.t.copy(OUT.t); goal.d = OUT.d; goal.az = OUT.az; goal.pol = OUT.pol; cur.t.copy(OUT.t); cur.d = OUT.d * 1.2; cur.pol = .9; }
  const clamp = () => { goal.d = THREE.MathUtils.clamp(goal.d, 2.5, 28); goal.pol = THREE.MathUtils.clamp(goal.pol, .12, mode === 'outside' ? 1.45 : 1.38); goal.t.x = THREE.MathUtils.clamp(goal.t.x, -6, 6); goal.t.z = THREE.MathUtils.clamp(goal.t.z, -3, 5.5); };
  const place = () => { const s = Math.sin(cur.pol); camera.position.set(cur.t.x + cur.d * s * Math.sin(cur.az), cur.t.y + cur.d * Math.cos(cur.pol), cur.t.z + cur.d * s * Math.cos(cur.az)); camera.lookAt(cur.t); };

  const labelEls = [];
  if (labels) {
    const box = document.createElement('div'); box.className = 'iv-labels'; box.setAttribute('aria-hidden', 'true'); container.appendChild(box);
    for (const [id, r] of Object.entries(ROOMS)) {
      const n = Object.assign(document.createElement('span'), { className: 'iv-label' }); n.dataset.k = r.k; n.textContent = tr(r.k);
      box.appendChild(n); labelEls.push({ n, v: new THREE.Vector3(r.x, 1.25, r.z), id });
    }
  }
  const onLang = () => labelEls.forEach(Lb => { Lb.n.textContent = tr(Lb.n.dataset.k); });
  document.addEventListener('ridaura:lang', onLang);

  let idle = 0, dragging = false, keys = () => {};
  const pts = new Map(), order = [];
  let two = null;
  const wrapPi = a => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
  const pair = () => { const a = pts.get(order[0]), b = pts.get(order[1]); return { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x) }; };
  if (interactive) {
    el.tabIndex = 0; el.setAttribute('role', 'application'); el.setAttribute('aria-label', tr('iv_aria'));
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      try { el.setPointerCapture(e.pointerId); } catch {}
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, alt: e.shiftKey }); order.push(e.pointerId);
      dragging = true; idle = 0; container.classList.add('is-active');
      if (pts.size === 2) two = pair();
    });
    el.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      smooth = 12;
      if (pts.size >= 2) { // the first finger anchors; the second turns and zooms
        if (e.pointerId !== order[0] && e.pointerId !== order[1]) return;
        const s = pair(); goal.d *= two.d / s.d; goal.az -= wrapPi(s.ang - two.ang); two = s;
        if (e.pointerId === order[0]) panPx(dx, dy);
        clamp(); return;
      }
      if (p.b === 2 || p.b === 1 || p.alt) panPx(dx, dy);
      else { goal.az -= dx * .007; goal.pol -= dy * .005; clamp(); }
    });
    const up = e => { pts.delete(e.pointerId); const i = order.indexOf(e.pointerId); if (i >= 0) order.splice(i, 1); if (!pts.size) { dragging = false; two = null; } else if (pts.size >= 2) two = pair(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => {
      if (!container.classList.contains('is-active') && !e.ctrlKey) return; // the page scrolls until the model is engaged
      e.preventDefault(); smooth = 12; idle = 0;
      const notch = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
      if (e.ctrlKey || notch) goal.d *= Math.exp((notch ? Math.sign(e.deltaY) * 18 : e.deltaY) * .011);
      else if (e.shiftKey || e.altKey) { goal.az -= e.deltaX * .006; goal.pol -= e.deltaY * .004; }
      else panPx(-e.deltaX, -e.deltaY);
      clamp();
    }, { passive: false });
    el.addEventListener('dblclick', () => flyTo(null));
    el.addEventListener('focus', () => container.classList.add('is-active'));
    el.addEventListener('blur', () => container.classList.remove('is-active'));
    container.addEventListener('pointerleave', () => { if (document.activeElement !== el) container.classList.remove('is-active'); });
    const held = new Set();
    el.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd', 'q', 'e', 'r', 'f', '+', '=', '-'].includes(k)) { e.preventDefault(); e.stopPropagation(); held.add(k); }
      if (k === 'h' || k === 'home') { e.stopPropagation(); flyTo(null); }
    });
    el.addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
    el.addEventListener('blur', () => held.clear());
    keys = dt => {
      if (!held.size) return;
      const K = k => (held.has(k) ? 1 : 0), x = K('d') + K('arrowright') - K('a') - K('arrowleft'), y = K('s') + K('arrowdown') - K('w') - K('arrowup');
      if (x || y) panPx(-x * 420 * dt, -y * 420 * dt);
      goal.az += (K('q') - K('e')) * 1.4 * dt; goal.pol += (K('f') - K('r')) * .9 * dt;
      goal.d *= Math.exp((K('-') - K('+') - K('=')) * 1.3 * dt); smooth = 10; clamp();
    };
  }
  function panPx(dx, dy) {
    const h = el.clientHeight || 1, wpp = 2 * goal.d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / h;
    const c = Math.cos(goal.az), s = Math.sin(goal.az), tilt = 1 / Math.max(.4, Math.cos(goal.pol));
    goal.t.x += (-dx * c - dy * s * tilt) * wpp; goal.t.z += (dx * s - dy * c * tilt) * wpp; smooth = 14; clamp();
  }
  function flyTo(id) {
    if (id === 'outside') { mode = 'outside'; focus = null; fading = true; goal.t.copy(OUT.t); goal.d = OUT.d; goal.pol = OUT.pol; smooth = 2.4; idle = 0; labelEls.forEach(Lb => Lb.n.classList.remove('is-dim')); return; }
    mode = 'inside';
    const r = id && ROOMS[id];
    if (r) { goal.t.set(r.x, .45, r.z); goal.d = 5.2; goal.pol = .74; } else { goal.t.copy(HOME.t); goal.d = HOME.d; goal.pol = HOME.pol; }
    focus = r ? id : null; fading = true; smooth = 3.2; idle = 0;
    labelEls.forEach(Lb => Lb.n.classList.toggle('is-dim', !!focus && Lb.id !== focus));
  }
  // focus levels: the room solid, the walls at about half, everything else at a fifth
  const level = room => (!focus || room === 'keep' || room === focus ? 1 : room === 'struct' ? .45 : .18);
  function fade(k) {
    let moving = false;
    for (const it of parts) {
      const t = level(it.room); if (Math.abs(t - it.op) < .002 && it.op === t) continue;
      it.op += (t - it.op) * k; if (Math.abs(t - it.op) < .004) it.op = t; else moving = true;
      const solid = it.op > .995;
      for (const m of it.ms) {
        const u = m.userData, tr2 = u.wasT || !solid;
        if (m.transparent !== tr2) { m.transparent = tr2; m.needsUpdate = true; }
        m.opacity = u.base * it.op; m.depthWrite = u.wasT ? u.dw : it.op > .6;
      }
      it.o.castShadow = it.shadow && it.op > .6;
    }
    fading = moving;
  }

  function size() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false); composer?.setSize(w, h);
    camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(size); ro.observe(container); size();
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(container);
  let last = performance.now();
  const tmp = new THREE.Vector3();
  // walls whose outside faces the camera fold down to the 1 m cut: the render's cutaway, from any side
  const wallN = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  renderer.setAnimationLoop(now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible) return;
    keys(dt);
    idle = dragging ? 0 : idle + dt;
    if ((autoRotate || !container.classList.contains('is-active')) && !focus && !REDUCE && idle > 3) goal.az += dt * (mode === 'outside' ? .06 : .1);
    const k = REDUCE ? 1 : 1 - Math.exp(-dt * smooth);
    cur.t.lerp(goal.t, k); cur.d += (goal.d - cur.d) * k; cur.az += (goal.az - cur.az) * k; cur.pol += (goal.pol - cur.pol) * k;
    if (Math.abs(goal.d - cur.d) < .02) smooth = 8;
    place();
    if (fading) fade(REDUCE ? 1 : 1 - Math.exp(-dt * 6));
    ext += ((mode === 'outside' ? 1 : 0) - ext) * (REDUCE ? 1 : 1 - Math.exp(-dt * 3.2));
    const e = Math.abs(ext - (mode === 'outside' ? 1 : 0)) < .001 ? (mode === 'outside' ? 1 : 0) : ext;
    const env = envs[mode] || envs.inside; if (scene.environment !== env) scene.environment = env;
    const lit = env.userData.hdr; scene.environmentIntensity = lit ? (mode === 'outside' ? .9 : .75) : .55; hemi.intensity = lit ? (mode === 'outside' ? .45 : .7) : 1.25;
    scene.fog.near = 60 - e * 32; scene.fog.far = 90 - e * 44;
    outside.roof.position.y = H + (1 - e) * 3; outside.roof.visible = e > .01;
    outside.roof.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = Math.min(1, e * 1.4); o.material.depthWrite = e > .9; } });
    for (const g of outside.rise) { g.scale.y = Math.max(.001, e); g.visible = e > .01; }
    outside.pop.visible = e > .01;
    for (const c of outside.pop.children) { if (c.isMesh) c.scale.set(Math.max(.001, e), Math.max(.001, e), 1); else c.scale.setScalar(Math.max(.001, Math.min(1, e * 1.3 - .3 * (c.position.length() / 10)))); }
    container.classList.toggle('is-outside', mode === 'outside');
    const vx = Math.sin(cur.az), vz = Math.cos(cur.az), close = cur.d < 6;
    walls.forEach((w, i) => {
      const facing = vx * wallN[i][0] + vz * wallN[i][1];
      const target = mode === 'outside' ? 1 : facing > -.12 || (close && facing > -.6) ? 0 : 1;
      w.s += (target - w.s) * (REDUCE ? 1 : 1 - Math.exp(-dt * 7));
      w.upper.scale.y = Math.max(.001, w.s); w.upper.visible = w.s > .01;
    });
    const cw = el.clientWidth, ch = el.clientHeight;
    for (const Lb of labelEls) {
      tmp.copy(Lb.v).project(camera);
      Lb.n.style.opacity = tmp.z < 1 && mode === 'inside' ? '' : 0;
      Lb.n.style.transform = `translate3d(${((tmp.x + 1) / 2 * cw).toFixed(1)}px, ${((1 - tmp.y) / 2 * ch).toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
    composer ? composer.render(dt) : renderer.render(scene, camera);
  });
  return {
    flyTo,
    dispose() { disposed = true;
      renderer.setAnimationLoop(null); ro.disconnect(); io.disconnect(); document.removeEventListener('ridaura:lang', onLang);
      scene.traverse(o => { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m?.map?.dispose(); m?.dispose?.(); }); });
      composer?.dispose?.(); pmrem.dispose(); renderer.dispose(); el.remove(); container.querySelector('.iv-labels')?.remove();
    },
  };
}

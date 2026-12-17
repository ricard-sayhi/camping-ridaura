// Parcel layout traced from the campsite's own plan (img/planol-camping-12.jpg, 1400×546 px).
// Coordinates are plan pixels [x, y, w, h]. Positions are approximate (±5 px) and for orientation only.
// Accommodation type per zone is NOT stated on the plan: the zone names describe location only.

export const PLAN = { w: 1400, h: 546, src: 'img/planol-camping-12.jpg' };

export const GROUPS = {
  ev: { name: 'Fila EV · al costat de la Via Verda', color: '#2c6e8f', pitch: false,
        note: 'Al plànol, cada parcel·la EV té una estructura dibuixada a dins. Tipus i preu per confirmar amb el càmping.' },
  mh: { name: 'Bloc 01–13 · prop de recepció', color: '#b65a34', pitch: false,
        note: 'Bloc numerat a part, al costat de recepció i del parc infantil. Tipus i preu per confirmar amb el càmping.' },
  n:  { name: 'Zona nord (50–64)', color: '#2f5d46', pitch: true },
  ne: { name: 'Zona nord-est (21–41)', color: '#6b8e23', pitch: true },
  w:  { name: 'Zona oest (75–105)', color: '#8a6d3b', pitch: true },
  c:  { name: 'Zona central (92, 107–150)', color: '#7a4f9a', pitch: true },
  s:  { name: 'Zona sud · al costat de la piscina (201–240)', color: '#c08a1e', pitch: true },
  sw: { name: 'Zona sud-oest (212–257)', color: '#a0522d', pitch: true },
  r:  { name: 'Fila sud (260–270)', color: '#3f7f7f', pitch: true },
};

const P = [];
const add = (id, g, x, y, w, h) => P.push({ id: String(id), group: g, x, y, w, h });
// evenly split a row of labels between x0 and x1
const row = (ids, g, x0, x1, y, h) => { const w = (x1 - x0) / ids.length; ids.forEach((id, i) => add(id, g, x0 + i * w, y, w, h)); };

// North rows (along the Via Verda)
row([64, 63, 62, 61, 60, 59], 'n', 125, 300, 112, 40);
row([58, 57, 56, 55], 'n', 304, 418, 112, 40);
row([54, 53, 52, 51], 'n', 420, 535, 112, 40);
add(50, 'n', 537, 112, 26, 40);
row(['EV10', 'EV09', 'EV08', 'EV07', 'EV06', 'EV05', 'EV04', 'EV03', 'EV02', 'EV01'], 'ev', 563, 870, 112, 40);

// North-east
row([36, 37, 38], 'ne', 893, 977, 105, 45);
row([39, 40, 41], 'ne', 980, 1060, 105, 45);
add(34, 'ne', 1093, 125, 20, 40);
row([27, 28, 29], 'ne', 893, 985, 170, 45);
row([30, 31, 32, 33], 'ne', 985, 1095, 170, 45);
row([21, 22, 23, 24, 25, 26], 'ne', 958, 1112, 225, 38);

// Block 01–13
add('02', 'mh', 925, 323, 25, 27); add('01', 'mh', 925, 350, 25, 30);
row(['03', '04', '05', '06'], 'mh', 965, 1072, 340, 32);
row(['13', '12', '11', '10'], 'mh', 965, 1072, 372, 28);
add('07', 'mh', 1085, 340, 25, 28); add('08', 'mh', 1085, 368, 25, 27); add('09', 'mh', 1085, 395, 25, 27);

// West
add(78, 'w', 55, 115, 25, 30); add(75, 'w', 95, 155, 30, 27); add(76, 'w', 95, 183, 30, 32);
add(79, 'w', 45, 175, 35, 30); add(80, 'w', 45, 205, 40, 25);
add(81, 'w', 20, 245, 30, 30); add(83, 'w', 55, 245, 50, 30); add(84, 'w', 105, 240, 25, 30);
add(93, 'w', 130, 180, 20, 35); add(94, 'w', 155, 185, 30, 40); add(97, 'w', 195, 170, 25, 28);
add(98, 'w', 218, 190, 27, 30); add(99, 'w', 245, 188, 15, 32); add(100, 'w', 260, 185, 23, 35);
add(102, 'w', 283, 175, 37, 25); add(101, 'w', 283, 200, 37, 25);
add(104, 'w', 338, 175, 32, 30); add(103, 'w', 338, 205, 27, 25); add(105, 'w', 365, 205, 33, 25);
add(85, 'w', 140, 240, 25, 30); add(88, 'w', 167, 240, 25, 18); add(87, 'w', 167, 258, 25, 20);
add(90, 'w', 200, 235, 30, 22); add(89, 'w', 200, 258, 30, 20); add(91, 'w', 232, 240, 18, 30);

// Central
add(92, 'c', 280, 260, 40, 30);
row([130, 131, 132, 133, 134, 135], 'c', 315, 470, 255, 35);
add(107, 'c', 400, 172, 22, 33); add(108, 'c', 422, 195, 20, 30); add(109, 'c', 440, 172, 25, 33);
add(110, 'c', 462, 205, 26, 25); add(112, 'c', 488, 190, 22, 35); add(113, 'c', 507, 172, 26, 28);
add(114, 'c', 530, 195, 25, 30); add(115, 'c', 550, 172, 25, 28);
add(116, 'c', 578, 205, 22, 25); add(118, 'c', 600, 205, 25, 25); add(119, 'c', 605, 172, 30, 28);
add(120, 'c', 640, 200, 35, 30); add(122, 'c', 670, 172, 35, 33); add(124, 'c', 705, 195, 20, 35);
add(125, 'c', 722, 172, 26, 23); add(126, 'c', 740, 195, 25, 25); add(127, 'c', 760, 172, 25, 23);
add(128, 'c', 780, 190, 20, 25); add(129, 'c', 795, 180, 25, 25); add(150, 'c', 820, 195, 25, 30);
add(149, 'c', 845, 205, 25, 25); add(35, 'c', 850, 160, 20, 20);
add(136, 'c', 480, 240, 20, 20); add(137, 'c', 505, 250, 25, 25); add(138, 'c', 530, 240, 20, 28); add(139, 'c', 550, 250, 25, 25);
row([140, 141, 142, 143, 144], 'c', 645, 772, 235, 27);
add(145, 'c', 740, 262, 50, 23); add(146, 'c', 785, 245, 27, 35); add(147, 'c', 812, 245, 28, 35);

// South, next to the pool
row([210, 209, 208], 's', 470, 560, 330, 25);
row([207, 206, 205], 's', 570, 640, 330, 25);
add(204, 's', 650, 325, 30, 32);
row([203, 202, 201], 's', 690, 800, 323, 22);
add(233, 's', 470, 370, 30, 30); add(234, 's', 500, 370, 20, 30); add(235, 's', 525, 365, 55, 25);
add(238, 's', 595, 365, 50, 25); add(239, 's', 650, 365, 30, 22); add(240, 's', 650, 387, 30, 23);

// South-west
add(222, 'sw', 95, 330, 50, 30);
row([221, 220, 219], 'sw', 150, 230, 330, 28);
row([218, 217, 216, 215, 214, 213, 212], 'sw', 263, 435, 328, 28);
row([228, 229, 231, 232], 'sw', 263, 435, 360, 25);
row([249, 248, 247, 246], 'sw', 263, 435, 392, 28);
row([224, 225], 'sw', 80, 150, 372, 28); add(226, 'sw', 155, 372, 45, 28); add(227, 'sw', 200, 372, 35, 28);
add(255, 'sw', 20, 375, 35, 25); add(256, 'sw', 35, 400, 25, 22); add(257, 'sw', 45, 420, 30, 25);

// South row
row([260, 261], 'r', 100, 185, 437, 28);
row([262, 263, 264, 265, 266], 'r', 185, 455, 437, 28);
row([267, 268], 'r', 470, 535, 425, 33);
row([269, 270], 'r', 535, 635, 425, 33);

export const PARCELS = P;

// Facilities as drawn on the plan
export const FACILITIES = [
  { name: 'Piscina', x: 710, y: 360, w: 70, h: 35, z: 2, color: '#4aa3d8', water: true },
  { name: 'Recinte piscina', x: 690, y: 345, w: 110, h: 95, z: 1, color: '#e9e2d0' },
  { name: 'Bar · Restaurant · Supermercat · Wifi', x: 815, y: 345, w: 45, h: 85, z: 14, color: '#d98b5f' },
  { name: 'WC 1', x: 897, y: 255, w: 48, h: 15, z: 10, color: '#9fb6c3', wc: true },
  { name: 'WC 2', x: 578, y: 245, w: 57, h: 17, z: 10, color: '#9fb6c3', wc: true },
  { name: 'WC 3', x: 258, y: 240, w: 17, h: 30, z: 10, color: '#9fb6c3', wc: true },
  { name: 'WC 4', x: 205, y: 403, w: 30, h: 10, z: 10, color: '#9fb6c3', wc: true },
  { name: 'Recepció', x: 900, y: 408, w: 45, h: 22, z: 12, color: '#f2c25b' },
  { name: 'Parc infantil', x: 945, y: 420, w: 135, h: 40, z: 3, color: '#9ccc65' },
  { name: 'Petanca', x: 1175, y: 245, w: 130, h: 30, z: 2, color: '#d7c39a' },
];

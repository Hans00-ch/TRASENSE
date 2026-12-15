/**
 * Geometri TS001 untuk tampilan. Kalibrasi data sensor berlaku di Flask.
 * Semua nilai dalam METER (1 unit Three.js = 1 m).
 *
 * Alat: tempat sampah TS001, 8 L, 19,5 x 27 x 30,5 cm.
 * Sensor HC-SR04 menempel di permukaan dalam tutup, menghadap -Y.
 */

export const BIN = {
  // --- luar ---
  W: 0.195,
  D: 0.27,
  H: 0.305,

  // --- badan ---
  baseH: 0.02,
  bodyTop: 0.287,
  wall: 0.0095,
  innerW: 0.176,
  innerD: 0.251,
  cornerR: 0.027,
  taperBottom: 0.912, // faktor skala di dasar

  // --- rim atas (bibir tipis, nyaris rata dengan badan) ---
  rimW: 0.2,
  rimD: 0.275,
  rimBottom: 0.281,
  rimTop: 0.287,
  rimLip: 0.003,
  rimWall: 0.012,

  // --- tutup ---
  lidW: 0.202,
  lidD: 0.277,
  lidT: 0.018,
  lidBorder: 0.015,
  lidZ: 0.1385,
  lidY: 0.287,
  hingeY: 0.287,
  hingeZ: -0.1385,
  openAngle: -1.745, // -100 derajat

  // --- rongga ---
  floorY: 0.038,
  cavityTop: 0.287,

  // --- sensor ---
  sensorZ: 0.03, // relatif pusat tutup
  sensorBoard: { w: 0.045, h: 0.0016, d: 0.02 },
  transducerR: 0.008,
  transducerH: 0.0104,
  transducerDX: 0.013,
  sensorFaceY: 0.274,

  // --- kotak hitam ---
  // pelat dudukan menempel di dinding belakang, kotak menggantung di luarnya
  box: { w: 0.135, h: 0.11, d: 0.055, x: 0, y: 0.125, z: -0.1685 },
  boxPlate: { w: 0.152, h: 0.126, d: 0.006, z: -0.138 },

  // --- pedal ---
  // pivot di ujung belakang pedal supaya menekan = ujung depan turun
  pedal: { w: 0.092, h: 0.015, d: 0.038, y: 0.0285, z: 0.0935, offsetZ: 0.0185, rest: 0.02 },
  pedalRecess: { w: 0.098, h: 0.058, y: 0.029 },

  // --- kaki karet ---
  feet: { r: 0.0075, h: 0.004, dx: 0.072, dz: 0.103 },
} as const;

/** Jarak permukaan sensor ke dasar dalam tong. UKUR ULANG saat rakit. */
export const D_EMPTY = BIN.sensorFaceY - BIN.floorY; // 0.236
/** Jarak saat dianggap penuh (dokumen sumber: 5 cm). */
export const D_FULL = 0.05;
export const SPAN = D_EMPTY - D_FULL; // 0.186

/** Palet visual — grafit hangat + kuningan, tanpa neon. */
export const C = {
  plastic: 0xe9e7e2,
  plasticRim: 0xf2f0eb,
  lidOuter: 0xdfdcd6,
  lidInner: 0xd2cfc8,
  lidPanel: 0xe7e4de,
  rubber: 0x8a8c8f,
  blackBox: 0x14161a,
  metal: 0xc9cdd2,
  gold: 0xd4a73a,
  pcbBlue: 0x1e5aa8,
  pcbGreen: 0x2f7d3a,
  pcbDark: 0x16181c,
  accent: 0xd8a463,
  ok: 0x7fb069,
  warn: 0xe8a33d,
  danger: 0xd64545,
} as const;

/** Warna permukaan sampah berdasarkan fill (0..1). */
export const FILL_STOPS: Array<[number, number]> = [
  [0.0, 0x7fb069],
  [0.4, 0xc9c84a],
  [0.65, 0xe8a33d],
  [0.8, 0xe2673a],
  [1.0, 0xd64545],
];

export const BIN_LAYOUT = [
  { id: 1 as const, x: -0.23, label: 'BIN 01', accent: 0x46dfbd },
  { id: 2 as const, x: 0.23, label: 'BIN 02', accent: 0xb196ff },
];

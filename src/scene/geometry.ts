import * as THREE from 'three';

/** Persegi panjang bersudut bulat di bidang XY. */
export function roundedRect(w: number, d: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  const rr = Math.min(r, w / 2 - 1e-4, d / 2 - 1e-4);

  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.absarc(x + w - rr, y + rr, rr, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + d - rr);
  s.absarc(x + w - rr, y + d - rr, rr, 0, Math.PI / 2, false);
  s.lineTo(x + rr, y + d);
  s.absarc(x + rr, y + d - rr, rr, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + rr);
  s.absarc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5, false);
  return s;
}

/**
 * Cangkang tabung (dinding + rongga) dengan taper vertikal.
 * Hasil: mesh terbuka atas-bawah, berdiri dari y=0 sampai y=height.
 */
export function shellGeometry(
  w: number,
  d: number,
  wall: number,
  radius: number,
  height: number,
  taperBottom: number,
): THREE.BufferGeometry {
  const outer = roundedRect(w, d, radius);
  const inner = roundedRect(w - wall * 2, d - wall * 2, Math.max(radius - wall, 0.003));
  const hole = new THREE.Path();
  hole.setFromPoints(inner.getPoints(48));
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 12,
    steps: 1,
  });

  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    const f = taperBottom + (1 - taperBottom) * t;
    pos.setX(i, pos.getX(i) * f);
    pos.setZ(i, pos.getZ(i) * f);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Terapkan taper vertikal ke geometri (x,z diskalakan per tinggi). */
function taperY(geo: THREE.BufferGeometry, height: number, taperBottom: number): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    const f = taperBottom + (1 - taperBottom) * t;
    pos.setX(i, pos.getX(i) * f);
    pos.setZ(i, pos.getZ(i) * f);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/**
 * Dinding belakang + samping (bentuk C) — bagian depan dibiarkan terbuka
 * agar panel depan berlubang bisa disambung tanpa tumpang tindih.
 */
export function bodyRingGeometry(
  w: number,
  d: number,
  wall: number,
  radius: number,
  height: number,
  taperBottom: number,
): THREE.BufferGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const iw = hw - wall;
  const id = hd - wall;
  const r = Math.min(radius, hw - 0.002, hd - 0.002);
  const ir = Math.max(r - wall, 0.002);
  const ft = hw - r;

  const s = new THREE.Shape();
  s.moveTo(ft, hd);
  s.absarc(ft, hd - r, r, Math.PI / 2, 0, true);
  s.lineTo(hw, -hd + r);
  s.absarc(hw - r, -hd + r, r, 0, -Math.PI / 2, true);
  s.lineTo(-hw + r, -hd);
  s.absarc(-hw + r, -hd + r, r, -Math.PI / 2, -Math.PI, true);
  s.lineTo(-hw, hd - r);
  s.absarc(-hw + r, hd - r, r, Math.PI, Math.PI / 2, true);
  s.lineTo(-ft, id);
  s.absarc(-ft, id - ir, ir, Math.PI / 2, Math.PI, false);
  s.lineTo(-iw, -id + ir);
  s.absarc(-iw + ir, -id + ir, ir, Math.PI, Math.PI * 1.5, false);
  s.lineTo(iw - ir, -id);
  s.absarc(iw - ir, -id + ir, ir, Math.PI * 1.5, Math.PI * 2, false);
  s.lineTo(iw, id - ir);
  s.absarc(iw - ir, id - ir, ir, 0, Math.PI / 2, false);
  s.lineTo(ft, hd);

  const raw = new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 16,
    steps: 1,
  });
  const geo = stripEndWalls(raw, ft);
  raw.dispose();
  geo.rotateX(Math.PI / 2);
  geo.translate(0, height, 0);
  taperY(geo, height, taperBottom);
  return geo;
}

/**
 * Buang dinding samping panel pada x = ±xAbs (dinding itu sudah ditutup
 * oleh muka ujung C-ring, jadi menyisakannya hanya menimbulkan z-fighting).
 */
function stripEndWalls(geo: THREE.BufferGeometry, xAbs: number): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nor = geo.getAttribute('normal') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];

  for (let i = 0; i < pos.count; i += 3) {
    const x = [pos.getX(i), pos.getX(i + 1), pos.getX(i + 2)];
    const z = [pos.getZ(i), pos.getZ(i + 1), pos.getZ(i + 2)];
    const isCap = Math.max(...z) - Math.min(...z) < 1e-7;
    // hanya dinding dengan x KONSTAN di ±xAbs (muka ujung), bukan dinding
    // punggung yang kebetulan lebarnya juga 2·xAbs
    const atEnd =
      Math.max(...x) - Math.min(...x) < 1e-6 && Math.abs(Math.abs(x[0]!) - xAbs) < 1e-5;
    if (atEnd && !isCap) continue;
    for (let k = 0; k < 3; k++) {
      P.push(x[k]!, pos.getY(i + k), z[k]!);
      N.push(nor.getX(i + k), nor.getY(i + k), nor.getZ(i + k));
      U.push(uv.getX(i + k), uv.getY(i + k));
    }
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return out;
}

/**
 * Panel depan dengan bukaan pedal (notch terbuka ke bawah).
 * Diekstrusi setebal dinding, lalu diberi taper yang sama dengan C-ring.
 */
export function bodyFrontGeometry(
  w: number,
  d: number,
  wall: number,
  radius: number,
  height: number,
  taperBottom: number,
  notchW: number,
  notchH: number,
): THREE.BufferGeometry {
  const ft = w / 2 - radius;
  const hd = d / 2;
  // lengkung atas bukaan pedal: arch lebar, bukan sudut kotak
  const nr = Math.min(0.026, notchW / 2 - 0.001, notchH - 0.001);
  const nw = notchW / 2;

  const s = new THREE.Shape();
  s.moveTo(-ft, 0);
  s.lineTo(-nw, 0);
  s.lineTo(-nw, notchH - nr);
  s.absarc(-nw + nr, notchH - nr, nr, Math.PI, Math.PI / 2, true);
  s.lineTo(nw - nr, notchH);
  s.absarc(nw - nr, notchH - nr, nr, Math.PI / 2, 0, true);
  s.lineTo(nw, 0);
  s.lineTo(ft, 0);
  s.lineTo(ft, height);
  s.lineTo(-ft, height);
  s.lineTo(-ft, 0);

  const raw = new THREE.ExtrudeGeometry(s, {
    depth: wall,
    bevelEnabled: false,
    curveSegments: 24,
    steps: 1,
  });
  const geo = stripEndWalls(raw, ft);
  raw.dispose();
  geo.translate(0, 0, hd - wall);
  taperY(geo, height, taperBottom);
  return geo;
}
export function ringGeometry(
  w: number,
  d: number,
  wall: number,
  radius: number,
  height: number,
  bevel = 0.0025,
): THREE.BufferGeometry {
  const outer = roundedRect(w, d, radius);
  const inner = roundedRect(w - wall * 2, d - wall * 2, Math.max(radius - wall, 0.004));
  const hole = new THREE.Path();
  hole.setFromPoints(inner.getPoints(64));
  outer.holes.push(hole);

  const b = Math.min(bevel, height / 2 - 0.0004);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: Math.max(height - b * 2, 0.0005),
    bevelEnabled: b > 0.0002,
    bevelThickness: b,
    bevelSize: b * 0.8,
    bevelSegments: 3,
    curveSegments: 20,
    steps: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, b, 0);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Kontur rounded-rect di bidang XZ, untuk TubeGeometry (bibir membulat). */
export function roundedRectPoints(
  w: number,
  d: number,
  r: number,
  y = 0,
  seg = 96,
): THREE.Vector3[] {
  const pts = roundedRect(w, d, r)
    .getPoints(seg)
    .map((p) => new THREE.Vector3(p.x, y, p.y));
  if (pts.length > 2) {
    const a = pts[0]!;
    const b = pts[pts.length - 1]!;
    if (a.distanceToSquared(b) < 1e-12) pts.pop();
  }
  return pts;
}

// Satu tekstur logo asli untuk kedua tong, di studio dan dashboard.
let ready:()=>void;
export const brandReady=new Promise<void>(resolve=>{ready=resolve});
export const brandMap=new THREE.TextureLoader().load('/static/trasense.png',()=>ready(),undefined,()=>ready());
brandMap.colorSpace=THREE.SRGBColorSpace;
brandMap.anisotropy=8;

/** Panel abu-abu tutup: warna dasar matte, bingkai cetakan, dan bintik halus. */
export function panelTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  const base = g.createLinearGradient(0, 0, S, S);
  base.addColorStop(0, '#bab7b1');
  base.addColorStop(0.55, '#b2afa9');
  base.addColorStop(1, '#a7a49e');
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);

  // bingkai cetakan: garis gelap tipis + highlight di bawahnya
  g.strokeStyle = 'rgba(0,0,0,0.16)';
  g.lineWidth = 3;
  g.strokeRect(22, 22, S - 44, S - 44);
  g.strokeStyle = 'rgba(255,255,255,0.10)';
  g.lineWidth = 1.5;
  g.strokeRect(26, 26, S - 52, S - 52);

  // bintik halus (tanpa gelombang lebar — hindari kesan garis)
  let s = 7;
  for (let i = 0; i < 2600; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const x = (s >>> 8) % S;
    const y = (s >>> 17) % S;
    g.fillStyle = (s >>> 5) % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
    g.fillRect(x, y, 1, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Decal PCB: silkscreen HC-SR04, jalur, dan pad pin. */
export function pcbTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  const base = g.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#1d4f8c');
  base.addColorStop(1, '#143a6a');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);

  // jalur tembaga samar
  g.strokeStyle = 'rgba(126,186,236,0.20)';
  g.lineWidth = 2;
  for (const [x1, y1, x2, y2] of [
    [40, 196, 40, 128],
    [40, 128, 150, 128],
    [150, 128, 176, 104],
    [336, 104, 470, 104],
    [470, 104, 470, 196],
    [210, 168, 210, 210],
  ] as const) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  g.fillStyle='#f5fbff';
  g.textAlign='center';
  g.font='bold 22px monospace';
  g.fillText('HC-SR04',256,36,105);
  g.font='bold 15px monospace';
  g.fillText('T',232,124);g.fillText('R',280,124);

  // pad pin di tepi bawah
  const labels = ['VCC', 'TRIG', 'ECHO', 'GND'];
  labels.forEach((t, i) => {
    const x = 196 + i * 42;
    g.fillStyle = 'rgba(212,167,58,0.92)';
    g.beginPath();
    g.arc(x, 222, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(226,236,248,0.55)';
    g.font = '400 11px "IBM Plex Mono", ui-monospace, monospace';
    g.textAlign = 'center';
    g.fillText(t, x, 244);
  });

  // kotak kristal + IC kecil
  g.strokeStyle = 'rgba(240,246,252,0.5)';
  g.lineWidth = 1.5;
  g.strokeRect(344, 132, 46, 34);
  g.strokeRect(128, 112, 34, 26);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Lantai dalam tong: lebih gelap ke tepi (kesan oklusi). */
export function innerFloorTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  const grd = g.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S * 0.62);
  grd.addColorStop(0, '#8f8c84');
  grd.addColorStop(0.6, '#75726b');
  grd.addColorStop(1, '#4b4944');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);

  let s = 11;
  for (let i = 0; i < 1400; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const x = (s >>> 9) % S;
    const y = (s >>> 18) % S;
    g.fillStyle = (s >>> 4) % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)';
    g.fillRect(x, y, 1, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Pedal karet: dasar abu-abu dengan alur melintang. */
export function pedalTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#909293');
  base.addColorStop(1, '#767879');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);

  // 6 alur melintang
  for (let i = 0; i < 6; i++) {
    const y = 30 + i * 36;
    const grd = g.createLinearGradient(0, y - 7, 0, y + 7);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(0.45, 'rgba(0,0,0,0.26)');
    grd.addColorStop(0.62, 'rgba(255,255,255,0.14)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, y - 7, W, 14);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Gradasi gelap→terang untuk dinding ceruk (kesan kedalaman). */
export function recessTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, '#434547');
  grd.addColorStop(0.5, '#5c5e60');
  grd.addColorStop(1, '#7f8183');
  g.fillStyle = grd;
  g.fillRect(0, 0, 8, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Tekstur roughness halus (value-noise) supaya plastik tidak terlihat CG. */
export function roughnessTexture(seed = 3): THREE.DataTexture {
  const G = 16;
  const S = 128;
  const grid = new Float32Array(G * G);
  let s = seed;
  for (let i = 0; i < G * G; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    grid[i] = 0.78 + ((s >>> 24) / 255) * 0.22;
  }

  const smooth = (t: number): number => t * t * (3 - 2 * t);
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const gx = (x / S) * G;
      const gy = (y / S) * G;
      const x0 = Math.floor(gx) % G;
      const y0 = Math.floor(gy) % G;
      const x1 = (x0 + 1) % G;
      const y1 = (y0 + 1) % G;
      const fx = smooth(gx - Math.floor(gx));
      const fy = smooth(gy - Math.floor(gy));
      const a = grid[y0 * G + x0]!;
      const b = grid[y0 * G + x1]!;
      const c = grid[y1 * G + x0]!;
      const d = grid[y1 * G + x1]!;
      const v = Math.round((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy) * 255;
      const i = (y * S + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }

  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.2, 1.6);
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Tekstur grayscale radial (putih → hitam) untuk alphaMap. */
export function radialAlphaTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.32, '#c8c8c8');
  grad.addColorStop(0.62, '#4a4a4a');
  grad.addColorStop(0.85, '#0e0e0e');
  grad.addColorStop(1, '#000000');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Icosahedron dengan vertex diacak → gumpalan sampah. */
export function blobGeometry(seed = 1): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let s = seed;
  const rand = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < pos.count; i++) {
    const f = 0.74 + rand() * 0.5;
    pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f, pos.getZ(i) * f);
  }
  geo.computeVertexNormals();
  return geo;
}

/** RNG deterministik kecil. */
export function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

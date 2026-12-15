import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BIN, C } from '../../config/bins';
import { Anim, easeInOutCubic } from '../../core/tween';

interface Callout {
  sprite: THREE.Sprite;
  line: THREE.Line;
}

const HW = BIN.box.w / 2;
const HD = BIN.box.d / 2;

/* ------------------------------------------------------------------ */
/*  Tekstur                                                            */
/* ------------------------------------------------------------------ */

function roundedRectPath(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.arcTo(x + w, y, x + w, y + r, r);
  g.lineTo(x + w, y + h - r);
  g.arcTo(x + w, y + h, x + w - r, y + h, r);
  g.lineTo(x + r, y + h);
  g.arcTo(x, y + h, x, y + h - r, r);
  g.lineTo(x, y + r);
  g.arcTo(x, y, x + r, y, r);
  g.closePath();
}

/** Pelat label punggung kotak: kode unit + rating. */
function labelPlateTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 148;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  g.fillStyle = '#14171b';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(216,164,99,0.35)';
  g.lineWidth = 3;
  g.strokeRect(6, 6, W - 12, H - 12);

  g.fillStyle = '#e9e2d6';
  g.font = '600 40px "IBM Plex Mono", ui-monospace, monospace';
  g.textAlign = 'left';
  g.fillText('CTRL-01', 28, 58);

  g.fillStyle = 'rgba(216,164,99,0.85)';
  g.font = '400 24px "IBM Plex Mono", ui-monospace, monospace';
  g.fillText('2 × 18650 · LI-ION', 28, 98);

  g.fillStyle = 'rgba(180,178,170,0.6)';
  g.font = '400 20px "IBM Plex Mono", ui-monospace, monospace';
  g.fillText('DEVKIT V1 / HC-SR04', 28, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Kotak panggilan tipis: teks mono + garis aksen, tanpa badge mengambang. */
function calloutTexture(text: string): THREE.CanvasTexture {
  const H = 112;
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  g.font = '500 33px "IBM Plex Mono", ui-monospace, monospace';
  const tw = Math.ceil(g.measureText(text).width);
  const W = Math.max(220, tw + 62);
  c.width = W;
  c.height = H;

  const ctx = c.getContext('2d')!;
  const r = 8;
  ctx.beginPath();
  ctx.moveTo(r + 4, 10);
  ctx.arcTo(W - 6, 10, W - 6, H - 10, r);
  ctx.arcTo(W - 6, H - 10, 6, H - 10, r);
  ctx.arcTo(6, H - 10, 6, 10, r);
  ctx.arcTo(6, 10, W - 6, 10, r);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8,9,11,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(216,164,99,0.30)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(216,164,99,0.9)';
  ctx.fillRect(18, 30, 3, H - 60);

  ctx.fillStyle = '#ece5d8';
  ctx.font = '500 33px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, H / 2 + 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.aspect = W / H;
  return tex;
}

function callout(text: string): THREE.Sprite {
  const map = calloutTexture(text);
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      opacity: 0,
      fog: false,
    }),
  );
  const h = 0.0106;
  s.scale.set(h * (map.userData.aspect as number), h, 1);
  s.renderOrder = 20;
  s.visible = false;
  s.userData.halfW = (h * (map.userData.aspect as number)) / 2;
  return s;
}

/** Sablon DevKit V1. Sisi komponen menghadap belakang setelah rotasi. */
function espPcbTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width=580; c.height=1030;
  const g=c.getContext('2d')!;
  g.fillStyle='#111b25';g.fillRect(0,0,580,1030);
  g.font='bold 19px monospace'; g.textAlign='center';
  const sides=['EN VP VN 34 35 32 33 25 26 27 14 12 13 GND VIN','23 22 TX RX 21 19 18 5 TX2 RX2 4 2 15 GND 3V3'];
  sides.forEach((list,k)=>list.split(' ').forEach((label,i)=>{
    const y=158+50.8*i;
    g.fillStyle='#deaa4b';g.beginPath();g.arc(k?544:36,y,19,0,Math.PI*2);g.fill();
    g.fillStyle='#f1f6ec';g.fillText(label,k?488:92,y+6);
  }));
  g.fillStyle='#eef6ed';g.font='bold 38px monospace';g.fillText('DEVKIT V1',290,551);
  g.font='bold 20px monospace';g.fillText('EN',128,951);g.fillText('BOOT',452,951);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  return tex;
}

/** PCB modul LM2596: biru tua, silk putih, jejak tembaga samar. */
function lmPcbTexture(): THREE.CanvasTexture {
  const W = 860;
  const H = 420;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  const base = g.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#1b4c8c');
  base.addColorStop(0.55, '#194681');
  base.addColorStop(1, '#153c72');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);

  // jejak tembaga
  g.strokeStyle = 'rgba(120,175,235,0.22)';
  g.lineWidth = 5;
  for (const d of [
    'M 40 70 L 240 70 L 300 130',
    'M 820 90 L 620 90 L 560 150',
    'M 60 350 L 60 260 L 180 260',
    'M 780 330 L 780 250 L 660 250',
    'M 420 60 L 420 130',
  ]) {
    g.stroke(new Path2D(d));
  }

  // silk
  g.fillStyle = 'rgba(236,243,250,0.88)';
  g.font = '600 40px "IBM Plex Mono", ui-monospace, monospace';
  g.textAlign = 'left';
  g.fillText('LM2596', 56, 66);
  g.fillStyle = 'rgba(236,243,250,0.42)';
  g.font = '400 24px "IBM Plex Mono", ui-monospace, monospace';
  g.fillText('DC-DC STEP DOWN', 56, 100);
  g.fillText('IN +  IN -   OUT +  OUT -', 300, H - 40);

  // pad
  g.fillStyle = '#c9a24a';
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(330 + i * 90, H - 78, 12, 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Dinding dalam kotak: gelap dengan sedikit vignette agar isi terbaca. */
function cavityTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(S / 2, S * 0.42, 12, S / 2, S / 2, S * 0.72);
  grd.addColorStop(0, '#12161c');
  grd.addColorStop(0.55, '#0c0f14');
  grd.addColorStop(1, '#05070a');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);

  // pantulan hangat samar di dasar rongga
  const bounce = g.createLinearGradient(0, S, 0, S * 0.55);
  bounce.addColorStop(0, 'rgba(196,150,96,0.10)');
  bounce.addColorStop(1, 'rgba(196,150,96,0)');
  g.fillStyle = bounce;
  g.fillRect(0, S * 0.55, S, S * 0.45);

  let s = 5;
  for (let i = 0; i < 900; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const x = (s >>> 8) % S;
    const y = (s >>> 17) % S;
    g.fillStyle = (s >>> 4) % 2 ? 'rgba(255,255,255,0.014)' : 'rgba(0,0,0,0.03)';
    g.fillRect(x, y, 1, 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Perfboard phenolic 7×9 cm (portrait): grid 27 × 35 lubang tembaga pitch
 * 2,54 mm, strip pad lonjong di tepi, cetakan kode ukuran, dan titik solder.
 */
function perfboardTexture(): THREE.CanvasTexture {
  const W = 770;
  const H = 990;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  const base = g.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#a4641f');
  base.addColorStop(0.45, '#96581a');
  base.addColorStop(1, '#7d4613');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);

  // mottling phenolic
  let s = 17;
  for (let i = 0; i < 9000; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const x = (s >>> 8) % W;
    const y = (s >>> 17) % H;
    g.fillStyle = (s >>> 4) % 2 ? 'rgba(255,205,130,0.05)' : 'rgba(58,24,4,0.06)';
    g.fillRect(x, y, 2, 2);
  }

  const cols = 27;
  const rows = 35;
  const pitch = 27.94;
  const x0 = W / 2 - ((cols - 1) / 2) * pitch;
  const y0 = H / 2 - ((rows - 1) / 2) * pitch;

  // strip pad lonjong di tepi kiri, kanan, dan atas
  g.fillStyle = '#e3a25c';
  for (let j = 0; j < rows; j++) {
    const y = y0 + j * pitch - 10;
    roundedRectPath(g, 7, y, 13, 20, 5);
    g.fill();
    roundedRectPath(g, W - 20, y, 13, 20, 5);
    g.fill();
  }
  for (let i = 0; i < cols; i++) {
    const x = x0 + i * pitch - 10;
    roundedRectPath(g, x, 7, 20, 13, 5);
    g.fill();
  }
  g.strokeStyle = 'rgba(58,24,4,0.45)';
  g.lineWidth = 1.5;
  g.strokeRect(7, 7, W - 14, H - 14);

  // grid lubang
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = x0 + i * pitch;
      const y = y0 + j * pitch;
      g.beginPath();
      g.arc(x, y, 9.6, 0, Math.PI * 2);
      g.fillStyle = '#e3a25c';
      g.fill();
      g.beginPath();
      g.arc(x, y, 9.6, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(255,226,180,0.72)';
      g.lineWidth = 1.4;
      g.stroke();
      g.beginPath();
      g.arc(x, y, 5.6, 0, Math.PI * 2);
      g.fillStyle = '#1a0b03';
      g.fill();
      g.beginPath();
      g.arc(x - 2, y - 2, 2.4, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,226,180,0.4)';
      g.fill();
    }
  }

  // titik solder timah
  for (const [x, y] of [
    [0.18, 0.12],
    [0.3, 0.09],
    [0.46, 0.16],
    [0.66, 0.11],
    [0.78, 0.3],
    [0.72, 0.62],
    [0.34, 0.7],
    [0.24, 0.82],
  ] as const) {
    g.beginPath();
    g.arc(x * W, y * H, 7.5, 0, Math.PI * 2);
    g.fillStyle = 'rgba(168,174,182,0.55)';
    g.fill();
    g.beginPath();
    g.arc(x * W - 2, y * H - 2, 2.6, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fill();
  }

  // teks cetak
  g.fillStyle = 'rgba(66,28,7,0.82)';
  g.font = '600 21px "IBM Plex Mono", ui-monospace, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText('07CM*09CM', W / 2, H - 6);
  g.textAlign = 'left';
  g.fillText('PY', 16, H - 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = -1;
  tex.offset.x = 1;
  return tex;
}

/** Sel 18650 hijau dengan pita hitam di kutub positif. */
function cellTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  const base = g.createLinearGradient(0, 0, W, 0);
  base.addColorStop(0, '#4c983c');
  base.addColorStop(0.45, '#93db60');
  base.addColorStop(0.7, '#75cd4f');
  base.addColorStop(1, '#44943e');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);

  // pita hitam di ujung positif
  g.fillStyle = '#1b1a1e';
  g.fillRect(0, 0, W, 64);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fillRect(0, 64, W, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Tutup elco: aluminium dengan cincin tepi dan celah ventilasi berbentuk X. */
function capTopTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  const grd = g.createRadialGradient(S * 0.38, S * 0.32, 6, S / 2, S / 2, S * 0.62);
  grd.addColorStop(0, '#e6e9ec');
  grd.addColorStop(0.55, '#b9bfc6');
  grd.addColorStop(1, '#7d848c');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = 'rgba(60,66,74,0.55)';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 10, 0, Math.PI * 2);
  g.stroke();

  g.strokeStyle = 'rgba(44,50,58,0.95)';
  g.lineWidth = 9;
  g.lineCap = 'round';
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    g.beginPath();
    g.moveTo(S / 2 - Math.cos(a) * 26, S / 2 - Math.sin(a) * 26);
    g.lineTo(S / 2 + Math.cos(a) * 26, S / 2 + Math.sin(a) * 26);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Dua kabel yang dipilin (twisted pair) mengikuti satu centerline.
 * Dipakai untuk jalur baterai dan jalur output terminal, seperti foto asli.
 */function twistedPair(
  points: Array<[number, number, number]>,
  colorA: number,
  colorB: number,
  turns = 9,
  radius = 0.00055,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    false,
    'catmullrom',
    0.3,
  );
  const N = 72;
  const a: THREE.Vector3[] = [];
  const b: THREE.Vector3[] = [];
  const up = new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3();
  const n2 = new THREE.Vector3();

  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = base.getPoint(t);
    const tan = base.getTangent(t).normalize();
    side.crossVectors(tan, up);
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
    side.normalize();
    n2.crossVectors(tan, side).normalize();
    const phase = t * turns * Math.PI * 2;
    const off = 0.00072;
    const ox = side.x * Math.cos(phase) * off + n2.x * Math.sin(phase) * off;
    const oy = side.y * Math.cos(phase) * off + n2.y * Math.sin(phase) * off;
    const oz = side.z * Math.cos(phase) * off + n2.z * Math.sin(phase) * off;
    a.push(new THREE.Vector3(p.x + ox, p.y + oy, p.z + oz));
    b.push(new THREE.Vector3(p.x - ox, p.y - oy, p.z - oz));
  }

  const make = (pts: THREE.Vector3[], color: number): void => {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2);
    const geo = new THREE.TubeGeometry(curve, 64, radius, 5, false);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 0.3,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    g.add(mesh);
  };

  make(a, colorA);
  make(b, colorB);
  return g;
}

/* ------------------------------------------------------------------ */

export class EnclosureBox {
  readonly group = new THREE.Group();
  private readonly shellMat: THREE.MeshPhysicalMaterial;
  private readonly perfMat: THREE.MeshStandardMaterial;
  private readonly edges: THREE.LineSegments;
  private readonly liner: THREE.Group;
  private readonly innerLight: THREE.PointLight;
  private readonly callouts: Callout[] = [];
  private readonly underWires = new THREE.Group();
  private readonly internals = new THREE.Group();
  private plateLabelMat!: THREE.MeshStandardMaterial;
  private seamMat!: THREE.LineBasicMaterial;
  private readonly anim = new Anim(0);
  private target = 0;

  constructor() {
    this.group.position.set(BIN.box.x, BIN.box.y, BIN.box.z);

    this.shellMat = new THREE.MeshPhysicalMaterial({
      color: C.blackBox,
      roughness: 0.62,
      metalness: 0.12,
      clearcoat: 0.22,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.55,
      transparent: false,
      opacity: 1,
    });

    const shell = new THREE.Mesh(
      new RoundedBoxGeometry(BIN.box.w, BIN.box.h, BIN.box.d, 4, 0.006),
      this.shellMat,
    );
    shell.castShadow = true;
    shell.receiveShadow = true;
    shell.userData.action = 'xray';
    shell.name = 'enclosure';
    this.group.add(shell);

    // dinding dalam gelap: membuat isi kotak terbaca saat cangkang memudar
    this.liner = new THREE.Group();
    const linerBox = new THREE.Mesh(
      new THREE.BoxGeometry(BIN.box.w - 0.005, BIN.box.h - 0.005, BIN.box.d - 0.005),
      new THREE.MeshBasicMaterial({ color: 0x05070a, side: THREE.BackSide, fog: false }),
    );
    this.liner.add(linerBox);

    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(BIN.box.w - 0.007, BIN.box.h - 0.007),
      new THREE.MeshBasicMaterial({ map: cavityTexture(), fog: false }),
    );
    backWall.rotation.y = Math.PI;
    backWall.position.z = HD - 0.006;
    this.liner.add(backWall);

    this.liner.visible = false;
    this.group.add(this.liner);

    this.edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(BIN.box.w, BIN.box.h, BIN.box.d)),
      new THREE.LineBasicMaterial({
        color: 0xd8a463,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.edges.visible = false;
    this.group.add(this.edges);

    // material perfboard disimpan agar bisa memudar saat X-ray
    this.perfMat = new THREE.MeshStandardMaterial({
      map: perfboardTexture(),
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 0.45,
    });

    this.buildMounting();
    const before = this.group.children.length;
    this.buildCircuit();
    this.buildHarness();
    this.internals.add(...this.group.children.slice(before));
    this.internals.visible = false;
    this.group.add(this.internals);

    this.innerLight = new THREE.PointLight(0xf4ecdd, 0, 0.24, 2);
    this.innerLight.position.set(0.008, 0.03, -0.03);
    this.group.add(this.innerLight);
  }

  /* ---------------- dudukan & detail luar ---------------- */

  private buildMounting(): void {
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e22,
      roughness: 0.8,
      metalness: 0.1,
      envMapIntensity: 0.4,
    });
    const plate = new THREE.Mesh(
      new RoundedBoxGeometry(BIN.boxPlate.w, BIN.boxPlate.h, BIN.boxPlate.d, 3, 0.004),
      plateMat,
    );
    plate.position.z = BIN.boxPlate.z - BIN.box.z;
    plate.castShadow = true;
    plate.receiveShadow = true;
    this.group.add(plate);

    const dark = new THREE.MeshStandardMaterial({ color: 0x0c0e11, roughness: 0.85, metalness: 0.2 });
    const screwMat = new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.45, metalness: 0.9 });

    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.0024, 12), screwMat);
        screw.rotation.x = Math.PI / 2;
        screw.position.set(sx * 0.07, sy * 0.057, BIN.boxPlate.z - BIN.box.z - 0.0032);
        this.group.add(screw);
      }
    }

    const seamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-HW, 0.0008, -HD),
      new THREE.Vector3(HW, 0.0008, -HD),
      new THREE.Vector3(HW, 0.0008, HD),
      new THREE.Vector3(-HW, 0.0008, HD),
      new THREE.Vector3(-HW, 0.0008, -HD),
    ]);
    this.seamMat = new THREE.LineBasicMaterial({ color: 0x3a3f45, transparent: true, opacity: 0.85 });
    this.group.add(new THREE.Line(seamGeo, this.seamMat));

    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.0022, 12), screwMat);
        screw.rotation.x = Math.PI / 2;
        screw.position.set(sx * 0.054, sy * 0.043, -0.0281);
        this.group.add(screw);
      }
    }

    const grommet = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 14), dark);
    grommet.position.set(-0.04, 0.0555, 0);
    this.group.add(grommet);

    const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.005, 14), dark);
    jack.rotation.z = Math.PI / 2;
    jack.position.set(0.0695, -0.024, 0);
    this.group.add(jack);

    this.plateLabelMat = new THREE.MeshStandardMaterial({
      map: labelPlateTexture(),
      roughness: 0.72,
      metalness: 0.05,
      envMapIntensity: 0.35,
    });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.018), this.plateLabelMat);
    label.position.set(0.012, 0.018, -HD - 0.0006);
    label.rotation.y = Math.PI;
    this.group.add(label);

    for (let i = 0; i < 6; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.002, 0.018), dark);
      vent.position.set(-0.0674, -0.03 + i * 0.0075, 0);
      this.group.add(vent);
    }
  }

  /* ---------------- rangkaian di dalam ---------------- */

  /**
   * Label dengan garis penunjuk siku. Sprite diletakkan di kolom luar kotak
   * supaya tidak menutupi komponen; garis selalu ortogonal, tanpa silang.
   */
  private addCallout(text: string, anchor: THREE.Vector3, label: THREE.Vector3): void {
    const sprite = callout(text);
    sprite.position.copy(label);
    this.group.add(sprite);

    const half = (sprite.userData.halfW as number) ?? 0.012;
    const ex = label.x + (label.x > anchor.x ? -half : half);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        anchor,
        new THREE.Vector3(ex, anchor.y + (label.y - anchor.y) * 0.55, anchor.z),
        new THREE.Vector3(ex, label.y, label.z),
      ]),
      new THREE.LineBasicMaterial({
        color: 0xd8a463,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
      }),
    );
    line.renderOrder = 19;
    line.visible = false;
    this.group.add(line);
    this.callouts.push({ sprite, line });
  }

  private buildCircuit(): void {
    const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x0f1114, roughness: 0.8, metalness: 0.04 });
    const metal = new THREE.MeshStandardMaterial({
      color: 0x9aa1a8,
      roughness: 0.38,
      metalness: 0.88,
      envMapIntensity: 0.8,
    });
    const gold = new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.3, metalness: 1 });
    const brass = new THREE.MeshStandardMaterial({ color: 0x9c7b3c, roughness: 0.45, metalness: 0.95 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xb07a45, roughness: 0.36, metalness: 0.9 });
    const silver = new THREE.MeshStandardMaterial({ color: 0xc6ccd2, roughness: 0.28, metalness: 0.95 });
    const solder = new THREE.MeshStandardMaterial({ color: 0xb9bfc6, roughness: 0.32, metalness: 0.9 });

    /* papan 7 × 9 cm dipasang portrait di sisi kanan rongga */
    const BW = 0.07;
    const BH = 0.09;
    const BT = 0.0016;
    const BX = 0.022;
    const BY = 0;
    const BZ = -0.01;
    const FRONT = BZ - BT / 2;

    const board = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BT), this.perfMat);
    board.position.set(BX, BY, BZ);
    board.receiveShadow = true;
    this.group.add(board);

    // pelat dudukan + spacer nilon: papan terangkat dari dinding, ada bayangan
    const backPlate = new THREE.Mesh(
      new THREE.BoxGeometry(BW + 0.004, BH + 0.004, 0.0018),
      new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9, metalness: 0.05 }),
    );
    backPlate.position.set(BX, BY, BZ + 0.0062);
    this.group.add(backPlate);

    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const spacer = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0058, 10), blackPlastic);
        spacer.rotation.x = Math.PI / 2;
        spacer.position.set(BX + sx * (BW / 2 - 0.004), BY + sy * (BH / 2 - 0.004), BZ + 0.0031);
        this.group.add(spacer);
      }
    }

    /* ================= dudukan baterai 2 × 18650 ================= */
    const HX = -0.037;
    const HY = -0.002;
    const HZ = -0.004;
    const holder = new THREE.Group();
    const holderPlastic = new THREE.MeshStandardMaterial({
      color: 0x23262b,
      roughness: 0.86,
      metalness: 0.04,
      envMapIntensity: 0.35,
    });

    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.076, 0.0016), holderPlastic);
    backPanel.position.set(0, 0, 0.0106);
    holder.add(backPanel);

    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.058, 0.021), holderPlastic);
      wall.position.set(sx * 0.0199, -0.009, 0);
      holder.add(wall);
    }

    const divider = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.05, 0.021), holderPlastic);
    divider.position.set(0, -0.013, 0);
    holder.add(divider);

    const cup = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.021), holderPlastic);
    cup.position.set(0, -0.033, 0);
    holder.add(cup);

    const cellMat = new THREE.MeshStandardMaterial({
      map: cellTexture(),
      roughness: 0.42,
      metalness: 0.2,
      envMapIntensity: 0.5,
    });

    for (const cx of [-0.0098, 0.0098]) {
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.0093, 0.0093, 0.065, 24), cellMat);
      cell.position.set(cx, 0.002, 0.002);
      holder.add(cell);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.0014, 18), silver);
      cap.position.set(cx, 0.0349, 0.002);
      holder.add(cap);

      const spring = new THREE.Mesh(new THREE.ConeGeometry(0.0044, 0.0055, 12), metal);
      spring.position.set(cx, -0.0298, 0.002);
      holder.add(spring);
    }

    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.0014, 0.007), metal);
    tab.position.set(0, 0.0362, 0.004);
    holder.add(tab);

    holder.position.set(HX, HY, HZ);
    this.group.add(holder);

    // Rincian dalam mm, papan dipasang melintang dengan antena jauh dari sel.
    const esp=new THREE.Group();
    esp.scale.setScalar(.001);
    esp.rotation.y=Math.PI;
    esp.rotateZ(Math.PI/2);
    esp.position.set(BX+.003,BY+.027,FRONT-.0036);
    const plated=new THREE.MeshStandardMaterial({color:0xfac45e,roughness:.38,metalness:.37});
    const pcbMat=new THREE.MeshStandardMaterial({map:espPcbTexture(),roughness:.7});

    function block(w:number,h:number,d:number,x:number,y:number,z:number,m:THREE.Material){
      const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
      part.position.set(x,y,z);esp.add(part);return part;
    }
    block(29,51.5,1.5,0,0,0,pcbMat);
    for(const dir of [-1,1]){
      block(2.38,38,2.5,dir*12.7,.07,-2.05,blackPlastic);
      for(let i=0;i<15;i++){
        const y=17.85-2.54*i;
        block(.67,.67,5.2,dir*12.7,y,-.65,plated);
        block(1.42,1.42,.36,dir*12.7,y,.96,silver);
      }
    }
    block(18,24.8,.8,0,12.7,1.16,new THREE.MeshStandardMaterial({color:0x14382c}));
    block(17.4,17.5,2.14,0,9.6,2.64,metal);
    const stamp=document.createElement('canvas');stamp.width=512;stamp.height=512;
    const ctx=stamp.getContext('2d')!;
    ctx.fillStyle='#c9cdd0';ctx.fillRect(0,0,512,512);
    ctx.fillStyle='#283442';ctx.font='bold 54px monospace';ctx.fillText('ESP32',40,110);
    ctx.font='bold 38px monospace';ctx.fillText('WROOM-32',40,174);
    ctx.font='29px monospace';ctx.fillText('Wi-Fi  +  BT',40,275);
    ctx.fillText('2.4 GHz',40,324);ctx.fillRect(36,376,429,3);
    ctx.fillText('ESPRESSIF',40,450);
    const marking=new THREE.CanvasTexture(stamp);marking.colorSpace=THREE.SRGBColorSpace;
    block(17.25,17.32,.05,0,9.6,3.73,new THREE.MeshStandardMaterial({map:marking,roughness:.46,metalness:.32}));
    for(let i=0;i<8;i++){
      block(.39,4.36,.08,-7+i*2,21.88,1.61,plated);
      if(i<7)block(2.24,.38,.08,-6+i*2,i%2?19.85:23.89,1.61,plated);
    }
    block(5,5,.9,0,-9,1.25,blackPlastic).rotation.z=Math.PI/4;
    for(const dir of [-1,1]){
      for(let j=0;j<5;j++)block(1.75,.84,.66,dir*6.9,-5.4-j*1.95,1.18,j%2?brass:silver);
      block(4.2,3.65,1.12,dir*8.1,-17.25,1.39,silver);
      const key=new THREE.Mesh(new THREE.CylinderGeometry(1.19,1.19,.93,16),blackPlastic);
      key.rotation.x=Math.PI/2;key.position.set(dir*8.1,-17.25,2.36);esp.add(key);
    }
    block(7.85,6.5,3,0,-22.9,2.3,silver);
    block(6.7,.34,1.97,0,-26.08,2.28,blackPlastic);
    block(4.95,.4,.43,0,-26.18,2.08,pcbMat);
    this.group.add(esp);

    /* ================= modul LM2596 (tengah) ================= */
    const lm = new THREE.Group();
    const lmPcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.043, 0.021, 0.0016),
      new THREE.MeshStandardMaterial({
        map: lmPcbTexture(),
        roughness: 0.6,
        metalness: 0.14,
        envMapIntensity: 0.5,
      }),
    );
    lm.add(lmPcb);

    // induktor toroid: inti gelap + lilitan tembaga
    const core = new THREE.Mesh(
      new THREE.TorusGeometry(0.0038, 0.002, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x2b2c31, roughness: 0.88, metalness: 0.08 }),
    );
    core.position.set(-0.004, 0.001, -0.0027);
    lm.add(core);
    const winding = new THREE.Mesh(new THREE.TorusGeometry(0.0058, 0.00085, 8, 34), copper);
    winding.position.set(-0.004, 0.001, -0.0027);
    lm.add(winding);

    // dua elco 220 µF
    for (const [x, y] of [
      [-0.0135, -0.0065],
      [0.0085, -0.0062],
    ] as const) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.011, 20), silver);
      can.rotation.x = Math.PI / 2;
      can.position.set(x, y, -0.0076);
      lm.add(can);
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0041, 0.0041, 0.0095, 20),
        new THREE.MeshStandardMaterial({ color: 0x1d3f7a, roughness: 0.62, metalness: 0.15 }),
      );
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.set(x, y, -0.0064);
      lm.add(sleeve);
      const top = new THREE.Mesh(
        new THREE.CircleGeometry(0.0037, 22),
        new THREE.MeshStandardMaterial({ map: capTopTexture(), roughness: 0.42, metalness: 0.6 }),
      );
      top.rotation.y = Math.PI;
      top.position.set(x, y, -0.01335);
      lm.add(top);
    }

    // trimpot biru multi-turn
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.0086, 0.0086, 0.0044),
      new THREE.MeshStandardMaterial({ color: 0x2f6fd0, roughness: 0.5, metalness: 0.2 }),
    );
    trim.position.set(-0.0165, 0.0045, -0.0035);
    lm.add(trim);
    const trimScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.0008, 14), brass);
    trimScrew.rotation.x = Math.PI / 2;
    trimScrew.position.set(-0.0165, 0.0045, -0.0061);
    lm.add(trimScrew);

    // LM2596S (TO-263) + tab heatsink
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.009, 0.0024), blackPlastic);
    chip.position.set(0.0125, 0.003, -0.0022);
    lm.add(chip);
    const chipTab = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.0018, 0.0006), metal);
    chipTab.position.set(0.0125, 0.0078, -0.0026);
    lm.add(chipTab);

    // dioda Schottky
    const diode = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.0024), blackPlastic);
    diode.position.set(0.0165, -0.006, -0.0022);
    lm.add(diode);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.0008, 0.004, 0.0025), silver);
    band.position.set(0.0185, -0.006, -0.0022);
    lm.add(band);

    // pin IN/OUT di tepi bawah
    for (let i = 0; i < 4; i++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.0032, 0.0014), gold);
      pin.position.set(-0.0165 + i * 0.011, -0.0106, -0.0012);
      lm.add(pin);
    }

    lm.position.set(BX, BY - 0.001, FRONT - 0.0008);
    this.group.add(lm);

    /* ================= terminal hijau 2-pin ================= */
    const term = new THREE.Group();
    const termBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.007, 0.006),
      new THREE.MeshStandardMaterial({ color: 0x2f7a3f, roughness: 0.74, metalness: 0.05 }),
    );
    term.add(termBody);
    for (const sx of [-1, 1]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 12), silver);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(sx * 0.0025, 0, -0.0034);
      term.add(screw);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.0005, 0.0004), blackPlastic);
      slot.position.set(sx * 0.0025, 0, -0.0041);
      term.add(slot);
    }
    term.position.set(BX + 0.005, -0.036, FRONT - 0.003);
    this.group.add(term);

    /* ================= saklar slide ================= */
    const sw = new THREE.Group();
    sw.add(new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.0042, 0.003), blackPlastic));
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.0022, 0.0014), silver);
    slider.position.set(0.0012, 0, -0.0022);
    sw.add(slider);
    sw.position.set(BX + 0.026, -0.033, FRONT - 0.0015);
    this.group.add(sw);

    // R1 dan R2 dipasang terpisah.

    for (let i = 0; i < 2; i++) {
      const res = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0012, 0.0012, 0.0042, 8),
        new THREE.MeshStandardMaterial({ color: 0x4e9abc, roughness: 0.72, metalness: 0.05 }),
      );
      res.rotation.z = Math.PI / 2;
      res.position.set(BX - 0.028, 0.023 + i * 0.008, FRONT - 0.0012);
      this.group.add(res);
      const lead=new THREE.Mesh(new THREE.CylinderGeometry(.00022,.00022,.008,8),silver);
      lead.rotation.z=Math.PI/2;lead.position.copy(res.position);this.group.add(lead);
      [i===0?0x6c3118:0xc43124,0x1b1715,0xb52514,0xd6a84a].forEach((color,k)=>{
        const stripe=new THREE.Mesh(new THREE.CylinderGeometry(.00122,.00122,.00036,12),new THREE.MeshStandardMaterial({color}));
        stripe.rotation.z=Math.PI/2;
        stripe.position.copy(res.position);stripe.position.x+=(-1.45+k*.91)*.001;
        this.group.add(stripe);
      });
    }

    /* ================= wiring merah di bawah papan ================= */
    this.underWires.position.set(0, 0, 0);
    this.underWires.visible = false;
    this.group.add(this.underWires);

    const redWire = (pts: Array<[number, number, number]>): void => {
      const curve = new THREE.CatmullRomCurve3(
        pts.map((p) => new THREE.Vector3(...p)),
        false,
        'catmullrom',
        0.1,
      );
      const geo = new THREE.TubeGeometry(curve, 48, 0.00042, 5, false);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color: 0x8e332b,
          roughness: 0.6,
          metalness: 0.05,
          transparent: true,
          opacity: 0.82,
        }),
      );
      mesh.frustumCulled = false;
      this.underWires.add(mesh);
    };

    // jalur siku mengikuti grid, semuanya di belakang papan
    const back = BZ + BT / 2 + 0.0007;
    redWire([
      [BX - 0.03, BY + 0.034, back],
      [BX - 0.03, BY + 0.016, back],
      [BX - 0.014, BY + 0.016, back],
      [BX - 0.014, BY - 0.004, back],
      [BX + 0.004, BY - 0.004, back],
    ]);
    redWire([
      [BX - 0.021, BY + 0.03, back],
      [BX - 0.021, BY + 0.022, back],
      [BX + 0.006, BY + 0.022, back],
      [BX + 0.006, BY + 0.004, back],
    ]);
    redWire([
      [BX + 0.019, BY + 0.03, back],
      [BX + 0.019, BY + 0.012, back],
      [BX + 0.031, BY + 0.012, back],
      [BX + 0.031, BY - 0.012, back],
    ]);
    redWire([
      [BX + 0.028, BY - 0.022, back],
      [BX + 0.028, BY - 0.032, back],
      [BX + 0.012, BY - 0.032, back],
    ]);
    redWire([
      [BX - 0.032, BY - 0.018, back],
      [BX - 0.032, BY - 0.03, back],
      [BX - 0.008, BY - 0.03, back],
    ]);

    for (const [x, y] of [
      [BX - 0.03, BY + 0.034],
      [BX + 0.004, BY - 0.004],
      [BX + 0.006, BY + 0.004],
      [BX + 0.031, BY - 0.012],
      [BX + 0.012, BY - 0.032],
      [BX - 0.008, BY - 0.03],
    ] as const) {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.0013, 8, 6), solder);
      blob.position.set(x, y, back);
      this.underWires.add(blob);
    }

    /* ================= label ================= */
    const LX = 0.086;
    const RX = -0.086;
    this.addCallout('DEVKIT V1 · 30 PIN', new THREE.Vector3(BX + 0.011, BY + 0.029, FRONT), new THREE.Vector3(LX, 0.04, -0.02));
    this.addCallout('LM2596S', new THREE.Vector3(BX, BY - 0.001, FRONT - 0.002), new THREE.Vector3(LX, 0.016, -0.02));
    this.addCallout('TERMINAL 2P', new THREE.Vector3(BX + 0.005, -0.036, FRONT), new THREE.Vector3(LX, -0.01, -0.02));
    this.addCallout('SAKLAR', new THREE.Vector3(BX + 0.026, -0.033, FRONT), new THREE.Vector3(LX, -0.034, -0.02));
    this.addCallout('2 × 18650 · 2S', new THREE.Vector3(HX - 0.008, HY + 0.02, HZ - 0.004), new THREE.Vector3(RX, 0.022, -0.02));
  }

  /* ---------------- kabel twisted pair ---------------- */

  private buildHarness(): void {
    // baterai → input LM2596, memutar di bawah papan
    const packPair = twistedPair(
      [
        [-0.047, -0.042, 0.0],
        [-0.047, -0.045, 0.004],
        [-0.018, -0.044, 0.006],
        [0.008, -0.043, 0.006],
        [0.012, -0.026, 0.002],
        [0.006, -0.012, -0.006],
      ],
      0xa8382d,
      0x17181b,
      12,
    );
    this.group.add(packPair);

    // terminal → grommet atas: memutar di bawah lalu naik di belakang dudukan
    const outPair = twistedPair(
      [
        [0.027, -0.038, -0.012],
        [0.030, -0.043, 0.004],
        [0.008, -0.044, 0.008],
        [-0.024, -0.043, 0.011],
        [-0.044, -0.034, 0.013],
        [-0.044, 0.03, 0.013],
        [-0.042, 0.048, 0.011],
        [-0.04, 0.0545, 0.004],
      ],
      0xa8382d,
      0x17181b,
      18,
    );
    this.group.add(outPair);

    // lead pendek dari sel ke awal twisted pair
    const lead = (from: [number, number, number], to: [number, number, number], color: number): void => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(...from),
        new THREE.Vector3(...to),
      ]);
      const geo = new THREE.TubeGeometry(curve, 12, 0.0006, 5, false);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05 }),
      );
      this.group.add(mesh);
    };
    lead([-0.052, -0.038, -0.006], [-0.047, -0.043, -0.002], 0xa8382d);
    lead([-0.041, -0.038, -0.006], [-0.047, -0.045, -0.002], 0x17181b);
  }

  /* ---------------- state ---------------- */

  get exposure(){return this.anim.value}

  get isXray(): boolean {
    return this.target > 0.5;
  }

  toggle(): void {
    this.target = this.target > 0.5 ? 0 : 1;
    this.anim.set(this.target, 0.72, easeInOutCubic);
  }

  set(on: boolean): void {
    if (on !== this.isXray) this.toggle();
  }

  /** Langsung ke keadaan akhir — untuk tangkapan layar / preset. */
  settleReveal():void {
    this.anim.set(this.target,.42,easeInOutCubic);
  }

  setTourReveal(fraction:number):void {
    this.target=fraction>=.5?1:0;
    this.anim.snap(fraction);
    this.update(0);
  }

  setInstant(on: boolean): void {
    this.target = on ? 1 : 0;
    this.anim.snap(this.target);
    this.update(0);
  }

  update(dt: number): void {
    const k = this.anim.update(dt);
    this.internals.visible = k > 0.001;

    const wantTransparent = k > 0.012;
    if (this.shellMat.transparent !== wantTransparent) {
      this.shellMat.transparent = wantTransparent;
      this.shellMat.needsUpdate = true;
    }
    this.shellMat.opacity = 1 - k * 0.84;
    this.shellMat.depthWrite = !wantTransparent;

    // stiker luar ikut memudar agar tidak menutupi isi saat dibedah
    const labelFade = Math.max(0, 1 - k * 1.45);
    this.plateLabelMat.opacity = labelFade;
    if (this.plateLabelMat.transparent !== wantTransparent) {
      this.plateLabelMat.transparent = wantTransparent;
      this.plateLabelMat.needsUpdate = true;
    }
    this.plateLabelMat.depthWrite = !wantTransparent;
    this.seamMat.opacity = 0.85 * Math.max(0, 1 - k * 1.6);

    // perfboard menjadi semi-transparan: wiring merah di belakangnya terlihat
    const perfOn = k > 0.012;
    if (this.perfMat.transparent !== perfOn) {
      this.perfMat.transparent = perfOn;
      this.perfMat.needsUpdate = true;
    }
    this.perfMat.opacity = 1 - k * 0.4;
    this.perfMat.depthWrite = k < 0.02;

    this.liner.visible = k > 0.02;
    this.underWires.visible = k > 0.02;
    this.innerLight.intensity = k * 0.038;

    (this.edges.material as THREE.LineBasicMaterial).opacity = k * 0.42;
    this.edges.visible = k > 0.02;

    for (const c of this.callouts) {
      const o = Math.max(0, (k - 0.28) / 0.72);
      const sm = c.sprite.material as THREE.SpriteMaterial;
      sm.opacity = o;
      c.sprite.visible = o > 0.01;
      (c.line.material as THREE.LineBasicMaterial).opacity = o * 0.8;
      c.line.visible = o > 0.01;
    }
  }
}

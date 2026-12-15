import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BIN } from '../../config/bins';
import { Anim, easeInOutCubic, easeOutCubic } from '../../core/tween';
import { panelTexture, ringGeometry } from '../geometry';

export class BinLid {
  readonly pivot = new THREE.Group();
  readonly sensorAnchor = new THREE.Group();
  readonly anim = new Anim(0);
  private readonly mats: THREE.Material[] = [];
  private open = false;

  constructor() {
    // celah 1,2 mm agar bibir tutup tidak z-fighting dengan rim badan
    this.pivot.position.set(0, BIN.hingeY + 0.0012, BIN.hingeZ);
    this.pivot.name = 'lidPivot';

    const outerMat = new THREE.MeshPhysicalMaterial({
      color: 0xefece6,
      roughness: 0.42,
      metalness: 0,
      clearcoat: 0.24,
      clearcoatRoughness: 0.34,
      envMapIntensity: 1.05,
    });
    const panelMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: panelTexture(),
      roughness: 0.66,
      metalness: 0.02,
      clearcoat: 0.03,
      clearcoatRoughness: 0.7,
      envMapIntensity: 0.3,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xa3a29d,
      roughness: 0.9,
      metalness: 0,
      envMapIntensity: 0.3,
    });
    const grayMat = new THREE.MeshPhysicalMaterial({
      color: 0x9b9d9f,
      roughness: 0.66,
      metalness: 0.03,
      clearcoat: 0.06,
      envMapIntensity: 0.6,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x5e6164,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.3,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x9aa0a6,
      roughness: 0.35,
      metalness: 0.9,
      envMapIntensity: 1,
    });
    this.mats.push(outerMat, panelMat, innerMat, grayMat, darkMat, metalMat);

    // --- cangkang tutup: satu tray dengan tepi luar & bibir dalam membulat ---
    const shell = new THREE.Mesh(
      ringGeometry(BIN.lidW, BIN.lidD, BIN.lidBorder, 0.026, BIN.lidT, 0.0048),
      outerMat,
    );
    shell.position.z = BIN.lidZ;
    shell.castShadow = true;
    shell.receiveShadow = true;
    shell.name = 'lid';
    shell.userData.action = 'lid';
    this.pivot.add(shell);

    // --- panel abu-abu di dasar ceruk ---
    const panel = new THREE.Mesh(
      new RoundedBoxGeometry(BIN.lidW - 0.028, 0.004, BIN.lidD - 0.028, 4, 0.010),
      panelMat,
    );
    panel.position.set(0, BIN.lidT - 0.004, BIN.lidZ);
    panel.castShadow = true;
    panel.receiveShadow = true;
    panel.userData.action = 'lid';
    this.pivot.add(panel);

    // --- pelat dalam (menutup tutup dari bawah) ---
    const plate = new THREE.Mesh(
      new RoundedBoxGeometry(BIN.lidW - 0.019, 0.003, BIN.lidD - 0.019, 3, 0.006),
      innerMat,
    );
    plate.position.set(0, 0.002, BIN.lidZ);
    plate.receiveShadow = true;
    this.pivot.add(plate);

    // --- tanda cetakan / boss sekrup di pelat dalam ---
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const boss = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0035, 0.0035, 0.0007, 14),
          innerMat,
        );
        boss.position.set(sx * 0.077, -0.0007, BIN.lidZ + sz * 0.108);
        this.pivot.add(boss);
      }
    }

    // --- spigot: masuk ke bukaan rim saat tutup menutup ---
    const spigot = new THREE.Mesh(
      ringGeometry(BIN.lidW - 0.03, BIN.lidD - 0.03, 0.0045, 0.009, 0.009, 0.0015),
      innerMat,
    );
    spigot.position.set(0, -0.009, BIN.lidZ);
    spigot.receiveShadow = true;
    this.pivot.add(spigot);

    // --- rusuk penguat cetakan (tipis, memanjang dari arah engsel) ---
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(
        new RoundedBoxGeometry(0.09, 0.0012, 0.01, 2, 0.0008),
        innerMat,
      );
      rib.position.set(0.022, -0.0006, BIN.lidZ - 0.1 + i * 0.028);
      rib.receiveShadow = true;
      this.pivot.add(rib);
    }

    // --- kait depan: tab abu-abu yang menjorok melewati tepi tutup ---
    const latchZ = BIN.lidZ + BIN.lidD / 2 - 0.01;
    const profile = new THREE.Shape();
    profile.moveTo(-0.013, 0);
    profile.lineTo(0.013, 0);
    profile.lineTo(0.013, 0.001);
    profile.lineTo(0.004, 0.0028);
    profile.lineTo(-0.013, 0.0028);
    profile.closePath();

    const latchGeo = new THREE.ExtrudeGeometry(profile, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.0011,
      bevelSize: 0.0011,
      bevelSegments: 2,
      curveSegments: 4,
    });
    latchGeo.rotateY(-Math.PI / 2);
    latchGeo.translate(0.035, 0, 0);

    const latch = new THREE.Mesh(latchGeo, grayMat);
    latch.position.set(0, BIN.lidT - 0.0006, latchZ);
    latch.castShadow = true;
    latch.userData.action = 'lid';
    this.pivot.add(latch);

    // --- grip: palang timbul di atas kait ---
    const grip = new THREE.Mesh(
      new RoundedBoxGeometry(0.052, 0.0022, 0.011, 2, 0.0011),
      darkMat,
    );
    grip.position.set(0, BIN.lidT + 0.0018, latchZ - 0.0035);
    grip.castShadow = true;
    grip.userData.action = 'lid';
    this.pivot.add(grip);

    // --- bayangan celah jari di depan kait ---
    const notchMat = new THREE.MeshBasicMaterial({ color: 0x3a3c3e });
    this.mats.push(notchMat);
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.0006, 0.004), notchMat);
    notch.position.set(0, BIN.lidT + 0.0001, latchZ + 0.0085);
    this.pivot.add(notch);

    // panah kecil di permukaan kait
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.0042, 0.0042);
    arrowShape.lineTo(0.0042, 0.0042);
    arrowShape.lineTo(0, -0.0022);
    arrowShape.closePath();
    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 0.0004, bevelEnabled: false });
    arrowGeo.rotateX(-Math.PI / 2);
    const arrow = new THREE.Mesh(arrowGeo, darkMat);
    arrow.position.set(0, BIN.lidT + 0.0023, latchZ + 0.0065);
    this.pivot.add(arrow);

    // --- engsel ---
    for (const x of [-0.055, 0.055]) {
      const knuckle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, 0.028, 16),
        metalMat,
      );
      knuckle.rotation.z = Math.PI / 2;
      knuckle.position.set(x, 0, 0);
      knuckle.castShadow = true;
      this.pivot.add(knuckle);
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.145, 10), metalMat);
    pin.rotation.z = Math.PI / 2;
    this.pivot.add(pin);

    // titik tempel sensor (permukaan dalam tutup) — PCB menempel rata dengan
    // pita busa, seperti unit yang dirakit pada foto referensi
    this.sensorAnchor.position.set(0, -0.0006, BIN.lidZ + BIN.sensorZ);
    this.pivot.add(this.sensorAnchor);

    // klip perekat yang menahan kabel sensor menempel ke pelat dalam
    const clipMat = new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.9, metalness: 0 });
    for (const [x, z, ry] of [
      [-0.07, 0.055, 0.1],
      [-0.052, 0.104, 0.45],
      [-0.03, 0.14, 0.7],
    ] as const) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.0011, 0.005), clipMat);
      clip.position.set(x, -0.0012, z);
      clip.rotation.y = ry;
      clip.castShadow = true;
      this.pivot.add(clip);
    }
  }

  get isOpen(): boolean {
    return this.open;
  }

  toggle(): void {
    this.open = !this.open;
    this.anim.set(this.open ? 1 : 0, this.open ? 0.55 : 0.42, this.open ? easeOutCubic : easeInOutCubic);
  }

  setOpen(v: boolean): void {
    if (v !== this.open) this.toggle();
  }

  setTourOpening(fraction:number):void {
    this.open=fraction>=.5;
    this.anim.snap(fraction);
    this.pivot.rotation.x=fraction*BIN.openAngle;
  }

  setInstant(open: boolean): void {
    this.open = open;
    this.anim.snap(open ? 1 : 0);
    this.pivot.rotation.x = (open ? 1 : 0) * BIN.openAngle;
  }

  /** Mode potongan: seluruh tutup memudar agar isi tong terlihat. */
  setCutaway(k: number): void {
    const on = k > 0.01;
    for (const m of this.mats) {
      m.transparent = on;
      m.opacity = 1 - k * 0.9;
      m.depthWrite = k < 0.5;
    }
  }

  update(dt: number): void {
    const k = this.anim.update(dt);
    this.pivot.rotation.x = k * BIN.openAngle;
  }
}

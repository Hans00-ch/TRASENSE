import * as THREE from 'three';

/**
 * Kabel 4-wire dari sensor di tutup menuju kotak hitam di belakang.
 * Titik STATIC berada di ruang root (badan tong), titik LOCAL di ruang pivot tutup.
 * Rute sengaja dibuat menempel permukaan dalam tutup supaya tidak melayang.
 */

// keluar dari grommet atas kotak hitam, naik menyusuri punggung tong
const STATIC: Array<[number, number, number]> = [
  [-0.040, 0.181, -0.168],
  [-0.058, 0.212, -0.156],
  [-0.070, 0.246, -0.146],
  [-0.075, 0.279, -0.136],
];

// dari tepi engsel menyusuri pelat dalam tutup sampai header sensor
const LOCAL: Array<[number, number, number]> = [
  [-0.075, -0.0007, 0.011],
  [-0.070, -0.0008, 0.055],
  [-0.052, -0.0009, 0.104],
  [-0.030, -0.0010, 0.140],
  [-0.002, -0.0022, 0.1605],
];

export class Cable {
  readonly mesh: THREE.Mesh;
  private geo: THREE.TubeGeometry | null = null;
  private lastAngle = Number.NaN;
  private readonly pts: THREE.Vector3[] = [];

  constructor() {
    this.mesh = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({
        color: 0x1b1d21,
        roughness: 0.58,
        metalness: 0.06,
        envMapIntensity: 0.55,
      }),
    );
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }

  update(lidPivot: THREE.Object3D, root: THREE.Object3D): void {
    const angle = lidPivot.rotation.x;
    if (Math.abs(angle - this.lastAngle) < 0.006) return;
    this.lastAngle = angle;

    lidPivot.updateWorldMatrix(true, false);
    root.updateWorldMatrix(true, false);

    this.pts.length = 0;
    for (const [x, y, z] of STATIC) this.pts.push(new THREE.Vector3(x, y, z));
    for (const [x, y, z] of LOCAL) {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(lidPivot.matrixWorld);
      this.pts.push(root.worldToLocal(v));
    }

    const curve = new THREE.CatmullRomCurve3(this.pts, false, 'catmullrom', 0.16);
    const next = new THREE.TubeGeometry(curve, 64, 0.0011, 6, false);

    this.geo?.dispose();
    this.geo = next;
    this.mesh.geometry = next;
  }
}

import * as THREE from 'three';
import { BIN, SPAN } from '../../config/bins';
import { damp } from '../../core/tween';
import { blobGeometry, mulberry32 } from '../geometry';
import levelFrag from '../../shaders/level.frag.glsl?raw';

const LEVEL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const PALETTE = [0xd9d2c2, 0xb9b6ad, 0x8d7355, 0xa8b0b5, 0xc7bfae, 0x5a5e60, 0x8f9a7a, 0xb0895f];

function cavityAt(y: number): { hw: number; hd: number } {
  const t = THREE.MathUtils.clamp((y - BIN.baseH) / (BIN.bodyTop - BIN.baseH), 0, 1);
  const f = BIN.taperBottom + (1 - BIN.taperBottom) * t;
  return { hw: (BIN.innerW / 2) * f, hd: (BIN.innerD / 2) * f };
}

export class GarbageFill {
  readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly surface: THREE.Mesh;
  private readonly surfMat: THREE.ShaderMaterial;
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), BIN.floorY);
  private fill = 0;
  private target = 0;

  constructor(seed: number, count: number) {
    const rnd = mulberry32(seed);
    const geo = blobGeometry(seed + 17);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0,
      flatShading: true,
      envMapIntensity: 0.45,
      clippingPlanes: [this.plane],
      clipShadows: true,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    // sampah ada di dalam tong: bayangannya tak pernah terlihat,
    // tapi bocor lewat dinding tipis saat normalBias besar
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const y = BIN.floorY + rnd() * SPAN;
      const { hw, hd } = cavityAt(y);
      const r = 0.012 + rnd() * 0.015;

      // campuran bentuk: gumpalan, lembaran pipih, dan benda memanjang
      const roll = rnd();
      let fx: number;
      let fy: number;
      let fz: number;
      if (roll < 0.18) {
        fx = 1.15 + rnd() * 0.7;
        fy = 0.18 + rnd() * 0.14;
        fz = 1.05 + rnd() * 0.7;
      } else if (roll < 0.3) {
        fx = 0.5 + rnd() * 0.2;
        fy = 1.55 + rnd() * 0.9;
        fz = 0.5 + rnd() * 0.2;
      } else {
        fx = 0.85 + rnd() * 0.55;
        fy = 0.62 + rnd() * 0.5;
        fz = 0.85 + rnd() * 0.55;
      }

      const sx = r * fx;
      const sy = r * fy;
      const sz = r * fz;
      // radius maksimum geometri blob (vertex diacak sampai 1.24×)
      const mx = sx * 1.24;
      const mz = sz * 1.24;

      pos.set(
        (rnd() * 2 - 1) * Math.max(hw - mx, 0.008),
        Math.max(y, BIN.floorY + sy * 1.24),
        (rnd() * 2 - 1) * Math.max(hd - mz, 0.008),
      );
      e.set(rnd() * Math.PI * 2, rnd() * Math.PI * 2, rnd() * Math.PI * 2);
      q.setFromEuler(e);
      scl.set(sx, sy, sz);

      m.compose(pos, q, scl);
      this.mesh.setMatrixAt(i, m);

      col.setHex(PALETTE[Math.floor(rnd() * PALETTE.length)] as number);
      col.multiplyScalar(0.82 + rnd() * 0.32);
      this.mesh.setColorAt(i, col);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.group.add(this.mesh);

    this.surfMat = new THREE.ShaderMaterial({
      vertexShader: LEVEL_VERT,
      fragmentShader: levelFrag,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x8b8578) },
        uOpacity: { value: 0.52 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });

    const planeGeo = new THREE.CircleGeometry(0.5, 48);
    planeGeo.rotateX(-Math.PI / 2);
    this.surface = new THREE.Mesh(planeGeo, this.surfMat);
    this.surface.renderOrder = 2;
    this.group.add(this.surface);

    this.apply(0);
  }

  setFill(v: number): void {
    this.target = THREE.MathUtils.clamp(v, 0, 1);
  }

  private apply(f: number): void {
    const y = BIN.floorY + f * SPAN;
    this.plane.constant = y;
    this.surface.position.y = y + 0.0008;
    const { hw, hd } = cavityAt(y);
    this.surface.scale.set(hw * 2 * 0.985, 1, hd * 2 * 0.985);
  }

  update(dt: number, time: number): void {
    this.fill = damp(this.fill, this.target, 5.5, dt);
    this.apply(this.fill);
    this.surfMat.uniforms['uTime']!.value = time;
    this.surface.visible = this.fill > 0.004;
  }

  get current(): number {
    return this.fill;
  }
}

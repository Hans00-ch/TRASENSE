import * as THREE from 'three';
import { radialAlphaTexture } from './geometry';

const BACKDROP_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const BACKDROP_FRAG = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform vec3 uGlow;
void main() {
  float h = smoothstep(-0.85, 0.9, vDir.y);
  vec3 col = mix(uBottom, uTop, h);
  float band = exp(-pow((vDir.y - 0.0) * 4.2, 2.0));
  col += uGlow * band;
  gl_FragColor = vec4(col, 1.0);
}
`;

export function buildEnvironment(scene: THREE.Scene): void {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(9, 32, 20),
    new THREE.ShaderMaterial({
      vertexShader: BACKDROP_VERT,
      fragmentShader: BACKDROP_FRAG,
      uniforms: {
        uTop: { value: new THREE.Color(0x0c0c0b) },
        uBottom: { value: new THREE.Color(0x030303) },
        uGlow: { value: new THREE.Color(0x1c1e20).multiplyScalar(0.5) },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  sky.matrixAutoUpdate = false;
  sky.name = 'backdrop';
  scene.add(sky);

  const mask = radialAlphaTexture();

  // Lantai memudar ke latar lewat alphaMap — tanpa garis horizon.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 80),
    new THREE.MeshStandardMaterial({
      color: 0x0b0e13,
      roughness: 0.94,
      metalness: 0,
      envMapIntensity: 0.04,
      alphaMap: mask,
      transparent: true,
      depthWrite: true,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.matrixAutoUpdate = false;
  floor.updateMatrix();
  scene.add(floor);

  // Bayangan kontak lembut di bawah tiap bin (mengunci objek ke lantai).
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    alphaMap: mask,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    fog: false,
  });
  for (const x of [-0.23, 0.23]) {
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.41), shadowMat);
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(x, 0.0004, 0.012);
    blob.renderOrder = 1;
    blob.matrixAutoUpdate = false;
    blob.updateMatrix();
    scene.add(blob);
  }
}

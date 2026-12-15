import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { Stage } from './Stage';

export function buildLighting(stage: Stage): { key: THREE.DirectionalLight } {
  const { scene } = stage;
  RectAreaLightUniformsLib.init();

  const hemi = new THREE.HemisphereLight(0xc8cfd8, 0x14161a, 0.14);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2e0, 1.42);
  key.position.set(1.05, 2.85, 1.4);
  key.castShadow = stage.settings.shadow > 0;
  if (key.castShadow) {
    key.shadow.mapSize.set(stage.settings.shadow, stage.settings.shadow);
    key.shadow.camera.near = 0.4;
    key.shadow.camera.far = 6;
    key.shadow.camera.left = -1.1;
    key.shadow.camera.right = 1.1;
    key.shadow.camera.top = 1.1;
    key.shadow.camera.bottom = -1.1;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.0018;
    key.shadow.radius = 5.5;
    key.shadow.blurSamples = 20;
  }
  scene.add(key);

  // softbox besar di depan-kiri: refleks lebar di permukaan plastik
  const soft = new THREE.RectAreaLight(0xfff4e8, 2.6, 0.85, 0.72);
  soft.position.set(-0.62, 0.58, 0.82);
  soft.lookAt(0, 0.16, 0);
  scene.add(soft);

  const fill = new THREE.DirectionalLight(0xd8dee4, 0.1);
  fill.position.set(-1.7, 1.1, 0.9);
  scene.add(fill);

  // fill belakang netral supaya tampilan punggung tidak didominasi cyan
  const backFill = new THREE.DirectionalLight(0xe6e4de, 0.3);
  backFill.position.set(-0.2, 1.2, -1.6);
  scene.add(backFill);

  const rim = new THREE.SpotLight(0xe6e8ea, 2.2, 6, 0.6, 1, 2);
  rim.position.set(-0.75, 1.85, -1.9);
  rim.target.position.set(0, 0.16, -0.05);
  scene.add(rim, rim.target);

  const rim2 = new THREE.SpotLight(0xe8dcc8, 1.1, 6, 0.7, 1, 2);
  rim2.position.set(1.4, 1.5, -1.7);
  rim2.target.position.set(0.1, 0.12, 0);
  scene.add(rim2, rim2.target);

  return { key };
}

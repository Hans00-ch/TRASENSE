import * as THREE from 'three';

/**
 * Studio HDR buatan: ruangan gelap + beberapa softbox.
 * Dipakai untuk PMREM sehingga plastik punya refleks berarah
 * (bukan ambient rata yang membuat semuanya terlihat putih datar).
 */
export function studioEnvironment(): THREE.Scene {
  const s = new THREE.Scene();

  const room = new THREE.Mesh(
    new THREE.BoxGeometry(14, 10, 14),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x04060a),
      side: THREE.BackSide,
    }),
  );
  room.position.y = 3.5;
  s.add(room);

  const panel = (
    w: number,
    h: number,
    hex: number,
    mul: number,
    pos: [number, number, number],
    look: [number, number, number],
  ): void => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex).multiplyScalar(mul),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(...pos);
    m.lookAt(new THREE.Vector3(...look));
    s.add(m);
  };

  // key softbox — kanan atas, besar dan terang
  panel(5.2, 3.6, 0xfff4e8, 8, [3.4, 3.6, 2.6], [0, 0.35, 0]);
  // fill — kiri, netral dan lembut
  panel(3.6, 4.4, 0xd8d9d2, 2.2, [-3.8, 2.3, 1.1], [0, 0.35, 0]);
  // top light
  panel(4.2, 4.2, 0xffffff, 1.8, [0, 5.4, 0.4], [0, 0, 0.4]);
  // rim strip belakang — putih hangat tipis
  panel(0.7, 4.6, 0xd8d2c6, 0.9, [0.2, 1.9, -3.8], [0.2, 1.0, 0]);
  // panel netral belakang agar punggung tong tidak biru
  panel(3.8, 3.4, 0xe4e2dc, 2.4, [0, 2.2, -4.4], [0, 1.0, 0]);
  // pantul lantai
  panel(6, 6, 0x17181a, 0.5, [0, -0.4, 0], [0, 1, 0]);

  return s;
}

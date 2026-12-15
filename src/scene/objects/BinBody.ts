import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BIN } from '../../config/bins';
import {
  bodyFrontGeometry,
  bodyRingGeometry,
  innerFloorTexture,
  brandMap,
  pedalTexture,
  recessTexture,
  ringGeometry,
  roughnessTexture,
} from '../geometry';

const bodyRoughness = roughnessTexture(11);
const pedalTex = pedalTexture();
const floorTex = innerFloorTexture();

export class BinBody {
  readonly group = new THREE.Group();
  readonly pedal = new THREE.Group();
  readonly label: THREE.Mesh;
  readonly shellMat: THREE.MeshPhysicalMaterial;
  private readonly rimMat: THREE.MeshPhysicalMaterial;
  private readonly cavityMat: THREE.MeshBasicMaterial;

  constructor(_id: number) {
    const plastic = new THREE.MeshPhysicalMaterial({
      color: 0xe3e1db,
      roughness: 0.6,
      roughnessMap: bodyRoughness,
      metalness: 0,
      clearcoat: 0.06,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.92,
      side: THREE.DoubleSide,
    });
    this.shellMat = plastic;

    const rimMat = new THREE.MeshPhysicalMaterial({
      color: 0xeeede8,
      roughness: 0.38,
      metalness: 0,
      clearcoat: 0.32,
      clearcoatRoughness: 0.26,
      envMapIntensity: 1.1,
      side: THREE.DoubleSide,
    });
    this.rimMat = rimMat;

    const pedalMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: pedalTex,
      roughness: 0.74,
      metalness: 0.02,
      clearcoat: 0.04,
      clearcoatRoughness: 0.7,
      envMapIntensity: 0.5,
    });

    // dinding ceruk: gradasi bawaan tekstur, tidak ikut lighting keras
    const cavityMat = new THREE.MeshBasicMaterial({
      map: recessTexture(),
      color: 0xffffff,
      toneMapped: true,
    });
    this.cavityMat = cavityMat;

    // --- alas bertingkat (plinth) ---
    const base = new THREE.Mesh(
      new RoundedBoxGeometry(0.176, BIN.baseH, 0.244, 3, 0.010),
      plastic,
    );
    base.position.y = BIN.baseH / 2 + 0.0012;
    base.castShadow = true;
    base.receiveShadow = true;
    this.group.add(base);

    // --- kaki karet: mengangkat alas 4 mm dari lantai ---
    const footMat = new THREE.MeshStandardMaterial({
      color: 0x2a2c2e,
      roughness: 0.92,
      metalness: 0,
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const foot = new THREE.Mesh(
          new THREE.CylinderGeometry(BIN.feet.r, BIN.feet.r * 0.92, BIN.feet.h, 16),
          footMat,
        );
        foot.position.set(sx * BIN.feet.dx, BIN.feet.h / 2, sz * BIN.feet.dz);
        foot.castShadow = true;
        this.group.add(foot);
      }
    }

    // --- badan: C-ring (belakang/samping) + panel depan berlubang ---
    const shellH = BIN.bodyTop - BIN.baseH;
    const ring = new THREE.Mesh(
      bodyRingGeometry(BIN.W, BIN.D, BIN.wall, BIN.cornerR, shellH, BIN.taperBottom),
      plastic,
    );
    ring.position.y = BIN.baseH;
    ring.castShadow = true;
    ring.receiveShadow = true;
    ring.name = 'body';
    ring.userData.action = 'focus';
    this.group.add(ring);

    const front = new THREE.Mesh(
      bodyFrontGeometry(
        BIN.W,
        BIN.D,
        BIN.wall,
        BIN.cornerR,
        shellH,
        BIN.taperBottom,
        BIN.pedalRecess.w,
        BIN.pedalRecess.h,
      ),
      plastic,
    );
    front.position.y = BIN.baseH;
    front.castShadow = true;
    front.receiveShadow = true;
    front.userData.action = 'focus';
    this.group.add(front);

    // --- rim atas: bibir tipis dengan tepi membulat ---
    const rimH = BIN.rimTop - BIN.rimBottom;
    const rim = new THREE.Mesh(
      ringGeometry(BIN.rimW - 0.001, BIN.rimD - 0.001, BIN.rimWall, 0.018, rimH, 0.0002),
      rimMat,
    );
    rim.position.y = BIN.rimBottom;
    rim.castShadow = true;
    rim.receiveShadow = true;
    this.group.add(rim);

    // --- dasar dalam: tekstur gelap ke tepi supaya rongga terasa dalam ---
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: 0.9,
      metalness: 0,
      envMapIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    const floor = new THREE.Mesh(
      new RoundedBoxGeometry(0.158, 0.006, 0.226, 2, 0.006),
      floorMat,
    );
    floor.position.y = BIN.floorY - 0.003;
    floor.receiveShadow = true;
    this.group.add(floor);

    // --- dinding belakang bukaan pedal (memisahkan dari rongga sampah) ---
    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, BIN.pedalRecess.h + 0.012, 0.004),
      cavityMat,
    );
    cavity.position.set(0, BIN.baseH + (BIN.pedalRecess.h + 0.012) / 2 + 0.002, 0.1134);
    cavity.receiveShadow = true;
    this.group.add(cavity);

    // --- pedal: pivot di ujung belakang, pijakan menjorok ke depan ---
    this.pedal.position.set(0, BIN.pedal.y, BIN.pedal.z);
    this.pedal.rotation.x = BIN.pedal.rest;
    const pedalMesh = new THREE.Mesh(
      new RoundedBoxGeometry(BIN.pedal.w, BIN.pedal.h, BIN.pedal.d, 3, 0.0055),
      pedalMat,
    );
    pedalMesh.position.z = BIN.pedal.offsetZ;
    pedalMesh.castShadow = true;
    pedalMesh.receiveShadow = true;
    pedalMesh.userData.action = 'lid';
    this.pedal.add(pedalMesh);

    // bibir karet di tepi depan pedal (tempat telapak menekan)
    const pedalLip = new THREE.Mesh(
      new RoundedBoxGeometry(BIN.pedal.w - 0.006, 0.0022, 0.006, 2, 0.0012),
      new THREE.MeshStandardMaterial({ color: 0x35383b, roughness: 0.95, metalness: 0 }),
    );
    pedalLip.position.set(0, BIN.pedal.h / 2 + 0.0006, BIN.pedal.offsetZ + BIN.pedal.d / 2 - 0.005);
    this.pedal.add(pedalLip);

    this.group.add(this.pedal);

    // --- stiker label (menempel di permukaan taper) ---
    const y=.173;
    const slope=BIN.D/2*(1-BIN.taperBottom)/shellH;
    const z=BIN.D/2*BIN.taperBottom+(y-BIN.baseH)*slope;
    const ink=new THREE.MeshBasicMaterial({map:brandMap,toneMapped:false,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    // Saring warna kertas supaya tinta logo terlihat tercetak pada plastik.
    ink.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float paper=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
        float coverage=max(.001,1.0-paper);
        diffuseColor.rgb=(diffuseColor.rgb-vec3(paper))/coverage;
        diffuseColor.a *= coverage;
      `);
    };
    this.label=new THREE.Mesh(new THREE.PlaneGeometry(.085,.082),ink);
    this.label.position.set(0,y,z+.00055);
    this.label.rotation.x=Math.atan(slope);
    this.label.userData.action='focus';
    this.group.add(this.label);
  }

  /** Mode potongan: dinding badan, bibir, dan ceruk menjadi tembus pandang. */
  setCutaway(k: number): void {
    const on = k > 0.01;
    this.shellMat.transparent = on;
    this.shellMat.opacity = 1 - k * 0.82;
    this.shellMat.depthWrite = k < 0.5;

    this.rimMat.transparent = on;
    this.rimMat.opacity = 1 - k * 0.82;
    this.rimMat.depthWrite = k < 0.5;

    this.cavityMat.transparent = on;
    this.cavityMat.opacity = 1 - k * 0.9;
    this.cavityMat.depthWrite = k < 0.5;

    (this.label.material as THREE.MeshBasicMaterial).opacity=1-k*.91;
  }
}

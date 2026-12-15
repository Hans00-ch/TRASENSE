import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BIN, C } from '../../config/bins';
import { clamp, damp } from '../../core/tween';
import { pcbTexture } from '../geometry';
import beamVert from '../../shaders/beam.vert.glsl?raw';
import beamFrag from '../../shaders/beam.frag.glsl?raw';

const TAN15 = Math.tan((15 * Math.PI) / 180);

export class SensorModule {
  readonly group = new THREE.Group();
  private readonly beam: THREE.Mesh;
  private readonly beamMat: THREE.ShaderMaterial;
  private readonly halo: THREE.Sprite;
  private readonly ledMat: THREE.MeshStandardMaterial;
  private distance = 0.2;
  private targetOpacity = 0;
  private opacity = 0;

  constructor() {
    const pcb = new THREE.MeshPhysicalMaterial({
      color: C.pcbBlue,
      roughness: 0.64,
      metalness: 0.06,
      clearcoat: 0.14,
      envMapIntensity: 0.6,
    });
    const metal = new THREE.MeshStandardMaterial({
      color: 0xd3d7dc,
      roughness: 0.39,
      metalness: 0.53,
      envMapIntensity: 1.05,
    });
    const gold = new THREE.MeshStandardMaterial({
      color: C.gold,
      roughness: 0.25,
      metalness: 1,
      envMapIntensity: 1,
    });

    const board = new THREE.Mesh(
      new RoundedBoxGeometry(BIN.sensorBoard.w, BIN.sensorBoard.h, BIN.sensorBoard.d, 1, 0.0008),
      pcb,
    );
    board.position.y = -BIN.sensorBoard.h / 2;
    board.castShadow = true;
    board.receiveShadow = true;
    board.userData.action = 'beam';
    this.group.add(board);

    // decal silkscreen di sisi bawah PCB (yang terlihat saat tutup dibuka)
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(BIN.sensorBoard.w - 0.0016, BIN.sensorBoard.d - 0.0016),
      new THREE.MeshStandardMaterial({
        map: pcbTexture(),
        roughness: 0.58,
        metalness: 0.05,
        envMapIntensity: 0.5,
      }),
    );
    face.rotation.x = Math.PI / 2;
    face.position.y = -BIN.sensorBoard.h - 0.00002;
    face.userData.action = 'beam';
    this.group.add(face);

    // sekrup pemasangan PCB
    const screwMat = new THREE.MeshStandardMaterial({
      color: 0x9aa0a6,
      roughness: 0.35,
      metalness: 0.9,
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const screw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0012, 0.0012, 0.0007, 10),
          screwMat,
        );
        screw.position.set(sx * 0.0195, -BIN.sensorBoard.h - 0.0003, sz * 0.0072);
        this.group.add(screw);
      }
    }

    // pita busa perekat: menutup celah PCB ke pelat tutup
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(BIN.sensorBoard.w - 0.004, 0.0009, BIN.sensorBoard.d - 0.004),
      new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.95, metalness: 0 }),
    );
    pad.position.y = 0.0002;
    this.group.add(pad);

    // blok header 4 pin
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(0.0112, 0.0026, 0.0026),
      new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.7, metalness: 0.05 }),
    );
    header.position.set(0, -BIN.sensorBoard.h - 0.0013, -0.0078);
    this.group.add(header);

    // Anyaman gelap dan bibir aluminium HC-SR04 untuk tampilan makro.
    const grilleCanvas=document.createElement('canvas');
    grilleCanvas.width=grilleCanvas.height=384;
    const mesh=grilleCanvas.getContext('2d')!;
    mesh.fillStyle='#171d23';mesh.fillRect(0,0,384,384);
    for(let i=0;i<384;i+=12){
      mesh.fillStyle='#657078';mesh.fillRect(i,0,3,384);
      mesh.fillStyle='#49545e';mesh.fillRect(0,i,384,3);
    }
    const grilleTex=new THREE.CanvasTexture(grilleCanvas);
    grilleTex.colorSpace=THREE.SRGBColorSpace;
    const meshMat=new THREE.MeshStandardMaterial({map:grilleTex,roughness:.68,metalness:.18});
    for (const sx of [-1, 1]) {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(BIN.transducerR, BIN.transducerR, BIN.transducerH, 48),
        metal,
      );
      cyl.position.set(sx * BIN.transducerDX, -BIN.sensorBoard.h - BIN.transducerH / 2, 0);
      cyl.castShadow = true;
      this.group.add(cyl);

      const grille=new THREE.Mesh(new THREE.CircleGeometry(BIN.transducerR*.84,48),meshMat);
      grille.rotation.x=Math.PI/2;
      grille.position.set(sx*BIN.transducerDX,-BIN.sensorBoard.h-BIN.transducerH-.00007,0);
      this.group.add(grille);
      const lip=new THREE.Mesh(new THREE.TorusGeometry(.00736,.00053,10,48),metal);
      lip.rotation.x=Math.PI/2;
      lip.position.copy(grille.position);
      this.group.add(lip);
    }

    for (let i = 0; i < 4; i++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0042, 0.0012), gold);
      pin.position.set(-0.0038 + i * 0.00254, -BIN.sensorBoard.h - 0.0021, -0.0078);
      this.group.add(pin);
    }

    // LED status kecil di dekat header
    this.ledMat = new THREE.MeshStandardMaterial({
      color: 0x1a1206,
      emissive: 0xd8a463,
      emissiveIntensity: 0,
      roughness: 0.5,
      metalness: 0,
    });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.0009, 0.0012), this.ledMat);
    led.position.set(-0.0155, -BIN.sensorBoard.h - 0.0004, 0.0062);
    this.group.add(led);

    // kerucut ukur — proporsi benar, diskalakan seragam
    const coneGeo = new THREE.ConeGeometry(TAN15, 1, 48, 1, true);
    this.beamMat = new THREE.ShaderMaterial({
      vertexShader: beamVert,
      fragmentShader: beamFrag,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(C.accent) },
        uOpacity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.beam = new THREE.Mesh(coneGeo, this.beamMat);
    this.beam.renderOrder = 3;
    this.group.add(this.beam);

    // halo lembut di muka sensor
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,238,210,0.9)');
    grad.addColorStop(0.4, 'rgba(216,164,99,0.32)');
    grad.addColorStop(1, 'rgba(216,164,99,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
        fog: false,
      }),
    );
    this.halo.scale.setScalar(0.07);
    this.halo.position.y = -0.014;
    this.group.add(this.halo);

    this.apply();
  }

  setDistance(d: number): void {
    this.distance = clamp(d, 0.02, 0.45);
    this.apply();
  }

  private apply(): void {
    const h = this.distance;
    this.beam.scale.setScalar(h);
    this.beam.position.y = -BIN.sensorBoard.h - BIN.transducerH - h / 2;
    this.halo.position.y = -BIN.sensorBoard.h - BIN.transducerH;
  }

  setBeam(on: boolean): void {
    this.targetOpacity = on ? 1 : 0;
  }

  update(dt: number, time: number): void {
    this.opacity = damp(this.opacity, this.targetOpacity, 9, dt);
    this.beamMat.uniforms['uTime']!.value = time;
    this.beamMat.uniforms['uOpacity']!.value = this.opacity * 0.85;
    (this.halo.material as THREE.SpriteMaterial).opacity = this.opacity * 0.75;
    this.ledMat.emissiveIntensity = 0.15 + this.opacity * 2.4;
    this.beam.visible = this.opacity > 0.01;
    this.halo.visible = this.beam.visible;
  }
}


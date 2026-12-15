import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { easeInOutCubic } from '../core/tween';

export type PresetName = 'hero' | 'top' | 'sensor' | 'rear' | 'duo';

interface Pose {
  pos: [number, number, number];
  target: [number, number, number];
}

const POSES: Record<PresetName, Pose> = {
  hero: { pos: [0.42, 0.62, 0.83], target: [0, 0.168, 0] },
  top: { pos: [0.02, 1.06, 0.44], target: [0, 0.18, 0] },
  sensor: { pos: [-0.1, 0.585, 0.45], target: [-0.23, 0.405, -0.05] },
  rear: { pos: [0.02, 0.4, -1.02], target: [0, 0.15, -0.1] },
  duo: { pos: [0, 0.62, 1.02], target: [0, 0.155, 0] },
};

export class CameraRig {
  readonly controls: OrbitControls;
  private tween: { t: number; dur: number; a: THREE.Vector3; b: THREE.Vector3; ta: THREE.Vector3; tb: THREE.Vector3 } | null =
    null;
  private idleAt = performance.now();
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private reduced = false;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    dom: HTMLElement,
  ) {
    this.controls = new OrbitControls(camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.65;
    this.controls.zoomSpeed = 0.8;
    this.controls.panSpeed = 0.6;
    this.controls.minDistance = 0.205;
    this.controls.maxDistance = 3.2;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = 1.48;
    this.controls.target.set(0, 0.15, 0);
    this.controls.autoRotateSpeed = 0.3;
    this.controls.update();

    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.controls.addEventListener('start', () => {
      this.tween = null;
      this.controls.autoRotate = false;
      this.idleAt = performance.now();
    });
    this.controls.addEventListener('end', () => {
      this.idleAt = performance.now();
    });
  }

  goTo(name: PresetName, dur = 0.9, sensorX = -0.23): void {
    const p = POSES[name];
    const target = new THREE.Vector3(...p.target);
    const pos = new THREE.Vector3(...p.pos);
    if(name === 'sensor'){pos.x+=sensorX+0.23;target.x=sensorX;}
    this.moveTo(this.fit(pos, target), target, dur);
  }

  showOpen(): void {
    const target = new THREE.Vector3(0,0.25,0);
    this.moveTo(this.fit(new THREE.Vector3(.46,.75,1.03),target),target,.6);
  }

  focusBin(x: number, dur = 0.8): void {
    const target = new THREE.Vector3(x, 0.17, 0);
    this.moveTo(this.fit(new THREE.Vector3(x + 0.34, 0.37, 0.66), target), target, dur);
  }

  /** Close-up kotak kontrol di belakang tong — dipakai saat X-ray aktif. */
  focusBox(x: number, dur = 0.9): void {
    const target = new THREE.Vector3(x, 0.128, -0.168);
    this.moveTo(this.fit(new THREE.Vector3(x + 0.009, 0.151, -0.502), target), target, dur);
  }

  /** Menjauhkan kamera pada layar portrait agar kedua tong tetap masuk frame. */
  private fit(pos: THREE.Vector3, target: THREE.Vector3): THREE.Vector3 {
    const a = this.camera.aspect;
    if (a >= 0.95) return pos;
    const k = Math.min(0.95 / a, 1.35);
    return pos.sub(target).multiplyScalar(k).add(target);
  }

  private moveTo(pos: THREE.Vector3, target: THREE.Vector3, dur: number): void {
    this.controls.autoRotate = false;
    if (this.reduced) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }
    this.tween = {
      t: 0,
      dur,
      a: this.camera.position.clone(),
      b: pos,
      ta: this.controls.target.clone(),
      tb: target,
    };
  }

  // Waktu, fokus XYZ, azimut kontinu, sudut polar, jarak dari fokus.
  private path?:number[][];
  beginTour(x:number){
    this.tween=null;
    this.controls.autoRotate=false;
    this.controls.enableDamping=false;
    this.controls.update();
    const target=this.controls.target;
    const orbit=new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(target));
    const dir=Math.sign(x);
    const k=Math.max(1,Math.min(1.32,.93/this.camera.aspect));
    this.path=[
      [0,...target.toArray(),orbit.theta,orbit.phi,orbit.radius],
      [2.8,0,.16,0,.18*dir,1.28,1.12*k],
      [5.5,x,.255,-.035,.32*dir,1.32,.92*k],
      [7.3,x,.443,-.151,.215*dir,1.33,.263*k],
      [9.2,x,.454,-.16,.05*dir,1.405,.116*k],
      [11.5,x,.454,-.16,-.12*dir,1.365,.133*k],
      [14,x,.249,-.022,.32*dir,1.14,.92*k],
      [16.8,x,.17,0,.6*dir,.96,.78*k],
      [19.6,x,.143,-.06,1.68*dir,1.17,.665*k],
      [22.3,x,.129,-.168,2.93*dir,1.37,.47*k],
      [24.5,x-.012,.125,-.17,3.08*dir,1.422,.355*k],
      [27.8,x+.006,.115,-.17,3.15*dir,1.47,.354*k],
      [31.6,x+.013,.125,-.17,3.22*dir,1.407,.329*k],
      [36,x+.012,.135,-.17,3.14*dir,1.445,.337*k],
      [41,x-.006,.139,-.17,3.03*dir,1.414,.352*k],
      [46,x,.135,-.17,3.155*dir,1.457,.329*k],
      [50.5,x+.012,.137,-.17,3.234*dir,1.42,.35*k],
      [53,x,.127,-.171,3.10*dir,1.41,.392*k],
      [55.5,x,.145,-.11,2.73*dir,1.24,.694*k],
      [58.8,x,.185,0,1.21*dir,.97,.887*k],
      [61.5,0,.163,0,.23*dir,1.19,1.115*k],
      [63,0,.163,0,0,1.21,1.11*k],
    ];
    this.controls.minDistance=.088;
  }
  tour(t:number){
    const keys=this.path;if(!keys)return;
    let i=0;
    while(i<keys.length-2 && keys[i+1]![0]!<t)i++;
    const a=keys[i]!,b=keys[i+1]!,dt=b[0]!-a[0]!,u=(t-a[0]!)/dt;
    // Kurva Hermite monoton menjaga kecepatan kontinu dan mencegah overshoot saat close-up.
    const slope=(k:number,j:number)=>{
      if(k===0||k===keys.length-1)return 0;
      const p=keys[k-1]!,q=keys[k]!,r=keys[k+1]!;
      const l=(q[j]!-p[j]!)/(q[0]!-p[0]!),h=(r[j]!-q[j]!)/(r[0]!-q[0]!);
      return l*h<=0?0:2*l*h/(l+h);
    };
    const read=(j:number)=>THREE.MathUtils.lerp(a[j]!,b[j]!,u*u*(3-2*u))+
      dt*u*(1-u)*((1-u)*slope(i,j)-u*slope(i+1,j));
    this.controls.target.set(read(1),read(2),read(3));
    this.camera.position.setFromSphericalCoords(read(6),read(5),read(4)).add(this.controls.target);
    this.controls.update();
    this.idleAt=performance.now();
  }
  endTour(){
    this.path=undefined;
    this.controls.minDistance=Math.min(.205,this.camera.position.distanceTo(this.controls.target));
    this.controls.enableDamping=true;
    this.idleAt=performance.now();
  }
  update(dt: number): void {
    if(this.path)return;
    if(document.body.classList.contains('preview'))this.idleAt=performance.now();
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, Math.max(0, tw.t + dt / tw.dur));
      const k = easeInOutCubic(tw.t);
      // Interpolasi sudut agar perpindahan depan–belakang tidak melewati badan tong.
      const start=new THREE.Spherical().setFromVector3(this.tmpA.subVectors(tw.a,tw.ta));
      const end=new THREE.Spherical().setFromVector3(this.tmpA.subVectors(tw.b,tw.tb));
      const diff=end.theta-start.theta;
      this.tmpA.setFromSphericalCoords(
        THREE.MathUtils.lerp(start.radius,end.radius,k),
        THREE.MathUtils.lerp(start.phi,end.phi,k),
        start.theta+Math.atan2(Math.sin(diff),Math.cos(diff))*k);
      this.tmpB.copy(tw.ta).lerp(tw.tb, k);
      this.camera.position.copy(this.tmpA).add(this.tmpB);
      this.controls.target.copy(this.tmpB);
      if (tw.t >= 1) this.tween = null;
    } else if (!this.controls.autoRotate && performance.now() - this.idleAt > 20_000 && !this.reduced) {
      this.controls.autoRotate = true;
    }
    this.controls.update();
  }
}

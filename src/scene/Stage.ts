import * as THREE from 'three';
import { TIER_SETTINGS, type Tier } from '../core/quality';

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly tier: Tier;
  readonly settings: {maxDpr:number;shadow:number};

  constructor(canvas: HTMLCanvasElement, tier: Tier) {
    this.tier = tier;
    this.settings = {...TIER_SETTINGS[tier]};

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.settings.maxDpr));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = tier !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.02, 40);
    this.camera.position.set(0.42, 0.4, 0.88);

    this.resize();
    window.addEventListener('resize', this.resize);
  }

  resize = (): void => {
    const parent = this.renderer.domElement.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.settings.maxDpr));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const side = w > 820 ? (w > 1080 ? 310 : 282) : 0;
    const mobile = w <= 820;
    this.camera.fov = mobile ? Math.max(52, 2*Math.atan(0.34*h/w)*180/Math.PI) :
        Math.max(43,2*Math.atan(0.47*h/(w-side))*180/Math.PI);
    this.camera.setViewOffset(w,h,-side/2,mobile ? Math.min(65,h*.09) : 8,w,h);
    this.camera.updateProjectionMatrix();
  };

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }
}


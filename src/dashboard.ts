import * as THREE from 'three';
import {TrashBin} from './scene/objects/TrashBin';
import {D_EMPTY,SPAN} from './config/bins';
import {brandReady} from './scene/geometry';

// Render ulang hanya bila isi, sudut, ukuran atau posisi tutup berubah.
export function model(canvas:HTMLCanvasElement,id:1|2){
  // Dashboard tersembunyi tidak perlu membuat konteks GPU saat membuka studio.
  let instance:ReturnType<typeof mount>|undefined;
  let latest:number|null=null;
  function ensure(){
    if(!instance){
      instance=mount(canvas,id);
      instance.update(latest);
    }
    return instance;
  }
  const firstView=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){firstView.disconnect();ensure()}
  });
  firstView.observe(canvas);
  return {
    update(p:number|null){latest=p;instance?.update(p)},
    reset(){instance?.reset()},
    open(){return ensure().open()}
  };
}

function mount(canvas:HTMLCanvasElement,id:1|2){
  const stage=canvas.parentElement!;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!gl){
    const still=(open:boolean)=>{canvas.style.background='url(/static/3d/ts001-'+(open?'open':'front')+'.png) center/contain no-repeat'};
    let opened=false;still(false);
    canvas.setAttribute('aria-label','Pratinjau TS001. WebGL 2 dibutuhkan untuk memutar.');
    stage.querySelector('.rotateHint')?.setAttribute('hidden','');
    return {update(){},open(){opened=!opened;still(opened);return opened},reset(){opened=false;still(false)}};
  }
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.localClippingEnabled=true;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.96;
  renderer.setPixelRatio(Math.min(2.5,Math.max(1.55,window.devicePixelRatio)));
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(31,1,.01,4);
  const bin=new TrashBin(id,0,32);
  const key=new THREE.DirectionalLight(0xfff9f2,2);key.position.set(2,3,2);
  const rim=new THREE.DirectionalLight(0xccddff,1.65);rim.position.set(-3,2,-4);
  scene.add(bin.root,key,rim,new THREE.HemisphereLight(0xf9faff,0x858590,1.35));
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  let yaw=.41,elevation=.27,pct:number|null=null,frame=0,last=0,visible=false;
  let drag:number[]|undefined;
  function request(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw)}
  function draw(now:number){
    frame=0;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||!visible)return;
    const dt=reduce.matches?2:Math.min(.08,(now-last)/1000);last=now;
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
    const fill=(pct??0)/100;
    bin.update(dt,now/1000,fill,D_EMPTY-fill*SPAN);
    const a=bin.lid.anim.value;
    bin.garbage.group.visible=a>0&&pct!==null&&fill>0;
    camera.aspect=w/h;
    const extent=Math.max(.487+.266*a,.432/camera.aspect);
    const r=extent/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
    const at=new THREE.Vector3(0,.151+.101*a,-.017-.04*a);
    camera.position.setFromSphericalCoords(r,Math.PI/2-elevation,yaw).add(at);
    camera.lookAt(at);camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    if(bin.lid.anim.running||(a>0&&Math.abs(fill-bin.garbage.current)>.001))request();
  }
  new ResizeObserver(request).observe(canvas);
  new IntersectionObserver(entries=>{visible=!!entries[0]?.isIntersecting;request()}).observe(canvas);
  document.addEventListener('visibilitychange',request);
  brandReady.then(request);
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,elevation];canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{
    if(!drag)return;
    yaw=drag[2]!-(e.clientX-drag[0]!)*.013;
    elevation=THREE.MathUtils.clamp(drag[3]!+(e.clientY-drag[1]!)*.009,.04,1.35);
    request();
  };
  canvas.onlostpointercapture=()=>{drag=undefined};
  canvas.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){yaw+=e.key==='ArrowLeft'?.16:-.16;e.preventDefault();request()}};
  return {
    update(p:number|null){if(pct!==p){pct=p;request()}},
    reset(){bin.lid.setInstant(false);yaw=.41;elevation=.27;request()},
    open(){bin.lid.toggle();if(bin.lid.isOpen){yaw=.12;elevation=.2}request();return bin.lid.isOpen}
  };
}
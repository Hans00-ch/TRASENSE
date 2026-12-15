import {BoxFlow,type Spotlight} from './scene/objects/BoxFlow';
import './styles/index.css';
import * as THREE from 'three';
import { studioEnvironment } from './scene/StudioEnv';
import { BIN_LAYOUT, D_EMPTY, SPAN } from './config/bins';
import { detectTier, TIER_SETTINGS } from './core/quality';
import { Store } from './core/Store';
import { Ticker } from './core/Ticker';
import { damp } from './core/tween';
import { CameraRig, type PresetName } from './scene/CameraRig';
import { buildEnvironment } from './scene/Environment';
import { buildLighting } from './scene/Lighting';
import { TrashBin } from './scene/objects/TrashBin';
import { Stage } from './scene/Stage';
import { Hud } from './ui/Hud';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const gl = canvas.getContext('webgl2',{antialias:true, powerPreference:'high-performance'});
if (!gl) {
  document.getElementById('loader')!.innerHTML = '<p>WebGL 2 tidak tersedia. Gunakan model ringkas di Dashboard.</p>';
  throw Error('WebGL 2 tidak tersedia');
}
const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
const software = debugInfo && /swiftshader|llvmpipe|basic render/i.test(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL));
const tier = software ? 'low' : detectTier();
const stage = new Stage(canvas, tier);
if (software) {
  stage.settings.maxDpr = 0.72;
  stage.resize();
}

// environment map studio untuk refleks plastik yang meyakinkan
buildEnvironment(stage.scene);
if (software) {
  stage.scene.add(new THREE.HemisphereLight(0xf9faff,0x858590,1.35));
  const key = new THREE.DirectionalLight(0xfff8e7,1.95);
  key.position.set(2,3,2);
  const rim = new THREE.DirectionalLight(0xccddff,1.7);
  rim.position.set(-3,2,-4);
  stage.scene.add(key,rim);
} else {
  const pmrem = new THREE.PMREMGenerator(stage.renderer);
  const envScene = studioEnvironment();
  stage.scene.environment = pmrem.fromScene(envScene, 0.03).texture;
  stage.scene.environmentIntensity = 0.85;
  pmrem.dispose();
  buildLighting(stage);
}
const rig = new CameraRig(stage.camera, canvas);
rig.goTo('hero', 0.01);

const store = new Store();


const bins = BIN_LAYOUT.map((b) => new TrashBin(b.id, b.x, TIER_SETTINGS[tier].blobs));
for (const b of bins) stage.scene.add(b.root);

let xray = false;
let beam = false;
let activeBin: 1 | 2 = 1;
let cutTarget = 0;
let cutValue = 0;

function setCutaway(on: boolean): void {
  cutTarget = on ? 1 : 0;
  hud.setToggle('cut', on);
}

function setXray(on: boolean, moveCamera = true): void {
  xray = on;
  for (const b of bins) b.box.set(on);
  hud.setToggle('xray', on);
  if (on && moveCamera) {
    const layout = BIN_LAYOUT[activeBin - 1];
    if (layout) rig.focusBox(layout.x);
  }
}

function setBeam(on: boolean): void {
  beam = on;
  hud.setToggle('beam', on);
}

function toggleLid(id: 1 | 2): void {
  const bin = bins[id - 1];
  if (!bin) return;
  bin.lid.toggle();
  if (bin.lid.isOpen) rig.showOpen();

  hud.setToggle('lid', bin.lid.isOpen);
}

function focus(id: 1 | 2): void {
  activeBin = id;
  const layout = BIN_LAYOUT[id - 1];
  if (layout) rig.focusBin(layout.x);
  const bin = bins[id - 1];
  if (bin) hud.setToggle('lid', bin.lid.isOpen);
  hud.setActive(id);
}

function preset(name: PresetName): void {
  if(name==='sensor'){
    bins[activeBin-1]?.lid.setOpen(true);
    hud.setToggle('lid',true);
  }
  if (name==='hero' && bins.some(b=>b.lid.isOpen)) rig.showOpen();
  else rig.goTo(name,.8,BIN_LAYOUT[activeBin-1]?.x);
}

const hud = new Hud(store, {
  onPreset: preset,
  onToggleXray: () => setXray(!xray),
  onToggleBeam: () => setBeam(!beam),
  onToggleLid: () => toggleLid(activeBin),
  onToggleCut: () => setCutaway(cutTarget < 0.5),
  onReset: () => {
    if(store.simulation){sliders[0]!.value='65';sliders[1]!.value='35'}
    setXray(false); setBeam(store.simulation); setCutaway(store.simulation);
    for (const b of bins) b.lid.setInstant(false);
    hud.setToggle('lid',false);
    rig.goTo('hero');
    hud.toast('Tampilan awal dipulihkan', 'ok');
  },
  onFocus: focus,
});

// ---------------- interaksi 3D ----------------

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0;
let downY = 0;
let downT = 0;

canvas.addEventListener('pointerdown', (e) => {
  downX = e.clientX;
  downY = e.clientY;
  downT = performance.now();
});

canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
  if (performance.now() - downT > 700) return;

  const rect = canvas.getBoundingClientRect();
  pointer.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, stage.camera);

  const hits = raycaster.intersectObjects(
    bins.flatMap((b) => b.clickables),
    false,
  );
  const hit = hits[0];
  if (!hit) return;

  const action = hit.object.userData['action'] as string | undefined;
  const binId = hit.object.userData['binId'] as 1 | 2 | undefined;

  if (binId) {
    activeBin = binId;
    hud.setActive(binId);
    const bin = bins[binId - 1];
    if (bin) hud.setToggle('lid', bin.lid.isOpen);
  }

  if (action === 'lid' && binId) toggleLid(binId);
  else if (action === 'xray') setXray(!xray);
  else if (action === 'beam') setBeam(!beam);
  else if (action === 'focus' && binId) focus(binId);
});

window.addEventListener('keydown', (e) => {
  if(e.target instanceof HTMLInputElement)return;
  const k = e.key.toLowerCase();
  const presets: Record<string, PresetName> = { '1': 'hero', '2': 'duo', '3': 'top', '4': 'sensor', '5': 'rear' };
  if (presets[k]) preset(presets[k]!);
  else if (k === 'x') setXray(!xray);
  else if (k === 'b') setBeam(!beam);
  else if (k === 'l') toggleLid(activeBin);
  else if (k === 'c') setCutaway(cutTarget < 0.5);
  else if (k === 'r') preset('hero');
});

// Data berasal dari dashboard Flask melalui Store.
hud.setActive(activeBin);

// Penggeser hanya memengaruhi lapisan tampilan. Store.bins selalu mengikuti Flask.
const ui=(id:string)=>document.getElementById(id)!;
const sliders=[1,2].map(id=>ui('fill'+id) as HTMLInputElement);
const play=ui('playTour'), timeline=ui('timeLine');
let elapsed=0, running=false, previous=0, finished=false;
const duration=63000;
const flows=bins.map(b=>new BoxFlow(b.box.group));
let flowTime=0,spot:Spotlight|undefined;
type Shot=[number,string,string,Spotlight?];
const shots:Shot[]=[
  [0,'TRASENSE · TS001','Dua tempat sampah dipantau secara terpisah. Penggeser menentukan target isi simulasi.'],
  [3.3,'Pedal dan tutup','Gerakan pedal membuka tutup secara mekanis. Sensor ikut bergerak bersama tutup.'],
  [6.5,'Sensor ultrasonik HC-SR04','Pemancar mengirim gelombang suara. Penerima menangkap pantulan dari permukaan sampah saat tutup tertutup.'],
  [12.35,'Jarak dan tingkat isi','ESP32 mengukur durasi pulsa ECHO. Semakin dekat permukaan sampah ke sensor, semakin tinggi persentase isi.'],
  [18.6,'Kotak kontrol belakang','Kotak ini menampung sumber daya, pengatur tegangan dan papan pengolah data. X-Ray memperlihatkan hubungan antarkomponen.'],
  [22.2,'Baterai 2 × 18650','Dua sel seri menyediakan tegangan nominal 7,4 V. Arus mengalir melalui jalur kuning dan kembali melalui GND.','battery'],
  [26.6,'Terminal dan sakelar SPDT','Terminal menjepit kabel baterai. Sakelar menyambung atau memutus suplai ke modul penurun tegangan.','switch'],
  [30.9,'Step-down LM2596S','Modul menurunkan tegangan baterai menjadi 5 V untuk VIN ESP32 dan VCC sensor. Keduanya memakai GND bersama.','regulator'],
  [35.6,'ESP32 DevKit V1 · 30 pin','Papan mengendalikan pengukuran dan menghitung jarak. Regulator pada papan memasok 3,3 V ke chip ESP32.','board'],
  [40.1,'Kabel sensor · TRIG dan ECHO','GPIO4 mengirim pulsa TRIG ke sensor. Pulsa ECHO kembali ke GPIO5 membawa informasi waktu tempuh gelombang.','lead'],
  [44.6,'Resistor R1 dan R2','R1 1 kΩ berada di jalur ECHO. R2 2 kΩ antara dua GND tidak membagi tegangan. Hindari sinyal 5 V pada GPIO5.','echo'],
  [49.6,'Antena Wi-Fi','ESP32 mengirim jarak melalui Wi-Fi ke broker EMQX. Setiap tong memiliki topik MQTT sendiri.','antenna'],
  [54.1,'EMQX dan Flask','EMQX meneruskan pesan ke Flask. Flask menghitung persentase sesuai kalibrasi masing-masing sensor.'],
  [58.8,'Pemantauan kedua tong','Dashboard memperbarui status dan riwayat dari sensor. Simulasi ini tidak mengirim pesan atau memicu alarm.']
];
const caption=document.createElement('div');
caption.id='tourCaption';caption.hidden=true;caption.setAttribute('role','status');
ui('app').append(caption);
caption.innerHTML='<div class="story"><strong></strong><p></p></div><div class="flowKey"><span>Daya</span><span>GND</span><span>Data</span><small>Ilustrasi alur</small></div>';
const story=caption.querySelector<HTMLElement>('.story')!,key=caption.querySelector<HTMLElement>('.flowKey')!;
let lastShot=-1;
function annotate(){
  const touring=!timeline.hidden&&!finished;
  const flow=bins.some(b=>b.box.exposure>.08);
  caption.hidden=!touring&&!flow;
  story.hidden=!touring;key.hidden=!flow;
  const sec=elapsed/1000;
  const index=touring?shots.reduce((v,row,i)=>row[0]<=sec?i:v,0):-1;
  if(index===lastShot)return;
  lastShot=index;
  spot=shots[index]?.[3];
  if(index<0)return;
  const [,title,detail]=shots[index]!;
  story.querySelector('strong')!.textContent=title;
  story.querySelector('p')!.textContent=detail;
  caption.dataset.kind=spot?(['battery','switch','regulator'].includes(spot)?'power':'data'):'general';
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)story.animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:280});
}
let initialCut=0;
let initialLids=[0,0];
const smooth=(t:number)=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t)};
let saved={cut:false,beam:false,xray:false,lids:[false,false]};
function stopTour(){
  caption.hidden=true;
  if(!timeline.hidden){
    for(const b of bins){
      b.lid.anim.set(b.lid.isOpen?1:0,.35);
      b.box.settleReveal();
    }
  }
  rig.endTour();running=false;elapsed=previous=0;finished=false;
  play.textContent='▶ Putar simulasi';
  ui('rewind').hidden=timeline.hidden=true;
}
function mode(sim:boolean){
  if(store.simulation===sim)return;
  stopTour();
  if(sim)saved={cut:!!cutTarget,beam,xray,lids:bins.map(b=>b.lid.isOpen)};
  store.simulation=sim;
  document.body.classList.toggle('preview',sim);
  ui('liveMode').setAttribute('aria-pressed',String(!sim));
  ui('simMode').setAttribute('aria-pressed',String(sim));
  setCutaway(sim||saved.cut);setBeam(sim||saved.beam);setXray(!sim&&saved.xray,false);
  bins.forEach((b,i)=>b.lid.setOpen(!sim&&!!saved.lids[i]));
  hud.setToggle('lid',bins[activeBin-1]!.lid.isOpen);
  if(!sim && saved.xray)rig.focusBox(BIN_LAYOUT[activeBin-1]!.x);
  else rig.goTo('duo');
}
function startTour(){
  mode(true);
  stopTour();setXray(false,false);setCutaway(false);setBeam(false);
  bins.forEach(b=>b.lid.setOpen(false));hud.setToggle('lid',false);
  initialCut=cutValue;
  initialLids=bins.map(b=>b.lid.anim.value);
  caption.hidden=false;
  running=true;rig.beginTour(BIN_LAYOUT[activeBin-1]!.x);
  play.textContent='Ⅱ Jeda';ui('rewind').hidden=timeline.hidden=false;
}
function pauseTour(){
  running=false;previous=0;play.textContent='▶ Lanjutkan';
}
ui('simMode').onclick=()=>mode(true);
ui('liveMode').onclick=()=>mode(false);
ui('rewind').onclick=startTour;
play.onclick=()=>{
  if(running)pauseTour();
  else if(!timeline.hidden&&!finished){running=true;play.textContent='Ⅱ Jeda'}
  else startTour();
};
for(const slider of sliders)slider.oninput=()=>{if(!timeline.hidden){stopTour();setXray(false,false);bins.forEach(b=>b.lid.setOpen(false));hud.setToggle('lid',false);rig.goTo('duo');setBeam(true)}setCutaway(true)};
document.addEventListener('visibilitychange',()=>{previous=0});
function cancelForManual(){if(!timeline.hidden){sliders.forEach((s,i)=>s.value=String(Math.round(store.preview[i]!.fill*100)));stopTour()}}
rig.controls.addEventListener('start',cancelForManual);
for(const id of ['dock','presets','cards'])ui(id).addEventListener('click',e=>{
  if(!(e.target as Element).closest('.adjust'))cancelForManual();
},true);
window.addEventListener('keydown',e=>{
  if(!(e.target instanceof HTMLInputElement)&&/^[1-5xblcr]$/i.test(e.key))cancelForManual();
},true);
function updateTour(now:number){
  if(!store.simulation)return;
  if(running){
    if(previous)elapsed=Math.min(duration,elapsed+Math.min(250,now-previous));
    previous=now;
    const u=elapsed/duration;
    const sec=elapsed/1000;
    rig.tour(sec);
    const ramp=(start:number,end:number)=>smooth((sec-start)/(end-start));
    const opening=ramp(3.3,5.6)-ramp(12.35,14.35);
    const reveal=ramp(21.75,23.9)-ramp(53.55,55.45);
    const cut=initialCut*(1-ramp(0,1.45))+ramp(14.45,15.7)-ramp(17.5,19.3)+ramp(59.35,61.4);
    bins.forEach((b,i)=>{
      b.lid.setTourOpening(initialLids[i]!*(1-ramp(0,1.2))+(b.id===activeBin?opening:0));
      b.box.setTourReveal(b.id===activeBin?reveal:0);
    });
    xray=reveal>.01;
    cutValue=cutTarget=cut;
    const showBeam=sec>14.6&&sec<18.6||sec>59.6;
    if(beam!==showBeam)setBeam(showBeam);
    hud.setToggle('lid',opening>.5);
    hud.setToggle('xray',xray);
    hud.setToggle('cut',cut>.5);
    timeline.firstElementChild!.setAttribute('style','transform:scaleX('+u+')');
    if(u===1){caption.hidden=true;running=false;finished=true;rig.endTour();play.textContent='▶ Putar ulang'}
  }
  const t=elapsed/1000;
  sliders.forEach((slider,i)=>{
    const scale=timeline.hidden?1:smooth(i===activeBin-1?(t-3.2)/14:(t-13)/46);
    store.simulate(i,Math.round(+slider.value*scale));
  });
}


const ticker = new Ticker((dt, time) => {
  const now = performance.now();
  store.tick(now);
  updateTour(now);
  rig.update(dt);

  for (const b of bins) {
    const s = store.display[b.id - 1]!;
    const valid = s.distanceCm !== null;
    // Skala panjang sinar mengikuti rongga TS001. Angka jarak asli tetap di kartu.
    const dist = D_EMPTY - s.fill * SPAN;
    b.sensor.setBeam(beam && valid);
    b.garbage.group.visible = valid && (b.lid.anim.value > 0 || cutValue > 0.001);
    b.update(!running&&!timeline.hidden&&!finished?0:dt,time,s.fill,dist,cutValue);
  }

  annotate();
  if(timeline.hidden||finished||running)flowTime+=dt;
  for(const b of bins)flows[b.id-1]!.update(flowTime,b.box.exposure,b.id===activeBin?spot:undefined);
  cutValue = damp(cutValue, cutTarget, 7, dt);

  hud.update(now);
  stage.render();
});

ticker.start();

const loader = document.getElementById('loader');
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    loader?.classList.add('is-done');
    window.setTimeout(() => loader?.remove(), 800);
  });
});

// parameter URL untuk presentasi / tangkapan layar:
// ?view=rear&xray=1&lid=1&bin=2&beam=1
const params = new URLSearchParams(location.search);
if (params.has('bin')) focus(params.get('bin') === '2' ? 2 : 1);
if (params.get('xray') === '1') {
  xray = true;
  for (const b of bins) b.box.setInstant(true);
  hud.setToggle('xray', true);
  const id: 1 | 2 = params.get('bin') === '2' ? 2 : 1;
  const layout = BIN_LAYOUT[id - 1];
  if (layout) rig.focusBox(layout.x, 0.01);
}
if (params.get('beam') === '1') setBeam(true);
if (params.get('cut') === '1') {
  cutTarget = 1;
  cutValue = 1;
  hud.setToggle('cut', true);
}
if (params.get('lid') === '1') {
  const id: 1 | 2 = params.get('bin') === '2' ? 2 : 1;
  const bin = bins[id - 1];
  if (bin) {
    bin.lid.setInstant(true);

    activeBin = id;
    hud.setActive(id);
    hud.setToggle('lid', true);
  }
}
const PRESET_NAMES: PresetName[] = ['hero', 'duo', 'top', 'sensor', 'rear'];
const view = params.get('view') as PresetName | null;
if (view && PRESET_NAMES.includes(view)) rig.goTo(view, 0.01);

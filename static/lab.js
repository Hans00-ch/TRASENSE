import {makeLab3D} from './lab3d.js';
let world,names,percent=0;
const steps=()=>5;
// Simulasi terpisah. Hanya membaca salinan kalibrasi dari dashboard.
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>Number(v).toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d});
const num=v=>Number(v).toLocaleString('id-ID',{maximumFractionDigits:3});
const icon=n=>'<i data-lucide="'+n+'"></i>';
const nodes=[13.4,8.5].map(cm=>({cm,on:true,fault:'ok',ma:85,eff:85,cap:3500,level:null}));
let id=1,tab='data',step=0,clock=null,cloud=true;
let guided=false,paused=false,remaining=9000,deadline=0;
let cfg={empty1:30,full1:5,empty2:30,full2:5,warn:40,full:80};
const node=()=>nodes[id-1];
const detail=(title,body)=>`<details><summary>${title}</summary><div>${body}</div></details>`;
const reference=(url,name)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${name} ↗</a>`;
function slider(key,title,min,max,inc){
 return `<label class="slider" for="${key}">${title}<output id="${key}Out"></output></label><input type="range" id="${key}" min="${min}" max="${max}" step="${inc}">`;
}
export function labSetup(){
 document.querySelector('nav a[href="#riwayat"]').insertAdjacentHTML('beforebegin',`<a href="#simulasi">${icon('network')}Simulasi</a>`);
 document.querySelector('main footer').insertAdjacentHTML('beforebegin',`<section id="lab" hidden>
 <div class="labtop">
  <div class="pick"><button id="dataMode">${icon('waypoints')}Alur data</button><button id="powerMode">${icon('zap')}Alur daya</button></div>
  <div class="pick"><button id="node1">Node 01</button><button id="node2">Node 02</button></div>
  <button id="supply" title="Sakelar virtual untuk node terpilih">${icon('power')}<span></span></button>
 </div>
 <div class="labGrid">
  <article class="card labBoard">
   <div class="labHead"><h2 id="boardTitle"></h2><span id="labFlag"></span></div>
   <div id="labViewport">
   <div id="labScene">
    <canvas id="labCanvas" aria-label="Simulasi 3D yang bisa diputar"></canvas><div id="labTags"></div>
    <div class="stageTools">
    <button id="motion" aria-label="Jeda atau lanjutkan animasi">${icon('pause')}${icon('play')}</button>
    <button id="smaller3d" title="Perkecil">${icon('minus')}</button>
    <button id="bigger3d" title="Perbesar">${icon('plus')}</button>
    <button id="focusPart" aria-pressed="false" title="Fokus pada komponen terpilih">${icon('scan')}</button>
    <button id="reset3d" title="Atur ulang tampilan">${icon('rotate-ccw')}</button>
    <button id="expand3d" title="Layar penuh">${icon('maximize')}</button>
    </div>
    <div class="labCaption">${icon('move-3d')} Geser untuk memutar</div>
    <section id="partInfo" hidden aria-label="Penjelasan komponen">
     <button id="closeInfo" title="Kembali ke seluruh rangkaian" aria-label="Tutup penjelasan dan kembali ke seluruh rangkaian">${icon('x')}</button>
     <div aria-live="polite" aria-atomic="true">
      <small id="infoStep"></small>
      <h3 id="infoName"></h3>
      <p id="infoText"></p>
      <strong id="infoValue"></strong>
     </div>
     <div class="infoNav">
      <button id="infoBack" aria-label="Komponen sebelumnya">${icon('chevron-left')}</button>
      <button id="infoPlay">Putar alur</button>
      <button id="infoNext" aria-label="Komponen berikutnya">${icon('chevron-right')}</button>
     </div>
    </section>
   </div>
   <div id="route"></div></div>
   <div class="chapter"><div class="labHead"><span id="labIndex"></span><div class="transport">
    <button id="backStep" aria-label="Langkah sebelumnya">${icon('chevron-left')}</button>
    <button id="runStep">Putar alur</button>
    <button id="nextStep" aria-label="Langkah berikutnya">${icon('chevron-right')}</button>
   </div></div>
   <div id="explain" aria-live="polite"></div></div>
  </article>
  <aside class="card labAside">
   <div id="distancePanel">
    <h2>${icon('scan-line')}Uji pembacaan</h2>
    <div id="cross"></div>
    ${slider('cm','Jarak ke permukaan',2,40,.1)}
    <div class="preset"><button id="emptyBin">Kosong</button><button id="halfBin">Separuh</button><button id="fullBin">Penuh</button></div>
    <label class="slider" for="fault">Kondisi node</label>
    <select id="fault"><option value="ok">Normal</option><option value="echo">Tidak ada pantulan</option><option value="wifi">Wi-Fi terputus</option></select>
   </div>
   <div id="powerPanel">
    <h2>${icon('sliders-horizontal')}Asumsi per node</h2>
    ${slider('cap','Kapasitas per sel',1500,3500,50)}
    ${slider('ma','Arus papan pada 5 V',40,250,5)}
    ${slider('eff','Efisiensi konverter',65,95,1)}
    <div id="powerStats"></div>

   </div>
   <p id="labNote"></p>
  </aside>
 </div>
 <article class="card labRef"><h2>${icon('book-open')}Catatan teknis</h2><div id="chapters"></div></article>
 </section>`);
 for(const key of ['cm','cap','ma','eff']) $(key).oninput=()=>{node()[key]=Number($(key).value);redraw()};
 $('fault').onchange=()=>{node().fault=$('fault').value;reset()};
 $('supply').onclick=()=>{node().on=!node().on;reset()};
 $('node1').onclick=()=>{id=1;reset()};
 $('node2').onclick=()=>{id=2;reset()};
 $('dataMode').onclick=()=>{tab='data';reset()};
 $('powerMode').onclick=()=>{tab='power';reset()};
 ['emptyBin','halfBin','fullBin'].forEach((k,i)=>$(k).onclick=()=>{
   const e=cfg['empty'+id],f=cfg['full'+id];
   node().cm=Number((e+(f-e)*i/2).toFixed(1));redraw();
 });
 $('backStep').onclick=()=>go((step+steps()-1)%steps());
 $('nextStep').onclick=()=>go((step+1)%steps());
 $('infoBack').onclick=$('backStep').onclick;
 $('infoNext').onclick=$('nextStep').onclick;
 $('runStep').onclick=$('infoPlay').onclick=playGuide;
 $('closeInfo').onclick=$('reset3d').onclick=overview;
 $('focusPart').onclick=()=>guided?overview():go(step);
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&guided&&!$('lab').hidden&&!document.fullscreenElement)overview();
 });
 setInterval(updateTimeout,500);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&clock)pauseGuide()});
}
function updateTimeout(){
 const el=$('elapsedSim');
 if(!el||$('lab').hidden)return;
 const elapsed=Math.max(0,Math.floor((Date.now()-node().lostAt)/1000));
 el.textContent=elapsed>=15?'Offline · Tidak ada pesan dalam 15 detik':'Menunggu pesan · Offline dalam '+(15-elapsed)+' detik';
}
function stop(){
 clearTimeout(clock);clock=null;paused=false;remaining=9000;
}
function pauseGuide(){
 remaining=Math.max(0,deadline-performance.now());
 clearTimeout(clock);clock=null;paused=true;redraw();
}
function schedule(){
 deadline=performance.now()+remaining;
 clock=setTimeout(()=>{
   step++;remaining=9000;
   if(step===steps()-1)stop();else schedule();
   redraw();
 },remaining);
}
function playGuide(){
 if(clock){pauseGuide();return}
 if(step===steps()-1)step=0;
 guided=true;paused=false;schedule();redraw();
}
function overview(){
 stop();guided=false;world?.resetView();redraw();
}
function go(i){stop();step=i;guided=true;redraw()}
function reset(){stop();step=0;guided=false;redraw(true)}
export function labView(open){$('lab').hidden=!open;
 if(open&&!world){
  try{world=makeLab3D(go)}
  catch(error){console.warn('WebGL tidak tersedia',error);$('labScene').hidden=true;$('labViewport').classList.add('noGPU')}
 }
 world?.show(open);if(open)redraw(true);else{stop();guided=false}}
export function labConfig(next,isCloud){
 if(JSON.stringify(cfg)===JSON.stringify(next)&&cloud===isCloud)return;
 cfg={...next};cloud=isCloud;nodes.forEach(n=>n.level=null);
 if(!$('lab').hidden)redraw(true);
}
function flow(items,last,reason){
 names=items.map(([,name,reading],i)=>[name,i<=last?reading:'—']);
 return `<div class="strip ${last<4?'break':''}">${reason}</div>`;
}
function sonar(n,cm,e,f,pct,valid){
 const y=28+Math.min(1,cm/Math.max(e,cm))*104;
 const color=valid?'var(--a)':'var(--muted)';
 return `<svg viewBox="0 0 130 156" aria-label="Penampang tempat sampah" role="img">
 <defs><clipPath id="vessel"><path d="M19 26L28 133H102L111 26Z"/></clipPath></defs>
 <path d="M19 26L28 133H102L111 26" fill="none" stroke="var(--muted)" stroke-width="2"/>
 <rect x="12" y="17" width="106" height="9" rx="3" fill="var(--mid)"/>
 <rect x="48" y="23" width="34" height="9" rx="2" fill="${color}"/>
 <g clip-path="url(#vessel)"><rect x="17" y="${y}" width="97" height="120" opacity=".27" fill="${color}"/>
 <path stroke="${color}" stroke-width="2" d="M18 ${y}h94"/></g>
 ${valid?`<path class="moving" stroke="${color}" stroke-width="2" stroke-dasharray="5 4" fill="none" d="M56 32L65 ${y}L74 32"/><path stroke="${color}" opacity=".45" fill="${color}" fill-opacity=".12" d="M51 32L${51-(y-32)*.16} ${y}H${79+(y-32)*.16}L79 32Z"/>`:''}
 <path d="M38 139h54" stroke="var(--muted)" opacity=".4" stroke-width="3"/></svg>
 <div><small>HASIL SIMULASI</small><strong>${valid?pct+'%':'—'}</strong><b style="color:${valid?['var(--ok)','var(--warn)','var(--red)'][n.level]:'var(--muted)'}">${valid?['Aman','Terisi','Penuh'][n.level]:'Tanpa data'}</b>
 <p>${valid?fmt(cm/.01715,0)+' µs ECHO':'Tidak ada paket'}</p></div>`;
}
function telemetry(n,refresh){
 const {cm,on,fault}=n,e=cfg['empty'+id],f=cfg['full'+id];
 const pct=Math.max(0,Math.min(100,Math.floor((e-cm)*100/(e-f)+.50000001)));
 percent=pct;
 const valid=on&&fault==='ok',wifi=fault==='wifi',last=!on||wifi?-1:!valid?0:4;
 const reason=!on?'Sakelar mati. Sensor dan papan tidak mendapat daya.':wifi?'Wi-Fi putus. Firmware menunggu koneksi sebelum membaca ulang.':'Tidak ada ECHO valid. Siklus pengiriman dilewati.';
 const broker=cloud?'EMQX Cloud':'EMQX lokal',port=cloud?'TLS · 8883':'TCP · 1883';
 const topic='trash/bin'+id+'/distance',json=JSON.stringify({distance_cm:cm});
 const samples=[.2,-.1,0,.1,-.2].map(delta=>Math.min(400,Math.max(2,cm+delta)));
 const sorted=[...samples].sort((a,b)=>a-b);
 const list=a=>a.map(v=>fmt(v)).join(' · ');
 const duration=fmt(Math.round(cm/.01715),0);
 if(valid)n.level=pct>=Math.max(1,cfg.full-(n.level===2?3:0))?2:pct>=Math.max(1,cfg.warn-(n.level>=1?3:0))?1:0;
 else if(Date.now()-n.lostAt>=15000)n.level=null;
 $('cm').max=Math.min(400,Math.max(35,Math.ceil(e+5),cm));
 $('cm').value=cm;$('cmOut').textContent=fmt(cm)+' cm';$('fault').value=fault;
 $('boardTitle').textContent='Dari sensor ke layar';
 $('labFlag').textContent='CONTOH DATA';
 $('cross').innerHTML=sonar(n,cm,e,f,pct,valid);
 $('labNote').textContent=valid?'Kalibrasi node '+id+' mengikuti Pengaturan. Kosong pada '+num(e)+' cm dan penuh pada '+num(f)+' cm. Geser jarak untuk menguji ambang.':reason+' Setelah 15 detik tanpa data baru, node ditandai offline.';
 $('route').innerHTML=flow([['audio-lines','HC-SR04',valid?duration+' µs':'Timeout'],['cpu','ESP32 DevKit V1',fmt(cm)+' cm'],['cloud',broker,port],['database','Flask','SQLite'],['monitor','Dashboard',pct+'%']],last,valid?`<span>${topic}</span> <code>${json}</code>`:`<span>${reason}</span><strong id="elapsedSim"></strong>`);
 updateTimeout();
 if(refresh)$('chapters').innerHTML=
 detail('01   Mengapa jarak dibagi dua?',`Suara menempuh lintasan pergi dan pulang. Pada asumsi 343 m/s, setiap mikrodetik setara dengan 0,0343 cm lintasan. Jarak satu arah adalah durasi ECHO × 0,0343 ÷ 2. Permukaan miring atau lunak dapat melemahkan pantulan. Sensor membaca titik di bawah tutup, sehingga persentase tinggi isi hanya pendekatan volume. <p>Pada rangkaian yang dilaporkan, R1 (1 kΩ) berada di jalur ECHO dan R2 (2 kΩ) di antara dua GND. Susunan ini tidak membagi tegangan. Pastikan level ECHO sesuai masukan 3,3 V sebelum menyambungkan GPIO5.</p>`)+
 detail('02   Bagaimana dua node berbagi satu broker?',`Kedua papan membuka sesi Wi-Fi masing-masing. Firmware menyinkronkan waktu melalui NTP untuk koneksi TLS. ID <code>trash-node-1</code> dan <code>trash-node-2</code> membedakan klien. Broker meneruskan pesan sesuai topik <code>trash/bin1/distance</code> dan <code>trash/bin2/distance</code>. Flask memakai klien Paho untuk berlangganan keduanya. ESP32 V4 tidak lagi diperlukan. ${cloud?'Jika internet putus, halaman lokal masih bisa dibuka selama Flask berjalan, tetapi data Cloud tidak diperbarui.':''}`)+
 detail('03   Kapan alarm berbunyi dan status berubah?',`Status naik menjadi Terisi pada ${cfg.warn}% dan Penuh pada ${cfg.full}%. Ketika isi berkurang, status Penuh baru dilepas di bawah ${Math.max(1,cfg.full-3)}% dan Terisi di bawah ${Math.max(1,cfg.warn-3)}%. Selisih tiga poin mengurangi pergantian status akibat pembacaan yang berfluktuasi. Saat suara aktif, kenaikan ke Terisi memicu satu bunyi pendek. Penuh memicu alarm panjang setiap 6 detik hingga dihentikan atau status berubah. Penggeser simulasi ini tidak memicu bunyi.`)+
 detail('04   Bagaimana cara menguji kegagalan?',`Pilih “Tidak ada pantulan” untuk menggagalkan kelima sampel. Pilih “Wi-Fi terputus” untuk menghentikan siklus sebelum pengukuran. Tampilan ini langsung menunjukkan akibatnya. Pada sistem asli, setelah 15 detik tanpa paket baru, pembacaan menjadi offline. Sambungan broker yang aktif tidak menjamin kedua sensor aktif. Pada simulasi, waktu gangguan dianggap berawal tepat setelah paket terakhir. Kembalikan kondisi ke Normal dan nyalakan daya untuk melanjutkan.`);
 const notes=[
 ['Mengukur waktu pantul','GPIO4 mengirim TRIG rendah 2 µs lalu tinggi 10 µs. HC-SR04 memancarkan ultrasonik. GPIO5 membaca lamanya ECHO tinggi pada pin D5. Batas tunggunya 30 ms per sampel.',`${duration} µs × 0,0343 cm/µs ÷ 2 ≈ ${fmt(cm)} cm`],
 ['Memilih nilai tengah','ESP32 DevKit V1 (30 pin) mengambil lima sampel dengan jeda 60 ms dan menyaring jarak di luar 2–400 cm. Setelah diurutkan, nilai tengah mengurangi pengaruh satu pantulan yang menyimpang. Jika jumlah valid genap, program memilih nilai tengah yang lebih besar.',`Sampel (cm)   ${list(samples)}<br>Urutan (cm)   ${list(sorted)}<br>Median → ${fmt(cm)} cm`],
 ['Mengirim jarak melalui MQTT',`Saat terkoneksi, trash-node-${id} mencoba mengirim setiap 3 detik lewat Wi-Fi ke ${broker} (${port}). Pesan firmware memuat jarak satu desimal. Broker meneruskan paket kepada pelanggan topik ini.`,`PUBLISH   ${topic}<br>${json}`],
 ['Mengubah jarak menjadi persentase','Paho mengabaikan salinan lama dari broker (retained). Aplikasi memeriksa topik dan nilai jarak, menyimpan jarak mentah ke SQLite, lalu memakai kalibrasi node ini. Hasil dibulatkan dan dibatasi pada 0–100%.',`(${num(e)} − ${fmt(cm)}) ÷ (${num(e)} − ${num(f)}) × 100 → ${pct}%`],
 ['Memperbarui dashboard dan model 3D','Browser meminta /data dari Flask setiap 1,5 detik. Kartu, grafik dan model 3D menggunakan pembacaan yang sama. Aplikasi menyimpan riwayat satu jam dan hingga 100 kejadian. Jeda jaringan dapat menambah waktu tampil.',`${pct}% · ${['Aman','Terisi','Penuh'][n.level]}   /   Terisi ≥ ${cfg.warn}%   /   Penuh ≥ ${cfg.full}%`]
 ];
 if(!valid)return [
 ['Siklus pengukuran terhenti','Tidak ada jarak yang bisa dipakai. Node lain tetap bekerja secara independen.',!on?'Nyalakan sakelar Daya untuk melanjutkan.':wifi?'Pilih kondisi Normal untuk menyambung kembali.':'5 percobaan × batas 30 ms → 0 sampel valid'],
 ['Tidak ada median baru','Firmware hanya memilih nilai tengah dari sampel valid. Tanpa satu pun sampel, program tidak mengirim angka nol sebagai pengganti jarak.','0 sampel valid → tidak ada publikasi'],
 ['Topik tidak menerima pesan baru','Pelanggan broker masih dapat menerima data dari node lain. Topik node yang bermasalah tidak menghasilkan pembaruan.',topic],
 ['Flask memeriksa waktu paket terakhir','Tanpa paket valid, aplikasi tidak menambah baris pembacaan. Flask memeriksa selisih waktu dengan paket terakhir untuk menentukan status offline.','Sekarang − waktu paket terakhir ≥ 15 detik → Offline'],
 ['Dashboard menandai sensor offline','Setelah batas waktu, kolom jarak dan persentase asli kosong sampai ada sampel valid baru. Grafik tetap menampilkan riwayat dalam rentang yang dipilih.','Offline ≠ tempat sampah kosong']
 ][step];
 return notes[step];
}
function energy(n,refresh){
 const {on,cap,ma,eff}=n;
 const load=on?ma+15:0,pOut=5*load/1000,pIn=pOut/(eff/100),ib=pIn*1000/7.4,wh=7.4*cap/1000,usable=.8*wh;
 $('boardTitle').textContent='DevKit V1 · 30 pin';
 $('labFlag').textContent='ESTIMASI';
 for(const k of ['cap','ma','eff'])$(k).value=n[k];
 $('capOut').textContent=fmt(cap,0)+' mAh';$('maOut').textContent=ma+' mA';$('effOut').textContent=eff+'%';
 names=[['2 × 18650','7,4 V'],['SPDT',on?'ON':'OFF'],['LM2596S',on?'5 V':'0 V'],['ESP32 DevKit V1',on?ma+' mA':'0 mA'],['HC-SR04',on?'15 mA':'0 mA']];
 $('route').innerHTML=`<div class="strip">${on?`<span>Masuk ${fmt(pIn,3)} W</span><span>Beban ${fmt(pOut,3)} W</span><span>Rugi ${fmt(pIn-pOut,3)} W</span>`:'Sakelar terbuka · Tidak ada arus beban'}</div>`;
 $('powerStats').innerHTML=`<div><span>Arus baterai</span><b>${fmt(ib)} mA</b></div><div><span>Energi efektif</span><b>${fmt(usable,2)} Wh</b></div><div><span>Perkiraan durasi</span><strong>${on?fmt(usable/pIn)+' jam':'—'}</strong></div>`;
 $('labNote').textContent='Asumsi energi terpakai 80% dan beban rata-rata tetap. Firmware tidak mengukur arus, tegangan, atau sisa baterai.';
 if(refresh)$('chapters').innerHTML=
 detail('01   Mengapa kapasitas baterai tidak dijumlahkan?',`Dua sel seri dilalui arus yang sama. Tegangan nominal bertambah, sedangkan kapasitas paket mengikuti kapasitas sel pembatas. Energi nominal = 7,4 V × kapasitas (Ah). Simulasi memakai 80% dari energi nominal untuk memperkirakan durasi. Ini bukan pengukuran kondisi sel.`)+
 detail('02   Ke mana arus mengalir?',`Garis bergerak menunjukkan arah arus konvensional pada model DC rata-rata. Daya dari paket melewati sakelar dan konverter. Di sisi keluaran, arus terbagi antara papan dan sensor yang sama-sama menerima 5 V. Jalur GND menjadi acuan bersama dan jalur balik. Arus baterai berbeda dari jumlah arus keluaran karena tegangan berubah dan ada rugi konversi. Laptop dan broker punya sumber daya terpisah.`)+
 detail('03   Mengapa durasi pengujian nyata bisa berbeda?',`Arus berubah saat Wi-Fi memancar, menyambung ulang, atau menunggu. Efisiensi dan kemampuan konverter mempertahankan 5 V bergantung pada tegangan masukan serta beban. Model ini mengabaikan arus diam, pengosongan sendiri, suhu, penuaan dan jatuh tegangan. Untuk menyesuaikannya, gunakan rata-rata arus papan pada sisi 5 V dari beberapa siklus, bukan arus puncak chip.`)+
 detail('04   Batas model dan referensi komponen',`Ini diagram fungsi, bukan panduan perakitan. LM2596S adalah konverter tegangan, bukan pelindung atau pengisi daya sel 2S. Pastikan spesifikasi catu papan, pembatas level ECHO, proteksi dan pengisian baterai diverifikasi untuk perangkat yang dipakai. <p>${reference('https://www.ti.com/product/LM2596','TI LM2596')} · ${reference('https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf','HC-SR04')} · ${reference('https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf','ESP32 DevKit V1')} · ${reference('https://www.ti.com/product/BQ29200','Proteksi sel 2S')}</p>`);
 const notes=[
 ['Dua sel seri memasok energi','Setiap node memakai paketnya sendiri. Dua sel 18650 bertegangan nominal 3,7 V per sel menghasilkan 7,4 V. Dalam hubungan seri, kapasitas paket tetap sama dengan satu sel jika keduanya identik.',`7,4 V × ${num(cap/1000)} Ah × 80% ≈ ${fmt(usable,2)} Wh efektif`],
 ['Sakelar menghubungkan sumber','Posisi ON menghubungkan sumber ke konverter. Coba tombol Daya di atas, lalu buka Alur data untuk melihat efeknya terhadap node ini. Sakelar tidak mengubah node lain.',on?`ON · Arus rata-rata paket ≈ ${fmt(ib)} mA`:'OFF · Arus beban ideal 0 mA'],
 ['Konverter menurunkan tegangan','Model mengasumsikan LM2596S mempertahankan 5 V. Daya masuk adalah daya keluar dibagi efisiensi. Selisih daya terutama terdisipasi sebagai panas.',`${fmt(pOut,3)} W ÷ ${num(eff/100)} ≈ ${fmt(pIn,3)} W<br>${fmt(pIn,3)} W ÷ 7,4 V ≈ ${fmt(ib)} mA`],
 ['Papan mengolah dan mengirim data','LM2596S memasok 5 V ke VIN ESP32 DevKit V1 (2 × 15 pin) dengan regulator internal 3,3 V untuk chip. Penggeser mengatur arus rata-rata seluruh papan di sisi 5 V, termasuk pemakaian Wi-Fi.',`5 V × ${on?ma:0} mA = ${on?ma*5:0} mW pada cabang papan`],
 ['Sensor berbagi suplai 5 V','HC-SR04 berada paralel dengan papan. Jumlah arus kedua cabang menentukan daya beban. Perkiraan lama operasi diperoleh dari energi yang bisa dipakai dibagi daya masuk konverter.',on?`${ma} + 15 = ${load} mA → ${fmt(pOut,3)} W<br>${fmt(usable,2)} Wh ÷ ${fmt(pIn,3)} W ≈ ${fmt(usable/pIn)} jam`:'Beban tidak aktif · Durasi tidak dihitung']
 ];
 return notes[step];
}
function describePart(n,data){
 const visible=guided&&!!world;
 const info=$('partInfo');
 const action=clock?'Jeda':paused?'Lanjutkan':step===steps()-1?'Putar ulang':'Putar alur';
 $('runStep').textContent=$('infoPlay').textContent=action;
 $('focusPart').setAttribute('aria-pressed',String(visible));
 $('focusPart').title=visible?'Lihat seluruh rangkaian':'Fokus pada komponen terpilih';
 info.hidden=!visible;
 if(!visible){delete info.dataset.key;return}
 const invalid=!n.on||n.fault!=='ok';
 const dataNotes=[
  'Sensor di bawah tutup mengukur jarak ke sampah dari waktu pantul gelombang ultrasonik.',
  'ESP32 memilih nilai tengah dari beberapa sampel jarak, lalu mengirimkannya lewat MQTT.',
  'Broker menerima jarak dari setiap tong dan meneruskannya ke Flask sesuai topik MQTT.',
  'Flask menyimpan jarak di SQLite dan menghitung persentase isi sesuai kalibrasi tong.',
  'Dashboard menampilkan tingkat isi, status dan riwayat pengukuran masing-masing tong.'
 ];
 const powerNotes=[
  'Dua sel 18650 disusun seri. Tegangan nominal keduanya dijumlahkan untuk memasok rangkaian.',
  n.on?'Sakelar tertutup. Arus dari baterai mengalir ke masukan LM2596S.':'Sakelar terbuka sehingga suplai ke konverter dan kedua beban terputus.',
  'Konverter menurunkan tegangan baterai menjadi 5 V untuk papan ESP32 dan sensor.',
  'VIN menerima 5 V dari konverter. Regulator papan memasok 3,3 V untuk chip ESP32.',
  'Sensor menerima 5 V melalui VCC, paralel dengan papan ESP32. Arus kembali melalui GND bersama.'
 ];
 const blocked=[
  !n.on?'Sensor tidak mendapat daya.':n.fault==='wifi'?'Pengukuran menunggu Wi-Fi tersambung kembali.':'Pantulan tidak terdeteksi sehingga pulsa ECHO tidak menghasilkan jarak yang valid.',
  'ESP32 tidak mengirim jarak baru dari node ini ke broker.',
  'Broker tidak menerima pesan baru dari tong ini. Topik tong lain tetap terpisah.',
  'Flask memeriksa waktu pesan terakhir tanpa menambahkan pembacaan baru.',
  'Setelah 15 detik tanpa pesan, dashboard menandai node ini offline.'
 ];
 const [name,reading]=names[step];
 const key=tab+'-'+step;
 if(info.dataset.key!==key){
   info.dataset.key=key;
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
     info.getAnimations().forEach(a=>a.cancel());
     info.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
       {duration:320,delay:360,fill:'backwards'});
   }
 }
 $('infoStep').textContent=(data?'ALUR DATA':'ALUR DAYA')+' · 0'+(step+1)+' / 0'+steps();
 $('infoName').textContent=data?name:['Baterai 2 × 18650','Sakelar SPDT','LM2596S','ESP32 DevKit V1','HC-SR04'][step];
 $('infoText').textContent=(data?(invalid?blocked:dataNotes):powerNotes)[step];
 $('infoValue').textContent=data&&invalid?'Tanpa data baru':reading;
}
function redraw(refresh=false){
 const n=node(),data=tab==='data';
 if(n.lostAt&&Date.now()-n.lostAt>=15000)n.level=null;
 if(n.on&&n.fault==='ok')n.lostAt=null;else n.lostAt??=Date.now();
 for(const [key,active] of Object.entries({dataMode:data,powerMode:!data,node1:id===1,node2:id===2,supply:n.on}))$(key).setAttribute('aria-pressed',String(active));
 $('supply').querySelector('span').textContent='Daya '+(n.on?'ON':'OFF');
 $('distancePanel').hidden=!data;$('powerPanel').hidden=data;
 $('lab').dataset.mode=tab;
 const [title,body,math]=data?telemetry(n,refresh):energy(n,refresh);
 $('labIndex').textContent='LANGKAH 0'+(step+1)+' / 0'+steps();
 $('explain').innerHTML=`<h3>${title}</h3><p>${body}</p><div class="formula">${math}</div>`;
 describePart(n,data);
 if(world)world.update({tab,step,id,on:n.on,fault:n.fault,pct:percent,guided,paused,playing:!!clock},names);
 else $('route').insertAdjacentHTML('afterbegin','<p>WebGL 2 tidak tersedia. Pilih komponen untuk melihat penjelasan.</p><div class="fallbackList">'+names.map(([a,b],i)=>`<button data-step="${i}">${a} · ${b}</button>`).join('')+'</div>');
 $('route').querySelectorAll('[data-step]').forEach(el=>{
  el.onclick=()=>{go(+el.dataset.step);$('route').querySelector('[data-step="'+step+'"]').focus({preventScroll:true})};
  if(el.tagName==='g')el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.onclick()}};
 });
 if(data)lucide.createIcons();
}

import {navMotion} from './navMotion.js';
import {labSetup,labView,labConfig} from './lab.js';
import {kampus,heading,paintReading} from './kampus.js';
import {chart} from './chart.js';
import {model} from './model.js';

const $=id=>document.getElementById(id);
const icons=()=>lucide.createIcons();
const format=(n,digits=1)=>n.toLocaleString('id-ID',{minimumFractionDigits:digits,maximumFractionDigits:digits});
let data,timer,page,modeled,nowOffset=0,alarm=false,audio,initialized=false;
const models=[];
function toast(msg){
  $('toast').textContent=msg;$('toast').hidden=false;
  clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3100);
}
function tick(){
  const now=new Date(Date.now()+nowOffset);
  const opts={timeZone:'Asia/Jakarta'};
  $('date').textContent=now.toLocaleDateString('id-ID',{...opts,weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('clock').textContent=now.toLocaleTimeString('id-ID',{...opts,hourCycle:'h23'}).replaceAll('.',':')+' WIB';
}
let studioBin;
function syncStudio(){
  const frame=$('studio').querySelector('iframe');
  if(!frame||!data)return;
  const bins=data.bins.map(b=>({...b,eta:stats(b)[4]}));
  frame.contentWindow?.postMessage({type:'trash-snapshot',payload:{demo:data.demo,bins,cfg:data.cfg}},location.origin);
}
window.addEventListener('message',event=>{
  if(event.origin===location.origin&&event.source===$('studio').firstElementChild?.contentWindow&&event.data?.type==='trash-ready')syncStudio();
});
function navigate(){
  const dest=location.hash.slice(1);
  page=['simulasi','riwayat','pengaturan','model-3d'].includes(dest)?dest:'dashboard';
  document.body.dataset.page=page;
  $('bins').hidden=page!=='dashboard';
  $('graph').hidden=$('lower').hidden=page==='pengaturan'||page==='model-3d'||page==='simulasi';
  labView(page==='simulasi');
  $('studio').hidden=page!=='model-3d';
  $('studio').replaceChildren();
  if(page==='model-3d'){
    const frame=document.createElement('iframe');
    frame.title='Model 3D TS001 dengan sensor HC-SR04';
    frame.src='/static/3d/index.html'+(studioBin?'?bin='+studioBin:'');
    studioBin=null;
    frame.onload=()=>{syncStudio();frame.focus()};
    $('studio').append(frame);
  }
  $('settings').hidden=page!=='pengaturan';
  $('pageTitle').textContent={simulasi:'Simulasi Sistem 3D',dashboard:'Pemantauan Sampah',riwayat:'Riwayat Pemantauan',pengaturan:'Pengaturan','model-3d':'Model 3D'}[page];
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+page));
  heading(page);
  if(dest==='sistem')$('sistem').scrollIntoView();else window.scrollTo(0,0);
  if(data)render();
}
window.onhashchange=navigate;
// Hanya snapshot Flask yang memicu bunyi. Penggeser Model 3D tidak masuk ke sini.
const prior=new Map(),acknowledged=new Set(),voices=new Set();
let sounding=[],repeat=0,lastSnapshot=0;
const alarmBar=document.createElement('div');
alarmBar.id='alarmBar';alarmBar.hidden=true;
alarmBar.innerHTML='<span role="status"></span><button type="button" id="stopFull"><i data-lucide="bell-off"></i>Hentikan alarm</button>';
document.body.append(alarmBar);
function placeAlarm(){
  const host=document.querySelector('dialog[open]')||document.body;
  if(alarmBar.parentElement!==host)host.append(alarmBar);
}
const modalObserver=new MutationObserver(placeAlarm);
document.querySelectorAll('dialog').forEach(d=>modalObserver.observe(d,{attributes:true,attributeFilter:['open']}));
function playNotes(notes){
  if(!audio||!alarm)return;
  const start=audio.currentTime+.012;
  for(const [offset,hz,len,level] of notes){
    const oscillator=audio.createOscillator(),volume=audio.createGain(),t=start+offset;
    oscillator.frequency.value=hz;
    volume.gain.setValueAtTime(.0001,t);
    volume.gain.exponentialRampToValueAtTime(level,t+.02);
    volume.gain.setValueAtTime(level,t+len*.53);
    volume.gain.exponentialRampToValueAtTime(.0001,t+len);
    oscillator.connect(volume).connect(audio.destination);
    voices.add(oscillator);
    oscillator.onended=()=>{voices.delete(oscillator);oscillator.disconnect();volume.disconnect()};
    oscillator.start(t);oscillator.stop(t+len+.01);
  }
}
function silence(){
  clearInterval(repeat);repeat=0;
  for(const voice of voices){voice.stop();voice.disconnect()}
  voices.clear();sounding=[];alarmBar.hidden=true;
}
function fullTone(){
  if(performance.now()-lastSnapshot>6500){silence();return}
  playNotes([[0,660,.56,.098],[.66,880,.6,.097],[1.36,740,.83,.095]]);
}
function checkAlerts(bins){
  if(performance.now()-lastSnapshot>6500){silence();return}
  let notify=false;
  const pending=[];
  for(const {id,state} of bins){
    const before=prior.get(id);
    if(state!=='full')acknowledged.delete(id);
    if(state==='warn' && before!=='warn' && before!=='full')notify=true;
    if(state==='full'&&!acknowledged.has(id))pending.push(id);
    prior.set(id,state);
  }
  if(!alarm)return;
  if(pending.length){
    const newlyFull=pending.some(id=>!sounding.includes(id));
    if(newlyFull){
      silence();fullTone();repeat=setInterval(fullTone,6000);
    }
    sounding=pending;
    const text='Tempat sampah '+pending.join(' dan ')+' penuh';
    if(alarmBar.firstElementChild.textContent!==text)alarmBar.firstElementChild.textContent=text;
    alarmBar.hidden=false;
  }else{
    if(repeat)silence();
    if(notify)playNotes([[0,740,.12,.072],[.14,988,.19,.072]]);
  }
}
$('stopFull').onclick=()=>{
  for(const id of sounding)acknowledged.add(id);
  silence();toast('Alarm dihentikan. Notifikasi berikutnya tetap aktif.');
};
const soundPanel=$('sound2').parentElement;
soundPanel.querySelector('h2').lastChild.textContent='Notifikasi tingkat isi';
soundPanel.querySelector('p').textContent='Terisi berbunyi singkat sekali. Penuh berbunyi lebih lama setiap 6 detik. Hentikan alarm membisukan tong yang sedang penuh hingga statusnya berubah.';
$('sound').onclick=$('sound2').onclick=async()=>{
  if(!alarm){
    try{audio??=new AudioContext();await audio.resume()}
    catch{toast('Browser tidak mengizinkan audio.');return}
  }
  alarm=!alarm;
  if(!alarm)silence();
  else if(data){acknowledged.clear();checkAlerts(data.bins)}
  const title=alarm?'Matikan suara':'Aktifkan suara';
  for(const el of [$('sound'),$('sound2')])el.setAttribute('aria-pressed',String(alarm));
  $('sound').title=title;$('sound').setAttribute('aria-label',title);
  $('sound').innerHTML='<i data-lucide="'+(alarm?'volume-2':'volume-x')+'"></i>';
  $('sound').classList.toggle('good',alarm);
  $('sound2').textContent=title;
  toast(alarm?'Notifikasi suara aktif':'Notifikasi suara mati');icons();
};
function theme(){
  const dark=document.documentElement.dataset.theme==='dark';
  $('theme').innerHTML='<i data-lucide="'+(dark?'sun':'moon')+'"></i>';icons();
}
$('theme').onclick=()=>{
  localStorage.triTheme=localStorage.theme=document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  theme();
};
function stats(b){
  const pts=b.points,values=pts.map(p=>p[1]);
  let eta='Mengumpulkan data',trend=null;
  if(values.length){
    const mean=values.reduce((a,v)=>a+v,0)/values.length;
    // Regresi linear hanya pada rentang data kontinu paling akhir.
    let first=pts.length-1;
    while(first>0&&pts[first][0]-pts[first-1][0]<15&&pts[first-1][1]-pts[first][1]<15)first--;
    const run=pts.slice(first);
    if(run.length>=4&&run.at(-1)[0]-run[0][0]>=60){
      let sx=0,sy=0,sxy=0,sxx=0,n=run.length;
      for(const [t,y] of run){
        const x=(t-run[0][0])/60;sx+=x;sy+=y;sxy+=x*y;sxx+=x*x;
      }
      trend=(n*sxy-sx*sy)/(n*sxx-sx*sx);
      if(Math.abs(trend)<.005)trend=0;
      eta=trend>.05?'±'+Math.max(1,Math.ceil((data.cfg.full-b.pct)/trend))+' menit':'Tidak ada kenaikan berarti';
    }
    if(b.state==='full')eta='Sudah penuh';
    return [Math.min(...values)+'%',Math.max(...values)+'%',Math.round(mean)+'%',trend,b.pct===null?'—':eta];
  }
  return ['—','—','—',null,'—'];
}
const elapsed=s=>s===null?'—':s<60?s+' dtk':s<3600?Math.floor(s/60)+' mnt':Math.floor(s/3600)+' jam';
function renderBin(b){
  const root=$('bin'+b.id), q=sel=>root.querySelector('.'+sel);
  q('badge').dataset.state=b.state;
  q('status').textContent=b.label;paintReading(root,b);
  q('gauge').firstElementChild.style.width=(b.pct??0)+'%';
  q('distance').textContent=b.cm===null?'—':format(b.cm)+' cm';
  q('age').textContent=b.age===null?'—':b.age===0?'Baru saja':elapsed(b.age)+' lalu';
  q('count').textContent=b.count.toLocaleString('id-ID');
  const [low,high,average,trend,eta]=stats(b);
  q('low').textContent=low;q('high').textContent=high;q('average').textContent=average;
  q('trend').innerHTML=trend===null?'—':'<i data-lucide="'+(trend>.005?'trending-up':trend<-.005?'trending-down':'move-right')+'"></i>'+(trend>.005?'+':'')+format(trend,2);
  models[b.id]?.update(b.pct);
  return eta;
}
function render(){
  const {bins,connected,demo,events,cfg}=data;
  labConfig(cfg,data.cloud);
  const active=bins.filter(b=>b.pct!==null).length;
  $('summary').textContent=active+' dari 2 sensor aktif'+(demo?' · Data simulasi':'');
  $('liveDot').classList.toggle('good',active>0);
  if(!demo){
    $('mqtt').classList.toggle('good',connected);$('mqtt').setAttribute('aria-label',connected?'MQTT terhubung':'MQTT offline');$('mqtt').title=data.cloud?'EMQX Cloud melalui TLS':'MQTT lokal';
    $('mqttLabel').textContent=connected?'MQTT terhubung':'MQTT offline';
  }
  const full=bins.filter(b=>b.state==='full').map(b=>b.id).join(' dan ');
  checkAlerts(bins);
  const messages=[];
  if(!demo&&!connected)messages.push(data.error||'Menunggu koneksi EMQX.');
  if(connected && !active && !demo) $('summary').textContent='0 dari 2 sensor aktif · Menunggu data';
  if(page==='simulasi')$('summary').textContent='Simulasi lokal · Tanpa publikasi MQTT';
  $('notice').classList.remove('waiting');
  if(full)messages.push('Tempat Sampah '+full+' penuh. Segera kosongkan.');
  $('notice').textContent=messages.join(' ');$('notice').hidden=!messages.length;
  const eta=bins.map(renderBin);
  syncStudio();
  $('events').replaceChildren();
  if(!events.length)$('events').innerHTML='<p>Belum ada kejadian.</p>';
  for(const [time,kind,msg] of events.slice(0,page==='riwayat'?100:6)){
    const el=document.createElement('div');el.className='event';el.dataset.state=kind;
    const date=new Date(time*1000);
    el.innerHTML='<time title="'+date.toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta'})+'">'+date.toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hourCycle:'h23'}).replaceAll('.',':')+'</time><span class="dot"></span>';
    el.append(document.createTextNode(msg));$('events').append(el);
  }
  $('info').replaceChildren();
  const info=[['Koneksi',demo?'Simulasi':data.cloud?'EMQX Cloud · TLS':'MQTT lokal'],['Broker MQTT',demo?'Simulasi tanpa broker':data.broker],['Waktu aktif',elapsed(data.uptime)],
    ['Sinyal WiFi 1 / 2',bins.map(b=>b.rssi===null?'—':b.rssi+' dBm').join(' / ')],
    ['Pesan diterima',bins.reduce((n,b)=>n+b.count,0).toLocaleString('id-ID')],
    ['Sambung ulang MQTT',demo?'—':data.reconnects+' kali'],['Pesan tidak valid',data.rejected],
    ['Estimasi penuh 1',eta[0]],['Estimasi penuh 2',eta[1]]];
  for(const [k,v] of info){
    const div=document.createElement('div');div.innerHTML='<dt></dt><dd></dd>';
    div.firstChild.textContent=k;div.lastChild.textContent=v;$('info').append(div);
  }
  if(!initialized){
    Object.entries(cfg).forEach(([k,v])=>$('calibration').elements[k].value=v);initialized=true;
  }
  $('csv').href='/history?minutes='+$('minutes').value;
  if(page==='dashboard'||page==='riwayat')chart(data);
  icons();
}
let pending=0;
async function poll(){
  const seq=++pending;
  try{
    const response=await fetch('/data?minutes='+$('minutes').value,{signal:AbortSignal.timeout(4000)});
    if(!response.ok)throw Error();
    const snap=await response.json();if(seq!==pending)return;
    lastSnapshot=performance.now();data=snap;nowOffset=snap.now*1000-Date.now();render();
  }catch(error){
    silence();lastSnapshot=-Infinity;
    console.error(error);
    $('notice').hidden=false;$('notice').textContent='Dashboard tidak dapat diperbarui. Periksa server Flask. Angka terakhir mungkin sudah kedaluwarsa.';
    $('summary').textContent='Koneksi ke server terputus';$('liveDot').classList.remove('good');
    if($('mqtt')){$('mqttLabel').textContent='Tidak diketahui';$('mqtt').classList.remove('good')}
  }
}
async function send(path,body){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Smart-Trash':'1'},body:JSON.stringify(body)});
  if(!response.ok)throw Error((await response.json()).error||'Permintaan gagal.');
  await poll();
}
$('minutes').onchange=poll;
$('calibration').onsubmit=async e=>{
  e.preventDefault();
  const cfg=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,Number(v)]));
  try{await send('/config',cfg);$('formError').hidden=true;toast('Pengaturan tersimpan')}
  catch(err){$('formError').textContent=err.message;$('formError').hidden=false}
};
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('reset').onclick=()=>$('confirm').showModal();
$('clear').onclick=async()=>{
  $('confirm').close();
  try{await send('/reset',{confirm:true});toast('Riwayat dan log dihapus')}catch{toast('Gagal menghapus riwayat')}
};
if($('simulation')){
  $('simulation').onclick=()=>{
    if(!data)return;
    data.bins.forEach(b=>$('input'+b.id).value=b.cm);
    $('sim').showModal();
  };
  $('simulate').onsubmit=async e=>{
    e.preventDefault();
    try{await send('/simulate',[+$('input1').value,+$('input2').value]);$('sim').close()}
    catch{toast('Simulasi gagal')}
  };
}
document.querySelectorAll('.expand').forEach(btn=>btn.onclick=()=>{
  modeled=+btn.dataset.id;
  $('viewTitle').textContent='Tempat Sampah '+modeled;
  $('large').className='b'+modeled;$('large').append($('stage'+modeled));$('viewer').showModal();
});
$('lid').onclick=()=>$('lid').lastElementChild.textContent=models[modeled].open()?'Tutup model':'Lihat sensor';
$('home').onclick=()=>{models[modeled].reset();$('lid').lastElementChild.textContent='Lihat sensor'};
$('viewer').onclose=()=>{
  $('bin'+modeled).querySelector('.binBody').prepend($('stage'+modeled));$('home').click();
};
$('openStudio').onclick=()=>{studioBin=modeled;$('viewer').close();location.hash='model-3d'};
kampus();labSetup();navMotion();theme();tick();navigate();poll();setInterval(tick,1000);setInterval(poll,1500);
for(const i of [1,2]){
  try{models[i]=model($('model'+i),i)}catch(e){console.error(e)}
}

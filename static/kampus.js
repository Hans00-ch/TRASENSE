// Antarmuka kampus. Seluruh aset dilayani Flask dari drive lokal.
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const last=new Map();
export function kampus(){
  document.documentElement.dataset.theme=localStorage.triTheme||'dark';
  document.title='TRASENSE · TRI PENS';
  document.querySelector('link[rel=icon]').href='/static/trasense.png';
  const brand=document.querySelector('.brand');
  brand.innerHTML='<img src="/static/trasense.png" alt="TRASENSE"><span><strong>Teknologi Rekayasa Internet</strong><small>Politeknik Elektronika Negeri Surabaya</small></span>';
  const banner=document.querySelector('.pageHead');
  banner.classList.add('campus');
  banner.firstElementChild.classList.add('titleblock');
  const subtitle=banner.querySelector('.subtitle');
  const time=banner.querySelector('.time');
  const meta=document.createElement('div');meta.className='meta';
  banner.firstElementChild.append(meta);meta.append(subtitle,time);
  banner.insertAdjacentHTML('afterbegin',`<div class="heroArt" aria-hidden="true"><div class="building"></div>
  <svg class="network" viewBox="0 0 640 208" fill="none">
    <defs><pattern id="lattice" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#e2f5ff" opacity=".32"/></pattern></defs>
    <path d="M10 0H640V208H10Z" fill="url(#lattice)"/>
    <g stroke="#8bd7ff" stroke-width="1.25" opacity=".55">
      <path d="M44 172H138L208 102H310L412 0M0 183H145L214 114H314L428 0"/>
      <path d="M57 28H152L200 76H296L372 0M391 208L515 84H640M421 208L531 98H590"/>
      <path d="M97 0L140 43H151L196 88H300L388 0M360 208L456 112"/>
    </g>
    <g stroke="#c9e6ff" fill="#14538d" stroke-width="1.6">
      <circle cx="44" cy="172" r="4"/><circle cx="57" cy="28" r="4"/><circle cx="456" cy="112" r="4"/>
      <circle cx="590" cy="98" r="4"/><circle cx="296" cy="76" r="4"/><circle cx="214" cy="114" r="4"/>
    </g>
    <g class="packets" stroke-linecap="round" stroke-width="3" stroke="#ffcf23">
      <path d="M44 172H138L208 102H310L412 0"/><path d="M57 28H152L200 76H296L372 0"/>
      <path d="M421 208L531 98H590"/>
    </g>
  </svg></div>`);
  document.querySelector('footer').insertAdjacentHTML('afterbegin','<img class="prodi" src="/static/tri.png" alt="PENS · Program Studi Sarjana Terapan Teknologi Rekayasa Internet">');
  for(const i of [1,2]){
    const card=$('bin'+i);
    card.dataset.empty='true';
    card.querySelector('.symbol').innerHTML='0'+i;
    card.querySelector('.name h2').textContent='Tempat Sampah '+i;
    card.querySelector('.level').insertAdjacentHTML('beforebegin','<span class="capacity">Tingkat isi</span>');
    card.querySelector('.stage').insertAdjacentHTML('beforeend','<span class="rotateHint"><i data-lucide="rotate-3d"></i> Geser untuk memutar</span>');
    card.querySelector('.badge').insertAdjacentHTML('afterbegin','<i data-lucide="wifi-off"></i>');
    card.querySelector('.binBody').insertAdjacentHTML('beforeend','<span class="receive" aria-hidden="true"></span>');
  }
}
export function heading(page){
  const title=$('pageTitle');
  if(page==='dashboard')title.innerHTML='TRASENSE <em>Monitoring</em>';
  const el=document.querySelector('.pageHead');
  if(page!=='model-3d'&&!reduced.matches){
    document.querySelectorAll('main > section:not([hidden]) > .card,main > section.graph:not([hidden])').forEach((item,i)=>{
      item.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:340,delay:Math.min(i*60,240),easing:'ease-out',fill:'backwards'});
    });
    el.querySelector('h1').animate([{opacity:.2,transform:'translateX(-8px)'}, {opacity:1,transform:'none'}],{duration:330,easing:'ease-out'});
  }
}
export function paintReading(card,b){
  const prev=last.get(b.id);
  card.dataset.empty=String(b.pct===null);
  const field=card.querySelector('.pct');
  if(prev?.pct!==b.pct || !prev){
    field.textContent=b.pct??'—';
    if(!reduced.matches && b.pct!==null){
      field.animate([{transform:'translateY(5px)',opacity:.45},{transform:'none',opacity:1}],{duration:330,easing:'ease-out'});
    }
  }
  if(!reduced.matches && prev && b.count>prev.count && b.pct!==null){
    card.querySelector('.receive').animate([{transform:'scaleX(0)',opacity:1},{opacity:.9,offset:.55},{transform:'scaleX(1)',opacity:0}],{duration:900,easing:'ease-out'});
    card.querySelector('.count').animate([{color:'var(--accent)',transform:'translateY(-2px)'},{color:'var(--text)',transform:'none'}],{duration:720});
  }
  last.set(b.id,{count:b.count,pct:b.pct});
}

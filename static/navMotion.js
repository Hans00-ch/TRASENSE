export function navMotion(){
 const nav=document.querySelector('header nav');
 const rail=document.createElement('span');rail.className='navBeacon';rail.setAttribute('aria-hidden','true');nav.append(rail);
 const links=Array.from(nav.querySelectorAll('a'));
 const less=matchMedia('(prefers-reduced-motion: reduce)');
 const moves=[
 ['scale(.78)','scale(1.22)','scale(1)'],
 ['rotateY(0)','rotateY(180deg)','rotateY(360deg)'],
 ['translateY(0)','translateY(-4px) rotate(14deg)','translateY(0)'],
 ['rotate(0)','rotate(-90deg)','rotate(0)'],
 ['rotate(0)','rotate(95deg)']
 ];
 function animate(a){
 const svg=a.querySelector('svg');
 if(less.matches||!svg)return;
 svg.animate(moves[links.indexOf(a)].map(transform=>({transform})),{duration:560,easing:'cubic-bezier(.22,.76,.26,1)'})
 }
 function select(){
 const a=nav.querySelector('a.active');if(!a)return;
 for(const item of links){if(item===a)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current')}
 rail.style.width=a.offsetWidth+'px';rail.style.height=a.offsetHeight+'px';
 rail.style.transform='translate3d('+a.offsetLeft+'px,'+a.offsetTop+'px,0)';
 if(a!==select.last){animate(a);select.last=a}
 }
 for(const a of links){
 a.addEventListener('pointerenter',()=>animate(a));
 a.addEventListener('pointermove',e=>{
 const r=a.getBoundingClientRect();a.style.setProperty('--spotX',e.clientX-r.left+'px')
 })
 }
 new MutationObserver(select).observe(nav,{attributes:true,attributeFilter:['class'],subtree:true});
 new ResizeObserver(select).observe(nav);window.addEventListener('resize',select);
 document.fonts.ready.then(select);requestAnimationFrame(select)
}

const svg=document.getElementById('plot'),tip=document.getElementById('tip');
const colors=['var(--blue)','var(--amber)'];
const timeFmt=new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta',hourCycle:'h23'});
const hhmm=t=>timeFmt.format(t*1000).replace('.',':');
const visible=[true,true];
let data, hover, lastChart = "";
function line(x,y,x2,y2,color,extra=''){
  return `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${color}" ${extra}/>`;
}
function label(x,y,str,anchor='middle',color='var(--muted)'){
  return `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}">${str}</text>`;
}
function draw(){
  if(!data||!svg.clientWidth)return;
  const w=svg.clientWidth,h=svg.clientHeight,l=w<450?37:46,r=w-8,top=10,bottom=h-30;
  const x=t=>l+(r-l)*(1-(data.now-t)/data.span), y=p=>bottom-(bottom-top)*p/100;
  let out='',thresholds='';
  for(let j=0;j<=100;j+=25){
    out+=line(l,y(j),r,y(j),'var(--grid)','stroke-dasharray="3 4"')+label(l-11,y(j)+4,j+'%','end');
  }
  const steps=w<500?4:w<800?6:10;
  for(let j=0;j<=steps;j++){
    const t=data.now-data.span*(1-j/steps);
    out+=label(x(t),h-4,j===steps?'Sekarang':hhmm(t),j===steps?'end':j===0?'start':'middle');
  }
  for(const [p,color,text] of [[data.cfg.warn,'var(--warn)','Terisi'],[data.cfg.full,'var(--red)','Penuh']]){
    out+=line(l,y(p),r,y(p),color,'stroke-dasharray="6 5" opacity=".55"');
    const ypos=text==='Penuh' ? Math.max(9,y(p)-6) : Math.min(bottom+9,y(p)+14);
    thresholds+='<g class="threshold">'+label(l+5,ypos,text+' '+p+'%','start',color)+'</g>';
  }
  const key = [data.span,document.body.dataset.page,...visible,...data.bins.map(b=>!!b.points.length)].join('-');
  const reveal = lastChart!==key;
  lastChart=key;
  let any=false;
  data.bins.forEach((b,i)=>{
    if(!visible[i]||!b.points.length)return;
    any=true;
    const col=colors[i];
    out+=`<defs><linearGradient id="g${i}" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="${col}" stop-opacity=".2"/><stop offset="100%" stop-color="${col}" stop-opacity=".005"/></linearGradient></defs>`;
    let chunks=[[]],last;
    for(const p of b.points){
      if(last&&p[0]-last[0]>=15)chunks.push([]);
      chunks.at(-1).push(p);last=p;
    }
    for(const segment of chunks){
      const first=x(segment[0][0]),end=x(segment.at(-1)[0]);
      const d=segment.map(([t,p],j)=>(j?'L':'M')+x(t).toFixed(2)+' '+y(p).toFixed(2)).join(' ');
      out+=`<path d="${d} L${end} ${bottom} L${first} ${bottom} Z" fill="url(#g${i})"/><path class="${reveal?'curve':''}" pathLength="1" d="${d}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
      out+=`<circle cx="${end}" cy="${y(segment.at(-1)[1])}" r="4.2" fill="${col}" stroke="var(--card)" stroke-width="1.4"/>`;
    }
  });
  out+=thresholds;
  if(!any)out+='<g class="noData">'+label((l+r)/2,y(57),'Belum ada data pada rentang ini')+'</g>';
  tip.hidden=true;
  if(hover&&hover>=l&&hover<=r&&any){
    const t=data.now-data.span*(r-hover)/(r-l);
    out+=line(hover,top,hover,bottom,'var(--muted)','stroke-dasharray="3 3"');
    tip.innerHTML=hhmm(t);
    data.bins.forEach((b,i)=>{
      if(!visible[i])return;
      const point=b.points.reduce((a,p)=>!a||Math.abs(p[0]-t)<Math.abs(a[0]-t)?p:a,null);
      const found=point&&Math.abs(point[0]-t)<7.5;
      tip.innerHTML+=`<b class="b${i+1}">Tempat Sampah ${i+1} &nbsp; ${found?point[1]+'%':'—'}</b>`;
      if(found)out+=`<circle cx="${x(point[0])}" cy="${y(point[1])}" r="4" fill="${colors[i]}" stroke="var(--card)"/>`;
    });
    tip.hidden=false;tip.style.top='10px';tip.style.left=Math.max(0,hover>w/2?hover-tip.offsetWidth-10:hover+10)+'px';
  }
  svg.innerHTML=out;
}
new ResizeObserver(draw).observe(svg);
svg.onpointermove=e=>{hover=e.clientX-svg.getBoundingClientRect().left;draw()};
svg.onpointerleave=()=>{hover=null;draw()};
document.querySelectorAll('.series').forEach((btn,i)=>btn.onclick=()=>{
  if(visible[i]&&!visible[1-i])visible[1-i]=true;
  visible[i]=!visible[i];
  document.querySelectorAll('.series').forEach((b,j)=>b.setAttribute('aria-pressed',visible[j]));
  draw();
});
export function chart(snapshot){data=snapshot;draw()}

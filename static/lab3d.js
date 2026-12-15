import * as T from './vendor/three.module.min.js';
const $=id=>document.getElementById(id), V=(...args)=>new T.Vector3(...args);
const CYAN=0x50deff, AMBER=0xffb438, MINT=0x42efb1, WHITE=0xe1edff, DARK=0x111e32, METAL=0xb3c6db;
const PI=Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const flat=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1});
const mat=(color,metalness=.18,roughness=.39)=>new T.MeshStandardMaterial({color,metalness,roughness});
function item(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
function group(p,...xyz){return item(p,new T.Group(),...xyz)}
function mesh(p,geo,m,...xyz){return item(p,new T.Mesh(geo,typeof m==='number'?mat(m):m),...xyz)}
function box(p,w,h,d,m,...xyz){return mesh(p,new T.BoxGeometry(w,h,d),m,...xyz)}
function slab(p,w,h,d,r,m,x,y,z){
 const a=w/2,b=d/2,s=new T.Shape();
 s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
 s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);
 s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
 const bevel=Math.min(h*.19,r*.23,.034);
 const geo=new T.ExtrudeGeometry(s,{depth:h-2*bevel,bevelEnabled:true,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,curveSegments:4});
 geo.translate(0,0,-h/2+bevel);geo.rotateX(-PI/2);return mesh(p,geo,m,x,y,z)
}
function cyl(p,r,h,m,x,y,z){return mesh(p,new T.CylinderGeometry(r,r,h,40),m,x,y,z)}
function ring(p,r,t,m,x,y,z){
 const a=mesh(p,new T.TorusGeometry(r,t,7,56),m,x,y,z);a.rotation.x=PI/2;return a
}
function label(p,text,w,h,x,y,z,color='#fff',up=false){
 const c=document.createElement('canvas');c.width=512;c.height=128;
 const ctx=c.getContext('2d');ctx.font='bold 86px monospace';ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(text,256,93,490);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
 const a=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}),x,y,z);
 if(up)a.rotation.x=-PI/2;return a
}
function shadeTexture(){
 const c=document.createElement('canvas');c.width=c.height=128;
 const k=c.getContext('2d'),g=k.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,'#010612');g.addColorStop(.55,'#020913cb');g.addColorStop(1,'#030b1900');
 k.fillStyle=g;k.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
function pcb(p){
 const a=group(p,0,.32,0);a.rotation.y=-.29;
 slab(a,1.44,.1,2.14,.08,0x122830,0,.11,0);
 box(a,1,.08,.8,METAL,0,.22,-.27);
 box(a,.91,.04,.72,0xdbe2e6,0,.278,-.27);
 label(a,'ESP32',.82,.27,0,.303,-.27,'#334660',true);
 for(const s of [-1,1]){
  for(let i=0;i<15;i++){
   let z=-.84+.12*i;box(a,.14,.135,.106,0x202d40,s*.62,.2,z);
   box(a,.064,.195,.07,0xffc147,s*.62,.32,z);
  }
  box(a,.22,.1,.2,0x899ab0,s*.42,.2,.71);cyl(a,.078,.055,0x202633,s*.42,.27,.71)
 }
 box(a,.94,.026,.36,0x162d25,0,.18,-.857);
 for(let j=0;j<7;j++){
   box(a,.033,.014,.219,0xf8c046,-.39+.13*j,.205,-.86);
   if(j<6)box(a,.13,.014,.032,0xf8c046,-.325+.13*j,.205,j%2?-.77:-.95);
 }
 label(a,'DEVKIT V1',.77,.17,0,.308,-.06,'#334660',true);
 box(a,.34,.09,.32,0x151e2d,0,.217,.515);
 for(let i=0;i<5;i++)box(a,.073,.08,.173,i%2?0xc8b799:0x777a72,-.37+i*.15,.2,.31);
 slab(a,.54,.22,.47,.04,METAL,0,.245,.86);box(a,.4,.11,.03,DARK,0,.247,1.102);
 return cyl(a,.074,.05,flat(MINT),.41,.25,.32)
}
function transducer(p,x){
 cyl(p,.366,.46,mat(METAL,.5),x,0,0);cyl(p,.326,.02,DARK,x,.232,0);
 ring(p,.292,.019,0x738698,x,.245,0);
 for(let i=-3;i<=3;i++)box(p,.019,.011,Math.sqrt(.068-i*i*.0049)*2,.0+0x496277,x+.07*i,.25,0)
}
function sensor(p){
 const a=group(p,0,.98,0);a.rotation.x=1.14;
 slab(a,1.99,.08,1,.055,0x106aba,0,-.28,0);
 transducer(a,-.495);transducer(a,.495);
 for(let i=-1.5;i<2;i++)box(a,.052,.18,.4,0xffc465,i*.11,-.36,.6);
 label(a,'HC-SR04',.58,.11,0,-.225,.406,'#ffffff',true);
 for(const x of [-.9,.9])for(const z of [-.4,.4])cyl(a,.044,.015,METAL,x,-.23,z)
}
function bucket(p){
 const a=group(p,0,.285,0);a.rotation.y=-.26;
 slab(a,1.73,.16,1.395,.14,0x8da3ba,0,.1,0);slab(a,.68,.1,.36,.06,DARK,0,.12,.75);
 const glass=mat(0x9ad8ff);glass.transparent=true;glass.opacity=.18;glass.depthWrite=false;
 slab(a,1.81,2.28,1.47,.15,glass,0,1.28,0);
 for(const s of [-1,1])for(const z of [-.674,.674])box(a,.075,2.21,.068,0xc3d5ed,s*.844,1.29,z);
 const rim=slab(a,1.997,.15,1.64,.145,0x084687,0,2.43,0);
 const lid=slab(a,1.91,.165,1.55,.17,0x1378ef,0,2.595,0);
 slab(lid,1.55,.089,1.2,.15,0x56aaff,0,.101,0);
 const head=group(a);box(head,.83,.09,.475,0x14629a,0,2.31,0);
 for(const x of [-.208,.208]){cyl(head,.15,.16,METAL,x,2.201,0);cyl(head,.119,.02,DARK,x,2.118,0)}
 const fill=group(a,0,.193,0);
 slab(fill,1.59,1,1.25,.13,mat(0x117dcd),0,.5,0);
 slab(fill,1.6,.028,1.25,.13,flat(CYAN),0,1,0);
 for(let i=0;i<11;i++)box(fill,.25,.13,.18,i%2?0x84d8fa:0x46b2ea,Math.sin(i*7)*.6,.98,Math.cos(i*3)*.45).rotation.set(.1*i,i,.3);
 const beam=group(a,0,2.115,0);
 mesh(beam,new T.CylinderGeometry(.12,.58,1,32,1,true),flat(CYAN,.31),0,-.5,0);
 const waves=[0,1,2].map(()=>ring(beam,1,.029,flat(0xa4fbff),0,0,0));
 return {fill,beam,waves,lid,head,rim}
}
function broker(p){
 const a=group(p,0,1.5,0);a.rotation.y=-.12;
 const s=new T.Shape();s.moveTo(-.79,-.39);s.bezierCurveTo(-1.36,-.39,-1.37,.47,-.68,.47);
 s.bezierCurveTo(-.46,1.37,.89,1.07,.77,.28);s.bezierCurveTo(1.37,.3,1.3,-.39,.81,-.39);s.closePath();
 mesh(a,new T.ExtrudeGeometry(s,{depth:.42,bevelSegments:4,bevelSize:.06,bevelThickness:.06}),mat(0x98dfff,.15),0,0,-.23);
 label(a,'MQTT',1.41,.49,0,.141,.256,'#084c91');
 const waves=[0,1].map(()=>ring(p,.82,.017,flat(CYAN,.65),0,.5,0));return {a,waves}
}
function server(p){
 const a=group(p,0,.36,0);a.rotation.y=-.29;
 const lamps=[];
 for(let i=0;i<3;i++){
 const h=.24+i*.444;
 slab(a,1.6,.388,1.16,.087,0x536c8e,0,h,0);slab(a,1.5,.265,1.17,.04,0x14243b,0,h,.016);
 for(let j=0;j<5;j++)box(a,.072,.142,.024,0x8796a8,-.55+j*.133,h,.618);
 lamps.push(box(a,.39,.06,.03,flat(MINT),.4,h,.619));
 }
 label(a,'Flask',1,.33,0,1.35,0,'#daf0ff',true);return lamps
}
function display(p){
 const a=group(p,0,.36,0);a.rotation.y=-.32;
 slab(a,1.24,.101,.77,.06,0x8098b2,0,.07,0);box(a,.24,.47,.25,METAL,0,.31,0);
 slab(a,2.29,1.476,.17,.05,0x788eab,0,1.19,0);
 box(a,2.18,1.336,.065,DARK,0,1.19,.083);
 const c=document.createElement('canvas');c.width=400;c.height=240;
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
 mesh(a,new T.PlaneGeometry(2.09,1.25),new T.MeshBasicMaterial({map:t}),0,1.19,.12);
 const ctx=c.getContext('2d');let last='';
 return (pct,ok)=>{
 if(last===pct+':'+ok)return;last=pct+':'+ok;
 ctx.fillStyle='#05203a';ctx.fillRect(0,0,400,240);ctx.fillStyle='#6ad7ff';ctx.font='bold 34px monospace';ctx.fillText('SMART TRASH',24,49);
 ctx.font='bold 98px monospace';ctx.fillStyle='white';ctx.fillText(ok?pct+'%':'—',22,156);
 for(let i=0;i<18;i++){ctx.fillStyle=ok&&i<pct*.18?'#42e2bb':'#28517c';ctx.fillRect(23+i*20,184,16,26)}t.needsUpdate=true
 }
}
function batteries(p){
 const a=group(p,0,.39,0);a.rotation.y=.22;
 slab(a,1.92,.18,2.56,.13,DARK,0,.08,0);
 for(const z of [-1.17,1.17])box(a,1.88,.65,.129,0x23364a,0,.4,z);
 for(const s of [-1,1]){
 const b=group(a,s*.449,.595,0);b.rotation.x=s*PI/2;
 cyl(b,.389,2.07,mat(s>0?0x19a88e:0x23cda2),0,0,0);
 for(const d of [-1,1])cyl(b,.38,.092,METAL,0,d*1.026,0);
 cyl(b,.391,.103,0x154a50,0,.883,0);
 const txt=label(b,'18650',.963,.27,0,0,-s*.398,'#112f41');txt.rotation.set(0,s>0?PI:0,PI/2);
 cyl(b,.14,.077,METAL,0,1.09,0)
 }
}
function rocker(p){
 slab(p,1.18,.416,1.13,.14,0x293546,0,.568,0);
 const a=group(p,0,.868,0);
 slab(a,.871,.253,.93,.075,0xbd3324,0,0,0);
 ring(a,.106,.02,WHITE,0,.141,.219);box(a,.045,.023,.186,WHITE,0,.138,-.21);
 return a
}
function converter(p){
 const a=group(p,0,.44,0);a.rotation.y=-.16;
 slab(a,2.56,.106,1.53,.09,0x1064ac,0,0,0);
 for(const x of [-1.115,1.115])for(const z of [-.608,.608])ring(a,.081,.027,METAL,x,.065,z);
 for(const x of [-.934,.918]){
 cyl(a,.229,.616,0x253247,x,.359,.117);
 cyl(a,.199,.043,METAL,x,.678,.117)
 }
 slab(a,.75,.28,.732,.045,0x263246,.173,.242,.202);
 label(a,'330',.611,.235,.175,.399,.203,'#eeeef2',true);
 box(a,.455,.41,.681,0x16aafe,-.467,.273,-.189);cyl(a,.095,.09,0xf1c362,-.467,.49,-.37);
 box(a,.699,.135,.37,0x1a2533,.201,.131,-.475);
 for(let i=0;i<5;i++)box(a,.059,.04,.2,METAL,-.069+i*.129,.087,-.22);
 label(a,'LM2596',1,.167,0,.065,.65,'#ffffff',true)
}
export function makeLab3D(choose){
 const canvas=$('labCanvas'),stage=$('labScene'),tags=$('labTags');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-7,7,4,-4,.1,110);
 const axes=[group(scene),group(scene)],parts=[[],[]],paths=[[],[]];
 let state=null,raf=0,previous=0,t=0,active=true,visible=true,drag=null,mode=0,w=0,h=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let yaw=.078,tilt=.54,zoom=1,target=V(0,.93,0),focus=false,freeze=reduced.matches,binHeight=.3;
 const aim=V(),pointer=new T.Vector2(),caster=new T.Raycaster(),dust=shadeTexture();
 const light=(color,power,x,y,z)=>item(scene,new T.DirectionalLight(color,power),x,y,z);
 scene.add(new T.HemisphereLight(0xe8f5ff,0x839dbf,1.66));
 light(0xfffaf1,2.24,4,8,4);light(0x93cdff,2.12,-6,5,-6);light(0xb9deff,.52,-4,1,5);
 const grid=new T.GridHelper(58,58,0x2c5a7f,0x224563);
 grid.material.transparent=true;grid.material.opacity=.45;scene.add(grid);
 function base(m,x,z,width,depth,build,color){
 const root=group(axes[m],x,0,z),index=parts[m].length;
 root.userData.part=index;
 mesh(root,new T.PlaneGeometry(width*1.85,depth*1.9),new T.MeshBasicMaterial({map:dust,depthWrite:false,transparent:true}),0,.013,0).rotation.x=-PI/2;
 slab(root,width,.19,depth,.22,0x132b44,0,.121,0);
 const trim=slab(root,width,.042,depth,.21,flat(color),0,.218,0);
 slab(root,width-.052,.094,depth-.052,.2,0x2a4665,0,.289,0);
 const halo=ring(root,width*.55,.014,flat(color,.72),0,.038,0);halo.scale.y=depth/width;
 const v=build(root);
 const spot=V(x,0,z+depth/2+.16);
 if(m===1&&[0,2,3].includes(index))spot.set(x,2.46,z-1.03);
 parts[m].push({root,trim,halo,spot,color,index});return v
 }
 const bin=base(0,-5.1,.55,2.5,2.27,bucket,CYAN);
 const led=base(0,-2.13,1.47,2.21,2.465,pcb,CYAN);
 const cloud=base(0,.02,-1.92,2.59,1.65,broker,0x75acff);
 const lamps=base(0,2.21,1.53,2.096,1.78,server,MINT);
 const screen=base(0,4.92,-.64,2.88,1.764,display,MINT);
 base(1,-5.054,-.784,2.462,3.003,batteries,AMBER);
 const toggle=base(1,-3.232,1.904,1.764,1.652,rocker,AMBER);
 base(1,-1.746,-1.864,3.02,2.142,converter,CYAN);
 const powerLed=base(1,3.434,-1.617,2.374,2.53,pcb,CYAN);
 base(1,4.976,1.464,2.564,1.79,sensor,CYAN);
 function wire(m,pts,color,kind='normal',count=3){
 const path=new T.CatmullRomCurve3(pts.map(([x,z,y=.164])=>V(x,y,z)),false,'catmullrom',.23);
 const tube=mesh(axes[m],new T.TubeGeometry(path,60,.044,7,false),flat(color));
 const dots=Array.from({length:count},()=>{
 const dot=mesh(axes[m],new T.SphereGeometry(.072,9,7),flat(0xf4ffff));
 mesh(dot,new T.SphereGeometry(.137,9,7),flat(color,.32));return dot
 });
 paths[m].push({tube,dots,kind,color,path,length:path.getLength()})
 }
 wire(0,[[-4.13,.56],[-3.6,.56],[-3.48,1.42],[-3.03,1.42]],CYAN,'normal',1);
 wire(0,[[-1.48,1.15,.55],[-1.14,.64,1.44],[-.72,-.26,1.84],[-.42,-1.54,1.48]],CYAN,'normal',2);
 wire(0,[[.71,-1.75,.86],[1.32,-1.36,1.55],[1.73,-.18,1.65],[2.158,.949,1.179]],0x779dff,'normal',2);
 wire(0,[[3.02,1.48],[3.53,1.48],[3.76,.432],[4.75,-.057]],MINT,'normal',2);
 wire(1,[[-4.9,.39],[-4.9,1.95],[-4.039,1.95]],AMBER,'normal',2);
 wire(1,[[-3.24,1.14],[-3.24,.22],[-2.37,.13],[-2.37,-.923]],AMBER,'normal',2);
 wire(1,[[-.33,-1.78],[.635,-1.78],[.635,-.24]],CYAN,'normal',2);
 wire(1,[[.635,-.24],[1.701,-.24],[1.743,-1.55],[2.38,-1.55]],CYAN,'normal',2);
 wire(1,[[.635,-.24],[2.69,-.24],[3.16,1.51],[3.85,1.51]],CYAN,'normal',3);
 wire(1,[[5.93,1.45],[6.584,1.45],[6.584,-3.44],[3.469,-3.44],[-1.74,-3.44],[-5.062,-3.44],[-5.062,-2.14]],0x778fb3,'gnd',7);
 wire(1,[[3.463,-2.676],[3.463,-3.44]],0x778fb3,'gnd',1);
 wire(1,[[-1.74,-2.832],[-1.74,-3.44]],0x778fb3,'gnd',1);
 for(const [x,z] of [[.635,-.24],[3.46,-3.44],[-1.74,-3.44]])cyl(axes[1],.086,.071,flat(z===-.24?0x90e9ff:0x8b9cbb),x,.177,z);
 // Azimut, elevasi, tinggi titik fokus, rentang vertikal dan horizontal.
 const views=[
   [[.08,.28,1.72,5.32,4.35],[.27,.99,.46,3.78,4.2],[-.14,.39,1.17,3.7,4.1],
    [.13,.5,.9,3.48,3.92],[-.12,.32,1.13,3.64,4.23]],
   [[-.06,.87,.67,4.1,4.52],[.24,.78,.62,3.08,3.25],[.17,1.01,.54,3.74,4.6],
    [.25,1.02,.49,3.9,4.26],[-.18,.43,.84,3.2,4.02]]
 ];
 let flight=null,viewHeight=8,centerX=.5,centerY=.5,initialized=false;
 const panel=$('partInfo');
 function moveCamera(){
   const part=parts[mode][state.step],view=views[mode][state.step];
   const end=focus?part.root.position.clone().add(V(0,view[2],0)):V(0,.84,0);
   const angle=focus?view[0]:.078;
   flight={from:target.clone(),end,startHeight:viewHeight,fromX:centerX,fromY:centerY,
     yaw,turn:Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw)),tilt,
     endTilt:focus?view[1]:mode?.608:.54,time:0,
     seconds:initialized?clamp(.96+target.distanceTo(end)*.105,1.08,1.86):0};
   zoom=1;request();
 }
 function resetView(){focus=false;moveCamera()}
 function positionCamera(dt){
   const f=flight;
   if(f&&!state.paused)f.time+=dt;
   const progress=f&&f.seconds&&!reduced.matches&&!freeze?Math.min(1,f.time/f.seconds):1;
   const blend=progress*progress*(3-2*progress);
   if(f){
     target.lerpVectors(f.from,f.end,blend);
     yaw=f.yaw+f.turn*blend;
     tilt=T.MathUtils.lerp(f.tilt,f.endTilt,blend);
   }
   // Sisakan ruang untuk panel tanpa menutupi komponen, termasuk pada layar potret.
   const compact=w<540;
   const usableW=focus&&!compact?w-panel.offsetWidth-30:w;
   const usableH=focus?Math.max(100,h-48-(compact?panel.offsetHeight+16:6)):h;
   const view=views[mode][state.step];
   const height=focus?Math.max(view[3]*h/usableH,view[4]*h/usableW):
     Math.max((14.03+Math.abs(Math.sin(yaw))*1.26)*h/w,mode?8.46:7.82);
   const x=usableW/(2*w),y=focus?(usableH/2+48)/h:.5;
   // Buka sudut pandang di tengah perpindahan panjang, kemudian mendekat.
   const lift=f?Math.min(1.9,f.from.distanceTo(f.end)*.36)*Math.sin(Math.PI*blend):0;
   viewHeight=f?T.MathUtils.lerp(f.startHeight,height,blend)+lift:height;
   centerX=f?T.MathUtils.lerp(f.fromX,x,blend):x;
   centerY=f?T.MathUtils.lerp(f.fromY,y,blend):y;
   if(progress===1)flight=null;
   aim.set(Math.cos(tilt)*Math.sin(yaw),Math.sin(tilt),Math.cos(tilt)*Math.cos(yaw));
   camera.position.copy(target).addScaledVector(aim,32);camera.lookAt(target);
   const spanH=viewHeight/zoom,spanW=spanH*w/h;
   camera.left=-spanW*centerX;camera.right=spanW*(1-centerX);
   camera.top=spanH*centerY;camera.bottom=-spanH*(1-centerY);
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
   initialized=true;
 }
 function request(){if(!raf&&active&&visible&&!document.hidden)raf=requestAnimationFrame(draw)}
 function fit(){
 w=stage.clientWidth;h=stage.clientHeight;
 if(w&&h){renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(w,h,false);request()}
 }
 function projectLabels(){
 if(focus||flight){tags.hidden=true;return}
 tags.hidden=false;
 const rects=[];
 for(const part of [...parts[mode]].sort((a,b)=>(b.index===state.step)-(a.index===state.step))){
 const coord=part.spot.clone().project(camera);
 const tag=part.tag;
 const tw=tag.offsetWidth||65,th=tag.offsetHeight||30;
 const x=clamp((coord.x+1)*w/2,tw/2+3,w-tw/2-3);
 let y=(1-coord.y)*h/2;
 const off=coord.x< -1.06||coord.x>1.06||y<0||y>h+30;
 y=clamp(y,43,h-th-8);
 for(let k=0;k<4;k++){
 if(!rects.some(r=>Math.abs(r.x-x)<(r.w+tw)/2+3&&Math.abs(r.y-y)<th+3))break;
 y-=th+4;
 }
 tag.style.visibility=off?'hidden':'visible';
 tag.style.transform='translate3d('+Math.round(x-tw/2)+'px,'+Math.round(y)+'px,0)';
 if(!off)rects.push({x,y,w:tw});
 }
 }
 function frame(dt){
 const s=state,good=s.on&&s.fault==='ok';
 const factor=freeze||reduced.matches?1:1-Math.exp(-dt*9);
 positionCamera(dt);
 for(const part of parts[mode]){
 const sel=part.index===s.step;
 part.trim.material.color.setHex(part.color).multiplyScalar(sel?1.87:.59);
 part.halo.visible=sel;part.halo.material.opacity=.52+.35*Math.sin(t*3);
 }
 if(!mode){
 binHeight+=((.015+s.pct*.0165)-binHeight)*factor;
 bin.fill.scale.y=binHeight;
 bin.beam.visible=s.on&&s.fault!=='wifi';
 const lift=(s.step===0?.59:.28)+(freeze?0:.032*Math.sin(t*1.75));
 bin.lid.position.y=2.595+lift;bin.rim.position.y=2.43+lift;
 bin.head.position.y=lift;bin.beam.position.y=2.115+lift;
 bin.beam.scale.y=1.91+lift-binHeight;
 bin.waves.forEach((o,i)=>{
 let v=(t*.93+i/3)%1;if(good)v=1-Math.abs(v*2-1);
 o.scale.setScalar(.158+.51*v);o.position.y=-v;
 o.material.color.setHex(good?(i===1?0xffffff:0x55ffda):AMBER)
 });
 bin.lid.material.color.setHex(s.id===1?0x1378ef:0xf6ac14);
 led.material.color.setHex(!s.on?0x233144:good?MINT:AMBER);
 cloud.a.position.y=1.43+.098*Math.sin(t*1.95);
 cloud.waves.forEach((r,i)=>{const f=(t*.668+i/2)%1;r.position.y=.367+.552*f;r.material.opacity=good?.79*(1-f):0});
 lamps.forEach((a,i)=>a.material.color.setHex(good&&Math.sin(t*6+i)>.1?MINT:0x335374));
 screen(s.pct,good);
 }else{
 toggle.rotation.x+=((s.on?-.253:.253)-toggle.rotation.x)*factor;
 powerLed.material.color.setHex(s.on?MINT:0x233144);
 }
 for(const line of paths[mode]){
 const flow=mode?s.on?1:0:good?1:0;
 line.tube.material.color.setHex(line.color).multiplyScalar(flow?.92:.22);
 line.dots.forEach((d,i)=>{
 d.visible=!!flow;
 if(flow){
 const u=(t*(mode?2.7:3.05)/line.length+i/line.dots.length)%1;
 d.position.copy(line.path.getPointAt(flow>0?u:1-u));
 }
 })
 }
 projectLabels();
 }
 function draw(now){
 raf=0;if(!w||!h||!state||!visible||!active||document.hidden)return;
 if(now-previous<31&&!freeze){request();return}
 const dt=clamp((now-previous)/1000,.016,.13);previous=now;
 if(!freeze&&!state.paused)t+=dt;frame(freeze?2:dt);
 renderer.render(scene,camera);
 if(!freeze&&!state.paused)request()
 }
 function update(next,names){
 const changed=!state||state.tab!==next.tab;
 const move=changed||focus!==next.guided||(next.guided&&state.step!==next.step);
 mode=next.tab==='data'?0:1;
 state=next;focus=next.guided;
 if(next.playing&&!reduced.matches)freeze=false;
 syncMotion();
 if(changed){
 tags.replaceChildren();
 axes.forEach((ax,i)=>ax.visible=i===mode);
 for(const part of parts[mode]){
 const el=document.createElement('button');el.className='partTag';el.onclick=()=>choose(part.index);
 tags.append(el);part.tag=el
 }
 }
 parts[mode].forEach(({tag,index})=>{
 const [name,unit]=names[index];tag.innerHTML='<b>'+name+'</b><span>'+unit+'</span>';tag.setAttribute('aria-pressed',String(index===next.step))
 });
 if(move)moveCamera();
 fit();request()
 }
 function syncMotion(){
 const stopped=state?.paused||(!state?.playing&&freeze);
 $('motion').setAttribute('aria-pressed',String(stopped));
 $('motion').title=stopped?'Lanjutkan animasi':'Jeda animasi';
 }
 function stopMotion(next){freeze=next;syncMotion();request()}
 $('motion').onclick=()=>{
   if(state?.playing||state?.paused)$('runStep').click();
   else stopMotion(!freeze);
 };
 $('bigger3d').onclick=()=>{zoom=clamp(zoom+.2,.71,2.48);request()};
 $('smaller3d').onclick=()=>{zoom=clamp(zoom-.2,.71,2.48);request()};
 $('expand3d').onclick=async()=>{
 if(document.fullscreenElement)await document.exitFullscreen();
 else if($('labViewport').requestFullscreen)await $('labViewport').requestFullscreen();
 else $('labViewport').classList.toggle('maxLab')
 };
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw,tilt}};
 canvas.onpointermove=e=>{
 if(!drag)return;
 if(flight)return;
 yaw=drag.yaw-(e.clientX-drag.x)*.007;tilt=clamp(drag.tilt+(e.clientY-drag.y)*.006,.21,1.37);request()
 };
 canvas.onpointerup=e=>{
 if(!drag)return;
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
 const rect=canvas.getBoundingClientRect();
 pointer.set(2*(e.clientX-rect.left)/w-1,1-2*(e.clientY-rect.top)/h);
 caster.setFromCamera(pointer,camera);
 const hits=caster.intersectObjects(parts[mode].map(p=>p.root),true).filter(hit=>!hit.object.material.map||hit.object.material.map!==dust);
 let a=hits[0]?.object;
 while(a&&a.userData.part===undefined)a=a.parent;
 if(a)choose(a.userData.part)
 }
 drag=null
 };
 canvas.onpointercancel=()=>drag=null;
 new ResizeObserver(fit).observe(stage);
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;request()}).observe(stage);
 document.addEventListener('visibilitychange',request);
 reduced.addEventListener('change',()=>stopMotion(reduced.matches));
 stopMotion(freeze);
 return {update,resetView,show(open){active=open;if(open)fit();request()}}
}

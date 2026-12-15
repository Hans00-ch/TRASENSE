import * as THREE from 'three';

// Lintasan konseptual pada bidang depan kotak. Satuan lokal mm, dilihat dari belakang.
const colors={power:0xffb733,signal:0x29efff,ground:0xb8a4ff};
type Kind=keyof typeof colors;
type Point=[number,number];
type Route={kind:Kind;curve:THREE.CurvePath<THREE.Vector3>;track:THREE.MeshBasicMaterial;dots:THREE.Mesh[];speed:number};
const marks={
  battery:[-37,-1,38,70], switch:[38,-34,38,16], regulator:[22,-1,46,24],
  board:[25,27,54,31], echo:[-6,27,11,17], antenna:[50,27,12,23], lead:[-40,50,13,13]
} as const;
export type Spotlight=keyof typeof marks;
export class BoxFlow{
  readonly group=new THREE.Group();
  private routes:Route[]=[];
  private glow:THREE.Line<THREE.BufferGeometry,THREE.LineBasicMaterial>;
  private packet=new THREE.SphereGeometry(.88,10,8);
  private tip=new THREE.ConeGeometry(1.34,3.4,8);
  private rings:THREE.Line<THREE.BufferGeometry,THREE.LineBasicMaterial>[]=[];
  private last?:Spotlight;
  constructor(parent:THREE.Group){
    parent.add(this.group);this.group.scale.setScalar(.001);
    this.group.visible=false;
    // Arah arus konvensional dari sumber melalui sakelar dan regulator.
    this.route('power',[[-37,-34],[-37,-40],[25,-40],[25,-36],[48,-36],[48,-33],[48,-9],[42,-9]]);
    this.route('power',[[42,4],[56,4],[56,14],[45,14]]);
    this.route('power',[[42,4],[42,9],[-14,9],[-14,48],[-42,48],[-42,55]]);
    this.route('ground',[[42,17],[61,17],[61,-17],[38,-17],[38,-11]]);
    this.route('ground',[[-48,55],[-48,44],[-18,44],[-18,-18],[7,-18],[7,-11]]);
    this.route('ground',[[7,-11],[7,-25],[-11,-25],[-11,-44],[-58,-44],[-58,38],[-37,38],[-37,32]]);
    // TRIG dan ECHO bergerak berlawanan. ECHO melalui R1 sesuai keterangan pemilik.
    this.route('signal',[[18,39],[18,46],[-9,46],[-9,52],[-37,52],[-37,56]]);
    this.route('signal',[[-40,56],[-40,40],[-10,40],[-10,23],[12,23],[12,39],[25,39]]);
    const shape=new THREE.BufferGeometry().setFromPoints([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5],[-.5,-.5]].map(([x,y])=>new THREE.Vector3(x,y,0)));
    this.glow=new THREE.Line(shape,this.material(0xffffff));
    this.glow.renderOrder=34;this.group.add(this.glow);
    for(let i=0;i<3;i++){
      const arc=new THREE.EllipseCurve(0,0,1,1,-.78,.78).getPoints(30);
      const wave=new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc),this.material(colors.signal));
      wave.renderOrder=34;wave.position.set(51,27,-30);this.rings.push(wave);this.group.add(wave);
    }
  }
  private material(color:number){
    return new THREE.LineBasicMaterial({color,transparent:true,depthWrite:false,toneMapped:false});
  }
  private route(kind:Kind,points:Point[]){
    const curve=new THREE.CurvePath<THREE.Vector3>();
    const pts=points.map(([x,y])=>new THREE.Vector3(x,y,kind==='signal'?-30.3:-29.2));
    for(let i=1;i<pts.length;i++)curve.add(new THREE.LineCurve3(pts[i-1]!,pts[i]!));
    const track=new THREE.MeshBasicMaterial({color:colors[kind],toneMapped:false,transparent:true,depthWrite:false});
    const line=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.ceil(curve.getLength()*1.8),.34,5,false),track);
    line.renderOrder=30;this.group.add(line);
    const fill=track.clone(),length=curve.getLength();
    const dots=Array.from({length:Math.max(2,Math.round(length/19))},(_,i)=>{
      const dot=new THREE.Mesh(i%3?this.packet:this.tip,fill);
      dot.renderOrder=32;this.group.add(dot);return dot;
    });
    this.routes.push({kind,curve,track,dots,speed:(kind==='signal'?48:31)/length});
  }
  update(time:number,opacity:number,focus?:Spotlight){
    this.group.visible=opacity>.02;
    if(!this.group.visible)return;
    const data=focus==='board'||focus==='echo'||focus==='antenna'||focus==='lead';
    for(const {curve,dots,speed,track,kind} of this.routes){
      const selected=!focus||(kind==='signal')===data;
      track.opacity=opacity*(selected?.73:.23);
      dots.forEach((dot,i)=>{
        const u=(time*speed+i/dots.length)%1;
        dot.position.copy(curve.getPoint(u));
        (dot.material as THREE.MeshBasicMaterial).opacity=opacity*(selected?1:.42);
        if(i%3===0){const tangent=curve.getTangent(u);dot.rotation.z=Math.atan2(-tangent.x,tangent.y)}
      });
    }
    this.glow.visible=!!focus;
    if(focus){
      if(this.last!==focus){
        const [x,y,w,h]=marks[focus];this.glow.position.set(x,y,-31);
        this.glow.scale.set(w,h,1);
        this.glow.material.color.setHex(data?colors.signal:colors.power);
      }
      this.glow.material.opacity=opacity*(.74+.25*Math.sin(time*4));
    }
    this.last=focus;
    this.rings.forEach((ring,i)=>{
      const phase=(time*.79+i/3)%1;
      ring.scale.setScalar(7+phase*17);
      ring.material.opacity=opacity*Math.sin(phase*Math.PI)*(!focus||focus==='antenna'?1:.18);
    });
  }
}
/** Flask menghitung persentase, status dan waktu offline untuk kedua tampilan. */
type LinkState = 'LIVE' | 'DEMO' | 'OFFLINE';
interface Reading {
  id: 1 | 2;
  cm: number | null;
  pct: number | null;
  age: number | null;
  state: 'wait' | 'off' | 'ok' | 'warn' | 'full';
  points: [number, number, number][];
  eta?: string;
}
interface Snapshot {
  demo: boolean;
  bins: Reading[];
  cfg: { full: number; warn:number; empty1:number; empty2:number; full1:number; full2:number };
}
export interface BinState {
  id: 1 | 2;
  fill: number;
  distanceCm: number | null;
  link: LinkState;
  fillState: 'NORMAL' | 'TERISI' | 'PENUH';
  lastSeen: number;
  history: { t: number; v: number }[];
  eta: string;
}

function empty(id: 1 | 2): BinState {
  return { id, fill: 0, distanceCm: null, link: 'OFFLINE', fillState: 'NORMAL',
    lastSeen: 0, history: [], eta: '—' };
}

export class Store {
  readonly bins: [BinState, BinState] = [empty(1), empty(2)];
  simulation=false;
  cfg:Snapshot['cfg']={empty1:30,empty2:30,full1:5,full2:5,warn:40,full:80};
  readonly preview:[BinState,BinState]=[empty(1),empty(2)];
  get display(){return this.simulation ? this.preview : this.bins}
  simulate(i:number,pct:number){
    const b=this.preview[i]!,cfg=this.cfg;
    const f=i===0?cfg.full1:cfg.full2, e=i===0?cfg.empty1:cfg.empty2;
    b.fill=pct/100;
    b.distanceCm=e-(e-f)*b.fill;
    b.link='DEMO';
    b.fillState=pct>=cfg.full?'PENUH':pct>=cfg.warn?'TERISI':'NORMAL';
  }
  private lastUpdate = 0;
  constructor(){
    if (window.parent !== window) {
      window.addEventListener('message', (event) => {
        if(event.origin !== location.origin || event.source !== window.parent) return;
        if(event.data?.type === 'trash-snapshot') this.apply(event.data.payload);
      });
      parent.postMessage({type:'trash-ready'}, location.origin);
    } else {
      const poll = async () => {
        try {
          const res = await fetch('/data?minutes=10', {cache:'no-store',signal:AbortSignal.timeout(4000)});
          if(res.ok) this.apply(await res.json());
        } catch { /* tick mendeteksi server terputus */ }
        window.setTimeout(poll, 1500);
      };
      void poll();
    }
  }

  private apply(snap: Snapshot): void {
    this.lastUpdate = performance.now();
    this.cfg=snap.cfg;
    for (const src of snap.bins) {
      const dest = this.bins[src.id - 1]!;
      dest.distanceCm = src.cm;
      dest.fill = (src.pct ?? 0) / 100;
      dest.link = src.pct === null ? 'OFFLINE' : snap.demo ? 'DEMO' : 'LIVE';
      dest.fillState = src.state === 'full' ? 'PENUH' : src.state === 'warn' ? 'TERISI' : 'NORMAL';
      dest.lastSeen = this.lastUpdate - 1000 * (src.age ?? 0);
      dest.history = src.points.map(([t,v])=>({t:t*1000, v:v/100}));
      dest.eta = src.eta || '—';
    }
  }

  tick(now: number): void {
    if(this.lastUpdate && now - this.lastUpdate > 5000){
      for (const bin of this.bins) Object.assign(bin,empty(bin.id));
      this.lastUpdate = 0;
    }
  }
}

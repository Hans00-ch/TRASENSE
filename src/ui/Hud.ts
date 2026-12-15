import { BIN_LAYOUT } from '../config/bins';
import type { BinState, Store } from '../core/Store';
import type { PresetName } from '../scene/CameraRig';

export interface HudHandlers {
  onPreset: (name: PresetName) => void;
  onToggleXray: () => void;
  onToggleBeam: () => void;
  onToggleLid: () => void;
  onToggleCut: () => void;
  onReset: () => void;
  onFocus: (bin: 1 | 2) => void;
}

interface CardRefs {
  root: HTMLElement;
  pct: HTMLElement;
  badge: HTMLElement;
  badgeText: HTMLElement;
  bar: HTMLElement;
  dist: HTMLElement;
  lit: HTMLElement;
  spark: HTMLCanvasElement;
  eta: HTMLElement;
  seen: HTMLElement;
}

const ICON = {
  xray: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2.8 20 7v10l-8 4.2L4 17V7l8-4.2Z"/><path d="M4 7l8 4.2L20 7M12 11.2V21"/></svg>',
  beam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3v4"/><path d="M6.5 21 12 7l5.5 14"/><path d="M8.6 16h6.8"/></svg>',
  lid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 15h16"/><path d="M4 15V9l8-4 8 4v6"/><path d="M9 15V9.8"/><path d="M15 15V9.8"/></svg>',
  cut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3 20 7.2v9.6L12 21 4 16.8V7.2L12 3Z"/><path d="M12 3v9l8 4.8" stroke-dasharray="2.4 2"/><path d="M12 12 4 16.8" stroke-dasharray="2.4 2"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 11a8 8 0 1 0-2.6 5.9"/><path d="M20 4v7h-7"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/></svg>',
};

const PRESETS: Array<{ id: PresetName; key: string; label: string }> = [
  { id: 'hero', key: '1', label: 'Utama' },
  { id: 'duo', key: '2', label: 'Dua bin' },
  { id: 'top', key: '3', label: 'Atas' },
  { id: 'sensor', key: '4', label: 'Sensor' },
  { id: 'rear', key: '5', label: 'Belakang' },
];

export class Hud {
  private readonly cards: CardRefs[] = [];
  private readonly linkChip = document.getElementById('linkChip')!;
  private readonly linkText = document.getElementById('linkText')!;
  private readonly clock = document.getElementById('clock')!;
  private readonly toasts = document.getElementById('toasts')!;
  private lastDraw = 0;
  private lastLink = '';
  private readonly prevState: string[] = ['', ''];
  private readonly lastStatus: string[] = ['', ''];
  private readonly btnXray: HTMLButtonElement;
  private readonly btnBeam: HTMLButtonElement;
  private readonly btnLid: HTMLButtonElement;
  private readonly btnCut: HTMLButtonElement;

  constructor(
    private readonly store: Store,
    private readonly handlers: HudHandlers,
  ) {
    const host = document.getElementById('cards')!;
    BIN_LAYOUT.forEach((b) => {
      const card = this.buildCard(b.id, b.label);
      const r = (b.accent >> 16) & 255;
      const g = (b.accent >> 8) & 255;
      const bl = b.accent & 255;
      card.root.style.setProperty('--accent', `#${b.accent.toString(16).padStart(6, '0')}`);
      card.root.style.setProperty('--accent-soft', `rgba(${r},${g},${bl},0.14)`);
      host.appendChild(card.root);
      this.cards.push(card);
    });

    const dock = document.getElementById('dock')!;
    dock.innerHTML = `
      <button class="btn" data-act="cut">${ICON.cut}<span>Potong</span><kbd>C</kbd></button>
      <button class="btn" data-act="xray">${ICON.xray}<span>X-Ray</span><kbd>X</kbd></button>
      <button class="btn" data-act="beam">${ICON.beam}<span>Sinar</span><kbd>B</kbd></button>
      <button class="btn" data-act="lid">${ICON.lid}<span>Tutup</span><kbd>L</kbd></button>
      <span class="dock-sep"></span>
      <button class="btn" data-act="reset">${ICON.reset}<span>Atur ulang</span></button>
    `;

    this.btnXray = dock.querySelector('[data-act="xray"]') as HTMLButtonElement;
    this.btnBeam = dock.querySelector('[data-act="beam"]') as HTMLButtonElement;
    this.btnLid = dock.querySelector('[data-act="lid"]') as HTMLButtonElement;
    this.btnCut = dock.querySelector('[data-act="cut"]') as HTMLButtonElement;

    dock.querySelector('[data-act="cut"]')!.addEventListener('click', () => this.handlers.onToggleCut());
    dock.querySelector('[data-act="xray"]')!.addEventListener('click', () => this.handlers.onToggleXray());
    dock.querySelector('[data-act="beam"]')!.addEventListener('click', () => this.handlers.onToggleBeam());
    dock.querySelector('[data-act="lid"]')!.addEventListener('click', () => this.handlers.onToggleLid());
    dock.querySelector('[data-act="reset"]')!.addEventListener('click', () => this.handlers.onReset());

    dock.querySelectorAll<HTMLButtonElement>('button').forEach((el)=>{
      el.title = el.querySelector('span')?.textContent || '';
      el.setAttribute('aria-label',el.title);
    });
    const presets = document.getElementById('presets')!;
    presets.innerHTML =
      `<div class="presets-label">${ICON.cam}<span>Kamera</span></div>` +
      PRESETS.map(
        (p) => `<button class="pbtn" data-preset="${p.id}" title="${p.label}"><b>${p.key}</b><span>${p.label}</span></button>`,
      ).join('');

    presets.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((el) => {
      el.addEventListener('click', () => {
        this.handlers.onPreset(el.dataset['preset'] as PresetName);
        presets.querySelectorAll('.pbtn').forEach((b) => b.classList.remove('is-active'));
        el.classList.add('is-active');
      });
    });
  }

  private buildCard(id: 1 | 2, label: string): CardRefs {
    const el = document.createElement('article');
    el.className = 'card';
    el.dataset['bin'] = String(id);
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `${label} — fokuskan kamera ke tong ini`);
    el.innerHTML = `
      <div class="card-top">
        <span class="card-id"><i class="card-key"></i>${label}</span>
        <span class="badge" data-badge aria-live="polite"><i></i><span data-badge-text>—</span></span>
      </div>
      <div class="card-metric">
        <span class="pct" data-pct>0</span><span class="pct-sign">%</span>
      </div>
      <div class="bar"><span data-bar></span></div>
      <div class="card-sub">
        <span><b data-dist>—</b> cm</span>
        <i class="sep"></i>
        <span><b data-lit>—</b> L</span>
      </div>
      <div class="adjust" data-adjust>
        <label for="fill${id}">Isi sampah <span data-live></span></label>
        <input type="range" id="fill${id}" min="0" max="100" step="1" value="${id===1?65:35}" aria-label="Isi simulasi tempat sampah ${id} (%)">
      </div>
      <canvas class="spark" data-spark aria-hidden="true"></canvas>
      <div class="card-foot">
        <span data-eta>—</span>
        <span data-seen>—</span>
      </div>
    `;

    const q = <T extends Element>(sel: string): T => el.querySelector(sel) as T;

    const slider=q<HTMLInputElement>('input');
    for(const kind of ['keydown','click','pointerdown'])slider.addEventListener(kind,e=>e.stopPropagation());
    el.addEventListener('click', () => this.handlers.onFocus(id));
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      this.handlers.onFocus(id);
    });

    return {
      root: el,
      pct: q('[data-pct]'),
      badge: q('[data-badge]'),
      badgeText: q('[data-badge-text]'),
      bar: q('[data-bar]'),
      dist: q('[data-dist]'),
      lit: q('[data-lit]'),
      spark: q('[data-spark]'),
      eta: q('[data-eta]'),
      seen: q('[data-seen]'),
    };
  }

  setToggle(name: 'xray' | 'beam' | 'lid' | 'cut', on: boolean): void {
    const map = { xray: this.btnXray, beam: this.btnBeam, lid: this.btnLid, cut: this.btnCut };
    map[name].classList.toggle('is-on', on);
  }

  setActive(id: 1 | 2): void {
    this.cards.forEach((c, i) => c.root.classList.toggle('is-active', i === id - 1));
  }

  toast(message: string, kind: 'ok' | 'warn' | 'danger' = 'ok'): void {
    const el = document.createElement('div');
    el.className = `toast is-${kind}`;
    el.textContent = message;
    this.toasts.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-in'));
    window.setTimeout(() => {
      el.classList.remove('is-in');
      window.setTimeout(() => el.remove(), 320);
    }, 3200);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild?.remove();
  }

  update(now: number): void {
    const links = this.store.bins.map((b) => b.link);
    const anyLive = links.includes('LIVE');
    const anyOffline = links.includes('OFFLINE');
    const mode = this.store.simulation ? 'SIMULASI' : anyOffline && !anyLive ? 'OFFLINE' : anyLive ? 'LIVE' : 'DEMO';
    if (mode !== this.lastLink) {
      this.lastLink = mode;
      this.linkText.textContent = mode;
      this.linkChip.dataset['state'] = mode.toLowerCase();
    }

    const t = new Date(Date.now()+7*3600000).toISOString().slice(11,19)+' WIB';
    if (this.clock.textContent !== t) this.clock.textContent = t;

    const canDraw = now - this.lastDraw > 200;
    if (canDraw) this.lastDraw = now;

    for (let i = 0; i < 2; i++) {
      const bin = this.store.display[i];
      const c = this.cards[i];
      if (!bin || !c) continue;

      if(this.store.simulation && canDraw){
        const b=this.store.bins[i]!;
        c.root.querySelector('[data-live]')!.textContent=b.link==='OFFLINE'?'Sensor offline':(b.link==='LIVE'?'Sensor ':'Demo ')+Math.round(b.fill*100)+'%';
      }
      const pct = Math.round(bin.fill * 100);
      const measured = bin.distanceCm !== null;
      const distText = measured ? (bin.distanceCm as number).toFixed(1) : '—';

      const pctText = measured ? String(pct) : '—';
      if (c.pct.textContent !== pctText) c.pct.textContent = pctText;
      if (c.dist.textContent !== distText) c.dist.textContent = distText;
      const lit = measured ? '≈ '+(bin.fill * 8).toFixed(1) : '—';
      if (c.lit.textContent !== lit) c.lit.textContent = lit;
      c.bar.style.setProperty('--v', `${bin.fill * 100}%`);

      const offline = bin.link === 'OFFLINE';
      let stateKey: string;
      let text: string;
      if (offline) {
        stateKey = 'off';
        text = 'OFFLINE';
      } else {
        stateKey = bin.fillState.toLowerCase();
        text = bin.fillState === 'NORMAL' ? 'AMAN' : bin.fillState;
      }

      if (this.prevState[i] !== stateKey) {
        this.prevState[i] = stateKey;
        c.badge.className = `badge is-${stateKey}`;
        c.badgeText.textContent = text;
        if (!this.store.simulation && stateKey === 'penuh') this.toast(`${BIN_LAYOUT[i]?.label ?? ''} penuh — perlu dikosongkan`, 'danger');
      }

      const etaText = offline ? '—' : bin.eta.replace('Tidak ada kenaikan berarti','Stabil').replace('Mengumpulkan data','Menunggu tren');
      if (c.eta.textContent !== etaText) c.eta.textContent = etaText;

      const age = offline ? 0 : Math.max(0, (now - bin.lastSeen) / 1000);
      let seenText: string;
      if (offline) seenText = 'tidak ada data';
      else if (age < 2) seenText = 'baru saja';
      else seenText = `${Math.round(age)} dtk lalu`;
      if (c.seen.textContent !== seenText) c.seen.textContent = seenText;

      c.root.classList.toggle('is-offline', offline);
      c.root.classList.toggle('is-full', !offline && bin.fillState === 'PENUH');

      const statusColor = bin.fillState === 'PENUH' ? '#d9776a' : bin.fillState === 'TERISI' ? '#d9a35e' : '#b9c98d';
      if (this.lastStatus[i] !== statusColor) {
        this.lastStatus[i] = statusColor;
        c.root.style.setProperty('--status', statusColor);
      }

      if (canDraw && !this.store.simulation) this.drawSpark(c.spark, bin);
    }
  }

  private drawSpark(canvas: HTMLCanvasElement, bin: BinState): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 220;
    const h = canvas.clientHeight || 46;
    if (canvas.width !== Math.round(w * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const hist = bin.history;
    const n = hist.length;
    const color = bin.fillState === 'PENUH' ? '#d9776a' : bin.fillState === 'TERISI' ? '#d9a35e' : '#b9c98d';

    const pad = 5;
    const plotH = h - pad * 2;

    g.strokeStyle = 'rgba(255,255,255,0.055)';
    g.lineWidth = 1;
    for (let i = 1; i < 3; i++) {
      const y = pad + (plotH * i) / 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }

    if (!n) return;
    if (n < 2) {
      const y = h - pad - bin.fill * plotH;
      g.strokeStyle = color;
      g.globalAlpha = 0.5;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
      g.globalAlpha = 1;
      return;
    }

    const pts: Array<[number, number]> = hist.map((s, i) => [
      (i / (n - 1)) * w,
      h - pad - s.v * plotH,
    ]);

    const grad = g.createLinearGradient(0, pad, 0, h);
    grad.addColorStop(0, `${color}2e`);
    grad.addColorStop(1, `${color}00`);

    g.beginPath();
    g.moveTo(pts[0]![0], h);
    for (const [x, y] of pts) g.lineTo(x, y);
    g.lineTo(w, h);
    g.closePath();
    g.fillStyle = grad;
    g.fill();

    g.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.strokeStyle = color;
    g.lineWidth = 1.2;
    g.lineJoin = 'round';
    g.stroke();

    const last = pts[pts.length - 1]!;
    g.beginPath();
    g.arc(last[0] - 1, last[1], 2, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
    g.beginPath();
    g.arc(last[0] - 1, last[1], 4.4, 0, Math.PI * 2);
    g.fillStyle = `${color}26`;
    g.fill();
  }
}

"""Pemrosesan telemetri dua tempat sampah. Semua waktu disimpan dalam epoch detik."""
import json
import math
import sqlite3
import threading
import time
from collections import deque

TOPICS = ("trash/bin1/distance", "trash/bin2/distance")
DEFAULT = dict(empty1=30, full1=5, empty2=30, full2=5, warn=40, full=80)
TIMEOUT = 15
LABEL = dict(ok="Aman", warn="Terisi", full="Penuh", off="Offline", wait="Menunggu")


def validate(cfg):
    if not isinstance(cfg, dict) or cfg.keys() != DEFAULT.keys():
        raise ValueError("Lengkapi semua pengaturan.")
    if not all(type(x) in (float, int) and 0 <= x <= 400 for x in cfg.values()):
        raise ValueError("Gunakan angka antara 0 dan 400.")
    if not all(2 <= cfg[f'full{i}'] < cfg[f'empty{i}'] <= 400 for i in (1, 2)):
        raise ValueError("Jarak kosong harus lebih besar dari jarak penuh (2–400 cm).")
    if not 1 <= cfg['warn'] < cfg['full'] <= 100 or any(int(cfg[k]) != cfg[k] for k in ('warn','full')):
        raise ValueError("Gunakan ambang bulat 1–100%. Batas penuh harus lebih tinggi.")
    return cfg.copy()


def percent(cfg, i, cm):
    empty = cfg[f'empty{i}']
    pct = (empty - cm) * 100 / (empty - cfg[f'full{i}'])
    return max(0, min(100, math.floor(pct + 0.50000001)))


def level(cfg, pct, previous=None):
    # Turun setelah melewati pita histeresis tiga poin, tanpa mengunci status di 0.
    for name in ('full', 'warn'):
        pad = 3 if previous == name or (name == 'warn' and previous == 'full') else 0
        if pct >= max(1, cfg[name] - pad):
            return name
    return 'ok'


class Monitor:
    def __init__(self, filename, demo=False):
        self.demo = demo
        self.start = time.time()
        self.lock = threading.RLock()
        self.db = sqlite3.connect(filename, check_same_thread=False)
        self.db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS readings(t REAL, bin INTEGER, cm REAL);
            CREATE INDEX IF NOT EXISTS times ON readings(t);
            CREATE TABLE IF NOT EXISTS events(t REAL, kind TEXT, msg TEXT);
            CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY, value TEXT);
        """)
        record = self.db.execute('SELECT value FROM config WHERE id=1').fetchone()
        self.cfg = validate(json.loads(record[0])) if record else DEFAULT.copy()
        self.connected, self.connections = False, 0
        self.error = ''
        self.rejected = 0
        self.targets = [13.4, 18.5]
        self.manual = False
        self.bins = []
        for i in (1, 2):
            rows = self.db.execute('SELECT t,cm FROM readings WHERE t>=? AND bin=? ORDER BY t',
                                   (self.start-3600, i))
            self.bins.append(dict(id=i, rows=deque(rows), state='wait', last=None,
                                  cm=None, count=0, rssi=None))
        if demo:
            self.seed()
        else:
            self.event('info', 'Dashboard lokal dijalankan')

    def event(self, kind, msg, t=None):
        with self.lock, self.db:
            self.db.execute('INSERT INTO events VALUES (?,?,?)', (t or time.time(), kind, msg))
            self.db.execute('DELETE FROM events WHERE rowid <= (SELECT MAX(rowid) FROM events)-100')

    def connection(self, connected, error=''):
        with self.lock:
            if (self.connected, self.error) == (connected, error):
                return
            self.connected, self.error = connected, error
            self.connections += int(connected)
            self.event('ok' if connected else 'off', 'MQTT terhubung' if connected else error or 'MQTT terputus')

    def transition(self, b, state, now):
        old = b['state']
        if old == state:
            return
        b['state'] = state
        name = f"Tempat Sampah {b['id']}"
        if state == 'off':
            self.event(state, f"{name} tidak mengirim data selama 15 detik", now)
            return
        pct = percent(self.cfg, b['id'], b['cm'])
        msg = 'terhubung kembali' if old == 'off' else 'terhubung' if old == 'wait' else 'berubah status'
        self.event(state, f"{name} {msg} · {LABEL[state]} ({pct}%)", now)

    def ingest(self, topic, payload, t=None):
        try:
            if topic not in TOPICS or len(payload) > 1024:
                raise ValueError()
            data = json.loads(payload)
            cm = data['distance_cm']
            if type(cm) not in (int, float) or not 2 <= cm <= 400:
                raise ValueError()
            rssi = data.get('rssi')
        except (ValueError, KeyError, TypeError, RecursionError):
            with self.lock:
                self.rejected += 1
            return False
        now = t if t is not None else time.time()
        b = self.bins[TOPICS.index(topic)]
        with self.lock, self.db:
            b.update(cm=cm, last=now, count=b['count']+1,
                     rssi=rssi if type(rssi) is int and -120 <= rssi <= 0 else None)
            b['rows'].append((now, cm))
            self.db.execute('INSERT INTO readings VALUES (?,?,?)', (now,b['id'],cm))
            if b['count'] % 20 == 1:
                self.db.execute('DELETE FROM readings WHERE t<?', (now-3600,))
            self.transition(b, level(self.cfg, percent(self.cfg, b['id'], cm), b['state']), now)
        return True

    def tick(self, now):
        with self.lock:
            for b in self.bins:
                if now - (b['last'] or self.start) >= TIMEOUT:
                    self.transition(b, 'off', now)
                while b['rows'] and b['rows'][0][0] < now - 3600:
                    b['rows'].popleft()

    def configure(self, values):
        cfg = validate(values)
        with self.lock, self.db:
            self.db.execute('REPLACE INTO config VALUES (1, ?)', (json.dumps(cfg),))
            self.cfg = cfg
            self.event('info', 'Kalibrasi dan ambang diperbarui')
            for b in self.bins:
                if b['state'] not in ('wait','off'):
                    self.transition(b, level(cfg, percent(cfg,b['id'],b['cm'])), time.time())

    def clear(self):
        with self.lock, self.db:
            self.db.execute('DELETE FROM readings')
            self.db.execute('DELETE FROM events')
            for b in self.bins:
                b['rows'].clear()

    def snapshot(self, span):
        with self.lock:
            now = time.time()
            self.tick(now)
            result = []
            for b in self.bins:
                i = b['id']
                points = [[round(t,2), percent(self.cfg,i,cm), cm] for t,cm in b['rows'] if t>=now-span]
                live = b['state'] not in ('wait','off')
                result.append(dict(id=i, state=b['state'], label=LABEL[b['state']], count=b['count'],
                    pct=percent(self.cfg,i,b['cm']) if live else None, cm=b['cm'] if live else None,
                    age=int(now-b['last']) if b['last'] else None, rssi=b['rssi'] if live else None,
                    points=points))
            events = self.db.execute('SELECT t,kind,msg FROM events ORDER BY t DESC,rowid DESC LIMIT 100').fetchall()
            return dict(now=now, uptime=int(now-self.start), demo=self.demo, connected=self.connected,
                error=self.error, reconnects=max(0,self.connections-1), rejected=self.rejected,
                cfg=self.cfg, bins=result, events=events, span=span)

    def seed(self):
        # Pola buatan pada basis data dalam memori, tanpa sambungan MQTT.
        curves = [
          [12,15,14,20,27,26,31,36,32,39,43,40,46,48,46,54,56,54,59,57,60,64,62,67,69,66],
          [6,9,11,9,15,13,19,22,20,24,22,27,31,29,33,36,31,35,39,37,43,41,46,43,48,46]]
        for j in range(1200):
            for k, curve in enumerate(curves):
                x = (j % 200) / 8
                n, f = int(x), x % 1
                pct = curve[n] * (1-f) + curve[n+1]*f + math.sin(j*.82+k)*0.9
                self.ingest(TOPICS[k], json.dumps({'distance_cm':round(30-pct/4,1)}),
                            self.start-(1200-j)*3)
        self.sample()

    def sample(self):
        with self.lock:
            elapsed = time.time()-self.start
            if not self.manual and elapsed>30:
                for k, base in enumerate((13.4,18.5)):
                    self.targets[k] = round(base-1.2*math.sin((elapsed-30)/(27+k*5))
                                            -.5*math.sin((elapsed-30)/(8+k)),1)
            for k, cm in enumerate(self.targets):
                self.ingest(TOPICS[k], json.dumps(dict(distance_cm=cm, rssi=-56-k*7)))

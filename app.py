"""Smart Trash lokal. python app.py [--demo] [--open]"""
import argparse
import csv
import io
import json
import os
import ssl
import threading
import time
import webbrowser
from datetime import datetime, timezone, timedelta
from pathlib import Path

import paho.mqtt.client as mqtt
from flask import Flask, Response, jsonify, render_template, request, abort
from waitress import create_server

from monitor import Monitor, TOPICS

ROOT = Path(__file__).resolve().parent
WIB = timezone(timedelta(hours=7))


def start_mqtt(monitor, cfg):
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id='trash-flask-' + os.urandom(4).hex())
    if cfg.get('tls'):
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        context.load_default_certs()
        context.minimum_version = ssl.TLSVersion.TLSv1_2
        client.tls_set_context(context)
    if cfg.get('user'):
        client.username_pw_set(cfg['user'], cfg.get('password',''))

    def connected(c, userdata, flags, code, properties):
        if code.is_failure:
            monitor.connection(False, 'Koneksi ditolak. Periksa akun MQTT.')
        else:
            c.subscribe([(topic, 0) for topic in TOPICS])

    def subscribed(c, userdata, mid, codes, properties):
        ok = len(codes) == 2 and not any(code.is_failure for code in codes)
        monitor.connection(ok, '' if ok else 'Broker menolak langganan topik.')

    def disconnected(c, userdata, flags, code, properties):
        monitor.connection(False, 'MQTT terputus. Mencoba kembali.')

    def message(c, userdata, msg):
        if not msg.retain:
            monitor.ingest(msg.topic, msg.payload)

    client.on_connect = connected
    client.on_subscribe = subscribed
    client.on_disconnect = disconnected
    client.on_connect_fail = lambda *_: monitor.connection(False, 'Koneksi broker gagal. Periksa jaringan dan status EMQX.')
    client.on_message = message
    client.reconnect_delay_set(1, 15)
    client.connect_async(cfg['host'], int(cfg['port']), keepalive=20)
    client.loop_start()
    return client


def create_app(monitor, cfg):
    app = Flask(__name__)
    cloud = bool(cfg.get('tls'))
    app.config.update(MAX_CONTENT_LENGTH=4096, TRUSTED_HOSTS=['127.0.0.1', 'localhost'])

    @app.before_request
    def local_only():
        if request.method == 'POST' and (not request.is_json or request.headers.get('X-Smart-Trash') != '1'):
            abort(403)

    @app.after_request
    def protect(response):
        response.headers['X-Frame-Options'] = 'SAMEORIGIN' if request.path.startswith('/static/3d/') else 'DENY'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        if request.endpoint != 'static':
            response.headers['Cache-Control'] = 'no-store'
        return response

    @app.route('/')
    def index():
        return render_template('index.html', demo=monitor.demo, cloud=cloud)

    def read():
        minutes = request.args.get('minutes', 10, type=int)
        if minutes not in (5,10,30,60):
            abort(400)
        return monitor.snapshot(minutes*60)

    @app.route('/status')
    def status():
        with monitor.lock:
            return jsonify(smarttrash=True, cloud=cloud, demo=monitor.demo,
                connected=monitor.connected, uptime=int(time.time()-monitor.start),
                states=[b['state'] for b in monitor.bins],
                total=[b['count'] for b in monitor.bins])

    @app.route('/data')
    def data():
        return jsonify(**read(), cloud=cloud, broker=None if monitor.demo else f"{cfg['host']}:{cfg['port']}")

    @app.route('/history')
    def history():
        snap = read()
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(['Waktu WIB', 'Tempat sampah', 'Jarak (cm)', 'Isi (%)'])
        points = sorted((t,b['id'],cm,p) for b in snap['bins'] for t,p,cm in b['points'])
        for t,i,cm,p in points:
            writer.writerow([datetime.fromtimestamp(t,WIB).isoformat(timespec='seconds'),i,cm,p])
        name = 'simulasi' if monitor.demo else 'sensor'
        return Response(buf.getvalue(), mimetype='text/csv',
            headers={'Content-Disposition': f'attachment; filename=smart-trash-{name}.csv'})

    @app.post('/config')
    def configure():
        try:
            monitor.configure(request.get_json())
            return jsonify(ok=True)
        except ValueError as exc:
            return jsonify(error=str(exc)),400

    @app.post('/reset')
    def reset():
        if request.get_json() != {'confirm': True}:
            abort(400)
        monitor.clear()
        return jsonify(ok=True)

    if monitor.demo:
        @app.post('/simulate')
        def simulate():
            values = request.get_json()
            if not isinstance(values,list) or len(values)!=2 or not all(
                    type(cm) in (int,float) and 2<=cm<=400 for cm in values):
                return jsonify(error='Jarak harus antara 2 dan 400 cm.'),400
            with monitor.lock:
                monitor.manual = True
                monitor.targets = values
                monitor.sample()
            return jsonify(ok=True)
    return app


def run():
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--demo',action='store_true')
    modes.add_argument('--lokal',action='store_true')
    parser.add_argument('--open',action='store_true')
    parser.add_argument('--port',type=int)
    args = parser.parse_args()
    port = args.port or (5051 if args.demo else 5050)
    cfg = {'host':'127.0.0.1', 'port':1883}
    settings = ROOT/'mqtt.json'
    if not args.demo and not args.lokal:
        from akun import read_account
        cfg = read_account()
    elif args.lokal and settings.exists():
        cfg.update(json.loads(settings.read_text(encoding='utf-8-sig')))
    monitor = Monitor(':memory:' if args.demo else ROOT/('lokal.db' if args.lokal else 'smarttrash.db'), args.demo)
    client = None if args.demo else start_mqtt(monitor, cfg)
    stop = threading.Event()

    signal_file = ROOT/('.stop-demo' if args.demo else '.stop-sensor')
    server = create_server(create_app(monitor,cfg),host='127.0.0.1',port=port,threads=6)
    signal_file.unlink(missing_ok=True)

    def timer():
        next_sample = time.monotonic()+3
        while not stop.wait(.25):
            if signal_file.is_file():
                signal_file.unlink(missing_ok=True)
                stop.set()
                break
            if args.demo and time.monotonic() >= next_sample:
                monitor.sample()
                next_sample = time.monotonic()+3
            monitor.tick(time.time())

    worker = threading.Thread(target=timer,daemon=True)
    worker.start()
    url = f'http://127.0.0.1:{port}/'
    print('SIMULASI' if args.demo else 'SENSOR LOKAL' if args.lokal else 'EMQX CLOUD + TLS', url, '| Ctrl+C untuk berhenti', flush=True)
    if args.open:
        threading.Timer(1, webbrowser.open, args=(url,)).start()
    try:
        from waitress.wasyncore import loop
        while not stop.is_set():
            loop(timeout=.3, count=1, map=server._map)
    finally:
        stop.set()
        worker.join()
        server.task_dispatcher.shutdown()
        server.close()
        if client:
            client.disconnect()
            client.loop_stop()
        monitor.db.close()


if __name__ == '__main__':
    run()

"""Buat satu akun MQTT acak untuk instalasi EMQX lokal pada laptop ini."""
from pathlib import Path
import json
import secrets

root = Path(__file__).resolve().parent
settings = root/'mqtt.json'
csv = root/'initial.csv'
header = root/'firmware/SmartTrashC3/config.h'
if not header.exists():
    header.write_bytes(header.with_name('config.example.h').read_bytes())
if not settings.exists() and not csv.exists():
    password = secrets.token_hex(16)
    cfg = dict(host='127.0.0.1', port=1883, user='smarttrash',password=password)
    settings.write_text(json.dumps(cfg,indent=2),encoding='utf-8')
    csv.write_text(f'user_id,password,is_superuser\nsmarttrash,{password},false\n',encoding='utf-8')
    original = header.read_text(encoding='utf-8')
    if '"ISI_SANDI_MQTT"' in original:
        header.write_text(original.replace('"ISI_SANDI_MQTT"',f'"{password}"'),encoding='utf-8')
    else:
        print("config.h sudah diubah. Cocokkan akun MQTT dengan mqtt.json.")
    print("Akun MQTT lokal dibuat. Simpan file konfigurasi secara privat.")
elif not (settings.is_file() and csv.is_file()):
    raise SystemExit('Konfigurasi tidak lengkap. Periksa mqtt.json dan initial.csv atau gunakan EMQX yang sudah ada.')
else:
    print("Menggunakan konfigurasi yang sudah ada.")

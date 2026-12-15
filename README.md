# TRASENSE

Pemantauan dua tempat sampah berbasis ESP32, HC-SR04, MQTT dan Flask. Proyek Teknologi Rekayasa Internet, Politeknik Elektronika Negeri Surabaya.

![Tur kamera TRASENSE pada modul ESP32](./Simulasi-TRASENSE.jpg)

## Coba tanpa perangkat

Unduh [paket lengkap TRASENSE](./TRASENSE.zip) lalu ekstrak, atau gunakan folder proyek hasil kloning. Buka terminal di direktori yang memuat `mulai.py`. Gunakan Python 3.12.

```sh
python mulai.py --demo --open
```

Buka [dashboard demo](http://127.0.0.1:5051/) jika peramban belum terbuka. Pada Windows tersedia `Demo.bat`. Demo menggunakan data contoh di memori. Tekan Ctrl+C untuk menghentikannya. Dependensi Python untuk mode ini ada di `wheels/` dan hasil build Three.js sudah ada di `static/3d/`.

## Fitur

- **Dashboard** menampilkan jarak, tingkat isi, riwayat dan kondisi koneksi kedua tong. Aktifkan suara untuk notifikasi singkat saat terisi dan alarm yang bisa dihentikan saat penuh.
- **Model 3D** menampilkan tong TS001, sensor di bawah tutup, serta kotak elektronik dengan X-Ray. Beralih antara data realtime dan simulasi pengisian.
- **Simulasi** menyediakan tur kamera lima tahap untuk Alur Data dan Alur Daya. Klik **Putar alur**, atau pilih komponen untuk membuka penjelasan. Simulasi tidak menerbitkan pesan MQTT.
- **Pengaturan** menyimpan kalibrasi jarak dan ambang status setiap instalasi.

## Menghubungkan sensor

Kedua node memakai ID berbeda. Setiap pesan memuat jarak dalam sentimeter, misalnya `{"distance_cm":13.4}`.

| Node | Topik MQTT |
| --- | --- |
| 1 | `trash/bin1/distance` |
| 2 | `trash/bin2/distance` |

**EMQX Cloud** menggunakan TLS di port 8883. Isi variabel lingkungan `TRASENSE_MQTT_HOST`, `TRASENSE_MQTT_USER`, dan `TRASENSE_MQTT_PASSWORD` pada komputer yang menjalankan Flask. Gunakan nama host tanpa awalan protokol. Jalankan `python mulai.py --open` lalu buka [dashboard sensor](http://127.0.0.1:5050/).

**Broker lokal** dapat disiapkan melalui [panduan EMQX lokal](./Panduan-Broker-Lokal.md) dan `compose.yaml`. Jalankan `python mulai.py --lokal --open`. Gunakan satu mode sensor pada satu waktu. Kredensial, data SQLite, log, dan konfigurasi Wi-Fi pribadi tidak disertakan.

## Perangkat dan sumber

- Perangkat pada visualisasi memakai ESP32 DevKit V1 30 pin, sensor HC-SR04, dua sel 18650, sakelar dan LM2596S. Skema, data komponen dan perbandingan sinyal ECHO tersedia di `Rangkaian/DevKit-V1-30pin/`. Periksa penyesuaian level ECHO untuk masukan 3,3 V sebelum memasang sensor.
- `firmware/SmartTrashC3/` berisi contoh firmware generasi ESP32-C3 untuk broker lokal. Sesuaikan pilihan board, pin dan konfigurasi broker sebelum mengunggah. Dokumen Word dan skema versi sebelumnya disertakan sebagai referensi historis.
- `app.py` dan `monitor.py` menangani MQTT, Flask dan SQLite. `static/lab.js` serta `static/lab3d.js` mengatur simulasi. Kode model 3D di `src/` dikembangkan dari [XrunZ/SmartTrashBin](https://github.com/XrunZ/SmartTrashBin/tree/a437a155a34557111f60b12e9f3a6026d3cce90d).
- Untuk mengubah model, gunakan Node.js 22.12+ dan jalankan `npm ci` lalu `npm run build`. Jalankan website melalui Flask.
- Untuk pengujian pada lingkungan Python terpisah, jalankan `python -m pip install -r requirements.txt` kemudian `python -m unittest discover -s tests -v`.

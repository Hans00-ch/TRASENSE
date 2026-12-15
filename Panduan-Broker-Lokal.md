# Smart Trash · Flask dan Model 3D TS001

Aplikasi ini menggabungkan dashboard pemantauan dengan [XrunZ/SmartTrashBin](https://github.com/XrunZ/SmartTrashBin/tree/a437a155a34557111f60b12e9f3a6026d3cce90d) pada revisi `a437a15`. Dua ESP32-C3 mengirim data ke broker EMQX di jaringan lokal. Flask di laptop menggantikan fungsi ESP32 DevKit V4.

```text
ESP32-C3 nomor 1 ─┐
                  ├─ WiFi lokal → EMQX → Flask + SQLite → Dashboard dan Model 3D
ESP32-C3 nomor 2 ─┘
```

## Coba dulu tanpa perangkat

1. Ekstrak ZIP ke folder yang dapat ditulis. Gunakan Python 3.10 atau lebih baru. Versi yang diuji adalah Python 3.12 pada Windows.
2. Klik dua kali **Demo.bat**. Buka [dashboard simulasi](http://127.0.0.1:5051/) jika browser belum terbuka. Biarkan terminal berjalan.
3. Klik **Model 3D**. Pilih **Potong** untuk melihat isi dan **Sinar** untuk melihat jangkauan sensor. Klik salah satu kartu untuk memusatkan kamera. Tekan **X-Ray** untuk memeriksa kotak elektronik.
4. Pilih **Simulasi**, pilih alur dan klik **Putar alur** untuk mengikuti tur kamera.
5. Tekan Ctrl+C di terminal untuk menghentikan aplikasi. Semua data demo berada di memori dan hilang saat proses berhenti.

Jika menjalankan dari terminal, gunakan `python mulai.py --demo --open`. Paket `wheels/` menyediakan modul Python lokal dan `static/3d/` memuat hasil build Vite. Demo dapat berjalan tanpa internet, npm, Docker atau broker. Browser perlu WebGL 2 untuk model lengkap. Kartu ringkas juga dapat memakai Canvas 2D.

## Pakai dua sensor melalui EMQX lokal

### 1. Siapkan broker

**Jika belum punya broker**, jalankan Docker Desktop dengan kontainer Linux. Buka **Opsi-Lokal.bat** lalu pilih **2**. Saat pertama kali digunakan, Docker perlu mengunduh image `emqx/emqx:5.8.8`. Setelah image tersedia, sistem memakai jaringan lokal. Perintah setara dari folder proyek adalah

```powershell
python siapkan.py
docker compose up -d
python mulai.py --lokal --open
```

`siapkan.py` membuat kata sandi MQTT acak dan menyamakannya dalam `mqtt.json`, `initial.csv` serta `firmware/SmartTrashC3/config.h` yang masih memakai penanda awal. EMQX membaca CSV saat akun dibuat. Akun yang sudah ada dalam volume Docker tetap berlaku. Simpan ketiga file secara pribadi. Jika mengganti kata sandi setelah inisialisasi, perbarui akun di EMQX dan cocokkan juga nilainya di Flask dan firmware.

**Jika EMQX sudah terpasang**, gunakan akun MQTT yang punya akses ke dua topik sensor. Buat file `mqtt.json` di samping `app.py` sesuai contoh berikut. Pilih **3** di **Opsi-Lokal.bat**. Opsi ini menjalankan Flask saja. Untuk broker lokal tanpa autentikasi, kosongkan `user` dan `password` pada kedua sisi.

```json
{
  "host": "127.0.0.1",
  "port": 1883,
  "user": "smarttrash",
  "password": "ISI_SANDI_BROKER_LOKAL"
}
```

Gunakan satu broker pada satu port. Jika Mosquitto atau layanan lain sudah memakai port 1883, ganti pemetaan Compose menjadi `"1885:1883"`, lalu sesuaikan port pada `mqtt.json` dan `config.h` menjadi 1885. Jalankan ulang Compose dan aplikasi. Panel administrasi Docker tersedia di [EMQX pada laptop](http://127.0.0.1:18083/). Akun admin EMQX terpisah dari akun MQTT sensor.

### 2. Konfigurasi kedua ESP32-C3

1. Sambungkan laptop dan kedua board ke WiFi lokal yang memungkinkan komunikasi antarperangkat. Jalankan `ipconfig` pada Windows dan catat IPv4 adaptor WiFi laptop. Gunakan alamat yang stabil selama demonstrasi.
2. Buka `firmware/SmartTrashC3/SmartTrashC3.ino` di Arduino IDE. Pilih **ESP32C3 Dev Module**. Pasang **PubSubClient 2.8** dan **ArduinoJson 7.x**. Rangkaian sensor mengikuti proposal dan sketch asal, TRIG pada GPIO 4 dan ECHO pada GPIO 5.
3. Pada tab `config.h`, isi `WIFI_SSID`, `WIFI_PASSWORD` dan `MQTT_HOST` dengan nama WiFi, kata sandi, serta IPv4 laptop. Alamat 127.0.0.1 di sisi board akan menunjuk ke board sendiri. Jika file konfigurasi belum ada, salin `config.example.h` sebagai `config.h`.
4. Periksa `MQTT_PORT`, `MQTT_USER`, dan `MQTT_PASSWORD`. Jika memakai opsi 2, kata sandi terisi setelah penyiapan. Buka ulang sketch jika Arduino IDE masih menampilkan versi lama.
5. Atur `#define BIN_ID 1` lalu unggah ke board pertama. Ganti menjadi `#define BIN_ID 2` lalu unggah ke board kedua. Dua ID yang sama akan membuat koneksi saling terputus.
6. Buka Serial Monitor pada 115200 baud. Pastikan tiap node terhubung dan mengirim pengukuran tiap 3 detik. Bila monitor kosong, periksa opsi USB CDC On Boot.

### 3. Periksa data

Buka [dashboard sensor](http://127.0.0.1:5050/). Flask memakai Waitress di loopback laptop. Hanya port MQTT yang diperlukan oleh kedua sensor melalui WiFi. Gunakan jaringan privat tepercaya karena transport MQTT TCP ini tidak memakai TLS. Batasi akses port MQTT ke LAN yang dipakai. Aplikasi tidak mengubah pengaturan firewall.

| Node | Topik MQTT | Contoh pesan |
| --- | --- | --- |
| 1 | `trash/bin1/distance` | `{"distance_cm":13.4,"rssi":-56}` |
| 2 | `trash/bin2/distance` | `{"distance_cm":18.5,"rssi":-63}` |

`rssi` opsional. Pesan JSON lama dengan `distance_cm` saja tetap diterima. Sensor mengambil median hingga lima pengukuran valid dalam rentang 2–400 cm. Flask mengabaikan pesan retained saat berlangganan. Jika satu node berhenti mengirim selama 15 detik, statusnya menjadi Offline. Mode sensor tidak menampilkan data simulasi saat broker terputus.

Jika status MQTT offline, jalankan `docker compose ps` dan `docker compose logs --tail 50 emqx`. Periksa port dan akun. Jika MQTT terhubung tetapi kedua sensor offline, cek alamat IPv4, isolasi klien WiFi, topik, konfigurasi setiap board, serta keluaran Serial Monitor.

Untuk berhenti, tekan Ctrl+C di terminal Flask. Jika broker dibuat dengan paket ini, gunakan `docker compose stop` di folder proyek. Opsi 2 dapat digunakan kembali pada sesi selanjutnya.

## Operasi dan kalibrasi

- Buka **Pengaturan** untuk mengisi jarak kosong dan penuh setiap tempat sampah. Nilai awal 30 cm dan 5 cm mengikuti program V4. Ukur jarak aktual pada masing-masing unit. Model TS001 dari repositori memiliki rongga geometris sekitar 23,6 cm. Persentase pada kedua tampilan selalu mengikuti kalibrasi Flask.
- Rumusnya `100 × (jarak kosong − jarak terukur) / (jarak kosong − jarak penuh)`. Hasil dibatasi 0–100%. Status naik ketika mencapai ambang 40% dan 80%. Pita histeresis tiga poin mencegah perubahan cepat saat nilai turun di sekitar ambang.
- Tombol suara aktif untuk sesi halaman saat ini. Alarm berbunyi ketika sebuah bin masuk status penuh. Ikon matahari dan bulan mengatur tema dashboard. Studio 3D memakai pencahayaan gelap.
- **Riwayat** menampilkan 5, 10, 30 atau 60 menit. Ikon unduh mengekspor CSV sesuai rentang. Riwayat jarak mentah dihitung ulang setelah kalibrasi. Data sensor dan 100 log terakhir disimpan dalam SQLite lokal `smarttrash.db`. Statistik memakai rentang grafik. Tren dihitung dalam poin persentase per menit. Estimasi menggunakan tren sejak jeda data atau penurunan besar terakhir dan bisa berubah.
- **Hapus riwayat dan log** memerlukan konfirmasi. Kalibrasi dan jumlah pesan sesi tetap tersimpan selama aplikasi berjalan. Penghitung pesan dimulai kembali saat Flask dimulai ulang.
- Kartu dashboard memakai model ringkas dengan indikator tinggi berwarna. Ikon perbesar membuka pratinjau dan tombol **Buka model lengkap TS001**. Menu **Model 3D** langsung memuat dua model dari proyek GitHub. Volume liter merupakan perkiraan linier dari persentase dikali kapasitas nominal 8 L.

| Kontrol model lengkap | Fungsi |
| --- | --- |
| Geser, gulir | Putar dan perbesar kamera |
| Klik kartu bin | Fokus ke unit aktif |
| 1 sampai 5 | Utama, dua bin, atas, sensor aktif, belakang |
| C | Potongan untuk memperlihatkan isi |
| B | Visualisasi sinar ultrasonik |
| X | Buka tampilan komponen kotak elektronik |
| L | Gerakkan tutup virtual |
| R | Kembalikan sudut kamera |

Klik area 3D sebelum memakai tombol keyboard. Gerakan tutup dan pedal hanya visual. Perintah fisik tidak dikirim ke board.

## Struktur proyek dan pengembangan

- `app.py` menghubungkan Paho MQTT, Waitress dan rute Flask. `monitor.py` mengelola sensor dan SQLite.
- `templates/index.html` dan `static/` menyajikan dashboard. Browser mengambil `/data` setiap 1,5 detik. Model di dalam halaman menerima salinan data yang sama melalui pesan antarkonteks dengan pemeriksaan origin. Kata sandi MQTT tetap di server.
- `src/`, `public/`, `index.html`, dan konfigurasi Vite berasal dari SmartTrashBin. Store TypeScript menerima data hasil olahan Flask. Build ulang dari direktori utama dengan Node.js 20+ serta `npm ci` dan `npm run build`. Vite menulis hasil ke `static/3d/`. Muat ulang halaman Flask setelah build. Jalankan website melalui Flask agar semua menu tersedia.
- Untuk lingkungan Python terpisah, gunakan `python -m pip install -r requirements.txt` lalu `python app.py --demo`. Jalankan tes dengan `python -m unittest discover -s tests -v` setelah memasang dependensi.
- Panduan broker ada di [dokumentasi Docker EMQX](https://docs.emqx.com/en/emqx/latest/get-started/deploy/install-docker.html) dan [autentikasi basis data bawaan](https://docs.emqx.com/en/emqx/latest/access-control/authn/mnesia.html). Informasi dependensi lokal terdapat dalam `static/vendor/`, `wheels/`, dan `package-lock.json`.

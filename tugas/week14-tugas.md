# Tugas Praktikum 14 — Implementasi Integrasi Telegram pada Aplikasi Web

**Project:** AI Chatbot Trend's Laundry
**Mata Kuliah:** Pengembangan Aplikasi Web (PPAW)

| Keterangan | Isi |
| --- | --- |
| Repository | https://github.com/EternalSippingTea/PAW-Project-AI_Chatbot_Untuk_Trend-s_Laundry |
| Tanggal pengujian | 22 Desember 2026 |

## 1. Deskripsi

Aplikasi Trend's Laundry dihubungkan dengan bot Telegram untuk admin. Integrasi berjalan dua arah:

- **Aplikasi ke Telegram:** setiap pesanan baru yang tersimpan mengirim notifikasi ke admin.
- **Telegram ke aplikasi:** admin mengirim perintah, lalu bot membalas dengan data dari database.

| File | Tanggung jawab |
| --- | --- |
| `config/telegram.js` | Membaca token dan Chat ID dari environment |
| `services/telegram.service.js` | Satu-satunya kode yang memanggil Telegram Bot API |
| `services/orderNotification.service.js` | Mengirim notifikasi pesanan baru |
| `bot/polling.js` | Menerima pesan dengan long polling |
| `bot/commands.js` | Memeriksa hak akses dan menjalankan perintah |
| `utils/orderMessage.js` | Format rincian pesanan, dipakai notifikasi dan `/cek` |
| `utils/kodeInvoice.js` | Pemeriksaan kode invoice, dipakai route web dan `/cek` |

**Penerapan DRY:** bot tidak memiliki query sendiri. Perintah bot memakai `PesananService` dan `ProdukService` yang sama dengan aplikasi web.

## 2. Pembuatan Bot

1. Membuka `@BotFather` di Telegram dan mengirim `/newbot`.
2. Menentukan nama dan username bot, lalu menyimpan token ke `.env`.
3. Menjalankan aplikasi dan mengirim `/start` ke bot. Selama Chat ID belum terdaftar, bot membalas dengan Chat ID pengirim.
4. Menyimpan Chat ID tersebut ke `.env`, lalu menjalankan ulang aplikasi.

![Pembuatan bot di BotFather, token ditutup](../docs/screenshots/week14/botfather.png)

## 3. Konfigurasi

```dotenv
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
```

Nilai asli hanya ada di `.env`, yang sudah tercantum di `.gitignore`. Repository hanya memuat `.env.example` dengan nilai kosong. Token merupakan bagian dari URL Telegram, jadi URL tidak pernah ditulis ke log. Jika token kosong, bot nonaktif dan aplikasi web tetap berjalan.

## 4. Notifikasi Pesanan Baru

1. Pelanggan atau admin membuat pesanan melalui web.
2. Controller memvalidasi layanan dan menyimpan pesanan ke database.
3. Setelah penyimpanan berhasil, `notifyNewOrder()` mengirim pesan ke admin.

Respons ke pelanggan tidak menunggu Telegram. Jika pengiriman gagal, kesalahan dicatat di log dan pesanan tetap tersimpan. Alamat pelanggan tidak ikut dikirim karena sudah tersedia di panel admin.

![Pesanan dibuat melalui web](../docs/screenshots/week14/pesanan-web.png)
![Notifikasi diterima di Telegram](../docs/screenshots/week14/notifikasi2.png)
![Notifikasi diterima di Telegram](../docs/screenshots/week14/notifikasi1.png)

## 5. Bot Command

| Perintah | Hasil | Sumber data |
| --- | --- | --- |
| `/start` | Pesan awal dan daftar perintah | - |
| `/pesanan` | Pesanan yang belum diambil, maksimal 10 baris | Tabel `pesanan` |
| `/cek TLK-1234` | Rincian satu pesanan | Tabel `pesanan` |
| `/layanan` | Daftar layanan dan tarif | Tabel `produk` |

Semua perintah hanya melayani chat yang ID-nya sama dengan `TELEGRAM_CHAT_ID`. Chat lain ditolak sebelum data diambil dari database.

![Perintah bot dan balasannya](../docs/screenshots/week14/command.png)
![Chat selain admin ditolak](../docs/screenshots/week14/akses-ditolak.png)

## 6. Long Polling

1. Aplikasi memanggil `getUpdates` dengan `timeout` 25 detik. Telegram menahan request sampai ada pesan baru atau waktu habis.
2. Pesan yang diterima diteruskan ke handler sesuai perintahnya.
3. Request berikutnya membawa `offset`, yaitu `update_id` terakhir ditambah 1, agar pesan yang sama tidak diproses dua kali.

Satu proses aplikasi hanya dapat menjalankan satu polling. Jika proses lain memakai token yang sama, Telegram membalas `409 Conflict`; aplikasi mencatatnya dan mencoba lagi setelah 5 detik. Polling dipilih karena dapat berjalan di komputer lokal, sedangkan webhook memerlukan alamat publik dengan HTTPS.

## 7. Pengujian

### Pengujian manual dengan bot asli

| No | Skenario | Hasil yang diharapkan | Hasil |
| --- | --- | --- | --- |
| 1 | Membuat pesanan melalui web | Notifikasi diterima admin | Berhasil. Notifikasi TLK-3347 dan TLK-4595 diterima beserta catatan pelanggan. |
| 2 | Mengirim `/pesanan` | Data sama dengan panel admin | Berhasil. Bot menampilkan 6 pesanan aktif, sama dengan panel admin. |
| 3 | Mengirim `/cek` dengan kode invoice yang ada | Rincian pesanan tampil | Berhasil. `/cek TLK-3347` menampilkan rincian pesanan, termasuk catatan. |
| 4 | Mengirim `/cek TLK-0000` | "Pesanan TLK-0000 tidak ditemukan." | Berhasil. Bot membalas sesuai harapan. |
| 5 | Mengirim `/pesanan` dari akun lain | "Perintah ini hanya untuk admin." | Berhasil. Akun anggota kelompok ditolak dan data tidak ditampilkan. |
| 6 | Mengisi `TELEGRAM_CHAT_ID` yang salah, lalu membuat pesanan | Pesanan tersimpan dan kegagalan tercatat di terminal | Berhasil. TLK-4087 tersimpan (HTTP 201), terminal mencatat `HTTP 400 Bad Request: chat not found`. |

![Pesanan tetap berhasil saat notifikasi gagal](../docs/screenshots/week14/notifikasi-gagal.png)

### Pengujian otomatis

Seluruh 242 tes lulus, termasuk 18 tes baru untuk Telegram. Tes memakai tiruan Telegram, jadi tidak mengirim pesan sungguhan. Skenario yang diuji antara lain notifikasi hanya terkirim setelah pesanan tersimpan, pesanan tetap berhasil saat Telegram gagal atau lambat, token tidak masuk log, chat selain admin ditolak, dan hanya satu polling yang aktif.

![Hasil npm test](../docs/screenshots/week14/test.png)

## 8. Analisis

- **Kegagalan Telegram tidak memengaruhi proses bisnis.** Notifikasi dikirim setelah pesanan tersimpan dan kesalahannya ditangani terpisah.
- **Keterbatasan:** notifikasi yang gagal tidak dikirim ulang. Admin tetap dapat melihat pesanan tersebut di panel admin atau melalui `/pesanan`.
- **Hak akses mengikuti chat.** Jika `TELEGRAM_CHAT_ID` diisi ID grup, semua anggota grup dapat memakai perintah bot.
- **Kendala selama pengerjaan:**
  - Token bot sempat terlihat pada screenshot BotFather. Token tersebut dicabut dengan `/revoke` di BotFather dan diganti token baru, lalu screenshot ditutup ulang dengan kotak penuh.
  - Vitest sempat gagal dengan pesan "failed to find the runner" saat terminal dibuka dengan huruf drive kecil (`d:`). Masalah selesai setelah terminal dibuka di `D:`.

## 9. Kesimpulan

Bot Telegram terhubung langsung dengan proses pemesanan dan database aplikasi. Pemakaian service bersama membuat logika data tidak ditulis dua kali, dan aplikasi web tetap dapat menerima pesanan saat Telegram bermasalah.

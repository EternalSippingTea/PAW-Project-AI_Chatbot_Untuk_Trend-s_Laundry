# AI Chatbot Trend's Laundry

Aplikasi web laundry untuk menampilkan layanan dan tarif, membuat pesanan online, mengelola pesanan dan produk, serta menggunakan chatbot berbasis Google Gemini.

## Fitur Utama

- Beranda dengan informasi layanan, tarif, alur pemesanan, dan chatbot.
- Pendaftaran, login, dan logout member.
- Pemesanan online untuk member yang sudah login.
- Pengecekan status pesanan menggunakan kode invoice.
- CRUD layanan atau produk untuk admin.
- Pengelolaan status pesanan, daftar member, dan berat cucian oleh admin.
- Chatbot Gemini yang membatasi jawaban pada konteks layanan Trend's Laundry.
- Bot Telegram untuk admin: notifikasi pesanan baru serta perintah `/pesanan`, `/cek`, dan `/layanan`.
- Monitoring: pemeriksaan kesehatan aplikasi, metrik performa, dan log request dalam format JSON.

## Tampilan Website

### Beranda

![Screenshot halaman beranda](docs/screenshots/home.png)

### Halaman Pemesanan

![Screenshot halaman pemesanan](docs/screenshots/pemesanan.png)

### Panel Admin

![Screenshot panel admin](docs/screenshots/admin.png)

## Teknologi

- Node.js dan Express 5
- PostgreSQL dan Sequelize 6
- EJS untuk template halaman
- Express Session
- Google Gemini API
- Telegram Bot API (long polling)
- Tailwind CSS dan Font Awesome pada frontend
- Vitest dan Supertest untuk pengujian

## Struktur Project

```text
app.js          Bootstrap server Express
bot/            Seluruh kode bot Telegram: klien API, polling, perintah, dan notifikasi
config/         Konfigurasi aplikasi, database, Gemini, dan Telegram
controllers/    Handler HTTP untuk halaman, admin, member, produk, pesanan, dan chat
middlewares/    Autentikasi, validasi input, logging, dan penanganan error
migrations/     Migrasi database untuk member dan berat pesanan
models/         Model Sequelize untuk Produk, Pesanan, dan Member
public/         Asset CSS dan JavaScript browser
routes/         Route halaman, API, chatbot, dan pemeriksaan kesehatan
scripts/        Uji beban, evaluasi AI, dan server Gemini tiruan
services/       Operasi database, integrasi Gemini, dan metrik
utils/          Helper aplikasi
views/          Template EJS
tests/          Tes unit, integrasi, end-to-end, dan layanan eksternal
tugas/          Laporan praktikum mingguan
docs/           Tangkapan layar dan data hasil evaluasi
```

## Persyaratan

- Node.js 22.12 atau lebih baru (versi 23 dan 25 tidak didukung Vitest)
- PostgreSQL
- API key Google Gemini

## Konfigurasi dan Menjalankan Project

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Buat file `.env` dari contoh konfigurasi:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Isi konfigurasi database, Gemini, sesi, dan kredensial admin pada `.env`:

   ```dotenv
   PORT=3000
   NODE_ENV=development

   DB_HOST=localhost
   DB_PORT=5432
   DB_USER=postgres
   DB_PASSWORD=your_password_here
   DB_NAME=your_database_name

   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.1-flash-lite

   SESSION_SECRET=your_random_secret_at_least_32_bytes
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=your_strong_admin_password

   # Opsional, kosongkan untuk menonaktifkan bot Telegram
   TELEGRAM_BOT_TOKEN=your_bot_token
   TELEGRAM_CHAT_ID=your_chat_id
   ```

4. Pastikan database PostgreSQL pada `DB_NAME` sudah dibuat.
5. Jalankan aplikasi:

   ```powershell
   npm start
   ```

6. Buka `http://localhost:3000`.

Jangan commit file `.env`, token bot, API key, atau password database. Untuk development, `SESSION_SECRET` yang belum diisi dapat dibuat secara acak saat proses server dimulai, tetapi harus dikonfigurasi secara eksplisit saat `NODE_ENV=production`.

## Migrasi Database Lama

Saat aplikasi dimulai, Sequelize menjalankan `sync()` untuk membuat tabel baru tanpa opsi `alter` atau `force`. Kolom dan tabel pada database lama tidak berubah secara otomatis.

Jalankan migrasi berikut sebelum menggunakan fitur member dan berat pesanan:

```powershell
psql -h localhost -p 5432 -U postgres -d nama_database -f migrations/20261116_create_members.sql
psql -h localhost -p 5432 -U postgres -d nama_database -f migrations/20261116_add_pesanan_berat_kg.sql
```

Migrasi member membuat tabel `member` dan menambahkan relasi `pesanan.member_id`. Migrasi berat menambahkan kolom nullable `pesanan.berat_kg`.

## Route Halaman

- `/` - Beranda dan chatbot.
- `/pemesanan` - Login atau pendaftaran member serta form pemesanan.
- `/admin` - Panel admin; akses pengelolaan memerlukan login admin.

## Endpoint Utama

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| `POST` | `/api/chat` | Publik | Mengirim pesan ke chatbot |
| `GET` | `/api/produk` | Publik | Mendapatkan daftar layanan |
| `GET` | `/api/produk/:id` | Publik | Mendapatkan detail satu layanan |
| `POST` | `/api/member/register` | Publik | Membuat member dan sesi login |
| `POST` | `/api/member/login` | Publik | Login member |
| `GET` | `/api/member/session` | Member | Mengecek sesi member |
| `POST` | `/api/member/logout` | Member | Mengakhiri sesi member |
| `POST` | `/api/pesanan` | Member | Membuat pesanan |
| `GET` | `/api/pesanan/:kodeInvoice` | Publik | Mengecek status pesanan |
| `POST` | `/api/admin/login` | Publik | Login admin |
| `GET` | `/api/admin/session` | Admin | Mengecek sesi admin |
| `POST` | `/api/admin/logout` | Admin | Mengakhiri sesi admin |
| `GET` | `/api/admin/members` | Admin | Melihat daftar member |
| `POST` | `/api/admin/pesanan` | Admin | Membuat pesanan untuk pelanggan |
| `GET` | `/api/admin/pesanan/:kodeInvoice` | Admin | Melihat rincian lengkap satu pesanan |
| `POST` | `/api/produk` | Admin | Menambah layanan |
| `PUT` | `/api/produk/:id` | Admin | Memperbarui layanan |
| `DELETE` | `/api/produk/:id` | Admin | Menghapus layanan |
| `GET` | `/api/pesanan` | Admin | Mendapatkan daftar pesanan; `?q=` untuk pencarian |
| `PUT` | `/api/pesanan/:kodeInvoice` | Admin | Memperbarui status atau berat pesanan |
| `DELETE` | `/api/pesanan/:kodeInvoice` | Admin | Menghapus pesanan |

Nama dan nomor HP pesanan online diambil dari profil member di server. Berat cucian ditambahkan admin setelah penimbangan.

## Monitoring

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/health` | Publik | Proses aplikasi berjalan (sama dengan `/api/status`) |
| `GET` | `/ready` | Publik | Database dapat dihubungi; membalas 503 jika tidak |
| `GET` | `/api/metrics` | Admin | Total request, HTTP status, error 5xx, p50/p95/p99, dan memori |

Untuk melihat `/api/metrics`, login di `/admin` lalu buka alamat tersebut di browser yang sama. Metrik disimpan di memori sehingga kembali kosong saat aplikasi dijalankan ulang. Persentil dihitung dari 1000 request terakhir.

Setiap respons membawa header `X-Request-Id`. Nilainya sama dengan `request_id` pada log:

```json
{"timestamp":"2026-12-29T03:08:17.358Z","request_id":"req-cc1eb3c0-a6fe-45b1-aade-65ab6143433a","method":"GET","path":"/ready","status":200,"response_time_ms":2.95}
```

Query string, body, dan header request tidak dicatat karena dapat berisi password atau data pelanggan.

## Pengujian

| Perintah | Cakupan | Kebutuhan |
| --- | --- | --- |
| `npm test` | Tes unit dan integrasi dengan database, Gemini, dan Telegram tiruan | Tidak ada |
| `npm run test:e2e` | Alur pemesanan lengkap melalui HTTP pada server dan database sungguhan | PostgreSQL |
| `npm run test:load` | Uji beban pada server yang sedang berjalan | Aplikasi sudah dijalankan |
| `npm run test:external` | Membaca tabel `produk` dan mengirim satu permintaan ke Gemini | PostgreSQL dan API key Gemini |

`test:e2e` membuat database sementara `<DB_NAME>_e2e` lalu menghapusnya setelah selesai, jadi `DB_USER` harus memiliki izin `CREATE DATABASE`. Data pada `DB_NAME` tidak diubah.

Uji beban mengirim 200 request dengan concurrency 20 ke `/health` dan `/`. Nilainya dapat diatur:

```powershell
node scripts/load-test.js --requests 500 --concurrency 50 --path /health --path /api/produk
```

Jika Vitest gagal dengan pesan "failed to find the runner" di Windows, buka terminal dengan huruf drive kapital (`D:\`, bukan `d:\`).

## Repository

Project ini menggunakan repository:

[PAW-Project-AI_Chatbot_Untuk_Trend-s_Laundry](https://github.com/EternalSippingTea/PAW-Project-AI_Chatbot_Untuk_Trend-s_Laundry)

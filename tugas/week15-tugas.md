# Tugas Praktikum 15 — Pengujian Menyeluruh, Monitoring Performa, dan Refactoring Aplikasi

**Project:** AI Chatbot Trend's Laundry
**Mata Kuliah:** Pengembangan Aplikasi Web (PPAW)

## 1. Identitas Project dan Deskripsi Aplikasi

| Keterangan | Isi |
| --- | --- |
| Repository | https://github.com/EternalSippingTea/PAW-Project-AI_Chatbot_Untuk_Trend-s_Laundry |
| Tanggal pengujian | 29 Desember 2026 |
| Teknologi | Node.js, Express 5, PostgreSQL, Sequelize 6, EJS, Google Gemini API, Telegram Bot API, Vitest |

Aplikasi web untuk usaha laundry. Pelanggan melihat tarif, mendaftar sebagai member, membuat pesanan, mengecek status dengan kode invoice, dan bertanya ke chatbot. Admin mengelola layanan, pesanan, dan member melalui panel admin, serta menerima notifikasi pesanan di Telegram.

![Halaman beranda](../docs/screenshots/home.png)
![Halaman pemesanan](../docs/screenshots/pemesanan.png)
![Panel admin](../docs/screenshots/admin.png)

### Kondisi awal sebelum perubahan kode

| Pemeriksaan | Hasil |
| --- | --- |
| `npm test` | 242 tes lulus |
| `/`, `/pemesanan`, `/admin`, `/api/produk` | HTTP 200 |
| `/health`, `/ready`, `/api/metrics` | HTTP 404, belum tersedia |
| Request dengan JSON rusak | HTTP 400 berupa halaman HTML berisi stack trace dan lokasi file server |

## 2. Hasil Review Kode

Bagian yang direview: pembuatan pesanan, penanganan error, validasi layanan, logging, dan struktur file model.

| No | Bagian | Temuan | Tindak lanjut |
| --- | --- | --- | --- |
| 1 | `controllers/pesanan.controller.js` | Kode invoice acak 4 digit tidak diperiksa keunikannya. Jika bentrok dengan pesanan lama, pelanggan menerima error 500. | Refactoring 1 |
| 2 | `controllers/pesanan.controller.js` | Pencarian layanan ditulis dua kali, dan controller ikut membuat kode invoice. | Refactoring 1 |
| 3 | `app.js` | Tidak ada penanganan error global. JSON rusak menampilkan stack trace ke pengguna, dan isi request mentah masuk ke log. | Refactoring 2 |
| 4 | `controllers/produk.controller.js` | Validasi ditulis dua kali di controller, padahal middleware validasinya sudah ada tetapi tidak dipakai. Dua error database tidak dicatat di log. | Refactoring 2 |
| 5 | `middlewares/logger.js` | Query string ikut dicatat, sehingga nama atau nomor HP yang dicari admin masuk ke log. Request yang ditolak body parser tidak tercatat. | Refactoring 2 dan monitoring |
| 6 | `models/pesanan.Model.js` | Nama file di Git berbeda huruf kapital dengan `require('./pesanan.model')`. Di Windows berjalan, tetapi di Linux file tidak ditemukan. | Nama file di Git diperbaiki |
| 7 | `tests/unit/controllers/pesanan.controller.test.js` | Isinya salinan tes service, jadi controller pesanan belum memiliki tes unit. | Diganti dengan tes controller |
| 8 | `services/`, `utils/` | Kode Telegram tersebar di tiga folder, sehingga batas integrasinya tidak jelas. | Refactoring 3 |
| 9 | `services/pesanan.service.js` | Saat admin mengganti layanan, estimasi pesanan tidak ikut berubah. | Belum diubah karena menyangkut aturan bisnis |
| 10 | `bot/commands.js` | Perintah `/pesanan` mengambil semua pesanan lalu menyaringnya di JavaScript. | Belum diubah karena jumlah data masih kecil |

## 3. Refactoring

### Refactoring 1: Pembuatan pesanan

**Alasan:** kode invoice bisa bentrok, dan controller memiliki terlalu banyak tanggung jawab.

Sebelum, di `controllers/pesanan.controller.js`:

```js
const products = await produkService.getAll();
const product = products.find(item =>
    item.nama.toLocaleLowerCase('id-ID') === req.body.layanan.toLocaleLowerCase('id-ID')
);
// ...
const randomNum = Math.floor(1000 + Math.random() * 9000);
const payload = { ...req.body, kode_invoice: `TLK-${randomNum}`, /* ... */ };
const newPesanan = await pesananService.create(payload);
```

Sesudah, di `controllers/pesanan.controller.js`:

```js
const product = await produkService.findByName(req.body.layanan);
// ...
const newPesanan = await pesananService.createWithInvoice({ ...req.body, /* ... */ });
```

Sesudah, di `services/pesanan.service.js`:

```js
createWithInvoice: async (data) => {
    for (let attempt = 1; ; attempt += 1) {
        try {
            return await module.exports.create({ ...data, kode_invoice: generateKodeInvoice() });
        } catch (error) {
            const isDuplicate = error.name === 'SequelizeUniqueConstraintError';
            if (!isDuplicate || attempt === MAX_INVOICE_ATTEMPTS) throw error;
        }
    }
}
```

**Hasil:** jika kode sudah dipakai, penyimpanan diulang dengan kode baru, maksimal 5 kali. Error lain tetap langsung diteruskan. Format invoice dan respons API tidak berubah.

### Refactoring 2: Penanganan error dan validasi

**Alasan:** detail server terlihat oleh pengguna, data sensitif bisa masuk ke log, dan validasi layanan ditulis berulang.

| Bagian | Sebelum | Sesudah |
| --- | --- | --- |
| JSON rusak | Halaman HTML berisi stack trace | `{"success":false,"error":"Format JSON tidak valid."}` |
| Endpoint API tidak ada | Halaman HTML `Cannot GET ...` | `{"success":false,"error":"Endpoint tidak ditemukan."}` |
| Isi request saat JSON rusak | Tercatat di log | Tidak dicatat |
| Posisi logger | Setelah body parser | Paling awal, sehingga semua request tercatat |

Validasi layanan sebelum, ditulis di `postProduk` dan `putProduk`:

```js
const { isValid, errors, data } = validateProduk(req.body, false);
if (!isValid) {
    return res.status(400).json({ success: false, error: '...', fields: errors });
}
const newProduk = await produkService.create(data);
```

Sesudah, controller hanya menyimpan data dan validasi dipasang di `routes/api.js`:

```js
router.post('/produk', requireAdminAuth, validateCreateProduk, produkController.postProduk);
router.put('/produk/:id', requireAdminAuth, validateIdParam, validateUpdateProduk, produkController.putProduk);
```

**Hasil:** error yang tidak tertangani diproses di satu tempat, yaitu `middlewares/errorHandler.middleware.js`. Pesan validasi layanan tidak berubah.

### Refactoring 3: Pengelompokan kode Telegram

**Alasan:** kode Telegram tersebar di `services/`, `utils/`, dan `bot/`. Sekarang seluruhnya berada di `bot/`, dan konfigurasinya di `config/telegram.js`.

| Sebelum | Sesudah |
| --- | --- |
| `services/telegram.service.js` | `bot/api.js` |
| `services/orderNotification.service.js` | `bot/notification.js` |
| `utils/orderMessage.js` | `bot/orderMessage.js` |

**Hasil:** bagian lain hanya memanggil bot di dua tempat, yaitu `app.js` untuk menyalakan dan mematikan bot, serta `controllers/pesanan.controller.js` untuk mengirim notifikasi pesanan. Perilaku bot tidak berubah.

## 4. Hasil Pengujian Ulang Setelah Refactoring

| Pengujian | Hasil |
| --- | --- |
| `npm test` setelah refactoring 1 | 243 tes lulus |
| `npm test` setelah refactoring 2 dan monitoring | 255 tes lulus |
| `npm test` setelah refactoring 3 | 255 tes lulus |
| `npm run test:e2e` | 8 skenario lulus |

Fitur yang diuji ulang adalah pembuatan pesanan, pengelolaan layanan, penanganan error, dan monitoring. Aplikasi berjalan tanpa error baru.

## 5. End-to-End Testing

**Link video:** [Video End-to-End Testing Kelompok 4](https://drive.google.com/file/d/19lU-1RVfsFmKQSGt1_zhIbG3XewWx4gG/view?usp=sharing)

`npm run test:e2e` menjalankan `node app.js` sebagai proses terpisah dengan database PostgreSQL sementara, lalu mengujinya melalui HTTP. Gemini diganti server tiruan dan Telegram dinonaktifkan, supaya kuota API tidak terpakai dan admin tidak menerima pesan uji.

| No | Skenario berhasil | Skenario gagal atau ditolak |
| --- | --- | --- |
| 1 | Halaman, `/health`, dan `/ready` dapat diakses | - |
| 2 | Admin login dan menambah layanan | Password salah (401), harga 0 (400) |
| 3 | Pengunjung mendaftar sebagai member, password tersimpan sebagai hash | Memesan tanpa login (401), nomor HP salah (400), nomor HP sudah terdaftar (409) |
| 4 | Member membuat pesanan, data tersimpan di database | Layanan tidak tersedia (400), database tidak berubah |
| 5 | Admin mengubah status dan berat, pelanggan melihat status terbaru | Status tidak dikenal (400) |
| 6 | Chatbot membalas pertanyaan | Pesan kosong (400) |
| 7 | Admin menghapus pesanan | Invoice yang sudah dihapus (404) |
| 8 | Tidak ada error 5xx, log tidak memuat password dan nomor HP | - |

## 6. Monitoring dan Load Testing

### Monitoring

| Endpoint | Fungsi |
| --- | --- |
| `GET /health` | Memeriksa proses aplikasi |
| `GET /ready` | Memeriksa koneksi database, membalas 503 jika gagal |
| `GET /api/metrics` | Total request, HTTP status, error 5xx, p50, p95, p99, dan memori. Hanya untuk admin. |

Contoh log request:

```json
{"timestamp":"2026-12-29T03:08:17.358Z","request_id":"req-cc1eb3c0-a6fe-45b1-aade-65ab6143433a","method":"GET","path":"/ready","status":200,"response_time_ms":2.95}
```

`request_id` sama dengan header `X-Request-Id` pada respons. Query string, body, dan header tidak dicatat.

### Konfigurasi load testing

| Keterangan | Isi |
| --- | --- |
| Script | `scripts/load-test.js` |
| Target | `http://localhost:3000` |
| Jumlah request | 200 per endpoint |
| Concurrency | 20 |
| Batas waktu | 10 detik per request |
| Perangkat | Intel Core i7-1255U, RAM 16 GB, Node.js 24.22.1, `NODE_ENV=development` |

```powershell
node scripts/load-test.js --path /health --path / --path /api/produk
```

### Hasil

| Endpoint | p50 | p95 | p99 | RPS | HTTP Status |
| --- | --- | --- | --- | --- | --- |
| `/health` | 54,1 ms | 160,0 ms | 176,4 ms | 247,7 | 200: 200 |
| `/` | 139,8 ms | 180,7 ms | 187,1 ms | 138,2 | 200: 200 |
| `/api/produk` | 63,7 ms | 150,0 ms | 178,6 ms | 265,3 | 200: 200 |

`/` paling lambat karena template EJS dibaca dan dikompilasi ulang pada setiap request di mode development. Dengan `NODE_ENV=production`, template disimpan di cache dan p50 halaman tersebut turun dari 119,2 ms menjadi 26,9 ms (putaran kedua pada pengujian terpisah). Script dan server berjalan di komputer yang sama, jadi angka ini tidak mewakili performa di server sebenarnya.

## 7. Analisis Log, Error, dan Kendala

**Status:** load testing berjalan tanpa error.

| Status | Jumlah | Keterangan |
| --- | --- | --- |
| 200 OK | 600 | Semua request berhasil |
| 4xx | 0 | Tidak ada client error |
| 5xx | 0 | Tidak ada server error |
| Timeout | 0 | Tidak ada request yang melewati 10 detik |
| Gagal terhubung | 0 | Semua request sampai ke server |

Log aplikasi mencatat jumlah yang sama untuk ketiga endpoint, dan `/api/metrics` menunjukkan `error_5xx: 0` dengan memori 100,5 MB (RSS). Tidak ada error yang muncul berulang.

**Kendala:**

- Git Bash mengubah `--path /health` menjadi `D:/Git/health`, sehingga percobaan pertama gagal terhubung seluruhnya. Hasil tersebut tidak dipakai. Script sekarang menolak path yang tidak diawali `/`, dan pengujian diulang dari PowerShell.
- Vitest gagal dengan pesan "failed to find the runner" saat terminal dibuka dengan huruf drive kecil (`d:`). Pengujian dijalankan dari `D:`.

## 8. Implementasi JSDoc

JSDoc ditambahkan pada fungsi pembuatan pesanan, kode invoice, pencarian layanan, logger, penanganan error, metrik, persentil, dan script load testing. Contoh dari `services/pesanan.service.js`:

```js
/**
 * Menyimpan pesanan baru dengan kode invoice yang dibuat otomatis.
 * Kode invoice hanya 4 digit, jadi kode acak dapat bentrok dengan pesanan
 * lama. Jika database menolaknya, penyimpanan diulang dengan kode baru.
 * @param {Object} data - Data pesanan tanpa `kode_invoice`.
 * @returns {Promise<Object>} Pesanan yang tersimpan.
 * @throws {Error} Jika database gagal, atau semua percobaan menghasilkan kode yang sudah dipakai.
 */
```

## 9. Ringkasan Perubahan README.md

| Bagian | Perubahan |
| --- | --- |
| Fitur dan struktur project | Menambahkan monitoring serta folder `scripts/` dan `tugas/` |
| Teknologi | Memperbaiki alat pengujian menjadi Vitest dan Supertest |
| Persyaratan | Memperbaiki versi minimum menjadi Node.js 22.12 |
| Endpoint | Menambahkan endpoint admin dan detail layanan yang belum tercantum |
| Monitoring | Bagian baru: endpoint, format log, dan data yang tidak dicatat |
| Pengujian | Memperbaiki penjelasan `test:integration` yang keliru, serta menambahkan `test:e2e`, `test:load`, dan `test:external` |

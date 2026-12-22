# Tugas Praktikum 11 — Implementasi Unit Testing dan Integration Testing

**Project:** AI Chatbot Trend's Laundry
**Mata Kuliah:** Pengembangan Aplikasi Web (PPAW)

## 1. Deskripsi

Pada pertemuan ini, project Trend's Laundry dari minggu-minggu sebelumnya dilengkapi dengan pengujian otomatis menggunakan **Vitest**. Pengujian dibagi menjadi dua jenis:

- **Unit testing**, untuk menguji fungsi atau komponen secara terpisah (controller, service, middleware, model, dan utility). Semua ketergantungan seperti database dan API Gemini diganti dengan *mock*.
- **Integration testing**, untuk menguji alur antarkomponen melalui endpoint API: `route → middleware → controller → service → response`. Pengujian memakai **supertest** terhadap aplikasi Express yang sebenarnya (`app.js`), sedangkan service database di-*mock* agar data asli tidak berubah.

Selain itu, disediakan **tes eksternal** opsional yang terhubung ke PostgreSQL dan Gemini API yang sesungguhnya. Tes ini dipisahkan agar pengujian harian tidak bergantung pada koneksi database maupun kuota API.

## 2. Tools yang Digunakan

| Tools | Fungsi |
| --- | --- |
| `vitest` | Test runner dan library assertion (`describe`, `it`, `expect`, `vi`) |
| `supertest` | Mengirim HTTP request ke aplikasi Express pada integration testing |
| `@vitest/coverage-v8` | Mengukur code coverage |

Instalasi:

```bash
npm install --save-dev vitest supertest @vitest/coverage-v8
```

## 3. Struktur Folder Pengujian

```text
tests/
├── unit/
│   ├── controllers/   admin, member-admin, member, pesanan, produk, chat
│   ├── services/      produk, pesanan, member, memberCredential, gemini
│   ├── middlewares/   auth, logger, validateChatInput, validateMemberInput,
│   │                  validatePesananInput, validateProdukInput
│   ├── models/        definisi model Sequelize
│   └── utils/         phoneNumber, session, toPlainObject
├── integration/       admin, member, pesanan, produk, chat, views, health
├── external/          postgres, gemini (koneksi sungguhan, opsional)
├── fixtures/          data contoh: members, produk, pesanan
└── setup/             test-setup.js, mock-response.js
vitest.config.js
vitest.external.config.js
```

| Folder / File | Fungsi |
| --- | --- |
| `tests/unit/controllers/` | Menguji fungsi controller dengan objek `req`/`res` tiruan |
| `tests/unit/services/` | Menguji logika service dengan model Sequelize yang di-*mock* |
| `tests/unit/middlewares/` | Menguji validasi input, autentikasi sesi, dan logger |
| `tests/unit/models/` | Memastikan model sesuai dengan tabel PostgreSQL |
| `tests/unit/utils/` | Menguji fungsi helper |
| `tests/integration/` | Menguji endpoint API dari request sampai response |
| `tests/external/` | Menguji koneksi nyata ke PostgreSQL dan Gemini API |
| `tests/fixtures/` | Menyimpan data contoh yang dipakai bersama oleh banyak test |
| `tests/setup/` | Konfigurasi awal pengujian dan helper `req`/`res`/session tiruan |
| `vitest.config.js` | Konfigurasi Vitest, termasuk pengaturan coverage |

## 4. Cakupan Pengujian

### 4.1 Unit Testing

Contoh hal yang diuji:

- **Validasi input**: nama layanan tidak boleh mengandung angka, nomor HP harus format Indonesia, password minimal 12 karakter, status pesanan harus sesuai daftar.
- **Autentikasi**: endpoint admin dan member menolak request tanpa sesi.
- **Controller**: response sukses, data tidak valid (400), data tidak ditemukan (404), dan error database (500).
- **Keamanan data**: `password_hash` tidak pernah dikirim ke klien, cek status pesanan tidak menampilkan nomor HP dan alamat, serta API key Gemini tidak muncul di URL maupun body request.
- **Service**: urutan data, normalisasi kode invoice, dan hash password dengan scrypt.

### 4.2 Integration Testing

| File | Skenario |
| --- | --- |
| `admin.test.js` | Login admin → akses endpoint terproteksi → logout → sesi berakhir |
| `member.test.js` | Registrasi → sesi member → membuat pesanan yang terikat ke akun → login ulang |
| `pesanan.test.js` | Cek status publik, CRUD pesanan oleh admin, validasi status dan berat |
| `produk.test.js` | Daftar layanan publik, CRUD layanan oleh admin |
| `chat.test.js` | `POST /api/chat` → validasi → controller → service Gemini (di-*mock*) |
| `views.test.js` | Halaman beranda, pemesanan, dan admin tampil dengan aset yang benar |
| `health.test.js` | `GET /api/status` mengembalikan status server |

### 4.3 Ringkasan Hasil

| Jenis Pengujian | File Test | Jumlah Test | Hasil |
| --- | --- | --- | --- |
| Unit testing | 21 | 109 | Lulus semua |
| Integration testing | 7 | 26 | Lulus semua |
| **Total** | **28** | **135** | **Lulus semua** |

## 5. Cara Menjalankan Pengujian

| Perintah | Keterangan |
| --- | --- |
| `npm test` | Menjalankan seluruh unit dan integration test |
| `npm run test:unit` | Menjalankan unit test saja |
| `npm run test:integration` | Menjalankan integration test saja |
| `npm run test:coverage` | Menjalankan seluruh test sekaligus mengukur coverage |
| `npm run test:watch` | Menjalankan test ulang otomatis saat file berubah |
| `npm run test:external` | Menguji koneksi nyata ke PostgreSQL dan Gemini (membutuhkan `.env`) |

## 6. Dokumentasi Hasil Pengujian

### Screenshot 1 — Unit Testing

Hasil eksekusi unit testing menggunakan perintah `npm run test:unit`.

![Hasil unit testing](../docs/screenshots/unit-test.png)

### Screenshot 2 — Integration Testing

Hasil eksekusi integration testing menggunakan perintah `npm run test:integration`, yang menguji interaksi antarbagian aplikasi melalui endpoint API.

![Hasil integration testing](../docs/screenshots/integration-test.png)

### Screenshot 3 — Code Coverage

Laporan coverage menggunakan perintah `npm run test:coverage`, yang menampilkan persentase Statements, Branches, Functions, dan Lines.

Bagian pertama: ringkasan seluruh file (**All files**) beserta coverage folder `config`, `controllers`, `middlewares`, dan `models`.

![Hasil code coverage bagian 1](../docs/screenshots/coverage.png)

Bagian kedua: lanjutan laporan untuk folder `routes`, `services`, dan `utils`.

![Hasil code coverage bagian 2](../docs/screenshots/coverage2.png)

## 7. Hasil Code Coverage

| Metrik | Persentase | Keterangan |
| --- | --- | --- |
| Statements | 93,23% | Persentase pernyataan kode yang dijalankan oleh test |
| Branches | 86,63% | Persentase percabangan kondisi (`if`/`else`, `try`/`catch`) yang diuji |
| Functions | 98,86% | Persentase fungsi yang dipanggil oleh test |
| Lines | 93,44% | Persentase baris kode yang dijalankan oleh test |

Bagian yang belum tercakup sebagian besar adalah percabangan error yang jarang terjadi, misalnya kegagalan koneksi ke Gemini atau nilai default konfigurasi pada `config/`.

## 8. Pembagian Tugas

| Anggota | Tanggung Jawab | File Test |
| --- | --- | --- |
| Rayhan Fatih Ramadhani (Ketua) | Setup dan integrasi aplikasi | Konfigurasi Vitest, `tests/setup/`, `tests/fixtures/`, `unit/models/`, `unit/utils/`, `integration/views`, `integration/health`, `external/postgres` |
| Farhan Rasyid Mustaqim | Panel admin | `unit/controllers/admin.controller`, `unit/controllers/member-admin.controller`, `integration/admin` |
| Muhammad Daffa Azakki | Middleware dan validasi input | `unit/middlewares/` (auth, logger, validateMemberInput, validatePesananInput, validateProdukInput) |
| Jundi Al-Faruq Reksowardoyo | Akun member | `unit/controllers/member.controller`, `unit/services/member.service`, `unit/services/memberCredential.service`, `integration/member` |
| Fathur Rahman | Pesanan dan form pemesanan | `unit/controllers/pesanan.controller`, `unit/services/pesanan.service`, `integration/pesanan` |
| Muhammad Harits Adha | Chatbot dan integrasi Gemini | `unit/controllers/chat.controller`, `unit/services/gemini.service`, `unit/middlewares/validateChatInput`, `integration/chat`, `external/gemini` |
| Rangga Alfarizzy | Produk dan halaman publik | `unit/controllers/produk.controller`, `unit/services/produk.service`, `integration/produk` |

## 9. Kesimpulan

Dengan unit testing dan integration testing, setiap bagian aplikasi Trend's Laundry dapat diverifikasi secara otomatis, mulai dari validasi input, autentikasi, dan logika bisnis hingga alur endpoint API secara utuh. Penggunaan *mock* membuat pengujian berjalan cepat dan tidak mengubah data di database, sedangkan tes eksternal tetap tersedia untuk memastikan koneksi nyata ke PostgreSQL dan Gemini. Hasil coverage di atas 85% pada semua metrik menunjukkan sebagian besar kode aplikasi sudah teruji.


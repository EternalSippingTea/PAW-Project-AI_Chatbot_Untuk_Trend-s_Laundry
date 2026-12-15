# Tugas Praktikum 12 — Implementasi dan Pengujian Keamanan Aplikasi

**Project:** AI Chatbot Trend's Laundry
**Mata Kuliah:** Pengembangan Aplikasi Web (PPAW)

## 1. Deskripsi

Pada pertemuan ini, project Trend's Laundry dari minggu-minggu sebelumnya diuji keamanannya terhadap empat kelompok serangan yang umum pada aplikasi web: input tidak valid, input tidak bersih, **SQL Injection**, dan **Cross-Site Scripting (XSS)**. Setiap pengujian dilakukan pada fitur yang sudah ada di aplikasi (registrasi member, pemesanan, kelola layanan admin, cek invoice, dan chatbot AI). Bila ditemukan celah, celah itu diperbaiki lalu diuji ulang.

Pengujian dilakukan dengan dua cara:

1. **Manual**, lewat browser dan request HTTP langsung ke endpoint API (tanpa melewati form HTML).
2. **Otomatis**, lewat test Vitest + supertest di folder `tests/integration/security/`, sehingga setiap skenario bisa diulang kapan saja dengan `npm run test:security`.

## 2. Ringkasan Temuan dan Perbaikan

| No | Area | Kondisi Awal | Status | Perbaikan |
| --- | --- | --- | --- | --- |
| 1 | Parameter URL `:id` produk | `/api/produk/abc` diteruskan ke PostgreSQL → error 500 | **Rentan (ringan)** | Middleware `validateIdParam` → 400 |
| 2 | Parameter URL `:kodeInvoice` | Format tidak dicek, langsung dicari ke database | Kurang ketat | Middleware `validateKodeInvoiceParam` → 400, sekaligus normalisasi `tlk 1234` → `TLK-1234` |
| 3 | Tipe data `harga` | `true` dibaca sebagai 1 dan `[15000]` dibaca sebagai 15000, sehingga array ikut diterima | **Rentan (ringan)** | Hanya `number`/`string` yang diterima |
| 4 | Login admin | Panjang username/password tidak dibatasi | Kurang ketat | Batas 100/200 karakter |
| 5 | Sanitasi teks | Hanya `trim()` | Kurang ketat | `utils/sanitize.js`: rapikan spasi, buang karakter kontrol, buang tag HTML pada kolom teks bebas |
| 6 | SQL Injection | Belum ada fitur pencarian untuk diuji; query lain sudah memakai ORM | Aman | Fitur pencarian pesanan di panel admin `GET /api/pesanan?q=` dibuat dengan operator Sequelize + escape wildcard |
| 7 | XSS (output frontend) | Data sudah dirender dengan `escapeHtml()` / `textContent` | Aman | Dipertahankan |
| 8 | XSS (lapisan tambahan) | Tidak ada Content Security Policy; ada atribut `onclick` inline di footer | Kurang ketat | Middleware `securityHeaders` (CSP, nosniff, X-Frame-Options); `onclick` dipindah ke `home.js` |

## 3. Validasi Input Server-Side

Backend sudah memiliki validator di `middlewares/validate*.middleware.js`. Semua pengujian di bawah dikirim **langsung ke API** (supertest/curl), sehingga atribut `required`, `min`, dan `maxlength` di HTML tidak berpengaruh sama sekali.

### Skenario dan Hasil

| Skenario | Request | Respons | Hasil |
| --- | --- | --- | --- |
| Angka sangat besar | `POST /api/produk` dengan `harga: 999999999999` | `400` — `"Harga layanan maksimal Rp 100.000.000."` | Ditolak |
| Angka sangat besar | `PUT /api/pesanan/TLK-1001` dengan `berat_kg: 99999999` | `400` — `"Berat harus lebih dari 0 dan maksimal 2 angka desimal."` | Ditolak |
| Angka sangat besar | `GET /api/produk/99999999999` | `400` — `"ID harus berupa bilangan bulat positif."` | Ditolak (sebelumnya 500) |
| Satu field kosong | `POST /api/produk` dengan `satuan: ""` | `400` — `fields: { satuan: "Satuan layanan wajib diisi (contoh: kg)." }` | Ditolak, field yang salah disebutkan |
| Field berisi spasi saja | `POST /api/member/register` dengan `alamat: "      "` | `400` — `fields.alamat` | Ditolak |
| Tipe data salah | `harga: "abc"`, `true`, `[15000]`, `{...}` | `400` — `fields.harga` | Ditolak (array & boolean sebelumnya lolos) |
| Tipe data salah | `nama: 12345` / `nama: ["Farhan"]` | `400` — `fields.nama` | Ditolak |
| Tipe data salah | `GET /api/produk/abc`, `/api/pesanan/INV-1234` | `400` | Ditolak sebelum menyentuh database |
| Input kosong langsung | `POST /api/member/register` dengan body `{}` | `400` — semua field wajib disebutkan | Ditolak |
| Input kosong langsung | `POST /api/chat` dengan `message: "    "` | `400` — `"Pesan tidak boleh kosong."` | Ditolak |
| Body bukan objek | `POST /api/member/register` dengan body `["bukan","objek"]` | `400` | Ditolak |

Contoh respons asli dari aplikasi:

```http
POST /api/member/register   {}
400 {"success":false,"error":"Periksa kembali data akun.","fields":{
  "nama":"Nama wajib diisi (2–100 karakter).",
  "nomor_hp":"Masukkan nomor HP Indonesia yang valid, contoh 08123456789.",
  "alamat":"Alamat wajib diisi (5–500 karakter).",
  "password":"Password harus 12–200 karakter.",
  "konfirmasi_password":"Konfirmasi password tidak sama."}}

GET /api/produk/abc
400 {"success":false,"error":"ID harus berupa bilangan bulat positif."}
```

### Jawaban Hal yang Harus Diamati

- **Apakah backend menolak data yang tidak valid?** Ya. Setiap endpoint tulis memvalidasi tipe, panjang, format (regex whitelist), dan rentang nilai. Parameter URL sekarang juga divalidasi.
- **Apakah pesan kesalahan sesuai?** Ya. Respons `400` berisi `error` umum dan objek `fields` yang menyebut kolom mana yang salah, sehingga frontend dapat menampilkan pesan di bawah input yang tepat. Pesan tidak membocorkan detail internal seperti stack trace atau query SQL.
- **Apakah data tidak valid tetap tersimpan?** Tidak. Test memastikan `service.create` / `service.update` **tidak pernah dipanggil** bila validasi gagal (`expect(createProduk).not.toHaveBeenCalled()`).
- **Apakah validasi tetap berjalan meskipun validasi frontend dilewati?** Ya. Semua skenario di atas dikirim tanpa form HTML.

> **Kesimpulan: AMAN (setelah perbaikan).** Payload: angka di luar batas, field kosong, tipe data salah, dan body kosong yang dikirim langsung ke API. Hasil: semuanya ditolak dengan `400` dan tidak ada yang tersimpan. Sebelum perbaikan, parameter URL yang salah (`/api/produk/abc`) menyebabkan error 500 dan `harga` berupa array/boolean lolos validasi.

📷 *Screenshot:* `docs/screenshots/validasi-server.png`

![Validasi server-side](../docs/screenshots/validasi-server.png)

## 4. Sanitasi Input

Sanitasi diterapkan di `utils/sanitize.js` dan dipanggil **sebelum validasi**, sehingga batas panjang dan aturan "wajib diisi" berlaku pada nilai yang sudah bersih.

```js
sanitizeText(value, { multiline, stripTags })
// 1. normalisasi Unicode (NFC) dan baris baru (\r\n → \n)
// 2. buang karakter kontrol dan karakter tak terlihat (zero-width, BOM)
// 3. (opsional) buang tag HTML — hanya pola "<huruf", "</huruf", "<!"
// 4. rapatkan spasi ganda, trim
```

Dua strategi dipakai sesuai jenis kolom:

| Jenis Kolom | Contoh | Strategi |
| --- | --- | --- |
| Terstruktur | `nama`, `nama_pelanggan`, `nomor_hp`, nama layanan | Hanya dirapikan spasinya. Markup HTML **ditolak** oleh regex whitelist (`/^[a-zA-ZÀ-ž\s.'-]+$/`). |
| Teks bebas | `alamat`, `catatan`, `deskripsi`, `satuan`, `estimasi` | Tag HTML **dibuang**, teksnya disimpan. |
| Pesan chat | `message` | Hanya dirapikan. Tag tidak dibuang karena pesan tidak pernah dirender sebagai HTML. |

### Hasil Sebelum dan Sesudah Sanitasi

| Kolom | Input | Disimpan | Keterangan |
| --- | --- | --- | --- |
| `nama` | `"   Rizki    Ramadan   "` | `"Rizki Ramadan"` | Spasi depan, belakang, dan ganda dirapikan |
| `nama` | `"<b>test</b>"` | — (ditolak `400`) | Markup tidak lolos whitelist |
| `alamat` | `"  Jl. <b>Mawar</b>   No. 7  "` | `"Jl. Mawar No. 7"` | Tag dibuang, teks tetap |
| `catatan` | `"<b>test</b>\n\n\n\nJangan dicampur <script>alert(1)</script>"` | `"test\n\nJangan dicampur alert(1)"` | Tag dibuang, baris kosong berlebih dirapatkan |
| `deskripsi` | `"<img src=x onerror=alert(1)>Suhu air < 30 derajat"` | `"Suhu air < 30 derajat"` | Tag `<img>` hilang, tanda `<` biasa **tidak** ikut terhapus |
| `alamat` | `"<b></b><i></i>"` | — (ditolak `400`) | Kosong setelah dibersihkan → "wajib diisi" |
| `message` | `"   apa   itu tag <b>?\u0000  "` | `"apa itu tag <b>?"` | Karakter kontrol dibuang, teks tetap |

### Jawaban Hal yang Harus Diamati

- **Apakah spasi di awal dan akhir dihilangkan?** Ya, termasuk spasi ganda di tengah, tab, dan non-breaking space.
- **Bagaimana aplikasi menangani markup HTML?** Pada kolom terstruktur markup ditolak, pada kolom teks bebas tag dibuang. Pola tag dibuat ketat (harus `<` diikuti huruf) dan diulang sampai stabil, sehingga trik bertumpuk seperti `<scr<b>ipt>` juga bersih.
- **Apakah hasil sanitasi sesuai kebutuhan?** Ya. Alamat, catatan, dan deskripsi memang tidak membutuhkan format HTML.
- **Apakah makna input yang valid tetap terjaga?** Ya. Teks seperti `suhu < 30 derajat & > 20`, `berat <5 kg`, atau `Jl. O'Neil No. 3 - Blok A/B` tidak berubah (diuji di `tests/unit/utils/sanitize.test.js`).

> Sanitasi **bukan** pengganti output escaping. Sanitasi merapikan data yang masuk; perlindungan utama terhadap XSS tetap berada di sisi output (lihat bagian 5 dan 7).

> **Kesimpulan: AMAN.** Payload: spasi berlebih (`   Jeff   `), markup (`<b>test</b>`), dan karakter kontrol. Hasil: spasi dirapikan, markup ditolak pada kolom nama dan dibuang pada kolom teks bebas, sedangkan teks yang valid seperti `suhu < 30 derajat` tidak berubah. Alasannya, sanitasi dijalankan di backend sebelum validasi dan penyimpanan.

📷 *Screenshot:* `docs/screenshots/sanitasi1.png`

![Sanitasi input](../docs/screenshots/sanitasi1.png)
![Sanitasi Hasil](../docs/screenshots/sanitasi2.png)

## 5. HTML Escaping

Aplikasi ini menampilkan data pengguna lewat JavaScript di browser (data dari API JSON), bukan langsung lewat template EJS. Karena itu dibuat halaman demo **`/security-lab`** untuk membandingkan kedua jenis output EJS secara nyata. Halaman ini **hanya aktif** jika `ENABLE_SECURITY_LAB=true` dan `NODE_ENV` bukan `production`. Selain kondisi itu, responsnya `404`.

```ejs
<div id="output-escaped"><%= input %></div>   <!-- 1. Auto-Escape -->
<div id="output-raw"><%- input %></div>       <!-- 2. Raw HTML -->
<div id="output-sanitized"><%= sanitizedInput %></div>
```

### Hasil

| Payload | `<%= input %>` (HTML yang dikirim) | `<%- input %>` (HTML yang dikirim) | Tampilan di browser |
| --- | --- | --- | --- |
| `<b>test</b>` | `&lt;b&gt;test&lt;/b&gt;` | `<b>test</b>` | Escape: teks `<b>test</b>` apa adanya. Raw: kata **test** tebal. |
| `<img src=x onerror=alert(1)>` | `&lt;img src=x onerror=alert(1)&gt;` | `<img src=x onerror=alert(1)>` | Escape: teks biasa. Raw: elemen gambar rusak dibuat; `alert` **diblokir oleh CSP** (terlihat di Console). |

### Jawaban Hal yang Harus Diamati

- **Apakah tag `<b>` ditampilkan sebagai teks atau membuat tulisan tebal?** Dengan `<%= %>` tampil sebagai teks; dengan `<%- %>` tulisan menjadi tebal.
- **Apakah elemen gambar diproses oleh browser?** Hanya pada `<%- %>`. Browser membuat elemen `<img>` dan mencoba memuat `x`. Handler `onerror` tidak dijalankan karena CSP tidak mengizinkan script inline. Tanpa CSP, `alert(1)` akan muncul.
- **Apa perbedaan `<%= %>` dan `<%- %>`?** `<%= %>` mengubah `& < > " '` menjadi entitas HTML sebelum dikirim, sehingga input selalu menjadi teks. `<%- %>` mengirim string apa adanya, sehingga browser memprosesnya sebagai HTML.
- **Mengapa input pengguna sebaiknya memakai auto-escape?** Karena input pengguna tidak dapat dipercaya. Satu output raw sudah cukup untuk membuka celah XSS. Seluruh view produksi (`home`, `pemesanan`, `admin`) hanya memakai `<%- %>` untuk `include()` partial milik aplikasi sendiri, tidak pernah untuk data pengguna.

Di sisi JavaScript, aturan yang sama diterapkan: data API dirender dengan fungsi `escapeHtml()` (`public/js/home.js`, `public/js/admin.js`) atau `textContent` (chat, form pemesanan).

> **Kesimpulan: AMAN.** Payload: `<b>test</b>` dan `<img src=x onerror=alert(1)>`. Hasil: `<%= %>` menampilkan keduanya sebagai teks, sedangkan `<%- %>` memprosesnya sebagai HTML (tulisan tebal, elemen gambar dibuat); `onerror` tetap tidak berjalan karena diblokir CSP. Alasannya, seluruh halaman produksi tidak pernah memakai `<%- %>` untuk data pengguna, dan data dari API dirender dengan `escapeHtml()`/`textContent`.

📷 *Screenshot:* `docs/screenshots/html-escaping.png` (buka `http://localhost:3000/security-lab?input=<b>test</b>` lalu `?input=<img src=x onerror=alert(1)>` dengan DevTools Console terbuka)

![HTML escaping](../docs/screenshots/html-escaping1.png)
![HTML escaping](../docs/screenshots/html-escaping2.png)

## 6. SQL Injection

### Fitur yang Diuji

1. **Pencarian pesanan** di panel admin: kolom pencarian di atas tabel pesanan → `GET /api/pesanan?q=<kata kunci>` (fitur baru minggu ini, khusus admin). Pencarian berjalan otomatis saat mengetik, dan setiap kata harus cocok (urutan bebas):

   | Jenis kata | Contoh | Yang dicari |
   | --- | --- | --- |
   | Kode invoice | `TLK-5114`, `tlk5114` | Kolom `kode_invoice` saja |
   | Angka | `5114`, `0812` | Nomor invoice **atau awalan** nomor HP (format `0…`, `62…`, `+62…`) |
   | Teks | `rizki` | Nama pelanggan atau kode invoice |

   Angka sengaja tidak dicari di tengah nomor HP: angka pendek seperti `5` hampir pasti ada di setiap nomor HP, sehingga semua pesanan akan ikut cocok.
2. **Cek invoice** lewat chatbot → `GET /api/pesanan/:kodeInvoice`.

Pencarian ditempatkan di tabel pesanan karena di sanalah fitur ini benar-benar dibutuhkan: jumlah pesanan terus bertambah, sedangkan admin sebelumnya tidak punya cara untuk menyaringnya. Tabel ini juga berisi data pribadi pelanggan (nama, nomor HP, alamat), sehingga SQL injection di sini akan berdampak nyata, yaitu bocornya data seluruh pelanggan. Hal itu menjadikannya target pengujian yang tepat.

Implementasi pencarian (`services/pesanan.service.js`):

```js
const contains = value => ({ [Op.iLike]: `%${escapeLikePattern(value)}%` });   // escape % _ \
const startsWith = value => ({ [Op.iLike]: `${escapeLikePattern(value)}%` });

function wordCondition(word) {
    const invoice = /^tlk-?(\d*)$/i.exec(word);
    if (invoice) return { kode_invoice: contains(`TLK-${invoice[1]}`) };
    if (/^\+?\d+$/.test(word)) {
        return { [Op.or]: [
            { kode_invoice: contains(word.replace(/^\+/, '')) },
            ...phonePrefixes(word).map(prefix => ({ nomor_hp: startsWith(prefix) }))
        ] };
    }
    return { [Op.or]: [{ nama_pelanggan: contains(word) }, { kode_invoice: contains(word) }] };
}

search: async (keyword) => {
    const words = keyword.split(/\s+/).filter(Boolean).slice(0, 10);
    return Pesanan.findAll({ where: { [Op.and]: words.map(wordCondition) } });
}
```

### Perbandingan AMAN vs RENTAN

Contoh kode **rentan** (tidak dipakai di project, hanya sebagai pembanding):

```js
// JANGAN: input dirangkai langsung ke string SQL
sequelize.query(`SELECT * FROM pesanan WHERE nama_pelanggan ILIKE '%${q}%'`);
// q = ' OR '1'='1  →  ... WHERE nama_pelanggan ILIKE '%' OR '1'='1%'
//                     kondisi OR '1'='1' selalu benar → data SEMUA pelanggan tampil
```

Query yang **benar-benar dihasilkan** project untuk `q = ' OR '1'='1` (diambil dari `queryGenerator` Sequelize, dirapikan):

```sql
SELECT "kode_invoice", "nama_pelanggan" FROM "pesanan" AS "Pesanan"
WHERE (("Pesanan"."nama_pelanggan" ILIKE '%''%'
     OR "Pesanan"."kode_invoice"   ILIKE '%''%')
   AND ("Pesanan"."nama_pelanggan" ILIKE '%OR%'
     OR "Pesanan"."kode_invoice"   ILIKE '%OR%')
   AND ("Pesanan"."nama_pelanggan" ILIKE '%''1''=''1%'
     OR "Pesanan"."kode_invoice"   ILIKE '%''1''=''1%'));
```

Setiap tanda kutip tunggal pada input digandakan (`''`), jadi setiap potongan payload tetap berada **di dalam string literal** dan hanya dicari sebagai teks. Kata `OR` dari payload hanya menjadi teks yang dicari (`'%OR%'`). Operator `OR` pada query berasal dari kode aplikasi, bukan dari input pengguna.

### Hasil Pengujian terhadap Database PostgreSQL Asli

Tabel `pesanan` berisi 3 pesanan atas nama pelanggan yang sama.

| Kata Kunci | Jumlah Hasil | Keterangan |
| --- | --- | --- |
| `TLK-5114` / `tlk5114` | 1 | Kode invoice, tidak peka huruf besar/kecil dan tanda hubung |
| `5114` | 1 | Nomor invoice |
| `5` | 1 | Hanya TLK-5114. Nomor HP pelanggan juga mengandung angka 5, tetapi angka hanya dicocokkan dengan **awalan** nomor HP |
| `9` | 2 | TLK-4901 dan TLK-4294 |
| nama pelanggan | 3 | Ketiga pesanan milik pelanggan tersebut |
| `0812` / `62812` / `+62812` | 3 | Awalan nomor HP dalam ketiga format |
| nama + `5114` | 1 | Beberapa kata, semuanya harus cocok |
| `tidakada` | 0 | Tidak ada yang cocok |
| `' OR '1'='1` | **0** | Payload dicari sebagai teks; data pelanggan tidak bocor |
| `'; DROP TABLE pesanan; --` | **0** | Tabel tetap utuh (3 baris setelah pengujian) |
| `%` dan `_` | **0** | Wildcard LIKE di-escape, tidak menjadi "cocokkan semua" |

```http
GET /api/pesanan?q=%27%20OR%20%271%27%3D%271        (login admin)
200 []

GET /api/pesanan?q=rizki                             (tanpa login)
401 {"success":false,"error":"Silakan login sebagai admin."}

GET /api/pesanan/TLK-1234'%20OR%20'1'='1
400 {"success":false,"error":"Format kode invoice tidak valid. Contoh: TLK-1234."}

GET /api/pesanan?q=a&q=b                             (login admin)
400 {"success":false,"error":"Kata kunci pencarian harus berupa teks tunggal."}
```

### Jawaban Hal yang Harus Diamati

- **Apakah payload dapat memengaruhi hasil pencarian?** Tidak. Hasilnya `[]` karena tidak ada pesanan yang nama atau kode invoice-nya mengandung teks `' OR '1'='1`.
- **Apakah backend memakai parameterized query / prepared statement?** Semua akses database melalui ORM **Sequelize** (`findAll`, `findByPk`, `create`, `update`) dan tidak ada `sequelize.query()` dengan string rakitan. Untuk `INSERT`/`UPDATE`, Sequelize memakai *bind parameter* (`$1, $2`). Untuk `SELECT`, nilai di-escape oleh Sequelize sesuai dialek PostgreSQL sebelum masuk query. Keduanya memisahkan data dari perintah SQL.
- **Apakah input diperlakukan sebagai data?** Ya. Selain lewat ORM, input juga dibatasi sejak awal: pencarian hanya untuk admin yang sudah login, kode invoice harus cocok `TLK-\d{4}`, ID harus bilangan bulat, dan kata kunci maksimal 100 karakter serta harus string tunggal.

> **Kesimpulan: AMAN.** Payload: `' OR '1'='1` dan `'; DROP TABLE pesanan; --` pada pencarian pesanan dan cek invoice. Hasil: pencarian mengembalikan 0 pesanan (bukan seluruh data pelanggan), tabel tetap utuh, dan cek invoice menolak payload dengan `400`. Alasannya, query dibangun dengan Sequelize yang meng-escape nilai input, sehingga payload tetap menjadi string literal.

📷 *Screenshot:* `docs/screenshots/sql-injection.png` (login admin → ketik `' OR '1'='1` di kolom pencarian di atas tabel pesanan)

![SQL injection](../docs/screenshots/sql-injection.png)

## 7. XSS (Cross-Site Scripting)

Payload: `<script>alert("XSS dari " + document.cookie)</script>`

### Fitur yang Diuji dan Hasil

| Fitur | Cara Uji | Hasil |
| --- | --- | --- |
| Chatbot AI | Kirim payload sebagai pesan chat | Pesan pengguna tampil sebagai **teks** (`textContent`). Balasan Gemini juga dirender dengan `textContent`. Tidak ada alert. |
| Pencarian pesanan (admin) | Ketik payload di kolom pencarian di atas tabel pesanan | Teks `0 pesanan cocok dengan "<script>…"` tampil apa adanya (`textContent`). Tidak ada alert. |
| Deskripsi layanan (stored XSS) | Admin menyimpan deskripsi `<img src=x onerror=alert(1)>Teks` | Tag dibuang saat disimpan (sanitasi). Data lama yang mungkin berisi tag tetap aman karena dirender lewat `escapeHtml()`. |
| Alamat / catatan pesanan (stored XSS) | Pesan dengan alamat `<script>…</script>` | Tag dibuang saat disimpan. Tabel admin merender dengan `escapeHtml()`. |
| Nama member / pelanggan | `<b>test</b>` | Ditolak oleh validasi whitelist (`400`). |

### Lapisan Pertahanan

1. **Validasi + sanitasi input**: markup ditolak atau dibuang sebelum disimpan.
2. **Output escaping**: `escapeHtml()` / `textContent` di frontend, `<%= %>` di EJS.
3. **Content Security Policy** (`middlewares/securityHeaders.middleware.js`):

   ```text
   default-src 'self'; script-src 'self' https://cdn.tailwindcss.com;
   style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com;
   font-src 'self' https://cdnjs.cloudflare.com; img-src 'self' data:;
   connect-src 'self'; object-src 'none'; base-uri 'self';
   form-action 'self'; frame-ancestors 'none'
   ```

   Karena `script-src` tidak berisi `'unsafe-inline'`, script sisipan dan atribut `onerror`/`onclick` tidak dijalankan, meskipun suatu saat ada output yang lolos tanpa escaping (dibuktikan di `/security-lab`). Atribut `onclick` di `views/partials/footer.ejs` dipindahkan ke `public/js/home.js` agar tetap berfungsi di bawah CSP.
4. **Cookie sesi `HttpOnly`**: `document.cookie` tidak dapat membaca cookie `trendslaundry.sid`, sehingga payload pencuri cookie tidak mendapatkan sesi.
5. Header tambahan: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, dan header `X-Powered-By: Express` dihapus.

### Jawaban Hal yang Harus Diamati

- **Apakah script dijalankan atau ditampilkan sebagai teks?** Ditampilkan sebagai teks di semua fitur.
- **Apakah aplikasi melakukan escaping atau sanitasi dengan benar?** Ya, keduanya. Sanitasi di backend, escaping di frontend dan EJS.
- **Apakah output dari AI ditampilkan dengan aman?** Ya. Balasan Gemini dikirim sebagai string JSON dan dirender dengan `textContent`, sehingga meskipun AI membalas berisi `<script>`, browser tidak menjalankannya.
- **Apakah aplikasi memiliki perlindungan tambahan seperti CSP?** Ya, sejak minggu ini (lihat poin 3 di atas).

> **Kesimpulan: AMAN.** Payload: `<script>alert("XSS dari " + document.cookie)</script>` pada chatbot, pencarian pesanan, dan kolom input. Hasil: payload selalu tampil sebagai teks dan tidak ada alert yang muncul. Alasannya, output di-escape (`textContent`/`escapeHtml`), markup dibuang saat disimpan, CSP memblokir script inline, dan cookie sesi bersifat `HttpOnly`.

📷 *Screenshot:* `docs/screenshots/week12/xss-chat.png` dan `docs/screenshots/week12/csp-header.png` (DevTools → Network → klik request `/` → Response Headers)

![XSS pada chatbot](../docs/screenshots/xss-chat.png)

![Header CSP](../docs/screenshots/csp-header.png)

## 8. Pengujian Otomatis

Semua skenario di atas juga dibuat sebagai test agar dapat diulang:

| File | Isi |
| --- | --- |
| `tests/integration/security/validation.test.js` | Angka besar, field kosong, tipe data salah, body kosong tanpa frontend |
| `tests/integration/security/sanitization.test.js` | Nilai yang diteruskan ke service sebelum vs sesudah sanitasi |
| `tests/integration/security/sql-injection.test.js` | Payload pada pencarian pesanan admin, SQL hasil Sequelize, wildcard, akses tanpa login, invoice |
| `tests/integration/security/xss.test.js` | `<%= %>` vs `<%- %>`, halaman `/security-lab`, CSP, HttpOnly, chat |
| `tests/unit/middlewares/validateParams.middleware.test.js` | Validasi `:id`, `:kodeInvoice` |
| `tests/unit/utils/sanitize.test.js` | Fungsi `sanitizeText` dan `stripHtml` |

```bash
npm run test:security   # hanya test keamanan
npm test                # seluruh test (unit + integration)
```

Hasil: **34 file test, 203 test lulus**, terdiri dari 127 test Week 11 ditambah 76 test keamanan baru (6 file).

📷 *Screenshot:* `docs/screenshots/week12/test-security.png`

![Hasil test keamanan](../docs/screenshots/test-security.png)

## 9. Analisis Hasil Pengujian

**Input yang berhasil ditolak atau diamankan**

- Semua data tidak valid (angka di luar batas, field kosong, tipe salah, body kosong) ditolak dengan `400` dan tidak pernah sampai ke database.
- Payload SQL injection diperlakukan sebagai teks, baik di pencarian maupun di cek invoice.
- Payload XSS tidak pernah dieksekusi di fitur mana pun.

**Bagian yang sebelumnya berpotensi rentan**

1. **Parameter URL tidak divalidasi.** `/api/produk/abc` sampai ke PostgreSQL dan menghasilkan error 500 (`invalid input syntax for type integer`). Ini bukan injeksi, karena nilai tetap di-escape, tetapi membuang sumber daya database dan memberi respons yang tidak informatif.
2. **Pemeriksaan tipe `harga` lemah.** `Number([15000])` bernilai `15000` dan `Number(true)` bernilai `1`, sehingga data berbentuk array lolos validasi.
3. **Tidak ada lapisan pertahanan kedua untuk XSS.** Keamanan sepenuhnya bergantung pada `escapeHtml()`. Satu kelalaian saja (misalnya `innerHTML` tanpa escape di fitur baru) akan langsung menjadi celah.
4. **Sanitasi minimal.** Hanya `trim()`, sehingga spasi ganda, karakter tak terlihat, dan tag HTML ikut tersimpan di database.

**Mekanisme perlindungan yang digunakan**

Validasi whitelist di backend, sanitasi teks, ORM Sequelize (escape/bind parameter), escape wildcard LIKE, output escaping (`<%= %>`, `escapeHtml`, `textContent`), Content Security Policy, cookie `HttpOnly` + `SameSite=Strict`, dan batas ukuran body JSON (`100kb`).

**Perbaikan yang dilakukan**

Semua celah di atas sudah diperbaiki (lihat tabel di bagian 2) dan diuji ulang. Hasilnya, seluruh test keamanan lulus dan pengujian manual tidak lagi menghasilkan error 500 maupun eksekusi script.

**Catatan keterbatasan**

- `style-src` masih memerlukan `'unsafe-inline'` karena Tailwind Play CDN menyuntikkan `<style>` saat runtime. Untuk produksi sebaiknya Tailwind di-*build* menjadi file CSS statis agar `'unsafe-inline'` dapat dihapus.
- Halaman `/security-lab` sengaja memuat output raw. Halaman ini dikunci di balik flag dan otomatis nonaktif di production.

## 10. Cara Menjalankan Pengujian Manual

```bash
# .env
ENABLE_SECURITY_LAB=true   # hanya untuk development

npm run dev
```

| Pengujian | Langkah |
| --- | --- |
| Validasi | Kirim request ke API memakai Thunder Client/Postman/curl, misalnya `POST /api/member/register` dengan body `{}` |
| Sanitasi | Daftar member dengan nama `   Rizki    Ramadan   `, lalu lihat tabel member di panel admin |
| HTML escaping | Buka `http://localhost:3000/security-lab?input=<b>test</b>` |
| SQL injection | Login admin → kolom pencarian di atas tabel pesanan → ketik `' OR '1'='1` |
| XSS | Beranda → chatbot → kirim `<script>alert("XSS dari " + document.cookie)</script>` |

## 11. Kesimpulan

Aplikasi Trend's Laundry sudah memiliki dasar keamanan yang baik sejak minggu-minggu sebelumnya, yaitu validasi backend, ORM, dan output escaping, sehingga tidak ditemukan celah SQL injection atau XSS yang dapat dieksploitasi. Pengujian minggu ini menemukan beberapa kelemahan validasi (parameter URL dan tipe data) serta tidak adanya lapisan pertahanan kedua. Kelemahan tersebut sudah diperbaiki dengan validasi parameter, sanitasi input, dan Content Security Policy. Prinsip yang diterapkan adalah *defense in depth*: input divalidasi dan dibersihkan saat masuk, query dipisahkan dari data, output di-escape saat ditampilkan, dan CSP menjadi pengaman terakhir di browser.

# Diagram UML — AI Chatbot Trend's Laundry

Diagram ini dibuat ulang dari PDF di folder `UML Trends Laundry/` ke dalam Mermaid, sehingga bisa dibaca dan diubah sebagai teks.

Semua diagram ditulis dengan Mermaid. Buka di GitHub, VS Code (ekstensi Markdown Preview Mermaid Support), atau https://mermaid.live. Setiap diagram juga tersedia sebagai berkas `.mmd` di folder `behavior/` dan `structure/`.

## Daftar Isi

- [A1. Use Case Diagram — AI Chatbot Trend's Laundry](#a1-use-case-diagram--ai-chatbot-trends-laundry)
- [A2. Activity Diagram — Member Membuat Pesanan](#a2-activity-diagram--member-membuat-pesanan)
- [A3. Sequence Diagram — Bertanya ke Chatbot AI](#a3-sequence-diagram--bertanya-ke-chatbot-ai)
- [A4. Communication Diagram — Member Membuat Pesanan](#a4-communication-diagram--member-membuat-pesanan)
- [A5. Interaction Overview Diagram — Perjalanan Pelanggan](#a5-interaction-overview-diagram--perjalanan-pelanggan)
- [A6. State Machine Diagram — Status Pesanan](#a6-state-machine-diagram--status-pesanan)
- [A7. Timing Diagram — Request Chatbot AI](#a7-timing-diagram--request-chatbot-ai)
- [B1. Class Diagram — AI Chatbot Trend's Laundry](#b1-class-diagram--ai-chatbot-trends-laundry)
- [B2. Object Diagram — Snapshot saat Member Membuat Pesanan](#b2-object-diagram--snapshot-saat-member-membuat-pesanan)
- [B3. Component Diagram — AI Chatbot Trend's Laundry](#b3-component-diagram--ai-chatbot-trends-laundry)
- [B4. Composite Structure Diagram — Express Application](#b4-composite-structure-diagram--express-application)
- [B5. Deployment Diagram — AI Chatbot Trend's Laundry](#b5-deployment-diagram--ai-chatbot-trends-laundry)
- [B6. Package Diagram — Struktur Folder Project](#b6-package-diagram--struktur-folder-project)
- [B7. Profile Diagram — Profil "ExpressMVC"](#b7-profile-diagram--profil-expressmvc)

## A. Behavior Diagram

### A1. Use Case Diagram — AI Chatbot Trend's Laundry

Aktor dan fungsi yang tersedia di sistem. `Member` mewarisi semua use case `Pengunjung`. Fitur kelola layanan, daftar member, dan kelola pesanan wajib melewati `Login Admin`; `Buat Pesanan` wajib melewati `Login Member`.

Sumber: [`behavior/use-case-diagram.mmd`](behavior/use-case-diagram.mmd)

```mermaid
flowchart LR
    Pengunjung["Pengunjung"]
    Member["Member"]
    Admin["Admin"]
    Gemini["«system»<br/>Google Gemini API"]

    subgraph SYS["Sistem Trend's Laundry"]
        UC1(["Daftar Akun Member"])
        UC2(["Cek Status Pesanan<br/>(kode invoice)"])
        UC3(["Tanya Chatbot AI"])
        UC4(["Lihat Daftar Layanan"])
        UC5(["Buat Pesanan"])
        UC6(["Logout"])
        UC7(["Kelola Layanan<br/>(tambah/ubah/hapus)"])
        UC8(["Lihat Daftar Member"])
        UC9(["Kelola Pesanan"])
        UC10(["Buat Pesanan Manual"])
        UC11(["Input Berat Cucian"])
        UC12(["Ubah Status Pesanan"])
        UC13(["Hapus Pesanan"])
        UC14(["Login Admin"])
        UC15(["Login Member"])
    end

    Member -- "«generalisasi»" --> Pengunjung

    Pengunjung --> UC1
    Pengunjung --> UC2
    Pengunjung --> UC3
    Pengunjung --> UC4

    Member --> UC5
    Member --> UC6
    Member --> UC15

    Admin --> UC7
    Admin --> UC8
    Admin --> UC9
    Admin --> UC14

    UC3 --> Gemini

    UC2 -. "«extend»<br/>(pesan berisi TLK-xxxx)" .-> UC3
    UC5 -. "«include»" .-> UC15
    UC7 -. "«include»" .-> UC14
    UC8 -. "«include»" .-> UC14
    UC9 -. "«include»" .-> UC14
    UC10 -. "«extend»" .-> UC9
    UC11 -. "«extend»" .-> UC9
    UC12 -. "«extend»" .-> UC9
    UC13 -. "«extend»" .-> UC9
```

### A2. Activity Diagram — Member Membuat Pesanan

Alur dari membuka halaman `/pemesanan` sampai kode invoice tampil. Node biru adalah aktivitas **Member**, node abu-abu adalah aktivitas **Sistem** (pengganti swimlane, karena Mermaid tidak punya swimlane).

Sumber: [`behavior/activity-diagram.mmd`](behavior/activity-diagram.mmd)

```mermaid
flowchart TD
    Start(("Mulai")) --> A1["Member: Buka halaman /pemesanan"]
    A1 --> S1["Sistem: GET /api/member/session"]
    S1 --> D1{"Sesi member<br/>valid?"}
    D1 -- "ya" --> S9
    D1 -- "tidak" --> D2{"Sudah punya<br/>akun?"}

    D2 -- "ya" --> A2["Member: Isi nomor HP & password"]
    D2 -- "belum" --> A3["Member: Isi form registrasi"]

    A2 --> S2["Sistem: Validasi input login"]
    S2 --> S3["Sistem: Verifikasi password (scrypt)"]
    S3 --> D3{"Cocok?"}
    D3 -- "tidak" --> S4["Sistem: Tampilkan 'Nomor HP<br/>atau password salah'"]
    S4 --> E1((("Selesai")))
    D3 -- "ya" --> S5

    A3 --> S6["Sistem: Validasi nama, nomor HP,<br/>alamat, password"]
    S6 --> D4{"Nomor HP sudah<br/>terdaftar?"}
    D4 -- "ya" --> S7["Sistem: Tampilkan error 409"]
    S7 --> E2((("Selesai")))
    D4 -- "tidak" --> S8["Sistem: Hash password & simpan member"]
    S8 --> S5

    S5["Sistem: Buat sesi member"] --> S9["Sistem: Tampilkan form pemesanan<br/>+ daftar layanan"]
    S9 --> A4["Member: Isi alamat, pilih layanan, catatan"]
    A4 --> A5["Member: Kirim pesanan"]
    A5 --> S10["Sistem: Validasi data pesanan"]
    S10 --> D5{"Data valid?"}
    D5 -- "tidak" --> S11["Sistem: Tampilkan error per field (400)"]
    S11 --> E3((("Selesai")))
    D5 -- "ya" --> D6{"Layanan<br/>tersedia?"}
    D6 -- "tidak" --> S12["Sistem: Tampilkan 'Layanan tidak tersedia'"]
    S12 --> E4((("Selesai")))
    D6 -- "ya" --> S13["Sistem: Ambil nama & nomor HP<br/>dari akun member"]
    S13 --> S14["Sistem: Buat kode invoice TLK-xxxx"]
    S14 --> S15["Sistem: Simpan pesanan<br/>(status 'Antrian Masuk')"]
    S15 --> A6["Member: Lihat kode invoice & estimasi"]
    A6 --> End((("Selesai")))

    classDef member fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef sistem fill:#f3f4f6,stroke:#6b7280,color:#111827
    class A1,A2,A3,A4,A5,A6 member
    class S1,S2,S3,S4,S5,S6,S7,S8,S9,S10,S11,S12,S13,S14,S15 sistem
```

### A3. Sequence Diagram — Bertanya ke Chatbot AI

Urutan pesan saat pengguna mengetik di chatbot. Jika pesan berisi kode invoice `TLK-xxxx`, sistem langsung mengambil status pesanan tanpa memanggil Gemini.

Sumber: [`behavior/sequence-diagram.mmd`](behavior/sequence-diagram.mmd)

```mermaid
sequenceDiagram
    actor U as Pengguna
    participant H as home.js
    participant R as Express Router
    participant V as validateChatInput
    participant C as ChatController
    participant P as ProdukService
    participant DB as PostgreSQL
    participant G as GeminiService
    participant API as Google Gemini API

    U->>H: ketik pertanyaan + kirim
    alt pesan berisi kode invoice (TLK-xxxx)
        H->>R: GET /api/pesanan/TLK-xxxx
        R-->>H: status pesanan (data publik)
        H-->>U: tampilkan status cucian
    else pertanyaan biasa
        H->>R: POST /api/chat { message }
        R->>V: validasi pesan
        alt pesan kosong / lebih dari 1000 karakter
            V-->>H: 400 Bad Request
        else valid
            V->>C: next()
            C->>P: getAll()
            P->>DB: SELECT * FROM produk
            DB-->>P: daftar layanan
            P-->>C: products[]
            C->>G: generateReply(message, products)
            G->>API: POST generateContent (system instruction + konteks)
            alt sukses
                API-->>G: candidates[].content
                G-->>C: reply
                C-->>H: 200 { success, data: { reply } }
                H-->>U: tampilkan jawaban AI
            else error / timeout 15 detik
                API-->>G: HTTP 4xx/5xx
                G-->>C: throw GeminiRequestError
                C-->>H: 502 / 503 { error }
                H-->>U: tampilkan pesan error
            end
        end
    end
```

### A4. Communication Diagram — Member Membuat Pesanan

Objek yang saling berkirim pesan saat `POST /api/pesanan`, dengan nomor urut pesan. Mermaid tidak punya communication diagram, jadi dibuat dengan flowchart.

Sumber: [`behavior/communication-diagram.mmd`](behavior/communication-diagram.mmd)

```mermaid
flowchart LR
    M["«actor»<br/>:Member"]
    PJ[":pemesanan.js"]
    R[":Router"]
    RA[":requireMemberAuth"]
    VC[":validateCreatePesanan"]
    PC[":PesananController"]
    MS[":MemberService"]
    PS[":ProdukService"]
    PSS[":PesananService"]
    DB[(":PostgreSQL")]

    M -- "1: kirimPesanan()" --> PJ
    PJ -- "2: POST /api/pesanan" --> R
    R -- "3: cek session.memberId" --> RA
    RA -- "4: next()" --> VC
    VC -- "5: postPesananPelanggan()" --> PC
    PC -- "6: getById(memberId)" --> MS
    MS -- "6.1: SELECT member" --> DB
    PC -- "7: getAll()" --> PS
    PS -- "7.1: SELECT produk" --> DB
    PC -- "8: create(payload)" --> PSS
    PSS -- "8.1: INSERT pesanan" --> DB
    PC -. "9: 201 {kode_invoice}" .-> PJ
```

### A5. Interaction Overview Diagram — Perjalanan Pelanggan

Gambaran besar perjalanan pelanggan. Setiap kotak `ref:` merujuk ke interaksi (endpoint) tersendiri.

Sumber: [`behavior/interaction-overview-diagram.mmd`](behavior/interaction-overview-diagram.mmd)

```mermaid
flowchart TD
    Start(("Mulai")) --> R1["ref: Lihat Daftar Layanan<br/>(GET /api/produk)"]
    R1 --> D1{"Pengguna ingin<br/>bertanya?"}
    D1 -- "ya" --> R2["ref: Tanya Chatbot AI<br/>(sd Bertanya ke Chatbot)"]
    D1 -- "tidak" --> D2
    R2 --> D2{"Pengguna ingin<br/>memesan?"}
    D2 -- "tidak" --> End((("Selesai")))
    D2 -- "ya" --> D3{"Sudah login?"}
    D3 -- "ya" --> R5
    D3 -- "tidak" --> D4{"Punya akun?"}
    D4 -- "ya" --> R3["ref: Login Member<br/>(POST /api/member/login)"]
    D4 -- "tidak" --> R4["ref: Registrasi Member<br/>(POST /api/member/register)"]
    R3 --> R5
    R4 --> R5["ref: Buat Pesanan<br/>(POST /api/pesanan)"]
    R5 --> R6["ref: Admin Memproses Pesanan<br/>(PUT /api/pesanan/:kodeInvoice)"]
    R6 --> R7["ref: Cek Status Pesanan<br/>(GET /api/pesanan/:kodeInvoice)"]
    R7 --> D5{"Status =<br/>'Siap Diambil'?"}
    D5 -- "belum" --> R7
    D5 -- "ya" --> R8["ref: Logout<br/>(POST /api/member/logout)"]
    R8 --> End
```

### A6. State Machine Diagram — Status Pesanan

Perpindahan status pesanan dari `Antrian Masuk` sampai `Pesanan Sudah Diambil`. Admin dapat menghapus pesanan di status mana pun sebelum diambil.

Sumber: [`behavior/state-machine-diagram.mmd`](behavior/state-machine-diagram.mmd)

```mermaid
stateDiagram-v2
    state "Antrian Masuk" as AntrianMasuk
    state "Sedang Dicuci" as SedangDicuci
    state "Sedang Disetrika" as SedangDisetrika
    state "Siap Diambil" as SiapDiambil
    state "Pesanan Sudah Diambil" as SudahDiambil

    AntrianMasuk : entry / estimasi diambil dari layanan
    SedangDicuci : do / pelanggan dapat cek status via chatbot
    SiapDiambil : do / tunggu pelanggan datang

    [*] --> AntrianMasuk : pesanan dibuat (member / admin)
    AntrianMasuk --> SedangDicuci : admin mulai cuci [berat_kg diinput]
    SedangDicuci --> SedangDisetrika : cuci selesai
    SedangDisetrika --> SiapDiambil : setrika selesai
    SiapDiambil --> SudahDiambil : pelanggan mengambil
    SudahDiambil --> [*]

    AntrianMasuk --> [*] : admin hapus pesanan
    SedangDicuci --> [*] : admin hapus pesanan
    SedangDisetrika --> [*] : admin hapus pesanan
    SiapDiambil --> [*] : admin hapus pesanan

    note right of SedangDisetrika
        Admin dapat memilih status mana pun
        dari daftar STATUS_PESANAN
        melalui PUT /api/pesanan/:kodeInvoice
    end note
```

### A7. Timing Diagram — Request Chatbot AI

Perubahan state Browser, Express Server, dan Gemini API terhadap waktu (ms). Mermaid tidak punya timing diagram, jadi dibuat dengan Gantt chart: setiap baris adalah state, bagian **Pesan** adalah titik waktu pengiriman pesan. Panggilan ke Gemini dibatasi maks. 15.000 ms (`AbortSignal.timeout`).

Sumber: [`behavior/timing-diagram.mmd`](behavior/timing-diagram.mmd)

```mermaid
gantt
    title Timing Diagram - Request Chatbot AI (waktu dalam ms, timeout maks. 15.000 ms)
    dateFormat x
    axisFormat %S.%L s

    section Browser (home.js)
    Idle                       : done, b1, 0, 100
    Menunggu                   : active, b2, 100, 2200
    Menampilkan                : b3, 2200, 2800
    Idle                       : done, b4, 2800, 3000

    section Express Server
    Idle                       : done, e1, 0, 100
    Validasi                   : e2, 100, 150
    AmbilProduk                : e3, 150, 200
    TungguGemini               : active, e4, 200, 2100
    KirimRespons               : e5, 2100, 2200
    Idle                       : done, e6, 2200, 3000

    section Gemini API
    Idle                       : done, g1, 0, 200
    Generate Jawaban           : active, g2, 200, 2100
    Idle                       : done, g3, 2100, 3000

    section Pesan
    POST /api/chat             : milestone, m1, 100, 0ms
    generateContent            : milestone, m2, 200, 0ms
    reply                      : milestone, m3, 2100, 0ms
    200 OK                     : milestone, m4, 2200, 0ms
```

## B. Structure Diagram

### B1. Class Diagram — AI Chatbot Trend's Laundry

Kelas dalam package `controllers`, `services`, `models`, dan `config`, beserta error khusus Gemini. Tipe kolom memakai `[ ]` (misalnya `VARCHAR[100]`) karena tanda kurung `( )` dibaca Mermaid sebagai method.

Sumber: [`structure/class-diagram.mmd`](structure/class-diagram.mmd)

```mermaid
classDiagram
    direction TB

    namespace controllers {
        class ProdukController {
            +getProduk(req, res)
            +getProdukById(req, res)
            +postProduk(req, res)
            +putProduk(req, res)
            +deleteProduk(req, res)
        }
        class PesananController {
            +getStatusPesanan(req, res)
            +getPesananAdmin(req, res)
            +getAllPesanan(req, res)
            +postPesananPelanggan(req, res)
            +postPesananAdmin(req, res)
            +putPesanan(req, res)
            +deletePesanan(req, res)
        }
        class MemberController {
            +register(req, res)
            +login(req, res)
            +getSession(req, res)
            +logout(req, res)
        }
        class AdminController {
            +login(req, res)
            +getSession(req, res)
            +logout(req, res)
        }
        class MemberAdminController {
            +getMembers(req, res)
        }
        class ChatController {
            +postChat(req, res)
        }
        class HealthController {
            +getStatus(req, res)
        }
    }

    namespace services {
        class ProdukService {
            +getAll() Produk[]
            +getById(id) Produk
            +create(data) Produk
            +update(id, data) Produk
            +delete(id) number
        }
        class PesananService {
            +getAll() Pesanan[]
            +getByKodeInvoice(kode) Pesanan
            +create(data) Pesanan
            +update(kode, data) Pesanan
            +delete(kode) number
        }
        class MemberService {
            +getByPhone(nomorHp) Member
            +getById(id) Member
            +getAll() Member[]
            +create(data) Member
        }
        class MemberCredentialService {
            +hashPassword(password) string
            +verifyPassword(password, hash) boolean
        }
        class GeminiService {
            +generateReply(message, products) string
        }
    }

    namespace models {
        class Produk {
            <<Model>>
            +id : INTEGER [PK]
            +nama : STRING
            +deskripsi : TEXT
            +harga : INTEGER
            +satuan : STRING
            +estimasi : STRING
        }
        class Member {
            <<Model>>
            +id : INTEGER [PK]
            +nama : VARCHAR[100]
            +nomor_hp : VARCHAR[20] [unique]
            +alamat : TEXT
            +password_hash : VARCHAR[255]
            +created_at : DATE
        }
        class Pesanan {
            <<Model>>
            +kode_invoice : STRING [PK]
            +member_id : INTEGER [FK]
            +nama_pelanggan : STRING
            +nomor_hp : STRING
            +alamat : TEXT
            +layanan : STRING
            +catatan : TEXT
            +status : STRING
            +estimasi : STRING
            +berat_kg : DECIMAL[8,2]
        }
    }

    namespace config {
        class GeminiConfig {
            +getApiKey() string
            +getModel() string
        }
    }

    class GeminiRequestError {
        +code : string
        +status : number
    }
    class GeminiConfigurationError {
        +code : string
    }
    class Error

    ProdukController --> ProdukService
    PesananController --> ProdukService
    PesananController --> PesananService
    PesananController --> MemberService
    MemberController --> MemberService
    MemberController --> MemberCredentialService
    MemberAdminController --> MemberService
    ChatController --> ProdukService
    ChatController --> GeminiService

    ProdukService ..> Produk
    MemberService ..> Member
    PesananService ..> Pesanan
    Member "1" -- "0..*" Pesanan : memiliki

    GeminiService --> GeminiConfig
    GeminiService ..> GeminiRequestError : «throws»
    GeminiConfig ..> GeminiConfigurationError : «throws»
    GeminiRequestError --|> Error
    GeminiConfigurationError --|> Error
```

### B2. Object Diagram — Snapshot saat Member Membuat Pesanan

Contoh isi objek pada satu waktu: member `farhan` yang sedang login memiliki dua pesanan. Dibuat dengan class diagram karena Mermaid tidak punya object diagram.

Sumber: [`structure/object-diagram.mmd`](structure/object-diagram.mmd)

```mermaid
classDiagram
    direction TB

    class sesi["sesi : Session"]
    sesi : memberId = 7
    sesi : cookie = "trendslaundry.sid"

    class farhan["farhan : Member"]
    farhan : id = 7
    farhan : nama = "Farhan"
    farhan : nomor_hp = "08123456789"
    farhan : alamat = "Jalan Melati No. 5"
    farhan : password_hash = "scrypt$..."

    class TLK1234["TLK-1234 : Pesanan"]
    TLK1234 : kode_invoice = "TLK-1234"
    TLK1234 : member_id = 7
    TLK1234 : nama_pelanggan = "Farhan"
    TLK1234 : layanan = "Cuci Kering"
    TLK1234 : status = "Sedang Dicuci"
    TLK1234 : estimasi = "2 hari"
    TLK1234 : berat_kg = 2.5

    class TLK1301["TLK-1301 : Pesanan"]
    TLK1301 : kode_invoice = "TLK-1301"
    TLK1301 : member_id = 7
    TLK1301 : layanan = "Cuci Bedcover"
    TLK1301 : status = "Antrian Masuk"
    TLK1301 : berat_kg = null

    class cuciKering["cuciKering : Produk"]
    cuciKering : id = 1
    cuciKering : nama = "Cuci Kering"
    cuciKering : harga = 12000
    cuciKering : satuan = "kg"
    cuciKering : estimasi = "2 hari"

    class cuciBedcover["cuciBedcover : Produk"]
    cuciBedcover : id = 2
    cuciBedcover : nama = "Cuci Bedcover"
    cuciBedcover : harga = 25000
    cuciBedcover : satuan = "pcs"
    cuciBedcover : estimasi = "2-3 hari"

    sesi ..> farhan : login sebagai
    farhan -- TLK1234 : memiliki
    farhan -- TLK1301 : memiliki
    TLK1234 ..> cuciKering : layanan
    TLK1301 ..> cuciBedcover : layanan
```

### B3. Component Diagram — AI Chatbot Trend's Laundry

Komponen frontend, aplikasi Express, dan layanan eksternal. Lingkaran adalah interface yang disediakan (`REST API /api/*` dan `Halaman HTML`).

Sumber: [`structure/component-diagram.mmd`](structure/component-diagram.mmd)

```mermaid
flowchart TB
    subgraph FE["Browser (Frontend)"]
        home["«component»<br/>home.js<br/>Beranda + Chatbot"]
        pem["«component»<br/>pemesanan.js<br/>Akun & Pemesanan"]
        adm["«component»<br/>admin.js<br/>Dashboard Admin"]
    end

    API(("REST API<br/>/api/*"))
    HTML(("Halaman<br/>HTML"))

    home -. "/api/produk, /api/chat,<br/>/api/pesanan/:invoice" .-> API
    pem -. "/api/member/*, /api/pesanan" .-> API
    adm -. "/api/admin/*, /api/produk,<br/>/api/pesanan" .-> API

    subgraph EX["Express Application (Node.js)"]
        router["«component»<br/>Router"]
        mw["«component»<br/>Middlewares<br/>auth, validasi, logger"]
        views["«component»<br/>Views<br/>EJS"]
        sess["«component»<br/>express-session"]
        ctrl["«component»<br/>Controllers"]
        svc["«component»<br/>Services"]
        gem["«component»<br/>Gemini Service"]
        models["«component»<br/>Models<br/>Sequelize ORM"]
    end

    API --- router
    HTML --- router
    router --> mw
    router --> views
    mw --> sess
    mw --> ctrl
    ctrl --> svc
    ctrl --> gem
    svc --> models

    GAPI{{"Google Gemini API"}}
    DB[("PostgreSQL")]

    gem -- "HTTPS" --> GAPI
    models -- "SQL" --> DB
```

### B4. Composite Structure Diagram — Express Application

Bagian internal aplikasi Express sesuai urutan middleware. Node kuning adalah port: HTTP :3000 (masuk), SQL dan HTTPS (keluar).

Sumber: [`structure/composite-structure-diagram.mmd`](structure/composite-structure-diagram.mmd)

```mermaid
flowchart TB
    Browser["«actor»<br/>Browser"]

    subgraph APP["«component» Express Application"]
        P1["port: HTTP :3000"]
        json["express.json / urlencoded"]
        sess["express-session"]
        logger["logger"]
        static["express.static<br/>(public/)"]
        router["Router"]
        mw["Middleware Auth<br/>& Validasi"]
        ctrl["Controllers"]
        svc["Services"]
        gem["Gemini Service"]
        models["Sequelize Models"]
        P2["port: SQL"]
        P3["port: HTTPS"]
    end

    DB[("PostgreSQL")]
    GAPI{{"Gemini API"}}

    Browser --> P1
    P1 --> json --> sess --> logger --> static --> router --> mw --> ctrl
    ctrl --> svc
    ctrl --> gem
    svc --> models
    models --> P2
    gem --> P3
    P2 --> DB
    P3 --> GAPI

    classDef port fill:#fef3c7,stroke:#b45309,color:#78350f
    class P1,P2,P3 port
```

### B5. Deployment Diagram — AI Chatbot Trend's Laundry

Node fisik/lingkungan eksekusi dan artefak yang di-deploy di dalamnya, beserta protokol komunikasinya.

Sumber: [`structure/deployment-diagram.mmd`](structure/deployment-diagram.mmd)

```mermaid
flowchart LR
    subgraph UD["«device» Perangkat Pengguna"]
        subgraph WB["«execution environment» Web Browser"]
            homejs["«artifact»<br/>home.js"]
            pemjs["«artifact»<br/>pemesanan.js"]
            admjs["«artifact»<br/>admin.js"]
            css["«artifact»<br/>styles.css"]
        end
    end

    subgraph AS["«device» Application Server"]
        subgraph NR["«execution environment» Node.js Runtime"]
            views["«artifact»<br/>views/*.ejs"]
            env["«artifact»<br/>.env"]
            app["«artifact»<br/>app.js (Express)"]
            store["«component»<br/>MemoryStore (session)"]
        end
    end

    subgraph DS["«device» Database Server"]
        subgraph PG["«database» PostgreSQL"]
            tprod["«artifact»<br/>tabel produk"]
            tpes["«artifact»<br/>tabel pesanan"]
            tmem["«artifact»<br/>tabel member"]
        end
    end

    subgraph GC["«cloud» Google Cloud"]
        gl["Generative Language API"]
    end

    WB -- "HTTP :3000" --> app
    app -- "TCP :5432 (pg / Sequelize)" --> PG
    app -- "HTTPS (x-goog-api-key)" --> gl
```

### B6. Package Diagram — Struktur Folder Project

Ketergantungan antar folder project. Panah putus-putus menunjukkan `«import»`, `«render»`, `«schema»`, atau `«test»`.

Sumber: [`structure/package-diagram.mmd`](structure/package-diagram.mmd)

```mermaid
flowchart TB
    subgraph tests["tests/"]
        unit["unit/"]
        integration["integration/"]
        fixtures["fixtures/"]
        setup["setup/"]
    end
    public["public/"]

    app["app.js"]
    routes["routes/"]
    controllers["controllers/"]
    views["views/"]
    middlewares["middlewares/"]
    services["services/"]
    migrations["migrations/"]
    models["models/"]
    utils["utils/"]
    config["config/"]

    tests -. "«test»" .-> app

    app -. "«import»" .-> routes
    app -. "«import»" .-> middlewares
    app -. "«import»" .-> models
    app -. "«import»" .-> config

    routes -. "«import»" .-> controllers
    routes -. "«render»" .-> views
    routes -. "«import»" .-> middlewares

    controllers -. "«import»" .-> services
    controllers -. "«import»" .-> utils
    controllers -. "«import»" .-> config

    middlewares -. "«import»" .-> utils

    services -. "«import»" .-> models
    services -. "«import»" .-> utils
    services -. "«import»" .-> config

    migrations -. "«schema»" .-> models
    models -. "«import»" .-> config
```

### B7. Profile Diagram — Profil "ExpressMVC"

Profil `ExpressMVC` mendefinisikan stereotype yang memperluas metaclass UML `Class` dan `Component`, lalu diterapkan pada kelas Trend's Laundry.

Sumber: [`structure/profile-diagram.mmd`](structure/profile-diagram.mmd)

```mermaid
classDiagram
    direction LR

    namespace TrendsLaundry_apply_ExpressMVC {
        class PesananController
        class PesananService
        class Pesanan
        class GeminiService
        class requireAdminAuth
    }

    namespace ExpressMVC_profile {
        class Controller {
            route : String
        }
        class Service
        class SequelizeModel {
            tableName : String
            timestamps : Boolean
        }
        class Middleware {
            order : Integer
        }
        class Router {
            basePath : String
        }
        class ExternalAPI {
            endpoint : String
            timeoutMs : Integer
        }
    }

    namespace UML_Metamodel {
        class MetaClass["Class"]
        class MetaComponent["Component"]
    }

    <<Controller>> PesananController
    <<Service>> PesananService
    <<SequelizeModel>> Pesanan
    <<ExternalAPI>> GeminiService
    <<Middleware>> requireAdminAuth

    <<stereotype>> Controller
    <<stereotype>> Service
    <<stereotype>> SequelizeModel
    <<stereotype>> Middleware
    <<stereotype>> Router
    <<stereotype>> ExternalAPI

    <<metaclass>> MetaClass
    <<metaclass>> MetaComponent

    Controller --> MetaClass : «extension»
    Service --> MetaClass : «extension»
    SequelizeModel --> MetaClass : «extension»
    Middleware --> MetaClass : «extension»
    Router --> MetaComponent : «extension»
    ExternalAPI --> MetaComponent : «extension»

    note for Pesanan "tableName = 'pesanan'<br/>timestamps = false"
    note for GeminiService "endpoint = 'generativelanguage.googleapis.com'<br/>timeoutMs = 15000"
```

## Catatan

- Mermaid tidak memiliki tipe diagram khusus untuk communication, timing, object, composite structure, deployment, package, dan profile diagram. Diagram tersebut dibuat dengan tipe Mermaid terdekat (flowchart, class diagram, atau Gantt) dan tetap memakai notasi UML seperti `«stereotype»`.
- Isi diagram mengikuti PDF aslinya. Jika kode berubah, perbarui berkas `.mmd`, lalu salin ke dokumen ini.

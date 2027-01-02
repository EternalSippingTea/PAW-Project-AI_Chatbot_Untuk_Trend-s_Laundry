-- Skema database Trend's Laundry (PostgreSQL)
--
-- Cara memakai pada database kosong:
--   psql -U postgres -d nama_database -f schema.sql
--
-- Tabel yang sudah ada tidak diubah. Untuk database lama, gunakan file di
-- folder migrations/.

BEGIN;

-- Layanan laundry beserta tarifnya
CREATE TABLE IF NOT EXISTS produk (
    id        SERIAL PRIMARY KEY,
    nama      VARCHAR(100) NOT NULL,
    deskripsi TEXT,
    harga     INTEGER NOT NULL,
    satuan    VARCHAR(20) NOT NULL,
    estimasi  VARCHAR(50)
);

-- Akun pelanggan
CREATE TABLE IF NOT EXISTS member (
    id            SERIAL PRIMARY KEY,
    nama          VARCHAR(100) NOT NULL,
    nomor_hp      VARCHAR(20) NOT NULL UNIQUE,
    alamat        TEXT NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Pesanan laundry. member_id kosong jika pesanan dicatat oleh admin.
CREATE TABLE IF NOT EXISTS pesanan (
    kode_invoice   VARCHAR(20) PRIMARY KEY,
    nama_pelanggan VARCHAR(100) NOT NULL,
    nomor_hp       VARCHAR(20) NOT NULL,
    alamat         TEXT NOT NULL,
    layanan        VARCHAR(100) NOT NULL,
    catatan        TEXT,
    status         VARCHAR(50) DEFAULT 'Diterima',
    estimasi       VARCHAR(50),
    member_id      INTEGER REFERENCES member(id) ON DELETE SET NULL,
    berat_kg       NUMERIC(8, 2)
);

CREATE INDEX IF NOT EXISTS idx_pesanan_member_id ON pesanan(member_id);

COMMIT;

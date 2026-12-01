import { describe, it, expect } from 'vitest';
const { sequelize, Produk, Pesanan, Member } = require('../../../models');

describe('model Sequelize', () => {
    it('memakai dialek PostgreSQL', () => {
        expect(sequelize.getDialect()).toBe('postgres');
    });

    it('memetakan model ke tabel yang sudah ada tanpa timestamps', () => {
        expect(Produk.getTableName()).toBe('produk');
        expect(Pesanan.getTableName()).toBe('pesanan');
        expect(Member.getTableName()).toBe('member');
        expect(Produk.options.timestamps).toBe(false);
        expect(Pesanan.options.timestamps).toBe(false);
        expect(Member.options.timestamps).toBe(false);
    });

    it('memakai primary key yang benar', () => {
        expect(Produk.primaryKeyAttribute).toBe('id');
        expect(Pesanan.primaryKeyAttribute).toBe('kode_invoice');
    });

    it('mendefinisikan kolom sesuai tabel', () => {
        expect(Object.keys(Produk.rawAttributes)).toEqual([
            'id', 'nama', 'deskripsi', 'harga', 'satuan', 'estimasi'
        ]);
        expect(Object.keys(Pesanan.rawAttributes)).toEqual([
            'kode_invoice', 'member_id', 'nama_pelanggan', 'nomor_hp', 'alamat',
            'layanan', 'catatan', 'status', 'estimasi', 'berat_kg'
        ]);
        expect(Object.keys(Member.rawAttributes)).toEqual([
            'id', 'nama', 'nomor_hp', 'alamat', 'password_hash', 'created_at'
        ]);
    });
});

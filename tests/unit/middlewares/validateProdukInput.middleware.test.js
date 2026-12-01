import { describe, it, expect } from 'vitest';
const { validateProduk } = require('../../../middlewares/validateProdukInput.middleware');

const base = { harga: 10000, satuan: 'kg', estimasi: '2 hari' };

describe('validateProduk', () => {
    it('menolak nama layanan yang mengandung angka', () => {
        const result = validateProduk({ ...base, nama: 'Cuci 2 Hari' });

        expect(result.isValid).toBe(false);
        expect(result.errors.nama).toBe('Nama layanan tidak boleh mengandung angka.');
    });

    it('menolak nama layanan yang hanya berisi angka', () => {
        const result = validateProduk({ ...base, nama: '12345' });

        expect(result.isValid).toBe(false);
        expect(result.errors.nama).toBe('Nama layanan tidak boleh mengandung angka.');
    });

    it('menolak nama layanan kurang dari 4 huruf', () => {
        const result = validateProduk({ nama: 'Jas', harga: 15000, satuan: 'pcs', estimasi: '1 hari' });

        expect(result.isValid).toBe(false);
        expect(result.errors.nama).toBe('Nama layanan minimal terdiri dari 4 huruf.');
    });

    it('menerima nama layanan yang valid', () => {
        const result = validateProduk({ ...base, nama: 'Cuci Setrika Komplit', harga: 12000 });

        expect(result.isValid).toBe(true);
        expect(result.data.nama).toBe('Cuci Setrika Komplit');
    });

    it('menolak harga <= 0, satuan tidak valid, atau estimasi tidak valid', () => {
        const result = validateProduk({ nama: 'Cuci Kilat', harga: 0, satuan: '1', estimasi: 'a' });

        expect(result.isValid).toBe(false);
        expect(result.errors).toHaveProperty('harga');
        expect(result.errors).toHaveProperty('satuan');
        expect(result.errors).toHaveProperty('estimasi');
    });

    it('menormalisasi harga berformat ribuan', () => {
        const result = validateProduk({
            nama: 'Cuci Bedcover Besar',
            harga: '25.000',
            satuan: 'pcs',
            estimasi: '2-3 hari',
            deskripsi: 'Khusus bedcover tebal'
        });

        expect(result.isValid).toBe(true);
        expect(result.data).toMatchObject({
            harga: 25000,
            satuan: 'pcs',
            estimasi: '2-3 hari',
            deskripsi: 'Khusus bedcover tebal'
        });
    });
});

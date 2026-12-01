import { describe, it, expect, vi, beforeEach } from 'vitest';
const { Pesanan } = require('../../../models');
const pesananService = require('../../../services/pesanan.service');
const { pesananRow } = require('../../fixtures/pesanan');

describe('pesanan.service', () => {
    let row;
    let instance;

    beforeEach(() => {
        row = { ...pesananRow };
        instance = {
            get: () => ({ ...row }),
            update: vi.fn(async values => Object.assign(row, values)),
            destroy: vi.fn(async () => {})
        };
    });

    it('getAll mengurutkan berdasarkan kode_invoice DESC', async () => {
        const findAll = vi.spyOn(Pesanan, 'findAll').mockResolvedValue([instance]);

        expect(await pesananService.getAll()).toEqual([row]);
        expect(findAll.mock.calls[0][0].order).toEqual([['kode_invoice', 'DESC']]);
    });

    it('getByKodeInvoice menormalisasi kode invoice sebelum mencari', async () => {
        const findByPk = vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(instance);

        expect(await pesananService.getByKodeInvoice(' tlk-1001 ')).toEqual(row);
        expect(findByPk.mock.calls[0][0]).toBe('TLK-1001');
    });

    it('create menyimpan pesanan dan memakai status default bila kosong', async () => {
        const create = vi.spyOn(Pesanan, 'create').mockResolvedValue(instance);

        expect(await pesananService.create({ ...row })).toEqual(row);
        expect(await pesananService.create({ ...row, status: undefined })).toEqual(row);
        expect(create).toHaveBeenNthCalledWith(1, pesananRow);
        expect(create).toHaveBeenNthCalledWith(2, pesananRow);
    });

    it('update mendukung pembaruan penuh maupun parsial', async () => {
        vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(instance);

        expect(await pesananService.update('TLK-1001', {
            nama_pelanggan: 'Pelanggan Baru',
            nomor_hp: '08123456789',
            alamat: 'Alamat toko',
            layanan: 'Cuci Kering',
            status: 'Siap Diambil',
            catatan: 'Silakan diambil'
        })).toEqual(row);
        await pesananService.update('TLK-1001', { status: 'Sedang Dicuci' });
        await pesananService.update('TLK-1001', { berat_kg: '2.5' });

        expect(row).toMatchObject({
            status: 'Sedang Dicuci',
            berat_kg: '2.5',
            nama_pelanggan: 'Pelanggan Baru',
            nomor_hp: '08123456789',
            alamat: 'Alamat toko',
            layanan: 'Cuci Kering',
            catatan: 'Silakan diambil'
        });
    });

    it('delete mengembalikan 1 jika terhapus dan 0 jika tidak ditemukan', async () => {
        const findByPk = vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(instance);
        expect(await pesananService.delete('TLK-1001')).toBe(1);

        findByPk.mockResolvedValue(null);
        expect(await pesananService.delete('TLK-9999')).toBe(0);
    });
});

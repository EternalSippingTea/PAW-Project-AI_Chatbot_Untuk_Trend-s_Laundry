import { describe, it, expect, vi, beforeEach } from 'vitest';
const { Produk } = require('../../../models');
const produkService = require('../../../services/produk.service');
const { newProdukPayload } = require('../../fixtures/produk');

describe('produk.service', () => {
    let row;
    let instance;

    beforeEach(() => {
        row = { id: 1, nama: 'Cuci Kering', harga: 12000 };
        instance = {
            get: () => ({ ...row }),
            update: vi.fn(async values => Object.assign(row, values)),
            destroy: vi.fn(async () => {})
        };
    });

    it('getAll mengembalikan data polos dengan urutan id ASC', async () => {
        const findAll = vi.spyOn(Produk, 'findAll').mockResolvedValue([instance]);

        expect(await produkService.getAll()).toEqual([row]);
        expect(findAll.mock.calls[0][0].order).toEqual([['id', 'ASC']]);
    });

    it('getById mengembalikan satu produk', async () => {
        vi.spyOn(Produk, 'findByPk').mockResolvedValue(instance);

        expect(await produkService.getById(1)).toEqual(row);
    });

    it('create meneruskan field yang diizinkan ke model', async () => {
        const create = vi.spyOn(Produk, 'create').mockResolvedValue(instance);

        expect(await produkService.create(newProdukPayload)).toEqual(row);
        expect(create).toHaveBeenCalledWith(newProdukPayload);
    });

    it('update memperbarui produk yang ditemukan', async () => {
        vi.spyOn(Produk, 'findByPk').mockResolvedValue(instance);

        const result = await produkService.update(1, {
            ...newProdukPayload,
            nama: 'Cuci Express',
            harga: 15000,
            estimasi: '1 hari'
        });

        expect(result).toEqual(row);
        expect(instance.update).toHaveBeenCalledOnce();
    });

    it('delete mengembalikan 1 jika terhapus dan 0 jika tidak ditemukan', async () => {
        const findByPk = vi.spyOn(Produk, 'findByPk').mockResolvedValue(instance);
        expect(await produkService.delete(1)).toBe(1);
        expect(instance.destroy).toHaveBeenCalledOnce();

        findByPk.mockResolvedValue(null);
        expect(await produkService.delete(2)).toBe(0);
    });
});
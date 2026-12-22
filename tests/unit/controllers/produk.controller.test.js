import { describe, it, expect, vi, beforeEach } from 'vitest';
const produkService = require('../../../services/produk.service');
const produkController = require('../../../controllers/produk.controller');
const { createResponse } = require('../../setup/mock-response');
const { cuciKering, newProdukPayload } = require('../../fixtures/produk');

describe('produk.controller', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    describe('getProduk dan getProdukById', () => {
        it('mengembalikan daftar layanan', async () => {
            vi.spyOn(produkService, 'getAll').mockResolvedValue([cuciKering]);
            const res = createResponse();

            await produkController.getProduk({}, res);

            expect(res.statusCode).toBe(200);
            expect(res.body).toEqual([cuciKering]);
        });

        it('mengembalikan detail layanan atau 404', async () => {
            const getById = vi.spyOn(produkService, 'getById').mockResolvedValue(cuciKering);
            const found = createResponse();
            await produkController.getProdukById({ params: { id: '1' } }, found);
            expect(found.statusCode).toBe(200);
            expect(found.body).toEqual(cuciKering);

            getById.mockResolvedValue(undefined);
            const missing = createResponse();
            await produkController.getProdukById({ params: { id: '99' } }, missing);
            expect(missing.statusCode).toBe(404);
        });
    });

    describe('postProduk', () => {
        it('menyimpan layanan yang valid', async () => {
            const create = vi.spyOn(produkService, 'create').mockResolvedValue(cuciKering);
            const res = createResponse();

            await produkController.postProduk({ body: { ...newProdukPayload } }, res);

            expect(res.statusCode).toBe(201);
            expect(res.body).toMatchObject({ success: true, data: cuciKering });
            expect(create.mock.calls[0][0]).toMatchObject({ nama: 'Cuci Kering', harga: 12000 });
        });

        it('menolak layanan tidak valid tanpa menyimpan', async () => {
            const create = vi.spyOn(produkService, 'create');
            const res = createResponse();

            await produkController.postProduk({ body: { ...newProdukPayload, nama: 'Jas', harga: 0 } }, res);

            expect(res.statusCode).toBe(400);
            expect(res.body.fields).toHaveProperty('nama');
            expect(res.body.fields).toHaveProperty('harga');
            expect(create).not.toHaveBeenCalled();
        });
    });

    describe('putProduk', () => {
        it('memperbarui layanan yang ada', async () => {
            const update = vi.spyOn(produkService, 'update').mockResolvedValue({ ...cuciKering, harga: 15000 });
            const res = createResponse();

            await produkController.putProduk({ params: { id: '1' }, body: { ...newProdukPayload, harga: 15000 } }, res);

            expect(res.statusCode).toBe(200);
            expect(update.mock.calls[0][0]).toBe('1');
            expect(res.body.data.harga).toBe(15000);
        });

        it('menolak data tidak valid dan mengembalikan 404 untuk id yang tidak ada', async () => {
            const invalid = createResponse();
            await produkController.putProduk({ params: { id: '1' }, body: { ...newProdukPayload, satuan: '1' } }, invalid);
            expect(invalid.statusCode).toBe(400);

            vi.spyOn(produkService, 'update').mockResolvedValue(undefined);
            const missing = createResponse();
            await produkController.putProduk({ params: { id: '99' }, body: { ...newProdukPayload } }, missing);
            expect(missing.statusCode).toBe(404);
        });
    });

    describe('deleteProduk', () => {
        it('menghapus layanan atau mengembalikan 404', async () => {
            const remove = vi.spyOn(produkService, 'delete').mockResolvedValue(1);
            const deleted = createResponse();
            await produkController.deleteProduk({ params: { id: '1' } }, deleted);
            expect(deleted.statusCode).toBe(200);

            remove.mockResolvedValue(0);
            const missing = createResponse();
            await produkController.deleteProduk({ params: { id: '99' } }, missing);
            expect(missing.statusCode).toBe(404);
        });
    });

    it('mengembalikan 500 bila database gagal', async () => {
        const failure = new Error('db down');
        vi.spyOn(produkService, 'getAll').mockRejectedValue(failure);
        vi.spyOn(produkService, 'getById').mockRejectedValue(failure);
        vi.spyOn(produkService, 'create').mockRejectedValue(failure);
        vi.spyOn(produkService, 'update').mockRejectedValue(failure);
        vi.spyOn(produkService, 'delete').mockRejectedValue(failure);
        const params = { id: '1' };
        const calls = [
            res => produkController.getProduk({}, res),
            res => produkController.getProdukById({ params }, res),
            res => produkController.postProduk({ body: { ...newProdukPayload } }, res),
            res => produkController.putProduk({ params, body: { ...newProdukPayload } }, res),
            res => produkController.deleteProduk({ params }, res)
        ];

        for (const call of calls) {
            const res = createResponse();
            await call(res);
            expect(res.statusCode).toBe(500);
        }
    });
});
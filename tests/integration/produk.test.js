import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const config = require('../../config');
const produkService = require('../../services/produk.service');
const { app } = require('../../app');
const { admin } = require('../fixtures/members');
const { cuciKering, newProdukPayload } = require('../fixtures/produk');

describe('produk API', () => {
    const original = {};

    beforeEach(() => {
        original.username = config.ADMIN_USERNAME;
        original.password = config.ADMIN_PASSWORD;
        config.ADMIN_USERNAME = admin.username;
        config.ADMIN_PASSWORD = admin.password;
    });

    afterEach(() => {
        config.ADMIN_USERNAME = original.username;
        config.ADMIN_PASSWORD = original.password;
    });

    async function loginAdmin() {
        const agent = request.agent(app);
        await agent.post('/api/admin/login').send(admin);
        return agent;
    }

    it('GET /api/produk dapat diakses publik', async () => {
        vi.spyOn(produkService, 'getAll').mockResolvedValue([cuciKering]);

        const response = await request(app).get('/api/produk');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([cuciKering]);
    });

    it('GET /api/produk/:id mengembalikan detail atau 404', async () => {
        const getById = vi.spyOn(produkService, 'getById').mockResolvedValue(cuciKering);
        expect((await request(app).get('/api/produk/1')).body).toEqual(cuciKering);

        getById.mockResolvedValue(undefined);
        expect((await request(app).get('/api/produk/99')).status).toBe(404);
    });

    it('PUT dan DELETE /api/produk/:id menolak request tanpa login admin', async () => {
        expect((await request(app).put('/api/produk/1').send(newProdukPayload)).status).toBe(401);
        expect((await request(app).delete('/api/produk/1')).status).toBe(401);
    });

    it('admin menambah, memperbarui, dan menghapus layanan', async () => {
        const create = vi.spyOn(produkService, 'create').mockResolvedValue(cuciKering);
        const update = vi.spyOn(produkService, 'update').mockResolvedValue({ ...cuciKering, harga: 15000 });
        vi.spyOn(produkService, 'delete').mockResolvedValue(1);
        const agent = await loginAdmin();

        const invalid = await agent.post('/api/produk').send({ ...newProdukPayload, nama: 'Cuci 2 Hari' });
        expect(invalid.status).toBe(400);
        expect(invalid.body.fields).toHaveProperty('nama');
        expect(create).not.toHaveBeenCalled();

        const invalidUpdate = await agent.put('/api/produk/1').send({ ...newProdukPayload, satuan: '1' });
        expect(invalidUpdate.status).toBe(400);
        expect(invalidUpdate.body.fields).toHaveProperty('satuan');
        expect(update).not.toHaveBeenCalled();

        expect((await agent.post('/api/produk').send(newProdukPayload)).status).toBe(201);

        const updated = await agent.put('/api/produk/1').send({ ...newProdukPayload, harga: 15000 });
        expect(updated.status).toBe(200);
        expect(updated.body.data.harga).toBe(15000);
        expect(update.mock.calls[0][0]).toBe('1');

        expect((await agent.delete('/api/produk/1')).status).toBe(200);
    });
});
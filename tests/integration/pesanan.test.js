import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const config = require('../../config');
const pesananService = require('../../services/pesanan.service');
const produkService = require('../../services/produk.service');
const { app } = require('../../app');
const { admin } = require('../fixtures/members');
const { orderPayload, pesananRow } = require('../fixtures/pesanan');

describe('pesanan API', () => {
    const original = {};

    beforeEach(() => {
        original.username = config.ADMIN_USERNAME;
        original.password = config.ADMIN_PASSWORD;
        config.ADMIN_USERNAME = admin.username;
        config.ADMIN_PASSWORD = admin.password;
        vi.spyOn(produkService, 'getAll').mockResolvedValue([{ nama: 'Cuci Kering', estimasi: '2 hari' }]);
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

    it('cek status invoice bersifat publik dan menyembunyikan data pribadi', async () => {
        vi.spyOn(pesananService, 'getByKodeInvoice').mockResolvedValue(pesananRow);

        const response = await request(app).get('/api/pesanan/TLK-1001');

        expect(response.status).toBe(200);
        expect(response.body.kode_invoice).toBe('TLK-1001');
        expect(response.body).not.toHaveProperty('nomor_hp');
        expect(response.body).not.toHaveProperty('alamat');
    });

    it('cek status invoice yang tidak ada mengembalikan 404', async () => {
        vi.spyOn(pesananService, 'getByKodeInvoice').mockResolvedValue(null);

        expect((await request(app).get('/api/pesanan/TLK-0000')).status).toBe(404);
    });

    it('daftar dan detail lengkap pesanan hanya untuk admin', async () => {
        vi.spyOn(pesananService, 'getAll').mockResolvedValue([pesananRow]);
        vi.spyOn(pesananService, 'getByKodeInvoice').mockResolvedValue(pesananRow);

        expect((await request(app).get('/api/pesanan')).status).toBe(401);
        expect((await request(app).get('/api/admin/pesanan/TLK-1001')).status).toBe(401);

        const agent = await loginAdmin();
        const list = await agent.get('/api/pesanan');
        const detail = await agent.get('/api/admin/pesanan/TLK-1001');

        expect(list.status).toBe(200);
        expect(list.body).toEqual([pesananRow]);
        expect(detail.status).toBe(200);
        expect(detail.body.nomor_hp).toBe(pesananRow.nomor_hp);
    });

    it('admin membuat pesanan melalui validasi dan pemilihan layanan', async () => {
        const create = vi.spyOn(pesananService, 'create').mockImplementation(async data => data);
        const agent = await loginAdmin();

        const invalid = await agent.post('/api/admin/pesanan').send({ ...orderPayload, nomor_hp: '123' });
        expect(invalid.status).toBe(400);
        expect(create).not.toHaveBeenCalled();

        const response = await agent.post('/api/admin/pesanan').send({ ...orderPayload, layanan: 'cuci kering' });
        expect(response.status).toBe(201);
        expect(response.body.data).toMatchObject({ layanan: 'Cuci Kering', member_id: null, status: 'Antrian Masuk' });
    });

    it('admin memperbarui status dan berat lalu menghapus pesanan', async () => {
        const update = vi.spyOn(pesananService, 'update').mockResolvedValue({ ...pesananRow, berat_kg: '2.5' });
        vi.spyOn(pesananService, 'delete').mockResolvedValue(1);
        const agent = await loginAdmin();

        const invalid = await agent.put('/api/pesanan/TLK-1001').send({ status: 'Status lain' });
        expect(invalid.status).toBe(400);

        const updated = await agent.put('/api/pesanan/TLK-1001').send({ status: 'Sedang Dicuci', berat_kg: 2.5 });
        expect(updated.status).toBe(200);
        expect(update).toHaveBeenCalledWith('TLK-1001', { status: 'Sedang Dicuci', berat_kg: '2.5' });

        expect((await request(app).delete('/api/pesanan/TLK-1001')).status).toBe(401);
        expect((await agent.delete('/api/pesanan/TLK-1001')).status).toBe(200);
    });
});

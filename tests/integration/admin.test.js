import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const config = require('../../config');
const produkService = require('../../services/produk.service');
const memberService = require('../../services/member.service');
const { app } = require('../../app');
const { admin, member } = require('../fixtures/members');
const { newProdukPayload } = require('../fixtures/produk');

describe('admin auth API', () => {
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

    it('mengembalikan 503 saat kredensial admin belum dikonfigurasi', async () => {
        config.ADMIN_USERNAME = '';
        config.ADMIN_PASSWORD = '';

        const response = await request(app).post('/api/admin/login').send(admin);

        expect(response.status).toBe(503);
    });

    it('menolak endpoint terproteksi tanpa sesi', async () => {
        expect((await request(app).post('/api/produk').send({})).status).toBe(401);
        expect((await request(app).post('/api/pesanan').send({})).status).toBe(401);
        expect((await request(app).put('/api/pesanan/TLK-1001').send({ berat_kg: 2.5 })).status).toBe(401);
    });

    it('menolak password yang salah', async () => {
        const response = await request(app)
            .post('/api/admin/login')
            .send({ username: admin.username, password: 'wrong-password' });

        expect(response.status).toBe(401);
    });

    it('login, membuat produk, lalu logout mengakhiri sesi', async () => {
        const create = vi.spyOn(produkService, 'create').mockResolvedValue({ id: 1, ...newProdukPayload });
        const agent = request.agent(app);

        expect((await agent.post('/api/admin/login').send(admin)).status).toBe(200);
        expect((await agent.get('/api/admin/session')).status).toBe(200);

        const productResponse = await agent.post('/api/produk').send(newProdukPayload);
        expect(productResponse.status).toBe(201);
        expect(productResponse.body.success).toBe(true);
        expect(create).toHaveBeenCalledOnce();

        expect((await agent.post('/api/admin/logout')).status).toBe(200);
        expect((await agent.get('/api/admin/session')).status).toBe(401);
    });

    it('daftar member hanya dapat diakses admin yang login', async () => {
        vi.spyOn(memberService, 'getAll').mockResolvedValue([member]);

        expect((await request(app).get('/api/admin/members')).status).toBe(401);

        const agent = request.agent(app);
        await agent.post('/api/admin/login').send(admin);
        const response = await agent.get('/api/admin/members');

        expect(response.status).toBe(200);
        expect(response.body.data).toEqual([member]);
    });
});

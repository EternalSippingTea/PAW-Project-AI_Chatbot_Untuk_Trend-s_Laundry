import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const config = require('../../../config');
const produkService = require('../../../services/produk.service');
const pesananService = require('../../../services/pesanan.service');
const memberService = require('../../../services/member.service');
const { app } = require('../../../app');
const { admin, registerPayload } = require('../../fixtures/members');
const { newProdukPayload } = require('../../fixtures/produk');
const { pesananRow } = require('../../fixtures/pesanan');

describe('Week 12 — validasi input server-side', () => {
    const original = {};
    let createProduk;
    let updatePesanan;
    let createMember;

    beforeEach(() => {
        original.username = config.ADMIN_USERNAME;
        original.password = config.ADMIN_PASSWORD;
        config.ADMIN_USERNAME = admin.username;
        config.ADMIN_PASSWORD = admin.password;

        createProduk = vi.spyOn(produkService, 'create').mockImplementation(async data => ({ id: 1, ...data }));
        vi.spyOn(produkService, 'getById').mockResolvedValue(undefined);
        vi.spyOn(produkService, 'getAll').mockResolvedValue([{ nama: 'Cuci Kering', estimasi: '2 hari' }]);
        updatePesanan = vi.spyOn(pesananService, 'update').mockResolvedValue(pesananRow);
        vi.spyOn(pesananService, 'getByKodeInvoice').mockResolvedValue(null);
        vi.spyOn(memberService, 'getByPhone').mockResolvedValue(null);
        createMember = vi.spyOn(memberService, 'create').mockImplementation(async data => ({ id: 1, ...data }));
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

    describe('angka yang sangat besar', () => {
        it('menolak harga layanan di atas Rp 100.000.000', async () => {
            const agent = await loginAdmin();
            const response = await agent.post('/api/produk').send({ ...newProdukPayload, harga: 999999999999 });

            expect(response.status).toBe(400);
            expect(response.body.fields.harga).toMatch(/maksimal/i);
            expect(createProduk).not.toHaveBeenCalled();
        });

        it('menolak berat cucian melebihi batas kolom DECIMAL(8,2)', async () => {
            const agent = await loginAdmin();
            const response = await agent.put('/api/pesanan/TLK-1001').send({ berat_kg: 99999999 });

            expect(response.status).toBe(400);
            expect(response.body.fields.berat_kg).toBeDefined();
            expect(updatePesanan).not.toHaveBeenCalled();
        });

        it('menolak ID produk di luar rentang INTEGER PostgreSQL', async () => {
            const response = await request(app).get('/api/produk/99999999999');

            expect(response.status).toBe(400);
            expect(produkService.getById).not.toHaveBeenCalled();
        });
    });

    describe('satu field dikosongkan', () => {
        it('menolak layanan tanpa satuan dan menyebutkan field yang salah', async () => {
            const agent = await loginAdmin();
            const response = await agent.post('/api/produk').send({ ...newProdukPayload, satuan: '' });

            expect(response.status).toBe(400);
            expect(Object.keys(response.body.fields)).toEqual(['satuan']);
            expect(createProduk).not.toHaveBeenCalled();
        });

        it('menolak registrasi member dengan alamat berisi spasi saja', async () => {
            const response = await request(app)
                .post('/api/member/register')
                .send({ ...registerPayload, alamat: '      ' });

            expect(response.status).toBe(400);
            expect(response.body.fields.alamat).toBeDefined();
            expect(createMember).not.toHaveBeenCalled();
        });
    });

    describe('tipe data tidak sesuai', () => {
        it.each([
            ['teks', 'abc'],
            ['boolean', true],
            ['array', [15000]],
            ['object', { nilai: 15000 }]
        ])('menolak harga bertipe %s', async (_label, harga) => {
            const agent = await loginAdmin();
            const response = await agent.post('/api/produk').send({ ...newProdukPayload, harga });

            expect(response.status).toBe(400);
            expect(response.body.fields.harga).toBeDefined();
            expect(createProduk).not.toHaveBeenCalled();
        });

        it('menolak nama member berupa angka atau array', async () => {
            const asNumber = await request(app).post('/api/member/register').send({ ...registerPayload, nama: 12345 });
            const asArray = await request(app).post('/api/member/register').send({ ...registerPayload, nama: ['Farhan'] });

            expect(asNumber.status).toBe(400);
            expect(asArray.status).toBe(400);
            expect(createMember).not.toHaveBeenCalled();
        });

        it('menolak ID produk dan kode invoice yang formatnya salah', async () => {
            expect((await request(app).get('/api/produk/abc')).status).toBe(400);
            expect((await request(app).get('/api/produk/-1')).status).toBe(400);
            expect((await request(app).get('/api/produk/1.5')).status).toBe(400);
            expect((await request(app).get('/api/pesanan/INV-1234')).status).toBe(400);
            expect((await request(app).get('/api/pesanan/TLK-12345')).status).toBe(400);
            expect(produkService.getById).not.toHaveBeenCalled();
            expect(pesananService.getByKodeInvoice).not.toHaveBeenCalled();
        });

        it('menormalkan variasi penulisan kode invoice yang valid', async () => {
            await request(app).get('/api/pesanan/tlk%201234');

            expect(pesananService.getByKodeInvoice).toHaveBeenCalledWith('TLK-1234');
        });
    });

    describe('input kosong dikirim langsung tanpa frontend', () => {
        it('menolak body kosong pada endpoint tulis', async () => {
            const agent = await loginAdmin();

            const produk = await agent.post('/api/produk').send({});
            const member = await request(app).post('/api/member/register').send({});
            const chat = await request(app).post('/api/chat').send({});
            const login = await request(app).post('/api/admin/login').send({});

            expect(produk.status).toBe(400);
            expect(Object.keys(produk.body.fields)).toEqual(expect.arrayContaining(['nama', 'harga', 'satuan', 'estimasi']));
            expect(member.status).toBe(400);
            expect(chat.status).toBe(400);
            expect(login.status).toBe(400);
            expect(createProduk).not.toHaveBeenCalled();
            expect(createMember).not.toHaveBeenCalled();
        });

        it('menolak body yang bukan objek JSON', async () => {
            const response = await request(app)
                .post('/api/member/register')
                .set('Content-Type', 'application/json')
                .send('["bukan", "objek"]');

            expect(response.status).toBe(400);
        });

        it('menolak username/password admin yang terlalu panjang', async () => {
            const response = await request(app)
                .post('/api/admin/login')
                .send({ username: 'a'.repeat(101), password: 'x'.repeat(12) });

            expect(response.status).toBe(400);
        });
    });
});
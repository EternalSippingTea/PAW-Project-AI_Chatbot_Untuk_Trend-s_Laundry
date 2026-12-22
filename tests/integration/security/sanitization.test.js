// Week 12 — Pengujian sanitasi input.
// Yang diperiksa adalah nilai yang benar-benar diteruskan ke service
// (sebelum disimpan ke database), dibandingkan dengan nilai yang dikirim pengguna.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const config = require('../../../config');
const produkService = require('../../../services/produk.service');
const pesananService = require('../../../services/pesanan.service');
const memberService = require('../../../services/member.service');
const geminiService = require('../../../services/gemini.service');
const { geminiResult } = require('../../fixtures/gemini');
const { app } = require('../../../app');
const { admin, registerPayload } = require('../../fixtures/members');
const { newProdukPayload } = require('../../fixtures/produk');
const { orderPayload } = require('../../fixtures/pesanan');

describe('Week 12 — sanitasi input', () => {
    const original = {};
    let createProduk;
    let createPesanan;
    let createMember;

    beforeEach(() => {
        original.username = config.ADMIN_USERNAME;
        original.password = config.ADMIN_PASSWORD;
        config.ADMIN_USERNAME = admin.username;
        config.ADMIN_PASSWORD = admin.password;

        createProduk = vi.spyOn(produkService, 'create').mockImplementation(async data => ({ id: 1, ...data }));
        vi.spyOn(produkService, 'getAll').mockResolvedValue([{ nama: 'Cuci Kering', estimasi: '2 hari' }]);
        createPesanan = vi.spyOn(pesananService, 'create').mockImplementation(async data => data);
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

    it('merapikan spasi di depan, belakang, dan tengah nama', async () => {
        const response = await request(app)
            .post('/api/member/register')
            .send({ ...registerPayload, nama: '   Rizki    Ramadan   ' });

        expect(response.status).toBe(201);
        expect(createMember.mock.calls[0][0].nama).toBe('Rizki Ramadan');
    });

    it('menolak markup HTML pada kolom nama (validasi whitelist)', async () => {
        const response = await request(app)
            .post('/api/member/register')
            .send({ ...registerPayload, nama: '<b>test</b>' });

        expect(response.status).toBe(400);
        expect(response.body.fields.nama).toBeDefined();
        expect(createMember).not.toHaveBeenCalled();
    });

    it('membuang tag HTML pada alamat dan catatan pesanan, teksnya tetap tersimpan', async () => {
        const agent = await loginAdmin();
        const response = await agent.post('/api/admin/pesanan').send({
            ...orderPayload,
            alamat: '  Jl. <b>Mawar</b>   No. 7  ',
            catatan: '<b>test</b>\n\n\n\nJangan dicampur <script>alert(1)</script>'
        });

        expect(response.status).toBe(201);
        const saved = createPesanan.mock.calls[0][0];
        expect(saved.alamat).toBe('Jl. Mawar No. 7');
        expect(saved.catatan).toBe('test\n\nJangan dicampur alert(1)');
    });

    it('membersihkan deskripsi layanan tanpa mengubah teks yang valid', async () => {
        const agent = await loginAdmin();
        const response = await agent.post('/api/produk').send({
            ...newProdukPayload,
            deskripsi: '<img src=x onerror=alert(1)>Suhu air < 30 derajat',
            satuan: '  kg  '
        });

        expect(response.status).toBe(201);
        const saved = createProduk.mock.calls[0][0];
        expect(saved.deskripsi).toBe('Suhu air < 30 derajat');
        expect(saved.satuan).toBe('kg');
    });

    it('menyimpan catatan kosong jika isinya hanya tag HTML (catatan bersifat opsional)', async () => {
        const agent = await loginAdmin();
        await agent.post('/api/admin/pesanan').send({ ...orderPayload, catatan: '<b></b>' });

        expect(createPesanan.mock.calls[0][0].catatan).toBe('');
    });

    it('menolak alamat yang hanya berisi tag HTML', async () => {
        const response = await request(app)
            .post('/api/member/register')
            .send({ ...registerPayload, alamat: '<b></b><i></i>' });

        expect(response.status).toBe(400);
        expect(response.body.fields.alamat).toBeDefined();
    });

    it('meneruskan pesan chat yang sudah dirapikan tanpa menghapus teksnya', async () => {
        const generateReply = vi.spyOn(geminiService, 'generateReplyWithMetrics').mockResolvedValue(geminiResult('ok'));

        await request(app).post('/api/chat').send({ message: '   apa   itu tag <b>?\u0000  ' });

        expect(generateReply.mock.calls[0][0]).toBe('apa itu tag <b>?');
    });
});

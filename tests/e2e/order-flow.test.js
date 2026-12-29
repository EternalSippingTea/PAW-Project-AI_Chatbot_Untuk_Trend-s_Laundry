import { describe, it, expect, beforeAll, afterAll } from 'vitest';
const request = require('supertest');
const { startServer, ADMIN } = require('./server');

const MEMBER = {
    nama: 'Budi Santoso',
    nomor_hp: '081234567890',
    alamat: 'Jalan Melati No. 5',
    password: 'password-member-e2e',
    konfirmasi_password: 'password-member-e2e'
};
const PRODUK = { nama: 'Cuci Setrika', harga: 8000, satuan: 'kg', estimasi: '2 hari', deskripsi: 'Pakaian harian' };

// Skenario berurutan: setiap langkah memakai data dari langkah sebelumnya.
describe('alur pemesanan dari awal hingga selesai', () => {
    let server;
    let admin;
    let member;
    let kodeInvoice;

    beforeAll(async () => {
        server = await startServer();
        admin = request.agent(server.url);
        member = request.agent(server.url);
    });

    afterAll(async () => {
        await server?.stop();
    });

    it('halaman dan pemeriksaan kesehatan dapat diakses', async () => {
        for (const path of ['/', '/pemesanan', '/admin', '/health', '/ready']) {
            expect((await request(server.url).get(path)).status, path).toBe(200);
        }
    });

    it('admin login lalu menambahkan layanan', async () => {
        expect((await admin.post('/api/admin/login').send({ ...ADMIN, password: 'salah' })).status).toBe(401);
        expect((await admin.post('/api/admin/login').send(ADMIN)).status).toBe(200);

        const rejected = await admin.post('/api/produk').send({ ...PRODUK, harga: 0 });
        expect(rejected.status).toBe(400);
        expect(rejected.body.fields).toHaveProperty('harga');

        expect((await admin.post('/api/produk').send(PRODUK)).status).toBe(201);
        const products = await request(server.url).get('/api/produk');
        expect(products.body).toHaveLength(1);
    });

    it('pengunjung harus menjadi member sebelum memesan', async () => {
        const order = { alamat: MEMBER.alamat, layanan: PRODUK.nama };
        expect((await request(server.url).post('/api/pesanan').send(order)).status).toBe(401);

        const invalid = await member.post('/api/member/register').send({ ...MEMBER, nomor_hp: '123' });
        expect(invalid.status).toBe(400);

        expect((await member.post('/api/member/register').send(MEMBER)).status).toBe(201);
        expect((await request(server.url).post('/api/member/register').send(MEMBER)).status).toBe(409);

        const { rows } = await server.query('SELECT password_hash FROM member');
        expect(rows).toHaveLength(1);
        expect(rows[0].password_hash).toMatch(/^scrypt\$/);
    });

    it('member membuat pesanan dan data tersimpan di database', async () => {
        const order = {
            nama_pelanggan: MEMBER.nama,
            nomor_hp: MEMBER.nomor_hp,
            alamat: MEMBER.alamat,
            layanan: PRODUK.nama
        };
        const rejected = await member.post('/api/pesanan').send({ ...order, layanan: 'Cuci Mobil' });
        expect(rejected.status).toBe(400);
        expect((await server.query('SELECT * FROM pesanan')).rows).toHaveLength(0);

        const created = await member.post('/api/pesanan').send(order);
        expect(created.status).toBe(201);
        kodeInvoice = created.body.data.kode_invoice;
        expect(kodeInvoice).toMatch(/^TLK-\d{4}$/);

        const { rows } = await server.query('SELECT * FROM pesanan WHERE kode_invoice = $1', [kodeInvoice]);
        expect(rows[0]).toMatchObject({ nama_pelanggan: MEMBER.nama, status: 'Antrian Masuk', estimasi: '2 hari' });
    });

    it('admin memperbarui pesanan dan pelanggan melihat status terbaru', async () => {
        const invalid = await admin.put(`/api/pesanan/${kodeInvoice}`).send({ status: 'Status lain' });
        expect(invalid.status).toBe(400);

        const updated = await admin.put(`/api/pesanan/${kodeInvoice}`).send({ status: 'Siap Diambil', berat_kg: 2.5 });
        expect(updated.status).toBe(200);

        const status = await request(server.url).get(`/api/pesanan/${kodeInvoice}`);
        expect(status.body).toMatchObject({ status: 'Siap Diambil', berat_kg: '2.50' });
        expect(status.body).not.toHaveProperty('nomor_hp');
    });

    it('chatbot membalas pesan dan menolak pesan kosong', async () => {
        const reply = await request(server.url).post('/api/chat').send({ message: 'Berapa harganya?' });
        expect(reply.status).toBe(200);
        expect(reply.body.data.reply).toBe('Jawaban tiruan');
        expect((await request(server.url).post('/api/chat').send({ message: ' ' })).status).toBe(400);
    });

    it('admin menghapus pesanan', async () => {
        expect((await admin.delete(`/api/pesanan/${kodeInvoice}`)).status).toBe(200);
        expect((await request(server.url).get(`/api/pesanan/${kodeInvoice}`)).status).toBe(404);
        expect((await server.query('SELECT * FROM pesanan')).rows).toHaveLength(0);
    });

    it('tidak ada error 5xx dan log tidak memuat data sensitif', async () => {
        await admin.get('/api/pesanan').query({ q: MEMBER.nomor_hp });
        const metrics = await admin.get('/api/metrics');
        expect(metrics.status).toBe(200);
        expect(metrics.body.data.error_5xx).toBe(0);

        const logs = server.logs();
        expect(logs).toContain('"request_id":"req-');
        for (const secret of [MEMBER.password, MEMBER.nomor_hp, ADMIN.password]) {
            expect(logs).not.toContain(secret);
        }
    });
});

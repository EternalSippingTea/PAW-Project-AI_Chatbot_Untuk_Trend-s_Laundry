import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const config = require('../../config');
const pesananService = require('../../services/pesanan.service');
const produkService = require('../../services/produk.service');
const { app } = require('../../app');
const { admin } = require('../fixtures/members');
const { orderPayload } = require('../fixtures/pesanan');

const TOKEN = '123:rahasia';

// Hanya jaringan ke Telegram dan database yang ditiru; controller, notifikasi,
// dan TelegramService yang dijalankan adalah kode asli.
describe('notifikasi Telegram saat pesanan dibuat', () => {
    const original = {};
    let agent;

    beforeEach(async () => {
        original.username = config.ADMIN_USERNAME;
        original.password = config.ADMIN_PASSWORD;
        config.ADMIN_USERNAME = admin.username;
        config.ADMIN_PASSWORD = admin.password;
        vi.stubEnv('TELEGRAM_BOT_TOKEN', TOKEN);
        vi.stubEnv('TELEGRAM_CHAT_ID', '42');
        vi.spyOn(produkService, 'getAll').mockResolvedValue([{ nama: 'Cuci Kering', estimasi: '2 hari' }]);
        agent = request.agent(app);
        await agent.post('/api/admin/login').send(admin);
    });

    afterEach(() => {
        config.ADMIN_USERNAME = original.username;
        config.ADMIN_PASSWORD = original.password;
    });

    function mockTelegram(implementation) {
        const fetchMock = vi.fn(implementation);
        vi.stubGlobal('fetch', fetchMock);
        return fetchMock;
    }

    it('mengirim data pesanan ke chat admin setelah pesanan tersimpan', async () => {
        const fetchMock = mockTelegram(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, result: {} }) }));
        vi.spyOn(pesananService, 'create').mockImplementation(async data => data);

        const response = await agent.post('/api/admin/pesanan').send(orderPayload);

        expect(response.status).toBe(201);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, options] = fetchMock.mock.calls[0];
        const body = JSON.parse(options.body);
        expect(url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
        expect(body.chat_id).toBe('42');
        expect(body.text).toContain('PESANAN BARU');
        expect(body.text).toContain(response.body.data.kode_invoice);
        expect(body.text).toContain(orderPayload.nama_pelanggan);
        expect(body.text).not.toContain(orderPayload.alamat);
    });

    it('tidak mengirim notifikasi jika pesanan ditolak atau gagal disimpan', async () => {
        const fetchMock = mockTelegram();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(pesananService, 'create').mockRejectedValue(new Error('database mati'));

        expect((await agent.post('/api/admin/pesanan').send({ ...orderPayload, nomor_hp: '1' })).status).toBe(400);
        expect((await agent.post('/api/admin/pesanan').send(orderPayload)).status).toBe(500);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('pesanan tetap berhasil saat Telegram gagal, dan token tidak masuk log', async () => {
        mockTelegram(async url => { throw new Error(`gagal menghubungi ${url}`); });
        const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(pesananService, 'create').mockImplementation(async data => data);

        expect((await agent.post('/api/admin/pesanan').send(orderPayload)).status).toBe(201);
        await vi.waitFor(() => expect(errorLog).toHaveBeenCalled());
        expect(JSON.stringify(errorLog.mock.calls)).not.toContain(TOKEN);
    });

    it('respons pesanan tidak menunggu Telegram yang lambat', async () => {
        mockTelegram(() => new Promise(() => {}));
        vi.spyOn(pesananService, 'create').mockImplementation(async data => data);

        expect((await agent.post('/api/admin/pesanan').send(orderPayload)).status).toBe(201);
    });
});

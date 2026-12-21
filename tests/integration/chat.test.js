import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const produkService = require('../../services/produk.service');
const geminiService = require('../../services/gemini.service');
const { app } = require('../../app');
const { geminiResult, QUOTA_EXCEEDED_BODY } = require('../fixtures/gemini');

describe('chat API (route -> validasi -> controller -> service Gemini)', () => {
    let generate;

    beforeEach(() => {
        vi.spyOn(produkService, 'getAll').mockResolvedValue([]);
        vi.spyOn(console, 'info').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});
        generate = vi.spyOn(geminiService, 'generateReplyWithMetrics')
            .mockResolvedValue(geminiResult('Silakan lihat daftar layanan kami.'));
    });

    it('menolak pesan kosong sebelum memanggil Gemini', async () => {
        const response = await request(app).post('/api/chat').send({ message: '  ' });

        expect(response.status).toBe(400);
        expect(generate).not.toHaveBeenCalled();
    });

    it('mengembalikan balasan chatbot untuk pesan valid', async () => {
        const response = await request(app)
            .post('/api/chat')
            .send({ message: '  Bagaimana melihat layanan?  ' });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.reply).toBe('Silakan lihat daftar layanan kami.');
        expect(response.body.data.meta).toEqual({
            latency_ms: 1234,
            usage: { prompt_tokens: 410, output_tokens: 35, total_tokens: 445 }
        });
        expect(response.headers['server-timing']).toBe('gemini;dur=1234');
        expect(generate).toHaveBeenCalledWith('Bagaimana melihat layanan?', []);
    });

    it('menyajikan script chat di frontend', async () => {
        const response = await request(app).get('/js/home.js');

        expect(response.status).toBe(200);
        expect(response.text).toMatch(/api\/chat/);
    });
});

// Dua skenario Week 13 diuji lewat service Gemini yang asli; hanya `fetch` ke Google yang ditiru.
describe('chat API saat integrasi AI gagal', () => {
    beforeEach(() => {
        vi.spyOn(produkService, 'getAll').mockResolvedValue([]);
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubEnv('GEMINI_MODEL', 'gemini-test');
    });

    it('API key tidak tersedia: 503, tidak memanggil Google, tidak crash', async () => {
        vi.stubEnv('GEMINI_API_KEY', '');
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);

        const response = await request(app).post('/api/chat').send({ message: 'Berapa harga cuci?' });

        expect(response.status).toBe(503);
        expect(response.body).toEqual({ success: false, error: expect.stringMatching(/belum dikonfigurasi/) });
        expect(fetchMock).not.toHaveBeenCalled();

        // Aplikasi tetap melayani request berikutnya.
        const health = await request(app).get('/api/produk');
        expect(health.status).toBe(200);
    });

    it('kuota habis: 429 + Retry-After, tanpa jawaban palsu dan tanpa membocorkan key', async () => {
        vi.stubEnv('GEMINI_API_KEY', 'test-secret-key');
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: false,
            status: 429,
            json: async () => QUOTA_EXCEEDED_BODY
        }));

        const response = await request(app).post('/api/chat').send({ message: 'Berapa harga cuci?' });

        expect(response.status).toBe(429);
        expect(response.headers['retry-after']).toBe('37');
        expect(response.body).toEqual({ success: false, error: expect.stringMatching(/batas penggunaan/) });
        expect(response.body.data).toBeUndefined();
        expect(response.text).not.toMatch(/test-secret-key|RESOURCE_EXHAUSTED|quota/i);
    });
});

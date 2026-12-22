import { describe, it, expect, vi, beforeEach } from 'vitest';
const produkService = require('../../../services/produk.service');
const geminiService = require('../../../services/gemini.service');
const { GeminiRequestError } = geminiService;
const { GeminiConfigurationError } = require('../../../config/gemini');
const chatController = require('../../../controllers/chat.controller');
const { createResponse } = require('../../setup/mock-response');
const { cuciKering } = require('../../fixtures/produk');
const { geminiResult } = require('../../fixtures/gemini');

// Kata-kata yang tidak boleh sampai ke pengguna saat terjadi error.
const SENSITIVE = /\.env|api key|GEMINI_|secret|key details|RESOURCE_EXHAUSTED|generativelanguage/i;

async function postChatWithError(error) {
    vi.spyOn(produkService, 'getAll').mockResolvedValue([]);
    vi.spyOn(geminiService, 'generateReplyWithMetrics').mockRejectedValue(error);
    const res = createResponse();
    await chatController.postChat({ body: { message: 'Berapa tarifnya?' } }, res);
    return res;
}

describe('chat.controller postChat', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(console, 'info').mockImplementation(() => {});
    });

    it('mengirim pesan dan konteks produk ke Gemini lalu mengembalikan balasan + metrik', async () => {
        const products = [cuciKering];
        vi.spyOn(produkService, 'getAll').mockResolvedValue(products);
        const generate = vi.spyOn(geminiService, 'generateReplyWithMetrics')
            .mockResolvedValue(geminiResult('Layanan tersedia.'));
        const res = createResponse();

        await chatController.postChat({ body: { message: 'Apa layanan yang tersedia?' } }, res);

        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: {
                reply: 'Layanan tersedia.',
                meta: {
                    latency_ms: 1234,
                    usage: { prompt_tokens: 410, output_tokens: 35, total_tokens: 445 }
                }
            }
        });
        expect(res.headers['server-timing']).toBe('gemini;dur=1234');
        expect(generate).toHaveBeenCalledWith('Apa layanan yang tersedia?', products);
        expect(console.info).toHaveBeenCalledWith(expect.stringMatching(/latency=1234ms.*total=445/));
    });

    it('tetap berhasil bila provider tidak mengirim data token', async () => {
        vi.spyOn(produkService, 'getAll').mockResolvedValue([]);
        vi.spyOn(geminiService, 'generateReplyWithMetrics').mockResolvedValue(geminiResult('Ok.', null));
        const res = createResponse();

        await chatController.postChat({ body: { message: 'Halo' } }, res);

        expect(res.statusCode).toBe(200);
        expect(res.body.data.meta.usage).toBeNull();
    });

    it('API key tidak tersedia: 503 dengan pesan umum tanpa detail konfigurasi', async () => {
        const res = await postChatWithError(new GeminiConfigurationError('GEMINI_API_KEY belum dikonfigurasi. key details'));

        expect(res.statusCode).toBe(503);
        expect(res.body).toEqual({ success: false, error: expect.stringMatching(/belum dikonfigurasi/) });
        expect(JSON.stringify(res.body)).not.toMatch(SENSITIVE);
    });

    it('kuota habis (429): status 429 + Retry-After, tanpa pesan asli Google', async () => {
        const res = await postChatWithError(new GeminiRequestError(
            'Gemini mengembalikan status HTTP 429 (RESOURCE_EXHAUSTED).',
            'GEMINI_QUOTA_EXCEEDED',
            429,
            { providerStatus: 'RESOURCE_EXHAUSTED', retryAfterSeconds: 37 }
        ));

        expect(res.statusCode).toBe(429);
        expect(res.headers['retry-after']).toBe('37');
        expect(res.body.error).toMatch(/batas penggunaan/);
        expect(JSON.stringify(res.body)).not.toMatch(SENSITIVE);
    });

    it('kuota habis tanpa info retry: tidak mengirim header Retry-After', async () => {
        const res = await postChatWithError(new GeminiRequestError('HTTP 429', 'GEMINI_QUOTA_EXCEEDED', 429));

        expect(res.statusCode).toBe(429);
        expect(res.headers['retry-after']).toBeUndefined();
    });

    it('timeout: 504 dengan pesan untuk mencoba lagi', async () => {
        const res = await postChatWithError(new GeminiRequestError('timeout', 'GEMINI_TIMEOUT'));

        expect(res.statusCode).toBe(504);
        expect(res.body.error).toMatch(/terlalu lama/);
    });

    it.each([400, 401, 403, 404])('API key/model ditolak (%i): 502 tanpa menyebut .env atau API key', async status => {
        const res = await postChatWithError(new GeminiRequestError(`HTTP ${status}`, 'GEMINI_HTTP_ERROR', status));

        expect(res.statusCode).toBe(502);
        expect(res.body.error).toMatch(/hubungi pengelola/);
        expect(JSON.stringify(res.body)).not.toMatch(SENSITIVE);
    });

    it.each([500, 503])('Gemini sibuk (%i): 503', async status => {
        const res = await postChatWithError(new GeminiRequestError(`HTTP ${status}`, 'GEMINI_HTTP_ERROR', status));

        expect(res.statusCode).toBe(503);
        expect(res.body.error).toMatch(/sedang sibuk/);
    });

    it('gangguan jaringan: 502 dengan pesan umum', async () => {
        const res = await postChatWithError(new GeminiRequestError('Tidak dapat terhubung', 'GEMINI_UNAVAILABLE'));

        expect(res.statusCode).toBe(502);
        expect(res.body.error).toMatch(/tidak tersedia/);
    });

    it('detail error tetap dicatat di log server', async () => {
        await postChatWithError(new GeminiRequestError('HTTP 429', 'GEMINI_QUOTA_EXCEEDED', 429, {
            providerStatus: 'RESOURCE_EXHAUSTED'
        }));

        expect(console.error).toHaveBeenCalledWith(
            expect.any(String), 'HTTP 429', 'GEMINI_QUOTA_EXCEEDED', 'RESOURCE_EXHAUSTED'
        );
    });
});

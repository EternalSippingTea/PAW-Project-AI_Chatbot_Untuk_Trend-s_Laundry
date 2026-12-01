import { describe, it, expect, vi, beforeEach } from 'vitest';
const produkService = require('../../../services/produk.service');
const geminiService = require('../../../services/gemini.service');
const { GeminiConfigurationError } = require('../../../config/gemini');
const chatController = require('../../../controllers/chat.controller');
const { createResponse } = require('../../setup/mock-response');
const { cuciKering } = require('../../fixtures/produk');

describe('chat.controller postChat', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('mengirim pesan dan konteks produk ke Gemini lalu mengembalikan balasan', async () => {
        const products = [cuciKering];
        vi.spyOn(produkService, 'getAll').mockResolvedValue(products);
        const generateReply = vi.spyOn(geminiService, 'generateReply').mockResolvedValue('Layanan tersedia.');
        const res = createResponse();

        await chatController.postChat({ body: { message: 'Apa layanan yang tersedia?' } }, res);

        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({ success: true, data: { reply: 'Layanan tersedia.' } });
        expect(generateReply).toHaveBeenCalledWith('Apa layanan yang tersedia?', products);
    });

    it('mengembalikan 503 untuk error konfigurasi tanpa membocorkan detail', async () => {
        vi.spyOn(produkService, 'getAll').mockResolvedValue([]);
        vi.spyOn(geminiService, 'generateReply').mockRejectedValue(new GeminiConfigurationError('key details'));
        const res = createResponse();

        await chatController.postChat({ body: { message: 'Berapa tarifnya?' } }, res);

        expect(res.statusCode).toBe(503);
        expect(res.body.error).toMatch(/belum dikonfigurasi/);
        expect(JSON.stringify(res.body)).not.toMatch(/key details/);
    });

    it('menjelaskan penolakan akses Gemini (403) tanpa detail sensitif', async () => {
        const error = Object.assign(new Error('Gemini mengembalikan status HTTP 403.'), {
            status: 403,
            code: 'GEMINI_HTTP_ERROR'
        });
        vi.spyOn(produkService, 'getAll').mockResolvedValue([]);
        vi.spyOn(geminiService, 'generateReply').mockRejectedValue(error);
        const res = createResponse();

        await chatController.postChat({ body: { message: 'Berapa tarifnya?' } }, res);

        expect(res.statusCode).toBe(502);
        expect(res.body.error).toMatch(/API key dan akses Generative Language API/);
        expect(JSON.stringify(res.body)).not.toMatch(/secret|key details/i);
    });

    it('menjelaskan gangguan kapasitas sementara dari Gemini (503)', async () => {
        const error = Object.assign(new Error('Gemini sedang mengalami lonjakan permintaan.'), { status: 503 });
        vi.spyOn(produkService, 'getAll').mockResolvedValue([]);
        vi.spyOn(geminiService, 'generateReply').mockRejectedValue(error);
        const res = createResponse();

        await chatController.postChat({ body: { message: 'Berapa jam bukanya?' } }, res);

        expect(res.statusCode).toBe(502);
        expect(res.body.error).toMatch(/lonjakan permintaan/);
    });
});

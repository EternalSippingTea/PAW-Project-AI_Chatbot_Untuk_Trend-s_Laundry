import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const produkService = require('../../services/produk.service');
const geminiService = require('../../services/gemini.service');
const { app } = require('../../app');

describe('chat API (route -> validasi -> controller -> service Gemini)', () => {
    let generateReply;

    beforeEach(() => {
        vi.spyOn(produkService, 'getAll').mockResolvedValue([]);
        generateReply = vi.spyOn(geminiService, 'generateReply')
            .mockResolvedValue('Silakan lihat daftar layanan kami.');
    });

    it('menolak pesan kosong sebelum memanggil Gemini', async () => {
        const response = await request(app).post('/api/chat').send({ message: '  ' });

        expect(response.status).toBe(400);
        expect(generateReply).not.toHaveBeenCalled();
    });

    it('mengembalikan balasan chatbot untuk pesan valid', async () => {
        const response = await request(app)
            .post('/api/chat')
            .send({ message: '  Bagaimana melihat layanan?  ' });

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            success: true,
            data: { reply: 'Silakan lihat daftar layanan kami.' }
        });
        expect(generateReply).toHaveBeenCalledWith('Bagaimana melihat layanan?', []);
    });

    it('menyajikan script chat di frontend', async () => {
        const response = await request(app).get('/js/home.js');

        expect(response.status).toBe(200);
        expect(response.text).toMatch(/api\/chat/);
    });
});

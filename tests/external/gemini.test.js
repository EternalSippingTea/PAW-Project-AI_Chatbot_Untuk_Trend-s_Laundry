import { describe, it, expect } from 'vitest';
require('dotenv').config();
const geminiService = require('../../services/gemini.service');
const { cuciKering } = require('../fixtures/produk');

describe('Gemini API sungguhan', () => {
    it('mengembalikan balasan teks yang tidak kosong', async () => {
        const reply = await geminiService.generateReply(
            'Berapa harga layanan Cuci Kering per kg? Jawab singkat.',
            [cuciKering]
        );

        expect(typeof reply).toBe('string');
        expect(reply.trim().length).toBeGreaterThan(0);
    });
});

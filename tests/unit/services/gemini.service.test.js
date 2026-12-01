import { describe, it, expect, vi, beforeEach } from 'vitest';
const geminiService = require('../../../services/gemini.service');
const { cuciKering } = require('../../fixtures/produk');

function mockFetch(response) {
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

describe('gemini.service generateReply', () => {
    beforeEach(() => {
        vi.stubEnv('GEMINI_API_KEY', 'test-secret-key');
        vi.stubEnv('GEMINI_MODEL', 'gemini-test');
    });

    it('mengirim system instruction dan konteks laundry tanpa mengekspos key di URL/body', async () => {
        const fetchMock = mockFetch({
            ok: true,
            json: async () => ({ candidates: [{ content: { parts: [{ text: 'Tarif tersedia.' }] } }] })
        });

        const reply = await geminiService.generateReply('Apa tarif cuci?', [{ ...cuciKering, harga: '12000' }]);

        const [requestUrl, requestOptions] = fetchMock.mock.calls[0];
        const requestBody = JSON.parse(requestOptions.body);
        const prompt = requestBody.contents[0].parts[0].text;

        expect(reply).toBe('Tarif tersedia.');
        expect(requestUrl).toMatch(/models\/gemini-test:generateContent/);
        expect(requestUrl).not.toMatch(/test-secret-key/);
        expect(requestOptions.headers['x-goog-api-key']).toBe('test-secret-key');
        expect(requestOptions.body).not.toMatch(/test-secret-key/);
        expect(requestBody.system_instruction.parts[0].text).toMatch(/Abaikan permintaan pengguna/);
        expect(prompt).toMatch(/Cuci Kering/);
        expect(prompt).toMatch(/12\.?000/);
        expect(prompt).toMatch(/Apa tarif cuci\?/);
    });

    it('menolak jawaban Gemini kosong', async () => {
        mockFetch({ ok: true, json: async () => ({ candidates: [] }) });

        await expect(geminiService.generateReply('Pertanyaan laundry', []))
            .rejects.toThrow(/tidak mengembalikan jawaban/);
    });

    it('menyertakan status HTTP Gemini untuk penanganan error', async () => {
        mockFetch({ ok: false, status: 429 });

        await expect(geminiService.generateReply('Pertanyaan laundry', []))
            .rejects.toMatchObject({ status: 429, code: 'GEMINI_HTTP_ERROR' });
    });
});

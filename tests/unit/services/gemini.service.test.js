import { describe, it, expect, vi, beforeEach } from 'vitest';
const geminiService = require('../../../services/gemini.service');
const { GeminiConfigurationError } = require('../../../config/gemini');
const { cuciKering } = require('../../fixtures/produk');
const { QUOTA_EXCEEDED_BODY } = require('../../fixtures/gemini');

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
        mockFetch({ ok: false, status: 403, json: async () => ({ error: { status: 'PERMISSION_DENIED' } }) });

        await expect(geminiService.generateReply('Pertanyaan laundry', []))
            .rejects.toMatchObject({ status: 403, code: 'GEMINI_HTTP_ERROR', providerStatus: 'PERMISSION_DENIED' });
    });

    it('membaca body error kuota habis (429) beserta waktu retry', async () => {
        mockFetch({ ok: false, status: 429, json: async () => QUOTA_EXCEEDED_BODY });

        await expect(geminiService.generateReply('Pertanyaan laundry', []))
            .rejects.toMatchObject({
                status: 429,
                code: 'GEMINI_QUOTA_EXCEEDED',
                providerStatus: 'RESOURCE_EXHAUSTED',
                retryAfterSeconds: 37
            });
    });

    it('tetap melempar error HTTP walau body error bukan JSON', async () => {
        mockFetch({ ok: false, status: 429, json: async () => { throw new SyntaxError('bukan JSON'); } });

        await expect(geminiService.generateReply('Pertanyaan laundry', []))
            .rejects.toMatchObject({ status: 429, providerStatus: null, retryAfterSeconds: null });
    });

    it('membedakan timeout dari gangguan jaringan biasa', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError')));
        await expect(geminiService.generateReply('Pertanyaan laundry', []))
            .rejects.toMatchObject({ code: 'GEMINI_TIMEOUT' });

        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
        await expect(geminiService.generateReply('Pertanyaan laundry', []))
            .rejects.toMatchObject({ code: 'GEMINI_UNAVAILABLE' });
    });

    it('melempar GeminiConfigurationError sebelum request bila API key kosong', async () => {
        vi.stubEnv('GEMINI_API_KEY', '');
        const fetchMock = mockFetch({ ok: true });

        await expect(geminiService.generateReply('Pertanyaan laundry', []))
            .rejects.toBeInstanceOf(GeminiConfigurationError);
        expect(fetchMock).not.toHaveBeenCalled();
    });
});

describe('gemini.service generateReplyWithMetrics', () => {
    beforeEach(() => {
        vi.stubEnv('GEMINI_API_KEY', 'test-secret-key');
        vi.stubEnv('GEMINI_MODEL', 'gemini-test');
    });

    it('mengembalikan latency, finishReason, dan jumlah token dari usageMetadata', async () => {
        mockFetch({
            ok: true,
            json: async () => ({
                candidates: [{ content: { parts: [{ text: 'Jawaban.' }] }, finishReason: 'STOP' }],
                usageMetadata: { promptTokenCount: 420, candidatesTokenCount: 30, totalTokenCount: 450 }
            })
        });

        const { reply, metrics } = await geminiService.generateReplyWithMetrics('Halo', []);

        expect(reply).toBe('Jawaban.');
        expect(metrics).toMatchObject({
            model: 'gemini-test',
            finishReason: 'STOP',
            usage: { promptTokens: 420, outputTokens: 30, thoughtsTokens: null, totalTokens: 450 }
        });
        expect(Number.isInteger(metrics.latencyMs)).toBe(true);
        expect(metrics.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it('usage bernilai null bila provider tidak mengirim usageMetadata', async () => {
        mockFetch({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Ok' }] } }] }) });

        const { metrics } = await geminiService.generateReplyWithMetrics('Halo', []);

        expect(metrics.usage).toBeNull();
    });

    it('memakai GEMINI_API_BASE_URL di luar production (untuk server tiruan)', async () => {
        vi.stubEnv('GEMINI_API_BASE_URL', 'http://localhost:3999/abaikan-path');
        vi.stubEnv('NODE_ENV', 'test');
        const fetchMock = mockFetch({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Ok' }] } }] }) });

        await geminiService.generateReply('Halo', []);

        expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3999/v1beta/models/gemini-test:generateContent');
    });

    it('mengabaikan GEMINI_API_BASE_URL di production', async () => {
        vi.stubEnv('GEMINI_API_BASE_URL', 'http://localhost:3999');
        vi.stubEnv('NODE_ENV', 'production');
        const fetchMock = mockFetch({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Ok' }] } }] }) });

        await geminiService.generateReply('Halo', []);

        expect(fetchMock.mock.calls[0][0]).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\//);
    });

    it('menolak GEMINI_API_BASE_URL yang bukan http/https', async () => {
        vi.stubEnv('GEMINI_API_BASE_URL', 'file:///etc/passwd');
        vi.stubEnv('NODE_ENV', 'test');

        await expect(geminiService.generateReply('Halo', [])).rejects.toBeInstanceOf(GeminiConfigurationError);
    });
});

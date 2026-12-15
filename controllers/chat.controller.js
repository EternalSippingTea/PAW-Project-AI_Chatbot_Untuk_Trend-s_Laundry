const produkService = require('../services/produk.service');
const geminiService = require('../services/gemini.service');
const { GeminiConfigurationError } = require('../config/gemini');

// Pesan untuk pengguna sengaja tidak menyebut .env, API key, nama model, atau
// pesan asli dari Google. Detail teknis hanya dicatat di log server.
const MESSAGES = {
    notConfigured: 'Asisten AI belum dikonfigurasi. Silakan hubungi pengelola Trend\'s Laundry.',
    quota: 'Asisten AI sedang mencapai batas penggunaan. Silakan coba lagi beberapa menit lagi.',
    timeout: 'Asisten AI terlalu lama merespons. Silakan coba lagi.',
    busy: 'Asisten AI sedang sibuk. Silakan coba lagi beberapa saat lagi.',
    rejected: 'Asisten AI sedang tidak dapat digunakan. Silakan hubungi pengelola Trend\'s Laundry.',
    unavailable: 'Asisten AI sedang tidak tersedia. Silakan coba lagi beberapa saat lagi.'
};

function mapAiError(error) {
    if (error instanceof GeminiConfigurationError) {
        return { status: 503, message: MESSAGES.notConfigured };
    }
    if (error.code === 'GEMINI_TIMEOUT') {
        return { status: 504, message: MESSAGES.timeout };
    }
    if (error.status === 429) {
        return { status: 429, message: MESSAGES.quota, retryAfter: error.retryAfterSeconds };
    }
    if (error.status === 500 || error.status === 503) {
        return { status: 503, message: MESSAGES.busy };
    }
    if ([400, 401, 403, 404].includes(error.status)) {
        // API key salah/dicabut atau model tidak ada: masalah di sisi server, bukan pengguna.
        return { status: 502, message: MESSAGES.rejected };
    }
    return { status: 502, message: MESSAGES.unavailable };
}

module.exports = {
    postChat: async (req, res) => {
        let products;
        try {
            products = await produkService.getAll();
        } catch (error) {
            console.error('Gagal memuat konteks produk untuk chatbot:', error);
            return res.status(500).json({
                success: false,
                error: 'Data layanan sedang tidak dapat diakses. Silakan coba lagi.'
            });
        }

        try {
            const { reply, metrics } = await geminiService.generateReplyWithMetrics(req.body.message, products);
            const usage = metrics.usage;
            console.info(
                `[AI] model=${metrics.model} latency=${metrics.latencyMs}ms`
                + ` tokens(prompt=${usage?.promptTokens ?? '-'}, output=${usage?.outputTokens ?? '-'}, total=${usage?.totalTokens ?? '-'})`
                + ` finish=${metrics.finishReason ?? '-'}`
            );
            res.set('Server-Timing', `gemini;dur=${metrics.latencyMs}`);
            return res.status(200).json({
                success: true,
                data: {
                    reply,
                    meta: {
                        latency_ms: metrics.latencyMs,
                        usage: usage
                            ? {
                                prompt_tokens: usage.promptTokens,
                                output_tokens: usage.outputTokens,
                                total_tokens: usage.totalTokens
                            }
                            : null
                    }
                }
            });
        } catch (error) {
            console.error(
                'Gagal memproses permintaan chatbot:',
                error.message,
                error.code || 'UNKNOWN_ERROR',
                error.providerStatus || ''
            );
            const { status, message, retryAfter } = mapAiError(error);
            if (retryAfter) {
                res.set('Retry-After', String(retryAfter));
            }
            return res.status(status).json({ success: false, error: message });
        }
    }
};

require('dotenv').config();

class GeminiConfigurationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'GeminiConfigurationError';
        this.code = 'GEMINI_CONFIGURATION_ERROR';
    }
}

module.exports = {
    getApiKey() {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            throw new GeminiConfigurationError('GEMINI_API_KEY belum dikonfigurasi.');
        }
        return apiKey;
    },
    getModel() {
        const model = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
        if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
            throw new GeminiConfigurationError('GEMINI_MODEL tidak valid.');
        }
        return model;
    },
    // Hanya untuk pengujian (mis. server tiruan yang mensimulasikan kuota habis).
    // Di production alamat selalu ke Google agar API key tidak terkirim ke host lain.
    getBaseUrl() {
        const defaultUrl = 'https://generativelanguage.googleapis.com';
        const override = process.env.GEMINI_API_BASE_URL;
        if (!override || process.env.NODE_ENV === 'production') {
            return defaultUrl;
        }
        let url;
        try {
            url = new URL(override);
        } catch (error) {
            throw new GeminiConfigurationError('GEMINI_API_BASE_URL tidak valid.');
        }
        if (!['http:', 'https:'].includes(url.protocol)) {
            throw new GeminiConfigurationError('GEMINI_API_BASE_URL tidak valid.');
        }
        return url.origin;
    },
    GeminiConfigurationError
};

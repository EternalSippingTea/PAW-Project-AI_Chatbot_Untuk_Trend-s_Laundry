const telegramConfig = require('../config/telegram');

const API_URL = 'https://api.telegram.org';
const REQUEST_TIMEOUT_MS = 10000;
const MAX_MESSAGE_LENGTH = 4096; // batas panjang pesan dari Telegram

class TelegramError extends Error {
    constructor(message, { status = null, retryAfterSeconds = null } = {}) {
        super(message);
        this.name = 'TelegramError';
        this.status = status;
        this.retryAfterSeconds = retryAfterSeconds;
    }
}

// Satu-satunya fungsi yang berbicara dengan Telegram Bot API. Token menjadi
// bagian dari URL, jadi URL maupun error asli tidak boleh ikut masuk ke log.
async function callApi(method, params, { timeoutMs = REQUEST_TIMEOUT_MS, signal } = {}) {
    const token = telegramConfig.getBotToken();
    if (!token) throw new TelegramError('TELEGRAM_BOT_TOKEN belum dikonfigurasi.');

    const timeout = AbortSignal.timeout(timeoutMs);
    let response;
    let body;
    try {
        response = await fetch(`${API_URL}/bot${token}/${method}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
            signal: signal ? AbortSignal.any([timeout, signal]) : timeout
        });
        body = await response.json();
    } catch (error) {
        throw new TelegramError(`Tidak dapat terhubung ke Telegram (${method}).`, {
            status: response?.status ?? null
        });
    }

    if (!response.ok || !body?.ok) {
        throw new TelegramError(
            `Telegram menolak ${method}: HTTP ${response.status} ${body?.description || ''}`.trim(),
            {
                status: response.status,
                retryAfterSeconds: body?.parameters?.retry_after ?? null
            }
        );
    }
    return body.result;
}

module.exports = {
    // Tanpa parse_mode: data pelanggan dikirim sebagai teks biasa, sehingga
    // karakter seperti < atau * tidak ditafsirkan sebagai format.
    sendMessage(chatId, text) {
        return callApi('sendMessage', {
            chat_id: chatId,
            text: text.slice(0, MAX_MESSAGE_LENGTH)
        });
    },
    // Long polling: Telegram menahan request sampai ada pesan baru atau sampai
    // `timeoutSeconds` habis. Batas waktu fetch harus lebih lama dari itu.
    getUpdates({ offset, timeoutSeconds, signal }) {
        return callApi(
            'getUpdates',
            { offset, timeout: timeoutSeconds, allowed_updates: ['message'] },
            { timeoutMs: timeoutSeconds * 1000 + REQUEST_TIMEOUT_MS, signal }
        );
    },
    TelegramError
};

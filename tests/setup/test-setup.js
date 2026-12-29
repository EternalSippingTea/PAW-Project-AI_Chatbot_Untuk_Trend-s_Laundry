import { beforeEach, vi } from 'vitest';

// Nilai tetap untuk pengujian; dotenv tidak menimpa variabel yang sudah ada.
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-only-session-secret-that-is-long-enough';
// Dikosongkan agar tes tidak pernah mengirim pesan ke bot sungguhan di .env.
process.env.TELEGRAM_BOT_TOKEN = '';
process.env.TELEGRAM_CHAT_ID = '';

beforeEach(() => {
    // Logger request dan peringatan startup tidak perlu memenuhi output tes.
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});

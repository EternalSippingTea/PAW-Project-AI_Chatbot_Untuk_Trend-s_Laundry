import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const telegramService = require('../../../services/telegram.service');
const commands = require('../../../bot/commands');
const polling = require('../../../bot/polling');

const { TelegramError } = telegramService;

// Meniru long polling yang masih menunggu pesan sampai dihentikan.
const waitForever = ({ signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('dihentikan')));
});

describe('long polling Telegram', () => {
    let getUpdates;
    let errorLog;

    beforeEach(() => {
        vi.stubEnv('TELEGRAM_BOT_TOKEN', '123:rahasia');
        getUpdates = vi.spyOn(telegramService, 'getUpdates').mockImplementation(waitForever);
        errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => polling.stop());

    it('tidak berjalan tanpa token', () => {
        vi.stubEnv('TELEGRAM_BOT_TOKEN', '');
        expect(polling.start()).toBe(false);
        expect(getUpdates).not.toHaveBeenCalled();
    });

    it('hanya satu polling yang aktif', () => {
        expect(polling.start()).toBe(true);
        expect(polling.start()).toBe(false);
        expect(getUpdates).toHaveBeenCalledTimes(1);
    });

    it('meneruskan pesan ke handler lalu menaikkan offset, walau handler gagal', async () => {
        const handle = vi.spyOn(commands, 'handleMessage')
            .mockRejectedValueOnce(new Error('gagal membalas'))
            .mockResolvedValue();
        getUpdates.mockResolvedValueOnce([
            { update_id: 7, message: { text: '/start' } },
            { update_id: 8, message: { text: '/pesanan' } }
        ]);

        polling.start();

        await vi.waitFor(() => expect(getUpdates).toHaveBeenCalledTimes(2));
        expect(handle).toHaveBeenCalledTimes(2);
        expect(getUpdates.mock.calls[1][0].offset).toBe(9);
    });

    it('mencoba lagi setelah error sementara', async () => {
        getUpdates.mockRejectedValueOnce(new TelegramError('terlalu sering', { status: 429, retryAfterSeconds: 0 }));
        polling.start();
        await vi.waitFor(() => expect(getUpdates).toHaveBeenCalledTimes(2));
    });

    it('berhenti jika token tidak valid', async () => {
        getUpdates.mockRejectedValueOnce(new TelegramError('Unauthorized', { status: 401 }));
        polling.start();
        await vi.waitFor(() => expect(errorLog).toHaveBeenCalledWith(expect.stringContaining('tidak valid')));
        expect(getUpdates).toHaveBeenCalledTimes(1);
    });
});

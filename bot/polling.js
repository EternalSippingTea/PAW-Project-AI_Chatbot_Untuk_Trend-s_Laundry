const { setTimeout: sleep } = require('node:timers/promises');
const telegramConfig = require('../config/telegram');
const telegramService = require('../services/telegram.service');
const commands = require('./commands');

const POLL_TIMEOUT_SECONDS = 25;
const RETRY_DELAY_SECONDS = 5;

let activeController = null;

async function poll(signal) {
    let offset;
    while (!signal.aborted) {
        try {
            const updates = await telegramService.getUpdates({
                offset,
                timeoutSeconds: POLL_TIMEOUT_SECONDS,
                signal
            });
            for (const update of updates) {
                // Offset = id terakhir + 1 memberi tahu Telegram bahwa update ini
                // sudah diterima. Dinaikkan lebih dulu agar pesan yang gagal
                // diproses tidak dikirim ulang terus-menerus.
                offset = update.update_id + 1;
                try {
                    await commands.handleMessage(update.message);
                } catch (error) {
                    console.error('Gagal membalas pesan Telegram:', error.message);
                }
            }
        } catch (error) {
            if (signal.aborted) return;
            if (error.status === 401 || error.status === 404) {
                console.error('Bot Telegram berhenti: TELEGRAM_BOT_TOKEN tidak valid.');
                return;
            }
            // 409 berarti ada proses lain yang melakukan polling dengan token ini.
            console.error('Polling Telegram gagal:', error.message);
            const delay = error.retryAfterSeconds ?? RETRY_DELAY_SECONDS;
            await sleep(delay * 1000, undefined, { signal }).catch(() => {});
        }
    }
}

module.exports = {
    // Mengembalikan false jika token kosong atau polling sudah berjalan, sehingga
    // hanya ada satu polling aktif di dalam proses ini.
    start() {
        if (activeController) return false;
        if (!telegramConfig.getBotToken()) {
            console.log('Bot Telegram nonaktif: TELEGRAM_BOT_TOKEN belum diatur.');
            return false;
        }
        if (!telegramConfig.getAdminChatId()) {
            console.warn('TELEGRAM_CHAT_ID belum diatur. Kirim /start ke bot untuk melihat Chat ID Anda.');
        }
        const controller = new AbortController();
        activeController = controller;
        console.log('Bot Telegram aktif (long polling).');
        poll(controller.signal).finally(() => {
            if (activeController === controller) activeController = null;
        });
        return true;
    },
    stop() {
        activeController?.abort();
        activeController = null;
    }
};

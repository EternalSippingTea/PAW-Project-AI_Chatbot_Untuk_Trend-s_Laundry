const telegramConfig = require('../config/telegram');
const telegramApi = require('./api');
const { formatOrder } = require('./orderMessage');

module.exports = {
    // Mengembalikan true jika terkirim. Tidak pernah melempar error, karena
    // Telegram yang bermasalah tidak boleh menggagalkan pesanan pelanggan.
    async notifyNewOrder(order) {
        const chatId = telegramConfig.getAdminChatId();
        if (!telegramConfig.getBotToken() || !chatId) return false;
        try {
            await telegramApi.sendMessage(chatId, `PESANAN BARU\n\n${formatOrder(order)}`);
            return true;
        } catch (error) {
            console.error(`Notifikasi Telegram untuk ${order.kode_invoice} gagal:`, error.message);
            return false;
        }
    }
};

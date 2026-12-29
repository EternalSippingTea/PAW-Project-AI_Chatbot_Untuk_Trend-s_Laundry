const telegramConfig = require('../config/telegram');
const telegramService = require('./telegram.service');
const { formatOrder } = require('../utils/orderMessage');

module.exports = {
    // Mengembalikan true jika terkirim. Tidak pernah melempar error, karena
    // Telegram yang bermasalah tidak boleh menggagalkan pesanan pelanggan.
    async notifyNewOrder(order) {
        const chatId = telegramConfig.getAdminChatId();
        if (!telegramConfig.getBotToken() || !chatId) return false;
        try {
            await telegramService.sendMessage(chatId, `PESANAN BARU\n\n${formatOrder(order)}`);
            return true;
        } catch (error) {
            console.error(`Notifikasi Telegram untuk ${order.kode_invoice} gagal:`, error.message);
            return false;
        }
    }
};

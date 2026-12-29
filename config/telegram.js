require('dotenv').config();

// Kedua nilai dibaca saat dipakai (bukan saat modul dimuat) agar mudah diuji.
// Jika kosong, integrasi Telegram nonaktif dan aplikasi web tetap berjalan.
module.exports = {
    getBotToken() {
        return (process.env.TELEGRAM_BOT_TOKEN || '').trim() || null;
    },
    getAdminChatId() {
        return (process.env.TELEGRAM_CHAT_ID || '').trim() || null;
    }
};
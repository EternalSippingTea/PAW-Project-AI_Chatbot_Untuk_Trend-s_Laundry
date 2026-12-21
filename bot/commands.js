const telegramConfig = require('../config/telegram');
const telegramService = require('../services/telegram.service');
const pesananService = require('../services/pesanan.service');
const produkService = require('../services/produk.service');
const { parseKodeInvoice } = require('../utils/kodeInvoice');
const { formatOrder } = require('../utils/orderMessage');

const FINISHED_STATUS = 'Pesanan Sudah Diambil';
const MAX_LISTED_ORDERS = 10;

const HELP = `Perintah yang tersedia:
/pesanan - daftar pesanan yang belum diambil
/cek TLK-1234 - rincian satu pesanan
/layanan - daftar layanan dan tarif`;

// Setiap perintah menerima argumen teks dan mengembalikan teks balasan.
// Data diambil lewat service yang sama dengan aplikasi web.
const commands = {
    start: async () => `Halo Admin Trend's Laundry!\nPesanan baru akan dikirim ke chat ini.\n\n${HELP}`,

    pesanan: async () => {
        const orders = (await pesananService.getAll()).filter(order => order.status !== FINISHED_STATUS);
        if (orders.length === 0) return 'Tidak ada pesanan aktif.';
        const lines = orders
            .slice(0, MAX_LISTED_ORDERS)
            .map(order => `${order.kode_invoice} | ${order.nama_pelanggan} | ${order.layanan} | ${order.status}`);
        const remaining = orders.length - lines.length;
        if (remaining > 0) lines.push(`...dan ${remaining} pesanan lain. Lihat selengkapnya di panel admin.`);
        return `PESANAN AKTIF (${orders.length})\n\n${lines.join('\n')}`;
    },

    cek: async (argument) => {
        const kode = parseKodeInvoice(argument);
        if (!kode) return 'Format: /cek TLK-1234';
        const order = await pesananService.getByKodeInvoice(kode);
        return order ? formatOrder(order) : `Pesanan ${kode} tidak ditemukan.`;
    },

    layanan: async () => {
        const products = await produkService.getAll();
        if (products.length === 0) return 'Belum ada layanan.';
        const lines = products.map(({ nama, harga, satuan, estimasi }) =>
            `${nama}: Rp${Number(harga).toLocaleString('id-ID')}/${satuan} (${estimasi || '-'})`
        );
        return `LAYANAN DAN TARIF\n\n${lines.join('\n')}`;
    }
};

async function buildReply(name, argument, chatId) {
    // Perintah berisi data pelanggan, jadi hanya chat admin yang dilayani.
    if (chatId !== telegramConfig.getAdminChatId()) {
        return name === 'start'
            ? `Bot ini khusus admin Trend's Laundry.\nChat ID Anda: ${chatId}`
            : 'Perintah ini hanya untuk admin.';
    }
    if (!Object.hasOwn(commands, name)) return `Perintah tidak dikenal.\n\n${HELP}`;
    try {
        return await commands[name](argument);
    } catch (error) {
        console.error(`Perintah Telegram /${name} gagal:`, error.message);
        return 'Data sedang tidak dapat diambil. Silakan coba lagi.';
    }
}

async function handleMessage(message) {
    // "/cek@NamaBot TLK-1234" adalah bentuk perintah di dalam grup.
    const match = /^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/.exec(message?.text || '');
    if (!match) return;
    const chatId = String(message.chat.id);
    const reply = await buildReply(match[1].toLowerCase(), match[2] || '', chatId);
    await telegramService.sendMessage(chatId, reply);
}

module.exports = { handleMessage };
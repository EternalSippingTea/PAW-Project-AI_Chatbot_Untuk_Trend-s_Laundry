// Rincian pesanan sebagai teks biasa. Dipakai bersama oleh notifikasi pesanan
// baru dan perintah /cek. Alamat sengaja tidak dikirim ke Telegram.
function formatOrder(order) {
    return [
        `Invoice: ${order.kode_invoice}`,
        `Pelanggan: ${order.nama_pelanggan}`,
        `Nomor HP: ${order.nomor_hp}`,
        `Layanan: ${order.layanan}`,
        `Estimasi: ${order.estimasi || '-'}`,
        `Berat: ${order.berat_kg ? `${order.berat_kg} kg` : 'belum ditimbang'}`,
        `Catatan: ${order.catatan || '-'}`,
        `Status: ${order.status}`
    ].join('\n');
}

module.exports = { formatOrder };

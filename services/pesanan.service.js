const { Op } = require('sequelize');
const { Pesanan } = require('../models');
const toPlainObject = require('../utils/toPlainObject');
const { escapeLikePattern } = require('../utils/likePattern');
const { generateKodeInvoice } = require('../utils/kodeInvoice');

const MAX_INVOICE_ATTEMPTS = 5;

const contains = value => ({ [Op.iLike]: `%${escapeLikePattern(value)}%` });
const startsWith = value => ({ [Op.iLike]: `${escapeLikePattern(value)}%` });

// Nomor HP bisa tersimpan sebagai 0812..., 62812..., atau +62812..., jadi
// awalan yang diketik admin dicocokkan dengan ketiga bentuk tersebut.
function phonePrefixes(digits) {
    const local = digits.replace(/^(?:\+?62|0)/, '');
    if (local === digits.replace(/^\+/, '')) return [digits];
    return [`0${local}`, `62${local}`, `+62${local}`];
}

// Kondisi pencarian untuk satu kata:
// - "TLK-5114" / "tlk5114" → hanya kode invoice
// - angka saja ("5114", "0812") → nomor invoice, atau AWALAN nomor HP.
//   Bukan "mengandung", karena angka pendek seperti "5" hampir pasti ada di
//   tengah setiap nomor HP sehingga semua pesanan ikut cocok.
// - teks lain ("rizki") → nama pelanggan atau kode invoice
function wordCondition(word) {
    const invoice = /^tlk-?(\d*)$/i.exec(word);
    if (invoice) return { kode_invoice: contains(`TLK-${invoice[1]}`) };

    if (/^\+?\d+$/.test(word)) {
        return {
            [Op.or]: [
                { kode_invoice: contains(word.replace(/^\+/, '')) },
                ...phonePrefixes(word).map(prefix => ({ nomor_hp: startsWith(prefix) }))
            ]
        };
    }

    return { [Op.or]: [{ nama_pelanggan: contains(word) }, { kode_invoice: contains(word) }] };
}

module.exports = {
    getAll: async () => {
        const orders = await Pesanan.findAll({ order: [['kode_invoice', 'DESC']] });
        return orders.map(toPlainObject);
    },
    // Pencarian pesanan untuk admin berdasarkan invoice, nama pelanggan, atau
    // awalan nomor HP. Setiap kata harus cocok (urutan bebas), misalnya
    // "5114", "TLK-5114", "rizki", atau "rizki 0812".
    //
    // Query dibangun dengan operator Sequelize, bukan string SQL yang dirangkai
    // manual. Nilai kata kunci di-escape oleh Sequelize sehingga payload seperti
    // `' OR '1'='1` diperlakukan sebagai teks biasa dan tidak membocorkan data
    // pelanggan lain.
    search: async (keyword) => {
        const words = keyword.split(/\s+/).filter(Boolean).slice(0, 10);
        if (words.length === 0) return module.exports.getAll();
        const orders = await Pesanan.findAll({
            where: { [Op.and]: words.map(wordCondition) },
            order: [['kode_invoice', 'DESC']]
        });
        return orders.map(toPlainObject);
    },
    getByKodeInvoice: async (kode) => {
        const pesanan = await Pesanan.findByPk(kode.trim().toUpperCase());
        return toPlainObject(pesanan);
    },
    create: async (data) => {
        const pesanan = await Pesanan.create({
            kode_invoice: data.kode_invoice,
            member_id: data.member_id || null,
            nama_pelanggan: data.nama_pelanggan,
            nomor_hp: data.nomor_hp,
            alamat: data.alamat,
            layanan: data.layanan,
            catatan: data.catatan,
            status: data.status || 'Antrian Masuk',
            estimasi: data.estimasi,
            berat_kg: data.berat_kg || null
        });
        return toPlainObject(pesanan);
    },
    /**
     * Menyimpan pesanan baru dengan kode invoice yang dibuat otomatis.
     * Kode invoice hanya 4 digit, jadi kode acak dapat bentrok dengan pesanan
     * lama. Jika database menolaknya, penyimpanan diulang dengan kode baru.
     * @param {Object} data - Data pesanan tanpa `kode_invoice`.
     * @returns {Promise<Object>} Pesanan yang tersimpan.
     * @throws {Error} Jika database gagal, atau semua percobaan menghasilkan kode yang sudah dipakai.
     */
    createWithInvoice: async (data) => {
        for (let attempt = 1; ; attempt += 1) {
            try {
                return await module.exports.create({ ...data, kode_invoice: generateKodeInvoice() });
            } catch (error) {
                const isDuplicate = error.name === 'SequelizeUniqueConstraintError';
                if (!isDuplicate || attempt === MAX_INVOICE_ATTEMPTS) throw error;
            }
        }
    },
    update: async (kode, data) => {
        const pesanan = await Pesanan.findByPk(kode);
        if (!pesanan) return undefined;
        const fields = ['nama_pelanggan', 'nomor_hp', 'alamat', 'layanan', 'status', 'catatan', 'berat_kg'];
        const updates = Object.fromEntries(
            fields
                .filter(field => Object.prototype.hasOwnProperty.call(data, field))
                .map(field => [field, data[field]])
        );
        await pesanan.update(updates);
        return toPlainObject(pesanan);
    },
    delete: async (kode) => {
        const pesanan = await Pesanan.findByPk(kode);
        if (!pesanan) return 0;
        await pesanan.destroy();
        return 1;
    }
};

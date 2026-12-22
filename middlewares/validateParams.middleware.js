const { sanitizeText } = require('../utils/sanitize');
const { parseKodeInvoice } = require('../utils/kodeInvoice');

// Validasi parameter URL sebelum diteruskan ke controller/database.
// Tanpa validasi ini, `/api/produk/abc` akan sampai ke PostgreSQL dan
// menghasilkan error 500 karena kolom `id` bertipe INTEGER.

const MAX_INT_ID = 2147483647; // batas INTEGER PostgreSQL

function validateIdParam(req, res, next) {
    const raw = req.params.id;
    if (!/^\d{1,10}$/.test(raw) || Number(raw) < 1 || Number(raw) > MAX_INT_ID) {
        return res.status(400).json({
            success: false,
            error: 'ID harus berupa bilangan bulat positif.'
        });
    }
    return next();
}

const MAX_SEARCH_LENGTH = 100;

// Validasi query string `?q=` untuk pencarian pesanan di panel admin.
function validateSearchQuery(req, res, next) {
    const raw = req.query.q;
    if (raw === undefined) return next();
    // `?q=a&q=b` menghasilkan array; tolak agar tipe data selalu string.
    if (typeof raw !== 'string') {
        return res.status(400).json({
            success: false,
            error: 'Kata kunci pencarian harus berupa teks tunggal.'
        });
    }
    const keyword = sanitizeText(raw);
    if (keyword.length > MAX_SEARCH_LENGTH) {
        return res.status(400).json({
            success: false,
            error: `Kata kunci pencarian maksimal ${MAX_SEARCH_LENGTH} karakter.`
        });
    }
    // Di Express 5 req.query adalah getter (read-only), jadi kata kunci yang
    // sudah dibersihkan disimpan di properti terpisah untuk dibaca controller.
    req.searchKeyword = keyword;
    return next();
}

function validateKodeInvoiceParam(req, res, next) {
    const kodeInvoice = parseKodeInvoice(req.params.kodeInvoice);
    if (!kodeInvoice) {
        return res.status(400).json({
            success: false,
            error: 'Format kode invoice tidak valid. Contoh: TLK-1234.'
        });
    }
    // Normalisasi "tlk 1234" / "TLK1234" menjadi format baku "TLK-1234".
    req.params.kodeInvoice = kodeInvoice;
    return next();
}

module.exports = { validateIdParam, validateKodeInvoiceParam, validateSearchQuery };

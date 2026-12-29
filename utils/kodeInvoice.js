const { randomInt } = require('node:crypto');

const INVOICE_PATTERN = /^TLK[\s-]?(\d{4})$/i;

/**
 * Membuat kode invoice acak dengan format "TLK-1234".
 * Kode belum tentu unik; keunikan dijamin oleh `PesananService.createWithInvoice`.
 * @returns {string} Kode invoice antara TLK-1000 dan TLK-9999.
 */
function generateKodeInvoice() {
    return `TLK-${randomInt(1000, 10000)}`;
}

/**
 * Mengubah "tlk 1234" / "TLK1234" menjadi format baku "TLK-1234".
 * @param {unknown} value - Teks yang diketik pengguna.
 * @returns {string|null} Kode baku, atau null jika formatnya tidak valid.
 */
function parseKodeInvoice(value) {
    const match = typeof value === 'string' ? INVOICE_PATTERN.exec(value.trim()) : null;
    return match ? `TLK-${match[1]}` : null;
}

module.exports = { generateKodeInvoice, parseKodeInvoice };

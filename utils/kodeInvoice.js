const INVOICE_PATTERN = /^TLK[\s-]?(\d{4})$/i;

// Mengubah "tlk 1234" / "TLK1234" menjadi format baku "TLK-1234".
// Mengembalikan null jika formatnya tidak valid.
function parseKodeInvoice(value) {
    const match = typeof value === 'string' ? INVOICE_PATTERN.exec(value.trim()) : null;
    return match ? `TLK-${match[1]}` : null;
}

module.exports = { parseKodeInvoice };

// Sanitasi input teks sebelum divalidasi dan disimpan.
//
// Sanitasi BUKAN pengganti output escaping. Tujuannya merapikan data agar
// konsisten (spasi berlebih, karakter kontrol tak terlihat) dan membuang
// markup HTML dari kolom teks bebas yang memang tidak membutuhkan HTML.
// Perlindungan utama terhadap XSS tetap ada di sisi output (escapeHtml,
// textContent, dan <%= %> pada EJS).

// Karakter kontrol C0/C1 dan DEL, kecuali tab (\t) dan newline (\n).
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
// Karakter tak terlihat yang sering dipakai untuk menyamarkan input.
const INVISIBLE_CHARS = /[​-‏‪-‮⁠-⁤﻿]/g;
// Tag HTML harus diawali huruf, "/" + huruf, atau "!" (komentar/doctype),
// sehingga teks biasa seperti "suhu < 30 derajat" tidak ikut terhapus.
const HTML_COMMENT = /<!--[\s\S]*?(?:-->|$)/g;
const HTML_TAG = /<\/?[a-zA-Z][^<>]*>|<![^<>]*>/g;

function stripHtml(value) {
    let previous;
    let current = value;
    // Ulangi sampai stabil agar pola bertumpuk seperti "<scr<b>ipt>" tidak lolos.
    do {
        previous = current;
        current = current.replace(HTML_COMMENT, '').replace(HTML_TAG, '');
    } while (current !== previous);
    return current;
}

/**
 * @param {unknown} value
 * @param {{ multiline?: boolean, stripTags?: boolean }} [options]
 * @returns {unknown} string yang sudah dibersihkan, atau nilai asli jika bukan string
 *   (pengecekan tipe tetap menjadi tugas validator).
 */
function sanitizeText(value, { multiline = false, stripTags = false } = {}) {
    if (typeof value !== 'string') return value;

    let text = value
        .normalize('NFC')
        .replace(/\r\n?/g, '\n')
        .replace(CONTROL_CHARS, '')
        .replace(INVISIBLE_CHARS, '');

    if (stripTags) text = stripHtml(text);

    if (multiline) {
        text = text
            .split('\n')
            .map(line => line.replace(/[ \t ]+/g, ' ').trim())
            .join('\n')
            .replace(/\n{3,}/g, '\n\n');
    } else {
        text = text.replace(/\s+/g, ' ');
    }

    return text.trim();
}

module.exports = { sanitizeText, stripHtml };

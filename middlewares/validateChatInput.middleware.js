const { sanitizeText } = require('../utils/sanitize');

const MAX_MESSAGE_LENGTH = 1000;

module.exports = (req, res, next) => {
    // Tag HTML tidak dihapus: pesan hanya diteruskan ke Gemini dan ditampilkan
    // kembali dengan textContent, jadi pengguna tetap boleh bertanya tentang "<b>".
    const message = sanitizeText(req.body && req.body.message, { multiline: true });
    if (typeof message !== 'string' || !message) {
        return res.status(400).json({
            success: false,
            error: 'Pesan tidak boleh kosong.'
        });
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
        return res.status(400).json({
            success: false,
            error: `Pesan maksimal ${MAX_MESSAGE_LENGTH} karakter.`
        });
    }

    req.body.message = message;
    return next();
};
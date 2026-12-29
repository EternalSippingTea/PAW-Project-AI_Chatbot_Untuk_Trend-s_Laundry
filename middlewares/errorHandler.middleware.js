const CLIENT_ERROR_MESSAGES = {
    'entity.parse.failed': 'Format JSON tidak valid.',
    'entity.too.large': 'Ukuran data yang dikirim terlalu besar.'
};

/**
 * Membalas 404 dalam format JSON untuk endpoint API yang tidak terdaftar.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {void}
 */
function apiNotFound(req, res) {
    res.status(404).json({ success: false, error: 'Endpoint tidak ditemukan.' });
}

/**
 * Penanganan error terakhir untuk semua route. Pengguna hanya menerima pesan
 * umum; detail error server dicatat di log bersama request_id.
 *
 * Objek error dari body-parser memuat isi request mentah (`error.body`) yang
 * bisa berisi password, jadi objek error tidak pernah dicatat secara utuh.
 * @param {Error & { status?: number, type?: string }} error
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error);

    const isClientError = error.status >= 400 && error.status < 500;
    const status = isClientError ? error.status : 500;
    const message = isClientError
        ? CLIENT_ERROR_MESSAGES[error.type] || 'Permintaan tidak valid.'
        : 'Terjadi kesalahan pada server. Silakan coba lagi.';

    if (!isClientError) {
        console.error(`Error tidak tertangani (${req.requestId}):`, error.stack);
    }
    if (req.originalUrl.startsWith('/api')) {
        return res.status(status).json({ success: false, error: message });
    }
    return res.status(status).send(message);
}

module.exports = { apiNotFound, errorHandler };

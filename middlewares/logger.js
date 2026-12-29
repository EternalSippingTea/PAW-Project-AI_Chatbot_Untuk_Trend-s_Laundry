const { randomUUID } = require('node:crypto');
const metricsService = require('../services/metrics.service');

/**
 * Memberi X-Request-Id pada setiap request, lalu mencatat log JSON dan metrik
 * saat respons selesai dikirim.
 *
 * Query string, body, dan header sengaja tidak dicatat karena dapat berisi
 * password atau data pelanggan (misalnya `/api/pesanan?q=<nomor HP>`).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function logger(req, res, next) {
    const startedAt = performance.now();
    req.requestId = `req-${randomUUID()}`;
    res.setHeader('X-Request-Id', req.requestId);

    res.on('finish', () => {
        const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;
        metricsService.record(res.statusCode, durationMs);
        console.log(JSON.stringify({
            timestamp: new Date().toISOString(),
            request_id: req.requestId,
            method: req.method,
            path: req.originalUrl.split('?')[0],
            status: res.statusCode,
            response_time_ms: durationMs
        }));
    });
    next();
}

module.exports = logger;

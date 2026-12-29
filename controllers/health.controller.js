const config = require('../config');
const { sequelize } = require('../models');
const metricsService = require('../services/metrics.service');

const READY_TIMEOUT_MS = 3000;

/**
 * Menguji koneksi database dengan batas waktu, supaya pemeriksaan tidak ikut
 * menggantung saat database tidak merespons.
 * @returns {Promise<void>}
 * @throws {Error} Jika database gagal dihubungi atau melewati batas waktu.
 */
async function checkDatabase() {
    let timer;
    const timeout = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Database tidak merespons.')), READY_TIMEOUT_MS);
    });
    try {
        await Promise.race([sequelize.authenticate(), timeout]);
    } finally {
        clearTimeout(timer);
    }
}

module.exports = {
    getStatus: (req, res) => {
        res.status(200).json({
            status: 'ok',
            environment: config.ENV,
            uptime: process.uptime()
        });
    },

    getReady: async (req, res) => {
        try {
            await checkDatabase();
            return res.status(200).json({ status: 'ready', database: 'ok' });
        } catch (error) {
            console.error(`Aplikasi belum siap (${req.requestId}):`, error.message);
            return res.status(503).json({ status: 'not_ready', database: 'unavailable' });
        }
    },

    getMetrics: (req, res) => {
        res.status(200).json({ success: true, data: metricsService.getSummary() });
    }
};

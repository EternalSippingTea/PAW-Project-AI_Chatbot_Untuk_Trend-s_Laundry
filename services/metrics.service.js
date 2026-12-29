const { percentile } = require('../utils/percentile');

// Persentil dihitung dari request terbaru saja agar pemakaian memori tetap.
const MAX_SAMPLES = 1000;

let totalRequests = 0;
let statusCounts = {};
let durations = [];

const toMegabytes = bytes => Math.round((bytes / 1024 / 1024) * 10) / 10;

module.exports = {
    /**
     * Mencatat satu request yang sudah selesai.
     * @param {number} status - HTTP status respons.
     * @param {number} durationMs - Durasi pemrosesan dalam milidetik.
     * @returns {void}
     */
    record(status, durationMs) {
        durations[totalRequests % MAX_SAMPLES] = durationMs;
        totalRequests += 1;
        statusCounts[status] = (statusCounts[status] || 0) + 1;
    },

    /**
     * Ringkasan metrik sejak proses dimulai. Data hanya disimpan di memori,
     * jadi kembali kosong saat aplikasi dijalankan ulang.
     * @returns {Object} Total request, jumlah per status, error 5xx, persentil, dan memori.
     */
    getSummary() {
        const memory = process.memoryUsage();
        return {
            uptime_seconds: Math.round(process.uptime()),
            total_requests: totalRequests,
            http_status: { ...statusCounts },
            error_5xx: Object.entries(statusCounts)
                .filter(([status]) => Number(status) >= 500)
                .reduce((total, [, count]) => total + count, 0),
            response_time_ms: {
                sample_size: durations.length,
                p50: percentile(durations, 50),
                p95: percentile(durations, 95),
                p99: percentile(durations, 99)
            },
            memory_mb: {
                rss: toMegabytes(memory.rss),
                heap_used: toMegabytes(memory.heapUsed)
            }
        };
    },

    /**
     * Mengosongkan metrik. Dipakai agar setiap pengujian mulai dari nol.
     * @returns {void}
     */
    reset() {
        totalRequests = 0;
        statusCounts = {};
        durations = [];
    }
};

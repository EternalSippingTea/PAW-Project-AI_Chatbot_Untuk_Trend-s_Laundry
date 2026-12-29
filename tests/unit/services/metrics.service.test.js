import { describe, it, expect, beforeEach } from 'vitest';
const metricsService = require('../../../services/metrics.service');
const { percentile } = require('../../../utils/percentile');

describe('percentile', () => {
    it('menghitung persentil nearest-rank tanpa mengubah data asli', () => {
        const values = Array.from({ length: 100 }, (_, index) => 100 - index);

        expect(percentile(values, 50)).toBe(50);
        expect(percentile(values, 95)).toBe(95);
        expect(percentile(values, 99)).toBe(99);
        expect(values[0]).toBe(100);
    });

    it('menangani data kosong dan satu nilai', () => {
        expect(percentile([], 95)).toBeNull();
        expect(percentile([7], 50)).toBe(7);
    });
});

describe('metrics.service', () => {
    beforeEach(() => metricsService.reset());

    it('menghitung total request, status, dan error 5xx', () => {
        metricsService.record(200, 10);
        metricsService.record(404, 20);
        metricsService.record(500, 30);
        metricsService.record(503, 40);

        expect(metricsService.getSummary()).toMatchObject({
            total_requests: 4,
            http_status: { 200: 1, 404: 1, 500: 1, 503: 1 },
            error_5xx: 2,
            response_time_ms: { sample_size: 4, p50: 20, p95: 40, p99: 40 }
        });
    });

    it('hanya menyimpan 1000 durasi terbaru', () => {
        for (let i = 0; i < 1000; i += 1) metricsService.record(200, 999);
        for (let i = 0; i < 1000; i += 1) metricsService.record(200, 1);

        const summary = metricsService.getSummary();
        expect(summary.total_requests).toBe(2000);
        expect(summary.response_time_ms).toMatchObject({ sample_size: 1000, p99: 1 });
    });
});

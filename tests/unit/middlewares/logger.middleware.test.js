import { describe, it, expect, vi, beforeEach } from 'vitest';
const { EventEmitter } = require('node:events');
const logger = require('../../../middlewares/logger');
const metricsService = require('../../../services/metrics.service');

function createRes(statusCode) {
    return Object.assign(new EventEmitter(), { statusCode, setHeader: vi.fn() });
}

describe('logger middleware', () => {
    beforeEach(() => metricsService.reset());

    it('memberi X-Request-Id dan mencatat log JSON saat response selesai', () => {
        const res = createRes(201);
        const req = { method: 'POST', originalUrl: '/api/produk' };
        const next = vi.fn();

        logger(req, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(res.setHeader).toHaveBeenCalledWith('X-Request-Id', req.requestId);
        expect(console.log).not.toHaveBeenCalled();

        res.emit('finish');

        expect(console.log).toHaveBeenCalledOnce();
        expect(JSON.parse(console.log.mock.calls[0][0])).toEqual({
            timestamp: expect.any(String),
            request_id: req.requestId,
            method: 'POST',
            path: '/api/produk',
            status: 201,
            response_time_ms: expect.any(Number)
        });
        expect(metricsService.getSummary().http_status).toEqual({ 201: 1 });
    });

    it('tidak mencatat query string karena dapat berisi data pelanggan', () => {
        const res = createRes(200);

        logger({ method: 'GET', originalUrl: '/api/pesanan?q=08123456789' }, res, vi.fn());
        res.emit('finish');

        expect(console.log.mock.calls[0][0]).not.toContain('08123456789');
    });
});

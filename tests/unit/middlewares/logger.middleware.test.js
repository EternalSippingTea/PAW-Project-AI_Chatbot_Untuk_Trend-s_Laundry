import { describe, it, expect, vi } from 'vitest';
const { EventEmitter } = require('node:events');
const logger = require('../../../middlewares/logger');

describe('logger middleware', () => {
    it('langsung meneruskan request dan mencatat log saat response selesai', () => {
        const res = Object.assign(new EventEmitter(), { statusCode: 201 });
        const next = vi.fn();

        logger({ method: 'POST', originalUrl: '/api/produk' }, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(console.log).not.toHaveBeenCalled();

        res.emit('finish');

        expect(console.log).toHaveBeenCalledOnce();
        expect(console.log.mock.calls[0][0]).toMatch(/POST \/api\/produk - 201 \(\d+ms\)/);
    });
});

import { describe, it, expect, vi } from 'vitest';
const { validateIdParam, validateKodeInvoiceParam } = require('../../../middlewares/validateParams.middleware');
const { createResponse } = require('../../setup/mock-response');

function run(middleware, params) {
    const req = { params: { ...params } };
    const res = createResponse();
    const next = vi.fn();
    middleware(req, res, next);
    return { req, res, next };
}

describe('validateIdParam', () => {
    it.each(['1', '42', '2147483647'])('meneruskan ID valid %s', id => {
        const { next, res } = run(validateIdParam, { id });
        expect(next).toHaveBeenCalledOnce();
        expect(res.statusCode).toBeNull();
    });

    it.each(['0', '-1', 'abc', '1.5', '1e3', '2147483648', "1' OR '1'='1", ''])('menolak ID %s', id => {
        const { next, res } = run(validateIdParam, { id });
        expect(next).not.toHaveBeenCalled();
        expect(res.statusCode).toBe(400);
    });
});

describe('validateKodeInvoiceParam', () => {
    it.each([
        ['TLK-1234', 'TLK-1234'],
        ['tlk-1234', 'TLK-1234'],
        ['TLK1234', 'TLK-1234'],
        ['TLK 1234', 'TLK-1234'],
        ['  TLK-1234  ', 'TLK-1234']
    ])('menormalkan %s menjadi %s', (input, expected) => {
        const { next, req } = run(validateKodeInvoiceParam, { kodeInvoice: input });
        expect(next).toHaveBeenCalledOnce();
        expect(req.params.kodeInvoice).toBe(expected);
    });

    it.each(['TLK-123', 'TLK-12345', 'ABC-1234', "TLK-1234' OR '1'='1", '<script>'])('menolak %s', kodeInvoice => {
        const { next, res } = run(validateKodeInvoiceParam, { kodeInvoice });
        expect(next).not.toHaveBeenCalled();
        expect(res.statusCode).toBe(400);
    });
});

import { describe, it, expect, vi } from 'vitest';
const validateChatInput = require('../../../middlewares/validateChatInput.middleware');
const { createResponse } = require('../../setup/mock-response');

describe('validateChatInput middleware', () => {
    it('menolak pesan kosong', () => {
        const res = createResponse();
        const next = vi.fn();

        validateChatInput({ body: { message: '  ' } }, res, next);

        expect(res.statusCode).toBe(400);
        expect(next).not.toHaveBeenCalled();
    });

    it('menolak pesan yang lebih dari 1000 karakter', () => {
        const res = createResponse();
        const next = vi.fn();

        validateChatInput({ body: { message: 'x'.repeat(1001) } }, res, next);

        expect(res.statusCode).toBe(400);
        expect(next).not.toHaveBeenCalled();
    });

    it('meneruskan pesan valid yang sudah di-trim', () => {
        const req = { body: { message: '  Apa layanan yang tersedia?  ' } };
        const next = vi.fn();

        validateChatInput(req, createResponse(), next);

        expect(next).toHaveBeenCalledOnce();
        expect(req.body.message).toBe('Apa layanan yang tersedia?');
    });
});

import { describe, it, expect, vi } from 'vitest';
const requireAdminAuth = require('../../../middlewares/requireAdminAuth.middleware');
const requireMemberAuth = require('../../../middlewares/requireMemberAuth.middleware');
const { createResponse } = require('../../setup/mock-response');

describe('requireAdminAuth', () => {
    it('menolak request tanpa sesi admin', () => {
        for (const req of [{}, { session: {} }, { session: { memberId: 1 } }]) {
            const res = createResponse();
            const next = vi.fn();

            requireAdminAuth(req, res, next);

            expect(res.statusCode).toBe(401);
            expect(next).not.toHaveBeenCalled();
        }
    });

    it('meneruskan request dengan sesi admin', () => {
        const next = vi.fn();

        requireAdminAuth({ session: { adminUsername: 'admin' } }, createResponse(), next);

        expect(next).toHaveBeenCalledOnce();
    });
});

describe('requireMemberAuth', () => {
    it('menolak request tanpa sesi member', () => {
        for (const req of [{}, { session: {} }, { session: { adminUsername: 'admin' } }]) {
            const res = createResponse();
            const next = vi.fn();

            requireMemberAuth(req, res, next);

            expect(res.statusCode).toBe(401);
            expect(next).not.toHaveBeenCalled();
        }
    });

    it('meneruskan request dengan sesi member', () => {
        const next = vi.fn();

        requireMemberAuth({ session: { memberId: 7 } }, createResponse(), next);

        expect(next).toHaveBeenCalledOnce();
    });
});

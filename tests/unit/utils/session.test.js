import { describe, it, expect } from 'vitest';
const { regenerateSession, saveSession, destroySession } = require('../../../utils/session');
const { createSession } = require('../../setup/mock-response');

describe('utils/session', () => {
    it('resolve saat regenerate, save, dan destroy berhasil', async () => {
        const req = { session: createSession() };

        await expect(regenerateSession(req)).resolves.toBeUndefined();
        await expect(saveSession(req)).resolves.toBeUndefined();
        await expect(destroySession(req)).resolves.toBeUndefined();
    });

    it('reject dengan error dari express-session', async () => {
        const error = new Error('store tidak tersedia');
        const req = { session: createSession({}, { regenerate: error, save: error, destroy: error }) };

        await expect(regenerateSession(req)).rejects.toBe(error);
        await expect(saveSession(req)).rejects.toBe(error);
        await expect(destroySession(req)).rejects.toBe(error);
    });
});

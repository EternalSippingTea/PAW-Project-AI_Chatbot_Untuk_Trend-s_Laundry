import { describe, it, expect } from 'vitest';
const { hashPassword, verifyPassword } = require('../../../services/memberCredential.service');

describe('memberCredential.service', () => {
    it('hashPassword menghasilkan format scrypt$salt$key tanpa menyimpan password asli', async () => {
        const hash = await hashPassword('password-aman-123');

        expect(hash).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
        expect(hash).not.toContain('password-aman-123');
    });

    it('hashPassword memakai salt acak sehingga hash selalu berbeda', async () => {
        expect(await hashPassword('password-aman-123')).not.toBe(await hashPassword('password-aman-123'));
    });

    it('verifyPassword menerima password yang benar dan menolak yang salah', async () => {
        const hash = await hashPassword('password-aman-123');

        expect(await verifyPassword('password-aman-123', hash)).toBe(true);
        expect(await verifyPassword('password-salah-123', hash)).toBe(false);
    });

    it('verifyPassword menolak hash yang rusak atau bukan scrypt', async () => {
        expect(await verifyPassword('apa saja', undefined)).toBe(false);
        expect(await verifyPassword('apa saja', 'bcrypt$abc$def')).toBe(false);
        expect(await verifyPassword('apa saja', 'scrypt$abcd$ef')).toBe(false);
        expect(await verifyPassword('apa saja', 'scrypt$')).toBe(false);
    });
});


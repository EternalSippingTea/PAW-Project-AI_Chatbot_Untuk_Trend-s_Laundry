import { describe, it, expect } from 'vitest';
const { normalizeIndonesianPhone, isValidIndonesianPhone } = require('../../../utils/phoneNumber');

describe('utils/phoneNumber', () => {
    it('menghapus spasi, tanda hubung, dan kurung dari nomor HP', () => {
        expect(normalizeIndonesianPhone('+62 812-3456-7890')).toBe('+6281234567890');
        expect(normalizeIndonesianPhone('(0812) 3456 789')).toBe('08123456789');
    });

    it('menerima format 08, 62, dan +62', () => {
        expect(isValidIndonesianPhone('08123456789')).toBe(true);
        expect(isValidIndonesianPhone('628123456789')).toBe(true);
        expect(isValidIndonesianPhone('+628123456789')).toBe(true);
    });

    it('menolak nomor yang terlalu pendek, bukan seluler, atau berisi huruf', () => {
        expect(isValidIndonesianPhone('12345')).toBe(false);
        expect(isValidIndonesianPhone('0212345678')).toBe(false);
        expect(isValidIndonesianPhone('0812abc4567')).toBe(false);
        expect(isValidIndonesianPhone('08123456789012345')).toBe(false);
    });
});

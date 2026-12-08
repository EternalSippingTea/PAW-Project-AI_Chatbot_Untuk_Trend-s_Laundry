 import { describe, it, expect, vi } from 'vitest';
const toPlainObject = require('../../../utils/toPlainObject');

describe('utils/toPlainObject', () => {
    it('mengubah instance Sequelize menjadi objek polos', () => {
        const instance = { get: vi.fn(() => ({ id: 1, nama: 'Cuci Kering' })) };

        expect(toPlainObject(instance)).toEqual({ id: 1, nama: 'Cuci Kering' });
        expect(instance.get).toHaveBeenCalledWith({ plain: true });
    });

    it('mengembalikan undefined bila data tidak ditemukan', () => {
        expect(toPlainObject(null)).toBeUndefined();
    });
});

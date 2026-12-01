import { describe, it, expect, afterAll } from 'vitest';
require('dotenv').config();
const { sequelize, Produk } = require('../../models');

describe('PostgreSQL sungguhan', () => {
    afterAll(async () => {
        await sequelize.close();
    });

    it('variabel koneksi database tersedia di .env', () => {
        const missing = ['DB_HOST', 'DB_USER', 'DB_NAME'].filter(name => !process.env[name]);
        expect(missing, `Isi ${missing.join(', ')} di .env`).toEqual([]);
    });

    it('terhubung dan dapat membaca tabel produk', async () => {
        await sequelize.authenticate();
        const products = await Produk.findAll({ attributes: ['id', 'nama'], limit: 1 });

        expect(Array.isArray(products)).toBe(true);
    });
});

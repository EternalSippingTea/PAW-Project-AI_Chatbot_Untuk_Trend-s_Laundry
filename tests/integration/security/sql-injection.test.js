// Week 12 — Pengujian SQL Injection pada pencarian pesanan (panel admin).
// 1. Request HTTP: payload diterima sebagai kata kunci biasa dan diteruskan ke service.
// 2. Query yang dihasilkan Sequelize: payload menjadi string literal dalam SQL,
//    bukan bagian dari perintah SQL. (Tidak memerlukan koneksi database.)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const { Op } = require('sequelize');
const config = require('../../../config');
const { sequelize, Pesanan } = require('../../../models');
const pesananService = require('../../../services/pesanan.service');
const { escapeLikePattern } = require('../../../utils/likePattern');
const { app } = require('../../../app');
const { admin } = require('../../fixtures/members');
const { pesananRow } = require('../../fixtures/pesanan');

const PAYLOAD = "' OR '1'='1";

// Ambil klausa WHERE yang benar-benar dibuat pesananService.search, lalu minta
// Sequelize menyusun SQL-nya (tanpa koneksi database).
async function buildSearchSql(keyword) {
    const findAll = vi.spyOn(Pesanan, 'findAll').mockResolvedValue([]);
    await pesananService.search(keyword);
    const { where } = findAll.mock.calls.at(-1)[0];
    findAll.mockRestore();
    return sequelize.getQueryInterface().queryGenerator.selectQuery('pesanan', {
        attributes: ['kode_invoice', 'nama_pelanggan'],
        where
    }, Pesanan);
}

describe('Week 12 — SQL injection pada pencarian pesanan', () => {
    const original = {};

    beforeEach(() => {
        original.username = config.ADMIN_USERNAME;
        original.password = config.ADMIN_PASSWORD;
        config.ADMIN_USERNAME = admin.username;
        config.ADMIN_PASSWORD = admin.password;
    });

    afterEach(() => {
        config.ADMIN_USERNAME = original.username;
        config.ADMIN_PASSWORD = original.password;
    });

    async function loginAdmin() {
        const agent = request.agent(app);
        await agent.post('/api/admin/login').send(admin);
        return agent;
    }

    it('pencarian pesanan hanya untuk admin', async () => {
        const search = vi.spyOn(pesananService, 'search').mockResolvedValue([pesananRow]);

        const response = await request(app).get('/api/pesanan').query({ q: 'farhan' });

        expect(response.status).toBe(401);
        expect(search).not.toHaveBeenCalled();
    });

    it('GET /api/pesanan?q= meneruskan payload sebagai kata kunci teks biasa', async () => {
        const search = vi.spyOn(pesananService, 'search').mockResolvedValue([]);
        const getAll = vi.spyOn(pesananService, 'getAll').mockResolvedValue([pesananRow]);
        const agent = await loginAdmin();

        const response = await agent.get('/api/pesanan').query({ q: PAYLOAD });

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]); // tidak membocorkan data seluruh pelanggan
        expect(search).toHaveBeenCalledWith(PAYLOAD);
        expect(getAll).not.toHaveBeenCalled();
    });

    it('pencarian normal tetap mengembalikan pesanan yang cocok', async () => {
        vi.spyOn(pesananService, 'search').mockResolvedValue([pesananRow]);
        const agent = await loginAdmin();

        const response = await agent.get('/api/pesanan?q=TLK-1001');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([pesananRow]);
    });

    it('tanpa kata kunci, admin tetap mendapat seluruh pesanan', async () => {
        const getAll = vi.spyOn(pesananService, 'getAll').mockResolvedValue([pesananRow]);
        const agent = await loginAdmin();

        expect((await agent.get('/api/pesanan?q=%20%20')).body).toEqual([pesananRow]);
        expect(getAll).toHaveBeenCalled();
    });

    it('menolak kata kunci ganda (array) dan yang terlalu panjang', async () => {
        const search = vi.spyOn(pesananService, 'search').mockResolvedValue([]);
        const agent = await loginAdmin();

        expect((await agent.get('/api/pesanan?q=a&q=b')).status).toBe(400);
        expect((await agent.get('/api/pesanan').query({ q: 'a'.repeat(101) })).status).toBe(400);
        expect(search).not.toHaveBeenCalled();
    });

    it('wildcard LIKE di-escape agar "%" tidak mencocokkan semua baris', () => {
        expect(escapeLikePattern('50%_off')).toBe('50\\%\\_off');
        expect(escapeLikePattern('a\\b')).toBe('a\\\\b');
    });

    describe('aturan pencarian per kata', () => {
        async function conditionsFor(keyword) {
            const findAll = vi.spyOn(Pesanan, 'findAll').mockResolvedValue([]);
            await pesananService.search(keyword);
            return findAll.mock.calls[0][0].where[Op.and];
        }

        it('angka mencari nomor invoice atau AWALAN nomor HP (bukan di tengah nomor HP)', async () => {
            const [condition] = await conditionsFor('5');

            expect(condition).toEqual({
                [Op.or]: [
                    { kode_invoice: { [Op.iLike]: '%5%' } },
                    { nomor_hp: { [Op.iLike]: '5%' } }
                ]
            });
        });

        it('awalan nomor HP dicocokkan dalam format 0…, 62…, dan +62…', async () => {
            const [local] = await conditionsFor('0812');
            const [international] = await conditionsFor('+62812');
            const prefixes = condition => condition[Op.or].slice(1).map(item => item.nomor_hp[Op.iLike]);

            expect(prefixes(local)).toEqual(['0812%', '62812%', '+62812%']);
            expect(prefixes(international)).toEqual(['0812%', '62812%', '+62812%']);
        });

        it('kode invoice lengkap hanya mencari kolom invoice dalam format baku', async () => {
            const [withDash] = await conditionsFor('tlk-5114');
            const [withoutDash] = await conditionsFor('TLK5114');

            expect(withDash).toEqual({ kode_invoice: { [Op.iLike]: '%TLK-5114%' } });
            expect(withoutDash).toEqual({ kode_invoice: { [Op.iLike]: '%TLK-5114%' } });
        });

        it('teks mencari nama pelanggan atau invoice; beberapa kata harus cocok semua', async () => {
            const conditions = await conditionsFor('rizki   0812');

            expect(conditions).toHaveLength(2);
            expect(conditions[0]).toEqual({
                [Op.or]: [
                    { nama_pelanggan: { [Op.iLike]: '%rizki%' } },
                    { kode_invoice: { [Op.iLike]: '%rizki%' } }
                ]
            });
        });
    });

    it('SQL yang dihasilkan: tanda kutip pada payload di-escape menjadi literal string', async () => {
        const sql = await buildSearchSql(PAYLOAD);

        // Kutip tunggal digandakan (''), jadi setiap potongan payload tetap berada
        // di dalam string literal dan hanya dicari sebagai teks.
        expect(sql).toContain(`"Pesanan"."nama_pelanggan" ILIKE '%''%'`);
        expect(sql).toContain(`"Pesanan"."nama_pelanggan" ILIKE '%OR%'`);
        expect(sql).toContain(`"Pesanan"."nama_pelanggan" ILIKE '%''1''=''1%'`);
        // Tidak ada kondisi '1'='1' yang berdiri sendiri di luar string literal.
        expect(sql).not.toMatch(/ OR '1'='1/);
    });

    it('payload komentar dan stacked query juga tetap menjadi literal string', async () => {
        const sql = await buildSearchSql("'; DROP TABLE pesanan; --");

        expect(sql).toContain(`ILIKE '%'';%'`);
        expect(sql).toContain(`ILIKE '%pesanan;%'`);
        expect(sql).not.toMatch(/;\s*DROP TABLE/);
    });

    it('detail invoice menolak payload SQL sebelum menyentuh database', async () => {
        const lookup = vi.spyOn(pesananService, 'getByKodeInvoice');

        const response = await request(app).get(`/api/pesanan/${encodeURIComponent("TLK-1234' OR '1'='1")}`);

        expect(response.status).toBe(400);
        expect(lookup).not.toHaveBeenCalled();
    });
});

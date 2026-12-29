import { describe, it, expect, vi, beforeEach } from 'vitest';
const memberService = require('../../../services/member.service');
const pesananService = require('../../../services/pesanan.service');
const produkService = require('../../../services/produk.service');
const botNotification = require('../../../bot/notification');
const pesananController = require('../../../controllers/pesanan.controller');
const { createResponse } = require('../../setup/mock-response');
const { orderPayload, pesananRow } = require('../../fixtures/pesanan');

describe('pesanan.controller', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(botNotification, 'notifyNewOrder').mockResolvedValue(true);
        vi.spyOn(produkService, 'getAll').mockResolvedValue([{ nama: 'Cuci Kering', estimasi: '2 hari' }]);
    });

    it('pesanan pelanggan memakai profil member dan status awal dari server', async () => {
        vi.spyOn(memberService, 'getById').mockResolvedValue({ id: 7, nama: 'Budi', nomor_hp: '08129999999' });
        const create = vi.spyOn(pesananService, 'create').mockImplementation(async data => data);
        const res = createResponse();

        await pesananController.postPesananPelanggan(
            { session: { memberId: 7 }, body: { ...orderPayload, status: 'Siap Diambil' } },
            res
        );

        expect(res.statusCode).toBe(201);
        expect(create.mock.calls[0][0]).toMatchObject({
            member_id: 7,
            nama_pelanggan: 'Budi',
            nomor_hp: '08129999999',
            status: 'Antrian Masuk',
            estimasi: '2 hari'
        });
        expect(botNotification.notifyNewOrder).toHaveBeenCalledOnce();
    });

    it('menolak layanan yang tidak tersedia tanpa menyimpan pesanan', async () => {
        const create = vi.spyOn(pesananService, 'create');
        const res = createResponse();

        await pesananController.postPesananAdmin({ body: { ...orderPayload, layanan: 'Cuci Mobil' } }, res);

        expect(res.statusCode).toBe(400);
        expect(res.body.fields).toHaveProperty('layanan');
        expect(create).not.toHaveBeenCalled();
    });

    it('memakai nama layanan baku saat admin mengganti layanan', async () => {
        const update = vi.spyOn(pesananService, 'update').mockResolvedValue(pesananRow);
        const params = { kodeInvoice: 'TLK-1001' };

        const updated = createResponse();
        await pesananController.putPesanan({ params, body: { layanan: 'cuci kering' } }, updated);
        expect(updated.statusCode).toBe(200);
        expect(update).toHaveBeenCalledWith('TLK-1001', { layanan: 'Cuci Kering' });

        const rejected = createResponse();
        await pesananController.putPesanan({ params, body: { layanan: 'Cuci Mobil' } }, rejected);
        expect(rejected.statusCode).toBe(400);
        expect(update).toHaveBeenCalledOnce();
    });

    it('mengembalikan 500 tanpa mengirim notifikasi bila database gagal', async () => {
        vi.spyOn(pesananService, 'create').mockRejectedValue(new Error('db down'));
        const res = createResponse();

        await pesananController.postPesananAdmin({ body: { ...orderPayload } }, res);

        expect(res.statusCode).toBe(500);
        expect(res.body.error).not.toContain('db down');
        expect(botNotification.notifyNewOrder).not.toHaveBeenCalled();
    });
});

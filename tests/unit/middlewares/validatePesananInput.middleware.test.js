import { describe, it, expect, vi } from 'vitest';
const {
    validateCreatePesanan,
    validateUpdatePesanan
} = require('../../../middlewares/validatePesananInput.middleware');
const { createResponse } = require('../../setup/mock-response');

describe('validateCreatePesanan', () => {
    it('memvalidasi dan menormalisasi data pesanan pelanggan', () => {
        const req = {
            body: {
                nama_pelanggan: '  Farhan  ',
                nomor_hp: '+62 812-3456-7890',
                alamat: '  Jalan Melati No. 5  ',
                layanan: '  Cuci Kering  '
            }
        };
        const res = createResponse();
        const next = vi.fn();

        validateCreatePesanan(req, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(res.statusCode).toBeNull();
        expect(req.body).toEqual({
            nama_pelanggan: 'Farhan',
            nomor_hp: '+6281234567890',
            alamat: 'Jalan Melati No. 5',
            layanan: 'Cuci Kering',
            catatan: ''
        });
    });

    it('menolak nama, nomor HP, alamat, atau layanan yang tidak valid', () => {
        const req = {
            body: { nama_pelanggan: 'A', nomor_hp: '12345', alamat: 'Jln', layanan: '' }
        };
        const res = createResponse();
        const next = vi.fn();

        validateCreatePesanan(req, res, next);

        expect(res.statusCode).toBe(400);
        expect(next).not.toHaveBeenCalled();
        expect(res.body.fields).toHaveProperty('nama_pelanggan');
        expect(res.body.fields).toHaveProperty('nomor_hp');
        expect(res.body.fields).toHaveProperty('alamat');
        expect(res.body.fields).toHaveProperty('layanan');
    });

    it('membuang berat_kg yang dikirim pelanggan', () => {
        const req = {
            body: {
                nama_pelanggan: 'Farhan',
                nomor_hp: '08123456789',
                alamat: 'Jalan Melati No. 5',
                layanan: 'Cuci Kering',
                berat_kg: 3
            }
        };

        validateCreatePesanan(req, createResponse(), vi.fn());

        expect(req.body).not.toHaveProperty('berat_kg');
    });
});

describe('validateUpdatePesanan', () => {
    it('mendukung pembaruan status parsial', () => {
        const req = { body: { status: 'Sedang Dicuci', catatan: '' } };
        const next = vi.fn();

        validateUpdatePesanan(req, createResponse(), next);

        expect(next).toHaveBeenCalledOnce();
        expect(req.body).toEqual({ catatan: '', status: 'Sedang Dicuci' });
    });

    it('menolak status yang tidak dikenal', () => {
        const res = createResponse();

        validateUpdatePesanan({ body: { status: 'Status lain' } }, res, vi.fn());

        expect(res.statusCode).toBe(400);
        expect(res.body.fields).toHaveProperty('status');
    });

    it('menerima berat valid dan mengosongkan berat dengan null', () => {
        const validReq = { body: { berat_kg: 2.5 } };
        const next = vi.fn();
        validateUpdatePesanan(validReq, createResponse(), next);
        expect(next).toHaveBeenCalledOnce();
        expect(validReq.body).toEqual({ berat_kg: '2.5' });

        const clearReq = { body: { berat_kg: null } };
        const clearRes = createResponse();
        validateUpdatePesanan(clearReq, clearRes, vi.fn());
        expect(clearRes.statusCode).toBeNull();
        expect(clearReq.body).toEqual({ berat_kg: null });
    });

    it('menolak berat 0 kg', () => {
        const res = createResponse();

        validateUpdatePesanan({ body: { berat_kg: 0 } }, res, vi.fn());

        expect(res.statusCode).toBe(400);
        expect(res.body.fields).toHaveProperty('berat_kg');
    });
});

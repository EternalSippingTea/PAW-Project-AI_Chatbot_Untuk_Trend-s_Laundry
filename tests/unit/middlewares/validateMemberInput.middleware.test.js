import { describe, it, expect, vi } from 'vitest';
const { validateRegister, validateLogin } = require('../../../middlewares/validateMemberInput.middleware');
const { createResponse } = require('../../setup/mock-response');
const { registerPayload, loginPayload } = require('../../fixtures/members');

describe('validateRegister', () => {
    it('menormalisasi data dan membuang konfirmasi_password', () => {
        const req = {
            body: { ...registerPayload, nama: '  Farhan  ', nomor_hp: ' 0812-3456-789 ', alamat: '  Jalan Melati No. 5 ' }
        };
        const next = vi.fn();

        validateRegister(req, createResponse(), next);

        expect(next).toHaveBeenCalledOnce();
        expect(req.body).toEqual({
            nama: 'Farhan',
            nomor_hp: '08123456789',
            alamat: 'Jalan Melati No. 5',
            password: registerPayload.password
        });
    });

    it('menolak body yang bukan objek JSON', () => {
        const res = createResponse();

        validateRegister({ body: ['bukan', 'objek'] }, res, vi.fn());

        expect(res.statusCode).toBe(400);
        expect(res.body.fields).toHaveProperty('_');
    });

    it('menolak semua field yang tidak valid sekaligus', () => {
        const res = createResponse();
        const next = vi.fn();

        validateRegister({
            body: { nama: 'A', nomor_hp: '12345', alamat: 'Jl', password: 'pendek', konfirmasi_password: 'lain' }
        }, res, next);

        expect(res.statusCode).toBe(400);
        expect(next).not.toHaveBeenCalled();
        expect(Object.keys(res.body.fields)).toEqual(
            expect.arrayContaining(['nama', 'nomor_hp', 'alamat', 'password', 'konfirmasi_password'])
        );
    });

    it('menolak nama yang mengandung angka atau simbol', () => {
        const withDigit = createResponse();
        validateRegister({ body: { ...registerPayload, nama: 'Farhan 2' } }, withDigit, vi.fn());
        expect(withDigit.body.fields.nama).toMatch(/angka/);

        const withSymbol = createResponse();
        validateRegister({ body: { ...registerPayload, nama: 'Farhan@#' } }, withSymbol, vi.fn());
        expect(withSymbol.body.fields.nama).toMatch(/huruf/);
    });

    it('menolak konfirmasi password yang berbeda', () => {
        const res = createResponse();

        validateRegister({ body: { ...registerPayload, konfirmasi_password: 'password-lain-123' } }, res, vi.fn());

        expect(res.statusCode).toBe(400);
        expect(Object.keys(res.body.fields)).toEqual(['konfirmasi_password']);
    });
});

describe('validateLogin', () => {
    it('meneruskan nomor HP yang sudah dinormalisasi', () => {
        const req = { body: { ...loginPayload, nomor_hp: '0812 3456 789' } };
        const next = vi.fn();

        validateLogin(req, createResponse(), next);

        expect(next).toHaveBeenCalledOnce();
        expect(req.body).toEqual({ nomor_hp: '08123456789', password: loginPayload.password });
    });

    it('menolak nomor HP tidak valid dan password kosong', () => {
        const res = createResponse();

        validateLogin({ body: { nomor_hp: 'abc', password: '' } }, res, vi.fn());

        expect(res.statusCode).toBe(400);
        expect(res.body.fields).toHaveProperty('nomor_hp');
        expect(res.body.fields).toHaveProperty('password');
    });

    it('menolak body yang bukan objek JSON', () => {
        const res = createResponse();

        validateLogin({ body: null }, res, vi.fn());

        expect(res.statusCode).toBe(400);
    });
});

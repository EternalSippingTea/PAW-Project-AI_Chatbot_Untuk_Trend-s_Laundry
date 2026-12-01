import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const config = require('../../../config');
const adminController = require('../../../controllers/admin.controller');
const { createResponse, createSession } = require('../../setup/mock-response');
const { admin } = require('../../fixtures/members');

describe('admin.controller', () => {
    const original = {};

    beforeEach(() => {
        original.username = config.ADMIN_USERNAME;
        original.password = config.ADMIN_PASSWORD;
        config.ADMIN_USERNAME = admin.username;
        config.ADMIN_PASSWORD = admin.password;
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        config.ADMIN_USERNAME = original.username;
        config.ADMIN_PASSWORD = original.password;
    });

    describe('login', () => {
        it('menolak username atau password kosong', async () => {
            const res = createResponse();

            await adminController.login({ body: { username: '  ', password: '' } }, res);

            expect(res.statusCode).toBe(400);
        });

        it('mengembalikan 503 bila password admin di .env kurang dari 12 karakter', async () => {
            config.ADMIN_PASSWORD = 'pendek';
            const res = createResponse();

            await adminController.login({ body: { username: admin.username, password: 'pendek' } }, res);

            expect(res.statusCode).toBe(503);
        });

        it('menolak username atau password yang salah', async () => {
            const wrongUser = createResponse();
            await adminController.login({ body: { username: 'orang-lain', password: admin.password } }, wrongUser);
            expect(wrongUser.statusCode).toBe(401);

            const wrongPassword = createResponse();
            await adminController.login({ body: { username: admin.username, password: 'password-salah' } }, wrongPassword);
            expect(wrongPassword.statusCode).toBe(401);
        });

        it('menyimpan username admin di sesi saat login berhasil', async () => {
            const req = { body: { username: `  ${admin.username}  `, password: admin.password }, session: createSession() };
            const res = createResponse();

            await adminController.login(req, res);

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toEqual({ username: admin.username });
            expect(req.session.adminUsername).toBe(admin.username);
        });

        it('mengembalikan 500 bila sesi gagal dibuat', async () => {
            const req = {
                body: { ...admin },
                session: createSession({}, { regenerate: new Error('store error') })
            };
            const res = createResponse();

            await adminController.login(req, res);

            expect(res.statusCode).toBe(500);
        });
    });

    it('getSession mengembalikan username dari sesi', () => {
        const res = createResponse();

        adminController.getSession({ session: { adminUsername: admin.username } }, res);

        expect(res.statusCode).toBe(200);
        expect(res.body.data.username).toBe(admin.username);
    });

    describe('logout', () => {
        it('menghapus sesi dan cookie', async () => {
            const res = createResponse();

            await adminController.logout({ session: createSession({ adminUsername: admin.username }) }, res);

            expect(res.statusCode).toBe(200);
            expect(res.clearedCookie).toBe('trendslaundry.sid');
        });

        it('mengembalikan 500 bila sesi gagal dihapus', async () => {
            const res = createResponse();

            await adminController.logout({ session: createSession({}, { destroy: new Error('store error') }) }, res);

            expect(res.statusCode).toBe(500);
        });
    });
});

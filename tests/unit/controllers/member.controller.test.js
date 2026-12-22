import { describe, it, expect, vi, beforeEach } from 'vitest';
const memberService = require('../../../services/member.service');
const memberCredentialService = require('../../../services/memberCredential.service');
const memberController = require('../../../controllers/member.controller');
const { createResponse, createSession } = require('../../setup/mock-response');
const { registerPayload, loginPayload } = require('../../fixtures/members');

const storedMember = {
    id: 1,
    nama: 'Farhan',
    nomor_hp: '08123456789',
    alamat: 'Jalan Melati No. 5',
    password_hash: 'scrypt$hash',
    created_at: new Date('2026-01-01T00:00:00.000Z')
};

describe('member.controller', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    describe('register', () => {
        it('menyimpan hash password, membuat sesi, dan tidak mengembalikan hash', async () => {
            vi.spyOn(memberService, 'getByPhone').mockResolvedValue(null);
            vi.spyOn(memberCredentialService, 'hashPassword').mockResolvedValue('scrypt$hash');
            const create = vi.spyOn(memberService, 'create').mockResolvedValue(storedMember);
            const req = { body: { ...registerPayload }, session: createSession() };
            const res = createResponse();

            await memberController.register(req, res);

            expect(res.statusCode).toBe(201);
            expect(create).toHaveBeenCalledWith({
                nama: 'Farhan',
                nomor_hp: '08123456789',
                alamat: 'Jalan Melati No. 5',
                password_hash: 'scrypt$hash'
            });
            expect(req.session.memberId).toBe(1);
            expect(res.body.data).not.toHaveProperty('password_hash');
        });

        it('menolak nomor HP yang sudah terdaftar', async () => {
            vi.spyOn(memberService, 'getByPhone').mockResolvedValue(storedMember);
            const create = vi.spyOn(memberService, 'create');
            const res = createResponse();

            await memberController.register({ body: { ...registerPayload } }, res);

            expect(res.statusCode).toBe(409);
            expect(create).not.toHaveBeenCalled();
        });

        it('mengubah unique constraint database menjadi 409', async () => {
            vi.spyOn(memberService, 'getByPhone').mockResolvedValue(null);
            vi.spyOn(memberCredentialService, 'hashPassword').mockResolvedValue('scrypt$hash');
            vi.spyOn(memberService, 'create').mockRejectedValue(
                Object.assign(new Error('duplicate'), { name: 'SequelizeUniqueConstraintError' })
            );
            const res = createResponse();

            await memberController.register({ body: { ...registerPayload } }, res);

            expect(res.statusCode).toBe(409);
        });

        it('mengembalikan 500 untuk error lain', async () => {
            vi.spyOn(memberService, 'getByPhone').mockRejectedValue(new Error('db down'));
            const res = createResponse();

            await memberController.register({ body: { ...registerPayload } }, res);

            expect(res.statusCode).toBe(500);
        });
    });

    describe('login', () => {
        it('membuat sesi bila password cocok', async () => {
            vi.spyOn(memberService, 'getByPhone').mockResolvedValue(storedMember);
            const verify = vi.spyOn(memberCredentialService, 'verifyPassword').mockResolvedValue(true);
            const req = { body: { ...loginPayload }, session: createSession() };
            const res = createResponse();

            await memberController.login(req, res);

            expect(res.statusCode).toBe(200);
            expect(verify).toHaveBeenCalledWith(loginPayload.password, 'scrypt$hash');
            expect(req.session.memberId).toBe(1);
            expect(res.body.data).not.toHaveProperty('password_hash');
        });

        it('memberi pesan yang sama untuk nomor tidak terdaftar dan password salah', async () => {
            vi.spyOn(memberService, 'getByPhone').mockResolvedValue(null);
            const unknown = createResponse();
            await memberController.login({ body: { ...loginPayload } }, unknown);

            vi.spyOn(memberService, 'getByPhone').mockResolvedValue(storedMember);
            vi.spyOn(memberCredentialService, 'verifyPassword').mockResolvedValue(false);
            const wrongPassword = createResponse();
            await memberController.login({ body: { ...loginPayload } }, wrongPassword);

            expect(unknown.statusCode).toBe(401);
            expect(wrongPassword.statusCode).toBe(401);
            expect(unknown.body.error).toBe(wrongPassword.body.error);
        });

        it('mengembalikan 500 bila database gagal', async () => {
            vi.spyOn(memberService, 'getByPhone').mockRejectedValue(new Error('db down'));
            const res = createResponse();

            await memberController.login({ body: { ...loginPayload } }, res);

            expect(res.statusCode).toBe(500);
        });
    });

    describe('getSession', () => {
        it('mengembalikan data member dari sesi', async () => {
            const { password_hash, ...safeMember } = storedMember;
            vi.spyOn(memberService, 'getById').mockResolvedValue(safeMember);
            const res = createResponse();

            await memberController.getSession({ session: { memberId: 1 } }, res);

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toEqual(safeMember);
        });

        it('menolak sesi milik member yang sudah tidak ada', async () => {
            vi.spyOn(memberService, 'getById').mockResolvedValue(null);
            const res = createResponse();

            await memberController.getSession({ session: { memberId: 99 } }, res);

            expect(res.statusCode).toBe(401);
        });

        it('mengembalikan 500 bila database gagal', async () => {
            vi.spyOn(memberService, 'getById').mockRejectedValue(new Error('db down'));
            const res = createResponse();

            await memberController.getSession({ session: { memberId: 1 } }, res);

            expect(res.statusCode).toBe(500);
        });
    });

    describe('logout', () => {
        it('menghapus sesi dan cookie', async () => {
            const res = createResponse();

            await memberController.logout({ session: createSession({ memberId: 1 }) }, res);

            expect(res.statusCode).toBe(200);
            expect(res.clearedCookie).toBe('trendslaundry.sid');
        });

        it('mengembalikan 500 bila sesi gagal dihapus', async () => {
            const res = createResponse();

            await memberController.logout({ session: createSession({}, { destroy: new Error('store error') }) }, res);

            expect(res.statusCode).toBe(500);
        });
    });
});

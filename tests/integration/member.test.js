import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const memberService = require('../../services/member.service');
const produkService = require('../../services/produk.service');
const pesananService = require('../../services/pesanan.service');
const { app } = require('../../app');
const { registerPayload, loginPayload } = require('../fixtures/members');
const { orderPayload } = require('../fixtures/pesanan');

describe('member API dan pemesanan', () => {
    let members;
    let createOrder;

    beforeEach(() => {
        // "Database" di memori sebagai pengganti tabel member.
        members = [];
        vi.spyOn(memberService, 'getByPhone')
            .mockImplementation(async phone => members.find(m => m.nomor_hp === phone) || null);
        vi.spyOn(memberService, 'getById').mockImplementation(async id => {
            const found = members.find(m => m.id === id);
            if (!found) return null;
            const { password_hash, ...safeMember } = found;
            return safeMember;
        });
        vi.spyOn(memberService, 'create').mockImplementation(async data => {
            const created = { id: members.length + 1, ...data, created_at: new Date('2026-01-01T00:00:00.000Z') };
            members.push(created);
            return created;
        });
        vi.spyOn(produkService, 'getAll').mockResolvedValue([{ nama: 'Cuci Kering', estimasi: '2 hari' }]);
        createOrder = vi.spyOn(pesananService, 'create').mockImplementation(async data => data);
    });

    it('menolak pesanan tanpa login member', async () => {
        const response = await request(app).post('/api/pesanan').send(orderPayload);

        expect(response.status).toBe(401);
        expect(createOrder).not.toHaveBeenCalled();
    });

    it('register tidak mengembalikan password_hash dan langsung membuat sesi', async () => {
        const agent = request.agent(app);

        const response = await agent.post('/api/member/register').send(registerPayload);

        expect(response.status).toBe(201);
        expect(response.body.data.nama).toBe('Farhan');
        expect(response.body.data).not.toHaveProperty('password_hash');
        expect((await agent.get('/api/member/session')).status).toBe(200);
    });

    it('pesanan terikat ke akun member, bukan data yang dikirim klien', async () => {
        const agent = request.agent(app);
        await agent.post('/api/member/register').send(registerPayload);

        const response = await agent.post('/api/pesanan').send({
            ...orderPayload,
            nama_pelanggan: 'Nama Palsu',
            nomor_hp: '08111111111',
            member_id: 999
        });

        expect(response.status).toBe(201);
        expect(createOrder.mock.calls[0][0]).toMatchObject({
            member_id: 1,
            nama_pelanggan: 'Farhan',
            nomor_hp: '08123456789'
        });
    });

    it('menolak registrasi nomor HP yang sudah terdaftar', async () => {
        await request(app).post('/api/member/register').send(registerPayload);

        const response = await request(app).post('/api/member/register').send(registerPayload);

        expect(response.status).toBe(409);
    });

    it('logout lalu login kembali dengan password yang benar', async () => {
        const agent = request.agent(app);
        await agent.post('/api/member/register').send(registerPayload);

        expect((await agent.post('/api/member/logout')).status).toBe(200);
        expect((await agent.post('/api/member/login').send(loginPayload)).status).toBe(200);
    });
});

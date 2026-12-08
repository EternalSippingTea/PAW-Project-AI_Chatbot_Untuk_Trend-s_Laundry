import { describe, it, expect } from 'vitest';
const request = require('supertest');
const { app } = require('../../app');

describe('halaman view', () => {
    it('GET / menampilkan beranda beserta aset dan tautan pemesanan', async () => {
        const response = await request(app).get('/');

        expect(response.status).toBe(200);
        expect(response.text).toMatch(/Pakaian bersih, hari lebih ringan/);
        expect(response.text).toContain('/js/home.js');
        expect(response.text).toContain('/css/styles.css');
        expect(response.text).toContain('href="/pemesanan"');
        expect((await request(app).get('/css/styles.css')).status).toBe(200);
    });

    it('GET /pemesanan menampilkan form pemesanan', async () => {
        const response = await request(app).get('/pemesanan');

        expect(response.status).toBe(200);
        expect(response.text).toMatch(/Pemesanan Online/);
        expect(response.text).toContain('/js/pemesanan.js');

        const script = await request(app).get('/js/pemesanan.js');
        expect(script.text).toMatch(/service\.satuan/);
    });

    it('GET /admin menampilkan login dan dashboard admin', async () => {
        const response = await request(app).get('/admin');

        expect(response.status).toBe(200);
        expect(response.text).toMatch(/Login Admin/);
        expect(response.text).toContain('/js/admin.js');
        expect(response.text).toContain('id="admin-nav-dashboard"');
        expect(response.text).toContain('id="admin-nav-members"');
        expect(response.text).toMatch(/Berat \(kg\)/);

        const script = await request(app).get('/js/admin.js');
        expect(script.text).toMatch(/data-weight-input/);
    });
});

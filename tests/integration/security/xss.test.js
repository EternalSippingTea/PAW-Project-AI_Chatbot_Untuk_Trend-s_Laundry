// Week 12 — Pengujian HTML escaping dan XSS.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const ejs = require('ejs');
const config = require('../../../config');
const geminiService = require('../../../services/gemini.service');
const { geminiResult } = require('../../fixtures/gemini');
const produkService = require('../../../services/produk.service');
const pesananService = require('../../../services/pesanan.service');
const { app } = require('../../../app');

const XSS_PAYLOAD = '<script>alert("XSS dari " + document.cookie)</script>';
const IMG_PAYLOAD = '<img src=x onerror=alert(1)>';

describe('Week 12 — HTML escaping pada EJS', () => {
    it('<%= %> meng-escape markup, <%- %> menampilkannya mentah', () => {
        const escaped = ejs.render('<%= input %>', { input: '<b>test</b>' });
        const raw = ejs.render('<%- input %>', { input: '<b>test</b>' });

        expect(escaped).toBe('&lt;b&gt;test&lt;/b&gt;');
        expect(raw).toBe('<b>test</b>');
    });

    it('<%= %> mengubah payload img onerror menjadi teks', () => {
        expect(ejs.render('<%= input %>', { input: IMG_PAYLOAD })).toBe('&lt;img src=x onerror=alert(1)&gt;');
    });
});

describe('Week 12 — halaman /security-lab', () => {
    const original = {};

    beforeEach(() => {
        original.lab = config.ENABLE_SECURITY_LAB;
        original.env = config.ENV;
    });

    afterEach(() => {
        config.ENABLE_SECURITY_LAB = original.lab;
        config.ENV = original.env;
    });

    it('tidak tersedia jika flag tidak aktif atau di production', async () => {
        config.ENABLE_SECURITY_LAB = false;
        expect((await request(app).get('/security-lab')).status).toBe(404);

        config.ENABLE_SECURITY_LAB = true;
        config.ENV = 'production';
        expect((await request(app).get('/security-lab')).status).toBe(404);
    });

    it('menampilkan perbandingan output escape, raw, dan hasil sanitasi', async () => {
        config.ENABLE_SECURITY_LAB = true;
        config.ENV = 'development';

        const response = await request(app).get('/security-lab').query({ input: IMG_PAYLOAD });
        const section = id => response.text.match(new RegExp(`id="${id}"[^>]*>([\\s\\S]*?)</div>`))[1];

        expect(response.status).toBe(200);
        expect(section('output-escaped')).toBe('&lt;img src=x onerror=alert(1)&gt;');
        expect(section('output-raw')).toBe(IMG_PAYLOAD);
        expect(section('output-sanitized')).toBe('');
        // Nilai pada atribut value juga ter-escape sehingga tidak bisa keluar dari atribut.
        expect(response.text).toContain('value="&lt;img src=x onerror=alert(1)&gt;"');
    });
});

describe('Week 12 — header keamanan dan pertahanan XSS', () => {
    it('setiap respons menyertakan Content-Security-Policy tanpa unsafe-inline pada script', async () => {
        const response = await request(app).get('/');
        const csp = response.headers['content-security-policy'];

        expect(csp).toBeDefined();
        const scriptSrc = csp.split(';').map(part => part.trim()).find(part => part.startsWith('script-src'));
        expect(scriptSrc).not.toContain("'unsafe-inline'");
        expect(csp).toContain("object-src 'none'");
        expect(csp).toContain("frame-ancestors 'none'");
        expect(response.headers['x-content-type-options']).toBe('nosniff');
        expect(response.headers['x-frame-options']).toBe('DENY');
        expect(response.headers['x-powered-by']).toBeUndefined();
    });

    it('view tidak lagi memakai event handler inline yang akan diblokir CSP', async () => {
        for (const page of ['/', '/pemesanan', '/admin']) {
            const response = await request(app).get(page);
            expect(response.text).not.toMatch(/\son[a-z]+\s*=/i);
        }
    });

    it('cookie sesi tidak dapat dibaca document.cookie (HttpOnly)', async () => {
        const original = { username: config.ADMIN_USERNAME, password: config.ADMIN_PASSWORD };
        config.ADMIN_USERNAME = 'test-admin';
        config.ADMIN_PASSWORD = 'test-password-123';
        try {
            const response = await request(app)
                .post('/api/admin/login')
                .send({ username: 'test-admin', password: 'test-password-123' });
            expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
        } finally {
            config.ADMIN_USERNAME = original.username;
            config.ADMIN_PASSWORD = original.password;
        }
    });

    it('payload XSS pada chat dikembalikan sebagai data JSON, bukan HTML', async () => {
        vi.spyOn(geminiService, 'generateReplyWithMetrics').mockResolvedValue(geminiResult(`Anda mengirim: ${XSS_PAYLOAD}`));

        const response = await request(app).post('/api/chat').send({ message: XSS_PAYLOAD });

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toMatch(/application\/json/);
        expect(response.body.data.reply).toContain(XSS_PAYLOAD);
    });

    it('beranda merender pesan chat dan daftar layanan dengan textContent / escapeHtml', async () => {
        const script = (await request(app).get('/js/home.js')).text;

        expect(script).toMatch(/message\.textContent = text/);
        expect(script).toMatch(/escapeHtml\(service\.nama\)/);
        expect(script).toMatch(/escapeHtml\(service\.deskripsi/);
    });

    it('panel admin merender kata kunci pencarian dan data pesanan dengan aman', async () => {
        const script = (await request(app).get('/js/admin.js')).text;

        expect(script).toMatch(/searchInfo\.textContent =/);
        expect(script).toMatch(/escapeHtml\(order\.nama_pelanggan\)/);
        expect(script).toMatch(/escapeHtml\(order\.alamat\)/);
        expect(script).toMatch(/escapeHtml\(order\.catatan/);
    });

    it('payload XSS pada pencarian pesanan dikembalikan sebagai data JSON', async () => {
        const original = { username: config.ADMIN_USERNAME, password: config.ADMIN_PASSWORD };
        config.ADMIN_USERNAME = 'test-admin';
        config.ADMIN_PASSWORD = 'test-password-123';
        try {
            const search = vi.spyOn(pesananService, 'search').mockResolvedValue([]);
            const agent = request.agent(app);
            await agent.post('/api/admin/login').send({ username: 'test-admin', password: 'test-password-123' });

            const response = await agent.get('/api/pesanan').query({ q: XSS_PAYLOAD });

            expect(response.status).toBe(200);
            expect(response.headers['content-type']).toMatch(/application\/json/);
            expect(search).toHaveBeenCalledWith(XSS_PAYLOAD);
        } finally {
            config.ADMIN_USERNAME = original.username;
            config.ADMIN_PASSWORD = original.password;
        }
    });

    it('produk yang tersimpan dengan payload tetap dikirim sebagai JSON, bukan HTML', async () => {
        vi.spyOn(produkService, 'getAll').mockResolvedValue([{ id: 1, nama: 'Cuci', deskripsi: XSS_PAYLOAD }]);

        const response = await request(app).get('/api/produk');

        expect(response.headers['content-type']).toMatch(/application\/json/);
        expect(response.body[0].deskripsi).toBe(XSS_PAYLOAD);
    });
});

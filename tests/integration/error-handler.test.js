import { describe, it, expect, vi, beforeEach } from 'vitest';
const express = require('express');
const request = require('supertest');
const { app } = require('../../app');
const { errorHandler } = require('../../middlewares/errorHandler.middleware');

describe('penanganan error', () => {
    let consoleError;

    beforeEach(() => {
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('JSON rusak dibalas 400 tanpa stack trace dan tanpa mencatat isi request', async () => {
        const response = await request(app)
            .post('/api/member/login')
            .set('Content-Type', 'application/json')
            .send('{"password":"rahasia-sekali",');

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ success: false, error: 'Format JSON tidak valid.' });
        expect(consoleError).not.toHaveBeenCalled();
        const logged = console.log.mock.calls.map(([line]) => line).join('\n');
        expect(logged).toContain('"status":400');
        expect(logged).not.toContain('rahasia-sekali');
    });

    it('body yang terlalu besar dibalas 413', async () => {
        const response = await request(app).post('/api/chat').send({ message: 'a'.repeat(110 * 1024) });

        expect(response.status).toBe(413);
        expect(response.body.success).toBe(false);
    });

    it('endpoint API yang tidak ada dibalas 404 dalam format JSON', async () => {
        const response = await request(app).get('/api/tidak-ada');

        expect(response.status).toBe(404);
        expect(response.body).toEqual({ success: false, error: 'Endpoint tidak ditemukan.' });
    });

    it('error server menyembunyikan detail dari pengguna tetapi mencatatnya di log', async () => {
        const failing = express();
        failing.get(['/api/gagal', '/gagal'], async () => { throw new Error('detail internal'); });
        failing.use(errorHandler);

        for (const path of ['/api/gagal', '/gagal']) {
            const response = await request(failing).get(path);
            expect(response.status).toBe(500);
            expect(response.text).not.toContain('detail internal');
        }
        expect(consoleError.mock.calls[0][1]).toContain('detail internal');
    });
});

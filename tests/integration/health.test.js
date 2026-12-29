import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const request = require('supertest');
const config = require('../../config');
const { sequelize } = require('../../models');
const { app } = require('../../app');
const { admin } = require('../fixtures/members');

describe('monitoring', () => {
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

    it.each(['/health', '/api/status'])('GET %s melaporkan status server tanpa perlu login', async path => {
        const response = await request(app).get(path);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ status: 'ok', environment: 'test' });
        expect(typeof response.body.uptime).toBe('number');
    });

    it('setiap respons memiliki X-Request-Id yang berbeda', async () => {
        const first = await request(app).get('/health');
        const second = await request(app).get('/health');

        expect(first.headers['x-request-id']).toMatch(/^req-[\w-]+$/);
        expect(second.headers['x-request-id']).not.toBe(first.headers['x-request-id']);
    });

    it('GET /ready mengikuti kondisi database', async () => {
        const authenticate = vi.spyOn(sequelize, 'authenticate').mockResolvedValue();
        expect((await request(app).get('/ready')).status).toBe(200);

        vi.spyOn(console, 'error').mockImplementation(() => {});
        authenticate.mockRejectedValue(new Error('ECONNREFUSED 127.0.0.1'));
        const response = await request(app).get('/ready');
        expect(response.status).toBe(503);
        expect(response.text).not.toContain('ECONNREFUSED');
    });

    it('GET /api/metrics hanya untuk admin', async () => {
        expect((await request(app).get('/api/metrics')).status).toBe(401);

        const agent = request.agent(app);
        await agent.post('/api/admin/login').send(admin);
        const response = await agent.get('/api/metrics');

        expect(response.status).toBe(200);
        expect(response.body.data.total_requests).toBeGreaterThan(0);
        expect(response.body.data).toHaveProperty('response_time_ms.p95');
        expect(response.body.data).toHaveProperty('memory_mb.rss');
    });
});
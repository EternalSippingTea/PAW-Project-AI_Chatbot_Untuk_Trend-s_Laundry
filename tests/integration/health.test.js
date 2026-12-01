import { describe, it, expect } from 'vitest';
const request = require('supertest');
const { app } = require('../../app');

describe('GET /api/status', () => {
    it('melaporkan status server tanpa perlu login', async () => {
        const response = await request(app).get('/api/status');

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ status: 'ok', environment: 'test' });
        expect(typeof response.body.uptime).toBe('number');
    });
});

import { describe, it, expect, vi } from 'vitest';
const memberService = require('../../../services/member.service');
const memberAdminController = require('../../../controllers/member-admin.controller');
const { createResponse } = require('../../setup/mock-response');
const { member } = require('../../fixtures/members');

describe('member-admin.controller getMembers', () => {
    it('mengembalikan daftar member untuk dashboard admin', async () => {
        vi.spyOn(memberService, 'getAll').mockResolvedValue([member]);
        const res = createResponse();

        await memberAdminController.getMembers({}, res);

        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({ success: true, data: [member] });
    });

    it('mengembalikan 500 bila database gagal', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(memberService, 'getAll').mockRejectedValue(new Error('db down'));
        const res = createResponse();

        await memberAdminController.getMembers({}, res);

        expect(res.statusCode).toBe(500);
        expect(res.body.success).toBe(false);
    });
});

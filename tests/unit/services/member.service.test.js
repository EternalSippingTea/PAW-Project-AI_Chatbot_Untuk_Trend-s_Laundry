import { describe, it, expect, vi } from 'vitest';
const { Member } = require('../../../models');
const memberService = require('../../../services/member.service');

const SAFE_ATTRIBUTES = ['id', 'nama', 'nomor_hp', 'alamat', 'created_at'];

function fakeInstance(data) {
    return { get: vi.fn(() => ({ ...data })) };
}

describe('member.service', () => {
    it('getByPhone mencari member berdasarkan nomor HP', async () => {
        const findOne = vi.spyOn(Member, 'findOne').mockResolvedValue({ id: 1 });

        expect(await memberService.getByPhone('08123456789')).toEqual({ id: 1 });
        expect(findOne).toHaveBeenCalledWith({ where: { nomor_hp: '08123456789' } });
    });

    it('getById hanya mengambil kolom aman (tanpa password_hash)', async () => {
        const findByPk = vi.spyOn(Member, 'findByPk').mockResolvedValue(fakeInstance({ id: 1, nama: 'Farhan' }));

        expect(await memberService.getById(1)).toEqual({ id: 1, nama: 'Farhan' });
        expect(findByPk).toHaveBeenCalledWith(1, { attributes: SAFE_ATTRIBUTES });
    });

    it('getById mengembalikan null bila member tidak ada', async () => {
        vi.spyOn(Member, 'findByPk').mockResolvedValue(null);

        expect(await memberService.getById(99)).toBeNull();
    });

    it('getAll mengurutkan member terbaru lebih dulu', async () => {
        const findAll = vi.spyOn(Member, 'findAll').mockResolvedValue([
            fakeInstance({ id: 2 }),
            fakeInstance({ id: 1 })
        ]);

        expect(await memberService.getAll()).toEqual([{ id: 2 }, { id: 1 }]);
        expect(findAll).toHaveBeenCalledWith({
            attributes: SAFE_ATTRIBUTES,
            order: [['created_at', 'DESC'], ['id', 'DESC']]
        });
    });

    it('create meneruskan data ke model', async () => {
        const data = { nama: 'Farhan', nomor_hp: '08123456789', alamat: 'Jalan Melati', password_hash: 'x' };
        const create = vi.spyOn(Member, 'create').mockResolvedValue({ id: 1, ...data });

        expect(await memberService.create(data)).toEqual({ id: 1, ...data });
        expect(create).toHaveBeenCalledWith(data);
    });
});

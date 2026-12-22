import { describe, it, expect, vi, beforeEach } from 'vitest';
const telegramService = require('../../../services/telegram.service');
const pesananService = require('../../../services/pesanan.service');
const produkService = require('../../../services/produk.service');
const { handleMessage } = require('../../../bot/commands');
const { pesananRow } = require('../../fixtures/pesanan');

describe('perintah bot Telegram', () => {
    let send;

    beforeEach(() => {
        vi.stubEnv('TELEGRAM_CHAT_ID', '42');
        send = vi.spyOn(telegramService, 'sendMessage').mockResolvedValue({});
    });

    async function reply(text, chatId = 42) {
        await handleMessage({ text, chat: { id: chatId } });
        return send.mock.calls.at(-1)?.[1];
    }

    it('/start menampilkan daftar perintah', async () => {
        expect(await reply('/start')).toContain('/pesanan');
        expect(send.mock.calls[0][0]).toBe('42');
    });

    it('/pesanan hanya menampilkan pesanan yang belum diambil', async () => {
        vi.spyOn(pesananService, 'getAll').mockResolvedValue([
            pesananRow,
            { ...pesananRow, kode_invoice: 'TLK-2002', status: 'Pesanan Sudah Diambil' }
        ]);
        const text = await reply('/pesanan');
        expect(text).toContain('PESANAN AKTIF (1)');
        expect(text).toContain('TLK-1001');
        expect(text).not.toContain('TLK-2002');
    });

    it('/pesanan membatasi daftar menjadi 10 baris', async () => {
        vi.spyOn(pesananService, 'getAll').mockResolvedValue(Array(13).fill(pesananRow));
        expect(await reply('/pesanan')).toContain('dan 3 pesanan lain');
    });

    it('/cek menormalisasi kode invoice dan menangani input salah', async () => {
        const find = vi.spyOn(pesananService, 'getByKodeInvoice').mockResolvedValue(pesananRow);
        expect(await reply('/cek@LaundryBot tlk1001')).toContain('Status: Antrian Masuk');
        expect(find).toHaveBeenCalledWith('TLK-1001');

        find.mockResolvedValue(null);
        expect(await reply('/cek TLK-9999')).toBe('Pesanan TLK-9999 tidak ditemukan.');
        find.mockClear();
        expect(await reply('/cek abc')).toBe('Format: /cek TLK-1234');
        expect(find).not.toHaveBeenCalled();
    });

    it('/layanan menampilkan tarif dari database', async () => {
        vi.spyOn(produkService, 'getAll').mockResolvedValue([
            { nama: 'Cuci Kering', harga: 12000, satuan: 'kg', estimasi: '2 hari' }
        ]);
        expect(await reply('/layanan')).toContain('Cuci Kering: Rp12.000/kg (2 hari)');
    });

    it('menolak chat selain admin tanpa menyentuh data', async () => {
        const getAll = vi.spyOn(pesananService, 'getAll');
        expect(await reply('/pesanan', 99)).toBe('Perintah ini hanya untuk admin.');
        expect(await reply('/start', 99)).toContain('Chat ID Anda: 99');
        expect(getAll).not.toHaveBeenCalled();
    });

    it('menolak semua chat jika TELEGRAM_CHAT_ID kosong', async () => {
        vi.stubEnv('TELEGRAM_CHAT_ID', '');
        expect(await reply('/pesanan')).toBe('Perintah ini hanya untuk admin.');
    });

    it('membalas perintah tidak dikenal dan mengabaikan teks biasa', async () => {
        expect(await reply('/constructor')).toContain('Perintah tidak dikenal');
        send.mockClear();
        await handleMessage({ text: 'halo', chat: { id: 42 } });
        await handleMessage(undefined);
        expect(send).not.toHaveBeenCalled();
    });

    it('memberi balasan ramah saat database gagal', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(pesananService, 'getAll').mockRejectedValue(new Error('database mati'));
        const text = await reply('/pesanan');
        expect(text).toContain('tidak dapat diambil');
        expect(text).not.toContain('database mati');
    });
});
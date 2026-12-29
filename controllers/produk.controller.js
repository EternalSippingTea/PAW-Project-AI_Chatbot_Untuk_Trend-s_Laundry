const produkService = require('../services/produk.service');

module.exports = {
    getProduk: async (req, res) => {
        try {
            const data = await produkService.getAll();
            res.status(200).json(data);
        } catch (error) {
            console.error('Gagal mengambil data produk:', error);
            res.status(500).json({ error: 'Gagal mengambil data produk' });
        }
    },
    getProdukById: async (req, res) => {
        try {
            const data = await produkService.getById(req.params.id);
            if (!data) return res.status(404).json({ error: 'Produk tidak ditemukan' });
            res.status(200).json(data);
        } catch (error) {
            console.error('Gagal mengambil detail produk:', error);
            res.status(500).json({ error: 'Gagal mengambil detail produk' });
        }
    },
    postProduk: async (req, res) => {
        try {
            const newProduk = await produkService.create(req.body);
            res.status(201).json({ success: true, message: 'Layanan berhasil ditambahkan', data: newProduk });
        } catch (error) {
            console.error('Gagal menambah produk:', error);
            res.status(500).json({ success: false, error: 'Gagal menambah layanan' });
        }
    },
    putProduk: async (req, res) => {
        try {
            const updated = await produkService.update(req.params.id, req.body);
            if (!updated) return res.status(404).json({ success: false, error: 'Layanan tidak ditemukan' });
            res.status(200).json({ success: true, message: 'Layanan berhasil diperbarui', data: updated });
        } catch (error) {
            console.error('Gagal memperbarui produk:', error);
            res.status(500).json({ success: false, error: 'Gagal memperbarui layanan' });
        }
    },
    deleteProduk: async (req, res) => {
        try {
            const rowCount = await produkService.delete(req.params.id);
            if (rowCount === 0) return res.status(404).json({ success: false, error: 'Layanan tidak ditemukan' });
            res.status(200).json({ success: true, message: 'Layanan berhasil dihapus' });
        } catch (error) {
            console.error('Gagal menghapus produk:', error);
            res.status(500).json({ success: false, error: 'Gagal menghapus layanan' });
        }
    }
};
const express = require('express');
const router = express.Router();
const healthController = require('../controllers/health.controller');
const adminController = require('../controllers/admin.controller');
const memberController = require('../controllers/member.controller');
const memberAdminController = require('../controllers/member-admin.controller');
const produkController = require('../controllers/produk.controller');
const pesananController = require('../controllers/pesanan.controller');
const requireAdminAuth = require('../middlewares/requireAdminAuth.middleware');
const requireMemberAuth = require('../middlewares/requireMemberAuth.middleware');
const {
    validateCreatePesanan,
    validateUpdatePesanan
} = require('../middlewares/validatePesananInput.middleware');
const {
    validateCreateProduk,
    validateUpdateProduk
} = require('../middlewares/validateProdukInput.middleware');
const {
    validateRegister,
    validateLogin
} = require('../middlewares/validateMemberInput.middleware');
const {
    validateIdParam,
    validateKodeInvoiceParam,
    validateSearchQuery
} = require('../middlewares/validateParams.middleware');

router.get('/status', healthController.getStatus);
router.get('/metrics', requireAdminAuth, healthController.getMetrics);
router.get('/pesanan/:kodeInvoice', validateKodeInvoiceParam, pesananController.getStatusPesanan);

router.post('/admin/login', adminController.login);
router.post('/admin/logout', requireAdminAuth, adminController.logout);
router.get('/admin/session', requireAdminAuth, adminController.getSession);
router.get('/admin/pesanan/:kodeInvoice', requireAdminAuth, validateKodeInvoiceParam, pesananController.getPesananAdmin);
router.post('/admin/pesanan', requireAdminAuth, validateCreatePesanan, pesananController.postPesananAdmin);
router.get('/admin/members', requireAdminAuth, memberAdminController.getMembers);

router.post('/member/register', validateRegister, memberController.register);
router.post('/member/login', validateLogin, memberController.login);
router.get('/member/session', requireMemberAuth, memberController.getSession);
router.post('/member/logout', requireMemberAuth, memberController.logout);

// CRUD Produk
router.get('/produk', produkController.getProduk);
router.get('/produk/:id', validateIdParam, produkController.getProdukById);
router.post('/produk', requireAdminAuth, validateCreateProduk, produkController.postProduk);
router.put('/produk/:id', requireAdminAuth, validateIdParam, validateUpdateProduk, produkController.putProduk);
router.delete('/produk/:id', requireAdminAuth, validateIdParam, produkController.deleteProduk);

// CRUD Pesanan (Untuk Pegawai/Admin)
router.get('/pesanan', requireAdminAuth, validateSearchQuery, pesananController.getAllPesanan);
router.post('/pesanan', requireMemberAuth, validateCreatePesanan, pesananController.postPesananPelanggan);
router.put('/pesanan/:kodeInvoice', requireAdminAuth, validateKodeInvoiceParam, validateUpdatePesanan, pesananController.putPesanan);
router.delete('/pesanan/:kodeInvoice', requireAdminAuth, validateKodeInvoiceParam, pesananController.deletePesanan);

module.exports = router;


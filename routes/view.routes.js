const express = require('express');
const config = require('../config');
const { sanitizeText } = require('../utils/sanitize');

const router = express.Router();

router.get('/', (req, res) => res.render('home', { activePage: 'home' }));
router.get('/pemesanan', (req, res) => res.render('pemesanan', { activePage: 'pemesanan' }));
router.get('/admin', (req, res) => res.render('admin', { activePage: 'admin' }));

// Demo perbandingan <%= %> dan <%- %> untuk pengujian Week 12.
// Sengaja memuat output raw, sehingga hanya tersedia di lingkungan pengembangan.
router.get('/security-lab', (req, res) => {
    if (!config.ENABLE_SECURITY_LAB || config.ENV === 'production') {
        return res.status(404).send('Not Found');
    }
    const input = typeof req.query.input === 'string' ? req.query.input.slice(0, 500) : '';
    return res.render('security-lab', {
        activePage: 'security-lab',
        input,
        sanitizedInput: sanitizeText(input, { stripTags: true })
    });
});

module.exports = router;
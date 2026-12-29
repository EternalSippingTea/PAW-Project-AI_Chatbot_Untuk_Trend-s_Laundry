const express = require('express');
const healthController = require('../controllers/health.controller');

const router = express.Router();

router.get('/health', healthController.getStatus);
router.get('/ready', healthController.getReady);

module.exports = router;

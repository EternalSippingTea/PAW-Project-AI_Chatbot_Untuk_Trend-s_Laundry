const express = require('express');
const router = express.Router();
const viewRoutes = require('./view.routes');
const apiRoutes = require('./api');
const chatRoutes = require('./chat.routes');
const healthRoutes = require('./health.routes');
const { apiNotFound } = require('../middlewares/errorHandler.middleware');

router.use('/', healthRoutes);
router.use('/', viewRoutes);
router.use('/api', apiRoutes);
router.use('/api', chatRoutes);
router.use('/api', apiNotFound);

module.exports = router;
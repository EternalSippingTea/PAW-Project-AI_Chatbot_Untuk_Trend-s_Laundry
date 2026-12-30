const express = require('express');
const path = require('path');
const crypto = require('node:crypto');
const session = require('express-session');
const config = require('./config');
const { sequelize } = require('./models');
const logger = require('./middlewares/logger.js');
const securityHeaders = require('./middlewares/securityHeaders.middleware.js');
const routes = require('./routes/index.js');
const { errorHandler } = require('./middlewares/errorHandler.middleware');
const telegramBot = require('./bot/polling');

const app = express();
const sessionSecret = config.SESSION_SECRET || (
    config.ENV === 'production' ? null : crypto.randomBytes(32).toString('hex')
);

if (!sessionSecret) {
    throw new Error('SESSION_SECRET wajib diatur di .env saat NODE_ENV=production.');
}
if (config.SESSION_SECRET && Buffer.byteLength(config.SESSION_SECRET) < 32) {
    throw new Error('SESSION_SECRET harus berisi minimal 32 byte.');
}
if (!config.SESSION_SECRET) {
    console.warn('SESSION_SECRET belum diatur; sesi admin development hanya berlaku selama proses berjalan.');
}

app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Logger dipasang paling awal agar request yang ditolak body parser pun tercatat.
app.use(logger);
app.use(securityHeaders);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
    name: 'trendslaundry.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'strict',
        secure: config.ENV === 'production',
        maxAge: 8 * 60 * 60 * 1000
    }
}));

app.use(express.static(path.join(__dirname, 'public')));
app.use('/', routes);
app.use(errorHandler);

async function start() {
    try {
        await sequelize.authenticate();
        console.log('Koneksi database berhasil');
        await sequelize.sync();
        console.log('Skema database siap');
    } catch (error) {
        console.error('Gagal menginisialisasi database:', error.message);
        await sequelize.close();
        process.exitCode = 1;
        return;
    }

    const server = app.listen(config.PORT, () => {
        console.log(`[${config.ENV}] Server berjalan di http://localhost:${config.PORT}`);
    });
    // Bot baru dijalankan setelah port berhasil dipakai, supaya server kedua yang
    // gagal start tidak ikut melakukan polling dengan token yang sama.
    server.once('listening', () => telegramBot.start());
    server.once('close', () => telegramBot.stop());
    return server;
}

if (require.main === module) {
    start();
}

module.exports = { app, start };

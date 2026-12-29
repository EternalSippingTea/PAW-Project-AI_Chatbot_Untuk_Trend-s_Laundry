const { defineConfig } = require('vitest/config');

// Pengujian end-to-end: server sungguhan (`node app.js`) dan PostgreSQL
// sungguhan, diakses melalui HTTP. Tidak ikut `npm test` karena butuh database.
module.exports = defineConfig({
    test: {
        environment: 'node',
        include: ['tests/e2e/**/*.test.js'],
        testTimeout: 30000,
        hookTimeout: 60000
    }
});

const { defineConfig } = require('vitest/config');

// Tes terhadap PostgreSQL dan Gemini sungguhan. Tidak ikut `npm test`
// supaya pengujian harian tidak bergantung pada database/API key.
module.exports = defineConfig({
    test: {
        environment: 'node',
        include: ['tests/external/**/*.test.js'],
        testTimeout: 30000
    }
});

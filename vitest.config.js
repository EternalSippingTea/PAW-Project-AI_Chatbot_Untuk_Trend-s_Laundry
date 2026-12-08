const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
    test: {
        environment: 'node',
        include: ['tests/unit/**/*.test.js', 'tests/integration/**/*.test.js'],
        setupFiles: ['./tests/setup/test-setup.js'],
        clearMocks: true,
        restoreMocks: true,
        unstubEnvs: true,
        unstubGlobals: true,
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html'],
            include: [
                'controllers/**/*.js',
                'middlewares/**/*.js',
                'services/**/*.js',
                'routes/**/*.js',
                'models/**/*.js',
                'utils/**/*.js',
                'config/**/*.js'
            ]
        }
    }
});

const { defineConfig } = require('vitest/config');

// Konfigurasi Vitest untuk project Laundry Kilat (Week 11).
module.exports = defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    setupFiles: ['tests/setup/test-setup.js'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: [['text', { skipFull: false }], 'html'],
      include: ['app.js', 'bot/**', 'config/**', 'controllers/**', 'middlewares/**', 'models/**', 'routes/**', 'services/**', 'utils/**'],
    },
  },
});

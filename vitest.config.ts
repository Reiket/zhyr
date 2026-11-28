import path from 'node:path';
import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: [
      'src/**/*.test.ts',
      'src/**/*.test.tsx',
      'src/**/*.spec.ts',
      'src/**/*.spec.tsx',
    ],
    globals: true,
    setupFiles: './vitest.setup.ts',
    reporters: ['default', ['junit', {outputFile: 'test-results/junit.xml'}]],
  },
  resolve: {
    alias: {
      '@base': path.resolve(__dirname, 'src/@base'),
      '@app': path.resolve(__dirname, 'src/app'),
    },
  },
});
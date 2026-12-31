import { availableParallelism } from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify('0.0.0-test') },
  resolve: {
    alias: {
      '@contracts': path.resolve(__dirname, 'contracts/index.ts'),
      '@contracts/': `${path.resolve(__dirname, 'contracts')}/`,
    },
  },
  test: {
    environment: 'node',
    // Many files start a Postgres of their own: past eight at once they starve
    // each other into timeouts, most of all beside the build in `npm run check`.
    maxWorkers: Math.max(1, Math.min(8, availableParallelism() - 1)),
    minWorkers: 1,
    globalSetup: 'server/infrastructure/database/testGlobalSetup.ts',
    include: [
      'src/**/*.{test,spec}.ts',
      'server/**/*.{test,spec}.ts',
      'contracts/**/*.{test,spec}.ts',
    ],
    exclude: ['**/node_modules/**', 'dist/**'],
  },
});

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    setupFiles: ['test/setup.ts'],
    globalSetup: ['test/global-setup.ts'],
    // integration tests share one database — run files sequentially
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});

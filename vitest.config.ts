import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/tests/**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/release/**',
      '**/archive/**',
      '**/Biddalok - GitHub Ready/**',
    ],
  },
});

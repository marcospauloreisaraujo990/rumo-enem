import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/regras.ts'],
      reporter: ['text', 'html'],
      // RNF10: cobertura mínima de 60% nas regras de negócio da API
      thresholds: { lines: 60, functions: 60, branches: 60, statements: 60 },
    },
  },
});

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // Todo o código da API. Fica de fora só o que não é código testado em unidade:
      // os próprios testes e o server.ts (ponto de entrada: aplica a migração e chama listen).
      // db.ts e migracoes.ts continuam contando, mesmo só rodando no teste de integração com banco.
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/server.ts'],
      reporter: ['text', 'html'],
      // RNF10: cobertura mínima de 60%
      thresholds: { lines: 60, functions: 60, branches: 60, statements: 60 },
    },
  },
});

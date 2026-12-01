// Configuração lida das variáveis de ambiente (arquivo .env na pasta api/).
try {
  process.loadEnvFile();
} catch {
  // Sem arquivo .env: usa as variáveis do sistema (é assim no Render).
}

const producao = process.env.NODE_ENV === 'production';

if (producao && !process.env.JWT_SECRET) {
  throw new Error('Defina a variável JWT_SECRET antes de subir a API em produção.');
}

export const config = {
  producao,
  porta: Number(process.env.PORT ?? 3333),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://rumo:rumo@localhost:5432/rumo_enem',
  jwtSecret: process.env.JWT_SECRET ?? 'segredo-so-para-desenvolvimento',
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((origem) => origem.trim())
    .filter(Boolean),
};

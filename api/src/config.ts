// Configuração lida das variáveis de ambiente (arquivo .env na pasta api/).
try {
  process.loadEnvFile();
} catch {
  // Sem arquivo .env: usa as variáveis do sistema (é assim no Render).
}

const producao = process.env.NODE_ENV === 'production';
const teste = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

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
  // Atrás do proxy do Render, o IP real vem no X-Forwarded-For (usado no limite de tentativas).
  // TRUST_PROXY aceita o número de proxies; sem ela, 1 em produção e nenhum fora dela.
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : producao ? 1 : 0,
  // Se definido, só cria conta de professor quem souber este código (passado pela coordenação).
  codigoProfessor: process.env.CODIGO_PROFESSOR?.trim() || null,
  // Nos testes o limite de tentativas fica desligado (os testes de 429 ligam o próprio).
  limitarTentativas: !teste,
};

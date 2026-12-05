import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import { ZodError, z } from 'zod';
import { config } from './config.js';
import { ErroHttp } from './erros.js';
import {
  LIMITES_PADRAO,
  limiteDeCadastro,
  limitesDeLogin,
  type LimitesAcesso,
} from './modulos/autenticacao/limites.js';
import { rotasAutenticacao } from './modulos/autenticacao/rotas.js';
import { rotasConteudo } from './modulos/conteudo/rotas.js';
import { rotasMetas } from './modulos/metas/rotas.js';
import { rotasRedacoes } from './modulos/redacoes/rotas.js';
import { rotasSimulados } from './modulos/simulados/rotas.js';
import { rotasSincronizacao } from './modulos/sincronizacao/rotas.js';
import { rotasTurmas } from './modulos/turmas/rotas.js';

// Mensagens padrão da validação (campo faltando, tipo errado) em português
z.config(z.locales.pt());

interface OpcoesApp {
  /** Limite de tentativas no login e no cadastro; null desliga (padrão nos testes). */
  limites?: LimitesAcesso | null;
}

export function criarApp(opcoes: OpcoesApp = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/saude', (_req, res) => {
    res.json({ ok: true, servico: 'rumo-enem-api' });
  });

  const limites = opcoes.limites !== undefined ? opcoes.limites : config.limitarTentativas ? LIMITES_PADRAO : null;
  if (limites) {
    app.post('/api/auth/login', limitesDeLogin(limites));
    app.post('/api/auth/cadastro', limiteDeCadastro(limites));
  }

  // Os seis módulos da arquitetura (P1, seção 4.1) e o de redação
  app.use('/api/auth', rotasAutenticacao);
  app.use('/api/conteudo', rotasConteudo);
  app.use('/api/simulados', rotasSimulados);
  app.use('/api/turmas', rotasTurmas);
  app.use('/api/sync', rotasSincronizacao);
  app.use('/api/metas', rotasMetas);
  app.use('/api/redacoes', rotasRedacoes);

  app.use((_req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada.' });
  });

  const tratarErro: ErrorRequestHandler = (erro, _req, res, _next) => {
    if (erro instanceof ZodError) {
      res.status(400).json({ erro: erro.issues[0]?.message ?? 'Dados inválidos.' });
      return;
    }
    if (erro instanceof ErroHttp) {
      res.status(erro.status).json({ erro: erro.message });
      return;
    }
    if (erro?.type === 'entity.parse.failed') {
      res.status(400).json({ erro: 'O corpo da requisição não é um JSON válido.' });
      return;
    }
    if (erro?.code === '23505') {
      res.status(409).json({ erro: 'Esse registro já existe.' });
      return;
    }
    console.error(erro);
    res.status(500).json({ erro: 'Erro interno. Tente de novo em instantes.' });
  };
  app.use(tratarErro);

  return app;
}

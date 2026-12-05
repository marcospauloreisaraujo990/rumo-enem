// Limite de tentativas no login e no cadastro (contra adivinhação de senha e criação de contas em massa).
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';
import type { Request, RequestHandler } from 'express';
import { ErroHttp } from '../../erros.js';

export interface LimitesAcesso {
  /** Tentativas de login erradas por IP a cada minuto (escolas usam um IP para a turma toda). */
  loginPorIp: number;
  /** Tentativas de login erradas por e-mail a cada minuto. */
  loginPorEmail: number;
  /** Cadastros por IP a cada 15 minutos. */
  cadastroPorIp: number;
}

export const LIMITES_PADRAO: LimitesAcesso = { loginPorIp: 30, loginPorEmail: 10, cadastroPorIp: 20 };

const MINUTO = 60_000;
const MENSAGEM = 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';

function emailDe(req: Request): string | null {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null;
}

function limitador(opcoes: Partial<Options>): RequestHandler {
  return rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Responde 429 no mesmo formato dos outros erros ({ erro: '...' })
    handler: (_req, _res, next) => next(new ErroHttp(429, MENSAGEM)),
    ...opcoes,
  });
}

const porIp = (req: Request) => ipKeyGenerator(req.ip ?? '');

export function limitesDeLogin(limites: LimitesAcesso): RequestHandler[] {
  return [
    limitador({ windowMs: MINUTO, limit: limites.loginPorIp, keyGenerator: porIp, skipSuccessfulRequests: true }),
    limitador({
      windowMs: MINUTO,
      limit: limites.loginPorEmail,
      keyGenerator: (req) => `email:${emailDe(req)}`,
      skip: (req) => emailDe(req) === null,
      skipSuccessfulRequests: true,
    }),
  ];
}

export function limiteDeCadastro(limites: LimitesAcesso): RequestHandler {
  return limitador({ windowMs: 15 * MINUTO, limit: limites.cadastroPorIp, keyGenerator: porIp });
}

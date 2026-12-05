import { createHash, timingSafeEqual } from 'node:crypto';
import { compare, hash, hashSync } from 'bcryptjs';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { RequestHandler, Response } from 'express';
import { config } from '../../config.js';
import { ErroHttp } from '../../erros.js';

export type Perfil = 'aluno' | 'professor' | 'coordenacao';

export interface Sessao {
  id: number;
  perfil: Perfil;
}

// ── Senhas (RNF07: hash bcrypt) ──
export function gerarHash(senha: string): Promise<string> {
  return hash(senha, 10);
}

// Hash de uma senha que ninguém tem, com o mesmo custo dos reais.
const HASH_FICTICIO = hashSync('conta-que-nao-existe', 10);

/**
 * Confere a senha mesmo quando o e-mail não existe (sem hash), comparando com um hash fictício.
 * Assim a resposta demora o mesmo e não revela quais e-mails têm conta.
 */
export async function conferirSenhaSemRevelar(senha: string, senhaHash: string | undefined): Promise<boolean> {
  const certa = await compare(senha, senhaHash ?? HASH_FICTICIO);
  return certa && senhaHash !== undefined;
}

/** Compara dois textos em tempo constante (para códigos secretos). */
export function textosIguais(a: string, b: string): boolean {
  const resumo = (texto: string) => createHash('sha256').update(texto).digest();
  return timingSafeEqual(resumo(a), resumo(b));
}

// ── Token JWT (RF03: sessão de 30 dias; RNF07: token com expiração) ──
export function gerarToken(sessao: Sessao): string {
  return jwt.sign({ perfil: sessao.perfil }, config.jwtSecret, {
    subject: String(sessao.id),
    expiresIn: '30d',
  });
}

function lerToken(token: string): Sessao {
  const dados = jwt.verify(token, config.jwtSecret) as JwtPayload;
  return { id: Number(dados.sub), perfil: dados.perfil as Perfil };
}

// ── Middlewares ──
/** Exige o cabeçalho Authorization: Bearer <token> e guarda a sessão em res.locals. */
export const autenticar: RequestHandler = (req, res, next) => {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    throw new ErroHttp(401, 'Faça login para continuar.');
  }
  try {
    res.locals.sessao = lerToken(token);
  } catch {
    throw new ErroHttp(401, 'Sua sessão expirou. Entre de novo.');
  }
  next();
};

/** RNF08: permissão por perfil. */
export function exigirPerfil(...perfis: Perfil[]): RequestHandler {
  return (_req, res, next) => {
    const sessao = res.locals.sessao as Sessao | undefined;
    if (!sessao || !perfis.includes(sessao.perfil)) {
      throw new ErroHttp(403, 'Você não tem permissão para acessar isso.');
    }
    next();
  };
}

/** Sessão do usuário logado (use depois de autenticar). */
export function sessaoDe(res: Response): Sessao {
  const sessao = res.locals.sessao as Sessao | undefined;
  if (!sessao) throw new ErroHttp(401, 'Faça login para continuar.');
  return sessao;
}

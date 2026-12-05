import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// O banco é simulado: os testes conferem login, cadastro e o limite de tentativas
// sem precisar de um PostgreSQL rodando.
vi.mock('../../db.js', () => ({ consulta: vi.fn(), pool: {} }));

const { consulta } = await import('../../db.js');
const { criarApp } = await import('../../app.js');
const { config } = await import('../../config.js');
const { gerarHash } = await import('./seguranca.js');
const { LIMITES_PADRAO } = await import('./limites.js');

const consultaMock = vi.mocked(consulta);
const SENHA = 'senha-certa';
const HASH = await gerarHash(SENHA);

const usuario = (perfil = 'aluno') => ({
  id: 7,
  nome: 'Ana',
  email: 'ana@escola.br',
  perfil,
  dias_de_estudo: null,
  turma: null,
  estudados: [],
});

/** Simula o banco: só ana@escola.br tem conta; turma CAMPO1 existe. */
function bancoPadrao() {
  consultaMock.mockImplementation(async (sql: string, parametros?: unknown[]) => {
    if (sql.includes('select id, senha_hash'))
      return parametros?.[0] === 'ana@escola.br' ? [{ id: 7, senha_hash: HASH }] : [];
    if (sql.includes('from turma where codigo')) return parametros?.[0] === 'CAMPO1' ? [{ id: 1 }] : [];
    if (sql.includes('select 1 from usuario')) return [];
    if (sql.includes('insert into usuario')) return [{ id: 7 }];
    if (sql.includes('from usuario u')) return [usuario()];
    return [];
  });
}

async function subir(opcoes?: Parameters<typeof criarApp>[0]) {
  const servidor = criarApp(opcoes).listen(0);
  await new Promise<void>((pronto) => servidor.once('listening', () => pronto()));
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/auth`;
  return { servidor, base };
}

const fechar = (servidor: Server) => new Promise<void>((fim) => servidor.close(() => fim()));

async function postar(base: string, caminho: string, corpo: unknown) {
  const resposta = await fetch(base + caminho, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  return { status: resposta.status, corpo: await resposta.json(), headers: resposta.headers };
}

let servidor: Server;
let base: string;

beforeAll(async () => {
  ({ servidor, base } = await subir());
});

afterAll(() => fechar(servidor));

beforeEach(() => {
  consultaMock.mockReset();
  bancoPadrao();
});

describe('Login (US03)', () => {
  it('entra com e-mail e senha certos', async () => {
    const { status, corpo } = await postar(base, '/login', { email: ' ANA@escola.br ', senha: SENHA });
    expect(status).toBe(200);
    expect(corpo.token).toEqual(expect.any(String));
    expect(corpo.usuario.id).toBe(7);
  });

  it('recusa senha errada com mensagem genérica', async () => {
    const { status, corpo } = await postar(base, '/login', { email: 'ana@escola.br', senha: 'outra' });
    expect(status).toBe(401);
    expect(corpo.erro).toBe('E-mail ou senha incorretos.');
  });

  it('e-mail inexistente dá a mesma resposta 401 (não revela quem tem conta)', async () => {
    const { status, corpo } = await postar(base, '/login', { email: 'ninguem@escola.br', senha: SENHA });
    expect(status).toBe(401);
    expect(corpo.erro).toBe('E-mail ou senha incorretos.');
  });

  it('e-mail inexistente não entra nem com a senha do hash fictício', async () => {
    const { status } = await postar(base, '/login', { email: 'ninguem@escola.br', senha: 'conta-que-nao-existe' });
    expect(status).toBe(401);
  });
});

describe('Cadastro de professor (CODIGO_PROFESSOR)', () => {
  const professor = { perfil: 'professor', nome: 'Prof. Rui', email: 'rui@escola.br', senha: '123456' };

  afterEach(() => {
    config.codigoProfessor = null;
  });

  it('sem CODIGO_PROFESSOR definido, o cadastro de professor segue aberto', async () => {
    const { status } = await postar(base, '/cadastro', professor);
    expect(status).toBe(201);
  });

  it('com CODIGO_PROFESSOR, exige o código', async () => {
    config.codigoProfessor = 'SEGREDO-ESCOLA';
    const { status, corpo } = await postar(base, '/cadastro', professor);
    expect(status).toBe(400);
    expect(corpo.erro).toBe('Informe o código de professor que a coordenação passou.');
    expect(consultaMock.mock.calls.some(([sql]) => sql.includes('insert'))).toBe(false);
  });

  it('com CODIGO_PROFESSOR, recusa código errado', async () => {
    config.codigoProfessor = 'SEGREDO-ESCOLA';
    const { status, corpo } = await postar(base, '/cadastro', { ...professor, codigoProfessor: 'CHUTE' });
    expect(status).toBe(403);
    expect(corpo.erro).toBe('Código de professor incorreto. Confira com a coordenação.');
    expect(consultaMock.mock.calls.some(([sql]) => sql.includes('insert'))).toBe(false);
  });

  it('com CODIGO_PROFESSOR, aceita o código certo', async () => {
    config.codigoProfessor = 'SEGREDO-ESCOLA';
    const { status } = await postar(base, '/cadastro', { ...professor, codigoProfessor: ' SEGREDO-ESCOLA ' });
    expect(status).toBe(201);
  });

  it('o aluno não precisa do código de professor', async () => {
    config.codigoProfessor = 'SEGREDO-ESCOLA';
    const { status } = await postar(base, '/cadastro', {
      perfil: 'aluno',
      nome: 'Ana',
      email: 'nova@escola.br',
      senha: '123456',
      codigoTurma: 'campo1',
    });
    expect(status).toBe(201);
  });
});

describe('Limite de tentativas', () => {
  it('fica desligado nos testes por padrão', async () => {
    for (let i = 0; i < LIMITES_PADRAO.loginPorEmail + 2; i++) {
      const { status } = await postar(base, '/login', { email: 'ana@escola.br', senha: 'errada' });
      expect(status).toBe(401);
    }
  });

  it('bloqueia o mesmo e-mail depois de várias senhas erradas (429)', async () => {
    const app = await subir({ limites: { loginPorIp: 100, loginPorEmail: 3, cadastroPorIp: 100 } });
    try {
      for (let i = 0; i < 3; i++) {
        expect((await postar(app.base, '/login', { email: 'ana@escola.br', senha: 'errada' })).status).toBe(401);
      }
      const bloqueado = await postar(app.base, '/login', { email: 'ANA@escola.br', senha: SENHA });
      expect(bloqueado.status).toBe(429);
      expect(bloqueado.corpo.erro).toBe('Muitas tentativas seguidas. Espere alguns minutos e tente de novo.');
      expect(bloqueado.headers.get('retry-after')).toBeTruthy();
      // Outro e-mail do mesmo IP continua podendo tentar
      expect((await postar(app.base, '/login', { email: 'outra@escola.br', senha: 'x' })).status).toBe(401);
    } finally {
      await fechar(app.servidor);
    }
  });

  it('login certo não conta como tentativa', async () => {
    const app = await subir({ limites: { loginPorIp: 2, loginPorEmail: 2, cadastroPorIp: 100 } });
    try {
      for (let i = 0; i < 5; i++) {
        expect((await postar(app.base, '/login', { email: 'ana@escola.br', senha: SENHA })).status).toBe(200);
      }
    } finally {
      await fechar(app.servidor);
    }
  });

  it('bloqueia o IP que erra com vários e-mails', async () => {
    const app = await subir({ limites: { loginPorIp: 2, loginPorEmail: 100, cadastroPorIp: 100 } });
    try {
      expect((await postar(app.base, '/login', { email: 'a@escola.br', senha: 'x' })).status).toBe(401);
      expect((await postar(app.base, '/login', { email: 'b@escola.br', senha: 'x' })).status).toBe(401);
      expect((await postar(app.base, '/login', { email: 'c@escola.br', senha: 'x' })).status).toBe(429);
    } finally {
      await fechar(app.servidor);
    }
  });

  it('limita os cadastros por IP', async () => {
    const app = await subir({ limites: { loginPorIp: 100, loginPorEmail: 100, cadastroPorIp: 2 } });
    const cadastro = (email: string) =>
      postar(app.base, '/cadastro', { perfil: 'professor', nome: 'Prof', email, senha: '123456' });
    try {
      expect((await cadastro('p1@escola.br')).status).toBe(201);
      expect((await cadastro('p2@escola.br')).status).toBe(201);
      const bloqueado = await cadastro('p3@escola.br');
      expect(bloqueado.status).toBe(429);
      expect(bloqueado.corpo.erro).toBe('Muitas tentativas seguidas. Espere alguns minutos e tente de novo.');
    } finally {
      await fechar(app.servidor);
    }
  });
});

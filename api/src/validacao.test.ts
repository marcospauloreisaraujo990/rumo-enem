import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Garante que as respostas 400 da validação (zod) mantêm o formato { erro } e as
// mensagens em português, em todas as rotas. O banco é simulado.
vi.mock('./db.js', () => ({ consulta: vi.fn(), pool: {} }));

const { consulta } = await import('./db.js');
const { criarApp } = await import('./app.js');
const { gerarToken } = await import('./modulos/autenticacao/seguranca.js');

const consultaMock = vi.mocked(consulta);

const ALUNO = { id: 7, perfil: 'aluno' as const };
const PROFESSOR = { id: 3, perfil: 'professor' as const };

let servidor: Server;
let base: string;

beforeAll(async () => {
  servidor = criarApp().listen(0);
  await new Promise<void>((pronto) => servidor.once('listening', () => pronto()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`;
});

afterAll(async () => {
  await new Promise<void>((fim) => servidor.close(() => fim()));
});

beforeEach(() => {
  consultaMock.mockReset();
  consultaMock.mockResolvedValue([]);
});

async function requisitar(
  caminho: string,
  {
    sessao,
    metodo = 'POST',
    corpo,
  }: { sessao?: typeof ALUNO | typeof PROFESSOR; metodo?: string; corpo?: unknown } = {},
) {
  const headers: Record<string, string> = {};
  if (sessao) headers.authorization = `Bearer ${gerarToken(sessao)}`;
  if (corpo !== undefined) headers['content-type'] = 'application/json';
  const resposta = await fetch(base + caminho, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: resposta.status, corpo: await resposta.json() };
}

/** Confere a resposta 400 com exatamente { erro: mensagem }. */
async function esperarErro(resposta: Promise<{ status: number; corpo: unknown }>, mensagem: string) {
  const { status, corpo } = await resposta;
  expect(status).toBe(400);
  expect(corpo).toEqual({ erro: mensagem });
}

const cadastroValido = { perfil: 'aluno', nome: 'Ana', email: 'ana@escola.br', senha: 'rumo1234' };

describe('Validação · cadastro e login', () => {
  it.each([
    [{ ...cadastroValido, perfil: 'diretor' }, 'Escolha se você é aluno ou professor.'],
    [{ ...cadastroValido, perfil: undefined }, 'Escolha se você é aluno ou professor.'],
    [{ ...cadastroValido, nome: ' A ' }, 'Informe seu nome.'],
    [{ ...cadastroValido, nome: 'A'.repeat(81) }, 'Nome muito longo.'],
    [{ ...cadastroValido, email: 'ana@' }, 'Informe um e-mail válido.'],
    [{ ...cadastroValido, senha: '12345' }, 'A senha precisa ter pelo menos 6 caracteres.'],
    [{ ...cadastroValido, senha: 'a'.repeat(73) }, 'Senha muito longa.'],
    [{ ...cadastroValido, codigoTurma: 'ABC' }, 'O código da turma tem 6 caracteres.'],
    [{ ...cadastroValido, codigoProfessor: 'x'.repeat(101) }, 'Código de professor inválido.'],
  ])('cadastro inválido %# responde a mensagem certa', async (corpo, mensagem) => {
    await esperarErro(requisitar('/auth/cadastro', { corpo }), mensagem);
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('login sem e-mail ou sem senha', async () => {
    await esperarErro(requisitar('/auth/login', { corpo: { email: '  ', senha: 'x' } }), 'Informe o e-mail.');
    await esperarErro(requisitar('/auth/login', { corpo: { email: 'a@b.br', senha: '' } }), 'Informe a senha.');
  });

  it('campo faltando ou de tipo errado responde em português', async () => {
    await esperarErro(
      requisitar('/auth/login', { corpo: { email: 'a@b.br' } }),
      'Entrada inválida: esperava um texto, recebeu um valor "undefined"',
    );
    await esperarErro(
      requisitar('/auth/me/turma', { sessao: ALUNO, metodo: 'PUT', corpo: { codigo: 123456 } }),
      'Entrada inválida: esperava um texto, recebeu um número',
    );
  });

  it('troca de turma sem código ou com código de tamanho errado', async () => {
    const trocar = (corpo: unknown) => requisitar('/auth/me/turma', { sessao: ALUNO, metodo: 'PUT', corpo });
    await esperarErro(trocar({}), 'Informe o código da turma que o professor passou.');
    await esperarErro(trocar({ codigo: ' abc ' }), 'O código da turma tem 6 caracteres.');
  });
});

describe('Validação · simulados, metas e turmas', () => {
  it('simulado com área ou quantidade inválida', async () => {
    const novo = (corpo: unknown) => requisitar('/simulados', { sessao: ALUNO, corpo });
    await esperarErro(novo({ area: 'astrologia', quantidade: 10 }), 'Escolha uma área.');
    await esperarErro(novo({ area: 'todas', quantidade: 15 }), 'O simulado tem 10, 20 ou 45 questões.');
    await esperarErro(novo({ area: 'todas' }), 'O simulado tem 10, 20 ou 45 questões.');
  });

  it('meta fora de 1 a 7 dias', async () => {
    for (const dias_de_estudo of [0, 8]) {
      await esperarErro(
        requisitar('/metas', { sessao: ALUNO, metodo: 'PUT', corpo: { dias_de_estudo } }),
        'Escolha de 1 a 7 dias.',
      );
    }
  });

  it('progresso aceita data ISO em UTC e com fuso, e recusa data solta', async () => {
    for (const desde of ['2026-12-01T03:00:00.000Z', '2026-12-01T00:00:00-03:00']) {
      const { status } = await requisitar(`/metas/progresso?desde=${encodeURIComponent(desde)}`, {
        sessao: ALUNO,
        metodo: 'GET',
      });
      expect(status).toBe(200);
    }
    const { status, corpo } = await requisitar('/metas/progresso?desde=ontem', { sessao: ALUNO, metodo: 'GET' });
    expect(status).toBe(400);
    expect(typeof corpo.erro).toBe('string');
  });

  it('turma com nome curto ou longo demais', async () => {
    const criar = (nome: string) => requisitar('/turmas', { sessao: PROFESSOR, corpo: { nome } });
    await esperarErro(criar(' a '), 'Dê um nome para a turma.');
    await esperarErro(criar('a'.repeat(61)), 'Nome muito longo.');
  });
});

describe('Validação · redação', () => {
  it('nota fora da escala usa a mensagem da regra', async () => {
    await esperarErro(
      requisitar(`/redacoes/${randomUUID()}/correcao`, {
        sessao: PROFESSOR,
        metodo: 'PUT',
        corpo: { notas: [200, 150, 120, 80, 0] },
      }),
      'Dê uma nota de 0 a 200, de 40 em 40, para cada uma das 5 competências.',
    );
  });

  it('aceita o UUID gerado pelo app (crypto.randomUUID)', async () => {
    const id = randomUUID();
    consultaMock.mockResolvedValueOnce([{ id, tema: 'Tema', texto: 'Texto', notas: null }]);
    const { status, corpo } = await requisitar(`/redacoes/${id}`, { sessao: PROFESSOR, metodo: 'GET' });
    expect(status).toBe(200);
    expect(corpo.id).toBe(id);
  });
});

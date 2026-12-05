import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// O banco é simulado: os testes conferem as rotas (login, filtros, validação)
// sem precisar de um PostgreSQL rodando.
vi.mock('../../db.js', () => ({ consulta: vi.fn(), pool: {} }));

const { consulta } = await import('../../db.js');
const { criarApp } = await import('../../app.js');
const { gerarToken } = await import('../autenticacao/seguranca.js');

const consultaMock = vi.mocked(consulta);

const ALUNO = { id: 7, perfil: 'aluno' as const };
const PROFESSOR = { id: 3, perfil: 'professor' as const };

let servidor: Server;
let base: string;

beforeAll(async () => {
  servidor = criarApp().listen(0);
  await new Promise<void>((pronto) => servidor.once('listening', () => pronto()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/conteudo`;
});

afterAll(async () => {
  await new Promise<void>((fim) => servidor.close(() => fim()));
});

beforeEach(() => {
  consultaMock.mockReset();
});

async function requisitar(caminho: string, sessao?: typeof ALUNO | typeof PROFESSOR) {
  const headers: Record<string, string> = {};
  if (sessao) headers.authorization = `Bearer ${gerarToken(sessao)}`;
  const resposta = await fetch(base + caminho, { headers });
  return { status: resposta.status, corpo: await resposta.json() };
}

describe('Conteúdo · autenticação', () => {
  it('recusa sem token', async () => {
    expect((await requisitar('/assuntos')).status).toBe(401);
    expect((await requisitar('/questoes')).status).toBe(401);
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('aluno e professor logados acessam', async () => {
    consultaMock.mockResolvedValue([]);
    expect((await requisitar('/assuntos', ALUNO)).status).toBe(200);
    expect((await requisitar('/questoes', PROFESSOR)).status).toBe(200);
  });
});

describe('Conteúdo · resumos (RF11, RF13)', () => {
  it('lista todos os assuntos sem filtro', async () => {
    const assuntos = [{ id: 'mat-1', area: 'matematica', titulo: 'Porcentagem' }];
    consultaMock.mockResolvedValueOnce(assuntos);
    const { status, corpo } = await requisitar('/assuntos', ALUNO);
    expect(status).toBe(200);
    expect(corpo).toEqual(assuntos);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([null]);
  });

  it('filtra pela área', async () => {
    consultaMock.mockResolvedValueOnce([]);
    await requisitar('/assuntos?area=natureza', ALUNO);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual(['natureza']);
  });

  it('recusa área que não existe', async () => {
    expect((await requisitar('/assuntos?area=fisica', ALUNO)).status).toBe(400);
    expect(consultaMock).not.toHaveBeenCalled();
  });
});

describe('Conteúdo · questões (RF04, RF05)', () => {
  it('usa os padrões: sem filtro, sem só campo e 30 questões', async () => {
    consultaMock.mockResolvedValueOnce([{ id: 'q1', correta: 2, resolucao: 'Porque...' }]);
    const { status, corpo } = await requisitar('/questoes', ALUNO);
    expect(status).toBe(200);
    expect(corpo[0]).toMatchObject({ id: 'q1', correta: 2, resolucao: 'Porque...' });
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([null, null, false, 30]);
  });

  it('aplica área, assunto, situações do campo e limite', async () => {
    consultaMock.mockResolvedValueOnce([]);
    await requisitar('/questoes?area=matematica&assunto=mat-1&campo=true&limite=5', ALUNO);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual(['matematica', 'mat-1', true, 5]);
  });

  it('campo=false não filtra', async () => {
    consultaMock.mockResolvedValueOnce([]);
    await requisitar('/questoes?campo=false', ALUNO);
    expect(consultaMock.mock.calls[0]?.[1]?.[2]).toBe(false);
  });

  it.each([
    ['área inválida', '?area=fisica'],
    ['campo inválido', '?campo=sim'],
    ['limite zero', '?limite=0'],
    ['limite acima de 60', '?limite=61'],
    ['limite não numérico', '?limite=muitas'],
    ['assunto longo', `?assunto=${'a'.repeat(41)}`],
  ])('recusa %s', async (_nome, consultaUrl) => {
    expect((await requisitar('/questoes' + consultaUrl, ALUNO)).status).toBe(400);
    expect(consultaMock).not.toHaveBeenCalled();
  });
});

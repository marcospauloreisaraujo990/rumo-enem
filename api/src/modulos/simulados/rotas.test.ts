import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// O banco é simulado: os testes conferem as rotas (perfis, RN02, validação)
// sem precisar de um PostgreSQL rodando.
vi.mock('../../db.js', () => ({ consulta: vi.fn(), pool: {} }));

const { consulta } = await import('../../db.js');
const { criarApp } = await import('../../app.js');
const { gerarToken } = await import('../autenticacao/seguranca.js');

const consultaMock = vi.mocked(consulta);

const ALUNO = { id: 7, perfil: 'aluno' as const };
const PROFESSOR = { id: 3, perfil: 'professor' as const };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

let servidor: Server;
let base: string;

beforeAll(async () => {
  servidor = criarApp().listen(0);
  await new Promise<void>((pronto) => servidor.once('listening', () => pronto()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/simulados`;
});

afterAll(async () => {
  await new Promise<void>((fim) => servidor.close(() => fim()));
});

beforeEach(() => {
  consultaMock.mockReset();
});

async function requisitar({
  sessao,
  metodo = 'GET',
  corpo,
}: { sessao?: typeof ALUNO | typeof PROFESSOR; metodo?: string; corpo?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (sessao) headers.authorization = `Bearer ${gerarToken(sessao)}`;
  if (corpo !== undefined) headers['content-type'] = 'application/json';
  const resposta = await fetch(base + '/', {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: resposta.status, corpo: await resposta.json() };
}

/** Banco com `n` questões em cada área (ids "<area>-<i>"). */
function questoesPorArea(n: number, areas = ['linguagens', 'humanas', 'natureza', 'matematica', 'redacao']) {
  return areas.flatMap((area) => Array.from({ length: n }, (_, i) => ({ id: `${area}-${i}`, area })));
}

describe('Simulados · autenticação e perfis (RNF08)', () => {
  it('recusa sem token', async () => {
    expect((await requisitar()).status).toBe(401);
    expect((await requisitar({ metodo: 'POST', corpo: { area: 'todas', quantidade: 10 } })).status).toBe(401);
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('professor não monta nem lista simulados', async () => {
    expect((await requisitar({ sessao: PROFESSOR })).status).toBe(403);
    const montar = await requisitar({ sessao: PROFESSOR, metodo: 'POST', corpo: { area: 'todas', quantidade: 10 } });
    expect(montar.status).toBe(403);
    expect(consultaMock).not.toHaveBeenCalled();
  });
});

describe('Simulados · montar (RF06, RN02)', () => {
  it('recusa área inválida', async () => {
    const { status, corpo } = await requisitar({
      sessao: ALUNO,
      metodo: 'POST',
      corpo: { area: 'fisica', quantidade: 10 },
    });
    expect(status).toBe(400);
    expect(corpo.erro).toBe('Escolha uma área.');
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it.each([15, '10', 0])('recusa quantidade %j', async (quantidade) => {
    const { status, corpo } = await requisitar({
      sessao: ALUNO,
      metodo: 'POST',
      corpo: { area: 'todas', quantidade },
    });
    expect(status).toBe(400);
    expect(corpo.erro).toBe('O simulado tem 10, 20 ou 45 questões.');
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('responde 404 quando a área não tem questões', async () => {
    consultaMock.mockResolvedValueOnce([]);
    const { status, corpo } = await requisitar({
      sessao: ALUNO,
      metodo: 'POST',
      corpo: { area: 'natureza', quantidade: 10 },
    });
    expect(status).toBe(404);
    expect(corpo.erro).toBe('Ainda não há questões para esta área.');
    expect(consultaMock).toHaveBeenCalledTimes(1);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual(['natureza']);
  });

  it('monta 10 questões, 2 de cada área, com a duração do ENEM', async () => {
    const simulado = { id: 'x', area: null, quantidade: 10, duracao_s: 2000, criado_em: '2026-12-01' };
    const questoes = [{ id: 'linguagens-0', correta: 1 }];
    consultaMock
      .mockResolvedValueOnce(questoesPorArea(5))
      .mockResolvedValueOnce([simulado])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(questoes);

    const { status, corpo } = await requisitar({
      sessao: ALUNO,
      metodo: 'POST',
      corpo: { area: 'todas', quantidade: 10 },
    });
    expect(status).toBe(201);
    expect(corpo).toEqual({ simulado, questoes });

    // 'todas' busca sem filtro de área
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([null]);

    // Simulado do aluno logado, sem área, 10 questões, 33:20 (RF07)
    const [id, alunoId, area, quantidade, duracao] = consultaMock.mock.calls[1]?.[1] as unknown[];
    expect(id).toMatch(UUID);
    expect([alunoId, area, quantidade, duracao]).toEqual([ALUNO.id, null, 10, 2000]);

    // RN02: equilíbrio entre as áreas
    const [idQuestoes, lista] = consultaMock.mock.calls[2]?.[1] as [string, string];
    expect(idQuestoes).toBe(id);
    const ids = JSON.parse(lista) as string[];
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
    for (const nome of ['linguagens', 'humanas', 'natureza', 'matematica', 'redacao']) {
      expect(ids.filter((q) => q.startsWith(nome)).length).toBe(2);
    }
    expect(consultaMock.mock.calls[3]?.[1]).toEqual([id]);
  });

  it('com poucas questões na área, monta o simulado com as que existem', async () => {
    consultaMock
      .mockResolvedValueOnce(questoesPorArea(3, ['matematica']))
      .mockResolvedValueOnce([{ id: 'x' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const { status } = await requisitar({
      sessao: ALUNO,
      metodo: 'POST',
      corpo: { area: 'matematica', quantidade: 20 },
    });
    expect(status).toBe(201);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual(['matematica']);
    const [, , area, quantidade, duracao] = consultaMock.mock.calls[1]?.[1] as unknown[];
    expect([area, quantidade, duracao]).toEqual(['matematica', 3, 600]);
  });
});

describe('Simulados · histórico (US18)', () => {
  it('lista só os simulados do aluno logado', async () => {
    const lista = [{ id: 's1', quantidade: 10, respondidas: 10, acertos: 7 }];
    consultaMock.mockResolvedValueOnce(lista);
    const { status, corpo } = await requisitar({ sessao: ALUNO });
    expect(status).toBe(200);
    expect(corpo).toEqual(lista);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([ALUNO.id]);
  });
});

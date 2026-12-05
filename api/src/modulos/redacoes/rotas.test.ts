import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// O banco é simulado: os testes conferem as rotas (perfis, RNF08, validação)
// sem precisar de um PostgreSQL rodando.
vi.mock('../../db.js', () => ({ consulta: vi.fn(), pool: {} }));

const { consulta } = await import('../../db.js');
const { criarApp } = await import('../../app.js');
const { gerarToken } = await import('../autenticacao/seguranca.js');

const consultaMock = vi.mocked(consulta);

const ALUNO = { id: 7, perfil: 'aluno' as const };
const PROFESSOR = { id: 3, perfil: 'professor' as const };
const REDACAO_ID = '0b8f6c1e-2d3a-4c5b-8e9f-0a1b2c3d4e5f';

let servidor: Server;
let base: string;

beforeAll(async () => {
  servidor = criarApp().listen(0);
  await new Promise<void>((pronto) => servidor.once('listening', () => pronto()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/redacoes`;
});

afterAll(async () => {
  await new Promise<void>((fim) => servidor.close(() => fim()));
});

beforeEach(() => {
  consultaMock.mockReset();
});

async function requisitar(
  caminho: string,
  {
    sessao,
    metodo = 'GET',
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

const redacaoCompleta = (extra: Record<string, unknown> = {}) => ({
  id: REDACAO_ID,
  tema: 'Desafios da educação no campo',
  texto: 'Texto da redação',
  escrita_em: '2026-12-01T10:00:00.000Z',
  recebida_em: '2026-12-01T10:05:00.000Z',
  notas: null,
  comentario: null,
  corrigida_em: null,
  aluno: 'Ana',
  turma_id: 1,
  turma: 'CAMPO1',
  ...extra,
});

describe('Redação · autenticação e perfis (RNF08)', () => {
  it('recusa sem token', async () => {
    const { status, corpo } = await requisitar('/');
    expect(status).toBe(401);
    expect(corpo.erro).toBe('Faça login para continuar.');
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('recusa token inválido', async () => {
    const resposta = await fetch(base + '/', { headers: { authorization: 'Bearer token-falso' } });
    expect(resposta.status).toBe(401);
  });

  it('só o aluno lista as próprias redações', async () => {
    const { status } = await requisitar('/', { sessao: PROFESSOR });
    expect(status).toBe(403);
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('aluno não lista, abre nem corrige redações de turma', async () => {
    expect((await requisitar('/turma/1', { sessao: ALUNO })).status).toBe(403);
    expect((await requisitar(`/${REDACAO_ID}`, { sessao: ALUNO })).status).toBe(403);
    const correcao = await requisitar(`/${REDACAO_ID}/correcao`, {
      sessao: ALUNO,
      metodo: 'PUT',
      corpo: { notas: [200, 200, 200, 200, 200] },
    });
    expect(correcao.status).toBe(403);
    expect(consultaMock).not.toHaveBeenCalled();
  });
});

describe('Redação · aluno', () => {
  it('lista as redações do próprio aluno com a nota total', async () => {
    consultaMock.mockResolvedValueOnce([
      redacaoCompleta({ notas: [200, 160, 120, 80, 40], comentario: 'Bom texto', corrigida_em: '2026-12-02' }),
      redacaoCompleta({ id: 'outra' }),
    ]);
    const { status, corpo } = await requisitar('/', { sessao: ALUNO });
    expect(status).toBe(200);
    expect(corpo.map((r: { total: number | null }) => r.total)).toEqual([600, null]);
    expect(consultaMock).toHaveBeenCalledTimes(1);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([ALUNO.id]);
  });
});

describe('Redação · professor lista a turma', () => {
  it('recusa id de turma inválido', async () => {
    const { status } = await requisitar('/turma/abc', { sessao: PROFESSOR });
    expect(status).toBe(400);
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('não mostra turma de outro professor', async () => {
    consultaMock.mockResolvedValueOnce([]);
    const { status, corpo } = await requisitar('/turma/5', { sessao: PROFESSOR });
    expect(status).toBe(404);
    expect(corpo.erro).toBe('Turma não encontrada.');
    expect(consultaMock).toHaveBeenCalledTimes(1);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([5, PROFESSOR.id]);
  });

  it('lista as redações da turma com a nota total', async () => {
    consultaMock.mockResolvedValueOnce([{ id: 5 }]).mockResolvedValueOnce([
      { id: 'a', notas: null },
      { id: 'b', notas: [40, 40, 40, 40, 40] },
    ]);
    const { status, corpo } = await requisitar('/turma/5', { sessao: PROFESSOR });
    expect(status).toBe(200);
    expect(corpo).toEqual([
      { id: 'a', notas: null, total: null },
      { id: 'b', notas: [40, 40, 40, 40, 40], total: 200 },
    ]);
    expect(consultaMock.mock.calls[1]?.[1]).toEqual([5]);
    // Turma do envio: o aluno que trocou de turma não leva as redações antigas junto
    expect(consultaMock.mock.calls[1]?.[0]).toContain('coalesce(r.turma_id, u.turma_id) = $1');
    expect(consultaMock.mock.calls[1]?.[0]).toContain('r.recebida_em');
  });
});

describe('Redação · professor abre uma redação', () => {
  it('id que não é UUID responde 404', async () => {
    const { status, corpo } = await requisitar('/123', { sessao: PROFESSOR });
    expect(status).toBe(404);
    expect(corpo.erro).toBe('Redação não encontrada.');
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('autoriza pela turma do envio, não pela turma atual do aluno', async () => {
    consultaMock.mockResolvedValueOnce([redacaoCompleta()]);
    await requisitar(`/${REDACAO_ID}`, { sessao: PROFESSOR });
    const [sql] = consultaMock.mock.calls[0] ?? [];
    expect(sql).toContain('join turma t on t.id = coalesce(r.turma_id, u.turma_id)');
    expect(sql).toContain('t.professor_id = $2');
  });

  it('não abre redação de aluno fora das turmas do professor', async () => {
    consultaMock.mockResolvedValueOnce([]);
    const { status, corpo } = await requisitar(`/${REDACAO_ID}`, { sessao: PROFESSOR });
    expect(status).toBe(404);
    expect(corpo.erro).toBe('Redação não encontrada.');
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([REDACAO_ID, PROFESSOR.id]);
  });

  it('abre redação de aluno da própria turma', async () => {
    consultaMock.mockResolvedValueOnce([redacaoCompleta()]);
    const { status, corpo } = await requisitar(`/${REDACAO_ID}`, { sessao: PROFESSOR });
    expect(status).toBe(200);
    expect(corpo).toMatchObject({ id: REDACAO_ID, aluno: 'Ana', total: null });
  });
});

describe('Redação · professor corrige', () => {
  const corrigir = (corpo: unknown) =>
    requisitar(`/${REDACAO_ID}/correcao`, { sessao: PROFESSOR, metodo: 'PUT', corpo });

  it('recusa notas fora da escala ou incompletas', async () => {
    for (const notas of [[200, 150, 120, 80, 0], [240, 160, 120, 80, 0], [200, 160, 120, 80], 'muito bom']) {
      const { status, corpo } = await corrigir({ notas });
      expect(status).toBe(400);
      expect(typeof corpo.erro).toBe('string');
    }
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('recusa comentário com mais de 2000 caracteres', async () => {
    const { status, corpo } = await corrigir({ notas: [200, 200, 200, 200, 200], comentario: 'a'.repeat(2001) });
    expect(status).toBe(400);
    expect(corpo.erro).toBe('O comentário pode ter até 2000 caracteres.');
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('recusa JSON malformado', async () => {
    const resposta = await fetch(`${base}/${REDACAO_ID}/correcao`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${gerarToken(PROFESSOR)}`, 'content-type': 'application/json' },
      body: '{notas:',
    });
    expect(resposta.status).toBe(400);
  });

  it('id que não é UUID responde 404', async () => {
    const { status, corpo } = await requisitar('/123/correcao', {
      sessao: PROFESSOR,
      metodo: 'PUT',
      corpo: { notas: [200, 200, 200, 200, 200] },
    });
    expect(status).toBe(404);
    expect(corpo.erro).toBe('Redação não encontrada.');
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('não corrige redação fora das turmas do professor (o update não acha linha)', async () => {
    consultaMock.mockResolvedValueOnce([]);
    const { status, corpo } = await corrigir({ notas: [200, 200, 200, 200, 200] });
    expect(status).toBe(404);
    expect(corpo.erro).toBe('Redação não encontrada.');
    expect(consultaMock).toHaveBeenCalledTimes(1);
  });

  it('grava a correção e devolve a redação numa única consulta', async () => {
    const notas = [200, 160, 120, 80, 40];
    consultaMock.mockResolvedValueOnce([redacaoCompleta({ notas, comentario: 'Bom', corrigida_em: '2026-12-04' })]);
    const { status, corpo } = await corrigir({ notas, comentario: '  Bom  ' });
    expect(status).toBe(200);
    expect(corpo).toMatchObject({ notas, comentario: 'Bom', total: 600, recebida_em: '2026-12-01T10:05:00.000Z' });
    expect(consultaMock).toHaveBeenCalledTimes(1);

    const [sql, valores] = consultaMock.mock.calls[0] ?? [];
    expect(sql).toContain('update redacao');
    expect(sql).toContain('t.id = coalesce(r.turma_id, u.turma_id)');
    expect(sql).toContain('t.professor_id = $4');
    expect(sql).toContain('returning');
    expect(valores).toEqual([REDACAO_ID, notas, 'Bom', PROFESSOR.id]);
  });

  it('comentário é opcional (gravado vazio, o banco guarda null)', async () => {
    const notas = [0, 0, 0, 0, 0];
    consultaMock.mockResolvedValueOnce([redacaoCompleta({ notas })]);
    const { status, corpo } = await corrigir({ notas });
    expect(status).toBe(200);
    expect(corpo.total).toBe(0);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([REDACAO_ID, notas, '', PROFESSOR.id]);
  });
});

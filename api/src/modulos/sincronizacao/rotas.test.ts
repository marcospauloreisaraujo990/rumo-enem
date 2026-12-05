import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// O banco é simulado: cada consulta é respondida pelo texto do SQL (ver bancoFalso).
vi.mock('../../db.js', () => ({ consulta: vi.fn(), pool: {} }));

const { consulta } = await import('../../db.js');
const { criarApp } = await import('../../app.js');
const { gerarToken } = await import('../autenticacao/seguranca.js');

const consultaMock = vi.mocked(consulta);

const ALUNO = { id: 7, perfil: 'aluno' as const };
const PROFESSOR = { id: 3, perfil: 'professor' as const };
const TURMA = 12;

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SIMULADO = uuid(900);

let servidor: Server;
let base: string;

beforeAll(async () => {
  servidor = criarApp().listen(0);
  await new Promise<void>((pronto) => servidor.once('listening', () => pronto()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/sync`;
});

afterAll(async () => {
  await new Promise<void>((fim) => servidor.close(() => fim()));
});

/** Erro com código do PostgreSQL, como o pg lança. */
const erroPg = (code: string) => Object.assign(new Error(`erro ${code}`), { code });

interface Banco {
  turmaId: number | null;
  /** Redações que já estão no banco, com o dono. */
  redacoes: Map<string, number>;
  /** Faz o insert de uma redação falhar com este erro. */
  falhaAoGravar?: Map<string, Error>;
  respostasGravadas: string[];
}

let banco: Banco;

/** Responde às consultas da rota como um banco de verdade responderia. */
function bancoFalso() {
  consultaMock.mockImplementation((async (sql: string, valores: unknown[] = []) => {
    if (sql.includes('update simulado')) return JSON.parse(valores[1] as string).map((s: { id: string }) => s);
    if (sql.includes('from questao')) return [{ id: 'q-m01', correta: 'B' }];
    if (sql.includes('from simulado')) return [{ id: SIMULADO, iniciado_em: null, duracao_s: 600 }];
    if (sql.includes('insert into resposta')) {
      banco.respostasGravadas.push(...JSON.parse(valores[1] as string).map((r: { id: string }) => r.id));
      return [];
    }
    if (sql.includes('from resposta')) return banco.respostasGravadas.map((id) => ({ id }));
    if (sql.includes('select turma_id from usuario')) return [{ turma_id: banco.turmaId }];
    if (sql.includes('insert into redacao')) {
      const [id, alunoId] = valores as [string, number];
      const falha = banco.falhaAoGravar?.get(id);
      if (falha) throw falha;
      if (banco.redacoes.has(id)) return [];
      banco.redacoes.set(id, alunoId);
      return [{ id }];
    }
    if (sql.includes('from redacao')) {
      const [id, alunoId] = valores as [string, number];
      return banco.redacoes.get(id) === alunoId ? [{ id }] : [];
    }
    return [];
  }) as typeof consulta);
}

beforeEach(() => {
  consultaMock.mockReset();
  banco = { turmaId: TURMA, redacoes: new Map(), respostasGravadas: [] };
  bancoFalso();
});

async function sincronizar(corpo: unknown, sessao: typeof ALUNO | typeof PROFESSOR = ALUNO) {
  const resposta = await fetch(base, {
    method: 'POST',
    headers: { authorization: `Bearer ${gerarToken(sessao)}`, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  return { status: resposta.status, corpo: await resposta.json() };
}

const redacao = (n: number, extra: Record<string, unknown> = {}) => ({
  id: uuid(n),
  tema: 'Desafios da educação no campo',
  texto: 'Texto da redação',
  escrita_em: '2026-12-01T10:00:00.000Z',
  ...extra,
});

const resposta = (n: number) => ({
  id: uuid(n),
  questao_id: 'q-m01',
  simulado_id: SIMULADO,
  alternativa: 'B',
  tempo_s: 30,
  respondida_em: '2026-12-01T10:00:00.000Z',
});

const simulado = { id: SIMULADO, iniciado_em: null, finalizado_em: null, encerrado_por_tempo: false };

const inserts = () => consultaMock.mock.calls.filter(([sql]) => sql.includes('insert into redacao'));

describe('Sincronização · acesso', () => {
  it('só o aluno sincroniza', async () => {
    const { status } = await sincronizar({}, PROFESSOR);
    expect(status).toBe(403);
    expect(consultaMock).not.toHaveBeenCalled();
  });
});

describe('Sincronização · redações', () => {
  it('grava a redação com a turma do aluno no momento do envio', async () => {
    const { status, corpo } = await sincronizar({ versao: 2, redacoes: [redacao(1)] });
    expect(status).toBe(200);
    expect(corpo.redacoes).toEqual({ confirmadas: [uuid(1)], rejeitadas: [] });
    expect(inserts()[0]?.[1]).toEqual([
      uuid(1),
      ALUNO.id,
      TURMA,
      'Desafios da educação no campo',
      'Texto da redação',
      '2026-12-01T10:00:00.000Z',
    ]);
  });

  it('uma redação inválida não derruba o pacote: respostas, simulados e as outras redações passam', async () => {
    const { status, corpo } = await sincronizar({
      versao: 2,
      respostas: [resposta(10)],
      simulados: [simulado],
      redacoes: [redacao(1), redacao(2, { tema: 'x' }), redacao(3, { texto: '' }), redacao(4)],
    });
    expect(status).toBe(200);
    expect(corpo.respostas).toEqual({ confirmadas: [uuid(10)], rejeitadas: [] });
    expect(corpo.simulados).toEqual([SIMULADO]);
    expect(corpo.redacoes.confirmadas).toEqual([uuid(1), uuid(4)]);
    expect(corpo.redacoes.rejeitadas.map((r: { id: string }) => r.id)).toEqual([uuid(2), uuid(3)]);
    expect(typeof corpo.redacoes.rejeitadas[0].motivo).toBe('string');
    expect(inserts()).toHaveLength(2);
  });

  it('recusa redação com caractere nulo, id inválido ou campos faltando', async () => {
    const { status, corpo } = await sincronizar({
      versao: 2,
      redacoes: [redacao(1, { texto: 'a\u0000b' }), redacao(2, { id: 'nao-e-uuid' }), { id: uuid(3) }, 42, null],
    });
    expect(status).toBe(200);
    expect(corpo.redacoes.confirmadas).toEqual([]);
    expect(corpo.redacoes.rejeitadas.map((r: { id: string }) => r.id)).toEqual([uuid(1), 'nao-e-uuid', uuid(3)]);
    expect(inserts()).toHaveLength(0);
  });

  it('erro de dados do banco recusa só aquela redação', async () => {
    banco.falhaAoGravar = new Map([[uuid(2), erroPg('22021')]]);
    const { status, corpo } = await sincronizar({
      versao: 2,
      respostas: [resposta(10)],
      redacoes: [redacao(1), redacao(2)],
    });
    expect(status).toBe(200);
    expect(corpo.respostas.confirmadas).toEqual([uuid(10)]);
    expect(corpo.redacoes.confirmadas).toEqual([uuid(1)]);
    expect(corpo.redacoes.rejeitadas.map((r: { id: string }) => r.id)).toEqual([uuid(2)]);
  });

  it('banco fora do ar devolve erro para o app tentar de novo (nada é recusado)', async () => {
    banco.falhaAoGravar = new Map([[uuid(1), erroPg('08006')]]);
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    const { status } = await sincronizar({ versao: 2, redacoes: [redacao(1)] });
    expect(status).toBe(500);
  });

  it('id de redação de outro aluno é recusado', async () => {
    banco.redacoes.set(uuid(1), 99);
    const { corpo } = await sincronizar({ versao: 2, redacoes: [redacao(1)] });
    expect(corpo.redacoes).toEqual({ confirmadas: [], rejeitadas: [{ id: uuid(1), motivo: expect.any(String) }] });
  });

  it('reenvio da mesma redação é confirmado sem duplicar (RNF09)', async () => {
    banco.redacoes.set(uuid(1), ALUNO.id);
    const { corpo } = await sincronizar({ versao: 2, redacoes: [redacao(1)] });
    expect(corpo.redacoes).toEqual({ confirmadas: [uuid(1)], rejeitadas: [] });
  });

  it('aluno sem turma: a redação é recusada, mas o resto do pacote passa', async () => {
    banco.turmaId = null;
    const { status, corpo } = await sincronizar({ versao: 2, respostas: [resposta(10)], redacoes: [redacao(1)] });
    expect(status).toBe(200);
    expect(corpo.respostas.confirmadas).toEqual([uuid(10)]);
    expect(corpo.redacoes).toEqual({
      confirmadas: [],
      rejeitadas: [{ id: uuid(1), motivo: 'Entre numa turma para enviar ao professor.' }],
    });
    expect(inserts()).toHaveLength(0);
  });

  it('aluno que saiu da turma ainda confirma a redação que já tinha chegado', async () => {
    banco.turmaId = null;
    banco.redacoes.set(uuid(1), ALUNO.id);
    const { corpo } = await sincronizar({ versao: 2, redacoes: [redacao(1)] });
    expect(corpo.redacoes).toEqual({ confirmadas: [uuid(1)], rejeitadas: [] });
  });

  it('app antigo (sem versao) recebe só a lista de ids confirmados', async () => {
    const { status, corpo } = await sincronizar({ redacoes: [redacao(1), redacao(2, { tema: '' })] });
    expect(status).toBe(200);
    expect(corpo.redacoes).toEqual([uuid(1)]);
  });

  it('mais de 50 redações num pacote é recusado inteiro', async () => {
    const { status } = await sincronizar({ redacoes: Array.from({ length: 51 }, (_, i) => redacao(i)) });
    expect(status).toBe(400);
  });
});

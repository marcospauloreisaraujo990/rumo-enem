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

let servidor: Server;
let base: string;

beforeAll(async () => {
  servidor = criarApp().listen(0);
  await new Promise<void>((pronto) => servidor.once('listening', () => pronto()));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/turmas`;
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

const TURMA = { id: 1, nome: '3º ano A', codigo: 'CAMPO1', criado_em: '2026-12-01T10:00:00.000Z' };

describe('Turmas · autenticação e perfis (RNF08)', () => {
  it('recusa sem token', async () => {
    const { status, corpo } = await requisitar('/');
    expect(status).toBe(401);
    expect(corpo.erro).toBe('Faça login para continuar.');
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('recusa token inválido', async () => {
    const resposta = await fetch(base + '/', { headers: { authorization: 'Bearer token-falso' } });
    expect(resposta.status).toBe(401);
    expect((await resposta.json()).erro).toBe('Sua sessão expirou. Entre de novo.');
  });

  it('aluno não lista, não cria turma e não abre painel', async () => {
    expect((await requisitar('/', { sessao: ALUNO })).status).toBe(403);
    expect((await requisitar('/', { sessao: ALUNO, metodo: 'POST', corpo: { nome: 'Turma' } })).status).toBe(403);
    expect((await requisitar('/1/painel', { sessao: ALUNO })).status).toBe(403);
    expect(consultaMock).not.toHaveBeenCalled();
  });
});

describe('Turmas · criar (US02)', () => {
  it('recusa nome curto ou faltando', async () => {
    const curto = await requisitar('/', { sessao: PROFESSOR, metodo: 'POST', corpo: { nome: ' a ' } });
    expect(curto.status).toBe(400);
    expect(curto.corpo.erro).toBe('Dê um nome para a turma.');
    expect((await requisitar('/', { sessao: PROFESSOR, metodo: 'POST', corpo: {} })).status).toBe(400);
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('recusa nome longo', async () => {
    const { status, corpo } = await requisitar('/', {
      sessao: PROFESSOR,
      metodo: 'POST',
      corpo: { nome: 'x'.repeat(61) },
    });
    expect(status).toBe(400);
    expect(corpo.erro).toBe('Nome muito longo.');
  });

  it('cria a turma do professor logado com código de 6 caracteres', async () => {
    consultaMock.mockResolvedValueOnce([{ ...TURMA, nome: '2º ano B', codigo: 'ABC234' }]);
    const { status, corpo } = await requisitar('/', {
      sessao: PROFESSOR,
      metodo: 'POST',
      corpo: { nome: '  2º ano B  ' },
    });
    expect(status).toBe(201);
    expect(corpo).toMatchObject({ nome: '2º ano B', codigo: 'ABC234', alunos: 0 });
    const [nome, codigo, professorId] = consultaMock.mock.calls[0]?.[1] as [string, string, number];
    expect(nome).toBe('2º ano B');
    expect(codigo).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(professorId).toBe(PROFESSOR.id);
  });

  it('tenta outro código quando o sorteado já existe', async () => {
    consultaMock.mockResolvedValueOnce([]).mockResolvedValueOnce([TURMA]);
    const { status } = await requisitar('/', { sessao: PROFESSOR, metodo: 'POST', corpo: { nome: '3º ano A' } });
    expect(status).toBe(201);
    expect(consultaMock).toHaveBeenCalledTimes(2);
  });

  it('desiste depois de 5 códigos repetidos', async () => {
    consultaMock.mockResolvedValue([]);
    const { status, corpo } = await requisitar('/', {
      sessao: PROFESSOR,
      metodo: 'POST',
      corpo: { nome: '3º ano A' },
    });
    expect(status).toBe(500);
    expect(corpo.erro).toBe('Não foi possível gerar o código da turma. Tente de novo.');
    expect(consultaMock).toHaveBeenCalledTimes(5);
  });
});

describe('Turmas · listar (RNF08)', () => {
  it('lista só as turmas do professor logado', async () => {
    consultaMock.mockResolvedValueOnce([{ ...TURMA, alunos: 5 }]);
    const { status, corpo } = await requisitar('/', { sessao: PROFESSOR });
    expect(status).toBe(200);
    expect(corpo).toEqual([{ ...TURMA, alunos: 5 }]);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([PROFESSOR.id]);
  });
});

describe('Turmas · painel (US11, US15)', () => {
  it('recusa id inválido', async () => {
    expect((await requisitar('/abc/painel', { sessao: PROFESSOR })).status).toBe(400);
    expect((await requisitar('/0/painel', { sessao: PROFESSOR })).status).toBe(400);
    expect(consultaMock).not.toHaveBeenCalled();
  });

  it('não mostra turma de outro professor', async () => {
    consultaMock.mockResolvedValueOnce([]);
    const { status, corpo } = await requisitar('/9/painel', { sessao: PROFESSOR });
    expect(status).toBe(404);
    expect(corpo.erro).toBe('Turma não encontrada.');
    expect(consultaMock).toHaveBeenCalledTimes(1);
    expect(consultaMock.mock.calls[0]?.[1]).toEqual([9, PROFESSOR.id]);
  });

  it('mostra o acerto por aluno, por área e quem precisa de reforço', async () => {
    consultaMock
      .mockResolvedValueOnce([TURMA])
      .mockResolvedValueOnce([
        { id: 10, nome: 'Ana', respondidas: 4, acertos: 3, ultima_atividade: '2026-12-02' },
        { id: 11, nome: 'Bia', respondidas: 0, acertos: 0, ultima_atividade: null },
      ])
      .mockResolvedValueOnce([
        { aluno_id: 10, nome: 'Ana', area: 'matematica', respondidas: 4, acertos: 3 },
        { aluno_id: 12, nome: 'Caio', area: 'matematica', respondidas: 4, acertos: 1 },
        { aluno_id: 11, nome: 'Bia', area: 'humanas', respondidas: 2, acertos: 0 },
      ]);

    const { status, corpo } = await requisitar('/1/painel', { sessao: PROFESSOR });
    expect(status).toBe(200);
    expect(corpo.turma).toEqual(TURMA);
    expect(corpo.alunos.map((a: { percentual: number | null }) => a.percentual)).toEqual([75, null]);

    const area = (nome: string) => corpo.areas.find((a: { area: string }) => a.area === nome);
    expect(corpo.areas).toHaveLength(5);
    expect(area('matematica')).toEqual({ area: 'matematica', respondidas: 8, acertos: 4, percentual: 50 });
    expect(area('humanas')).toEqual({ area: 'humanas', respondidas: 2, acertos: 0, percentual: 0 });
    expect(area('natureza').percentual).toBeNull();

    // RF16: menor acerto primeiro; quem respondeu menos de 3 questões não entra
    expect(corpo.reforco.matematica.map((a: { nome: string }) => a.nome)).toEqual(['Caio', 'Ana']);
    expect(corpo.reforco.humanas).toEqual([]);
    expect(typeof corpo.atualizado_em).toBe('string');

    // As consultas do painel usam só a turma conferida
    expect(consultaMock.mock.calls[1]?.[1]).toEqual([1]);
    expect(consultaMock.mock.calls[2]?.[1]).toEqual([1]);
  });
});

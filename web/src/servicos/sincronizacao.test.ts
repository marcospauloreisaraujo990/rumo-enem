import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RedacaoLocal } from '../tipos';

// IndexedDB e API simulados: o teste confere o que o app faz com a resposta do /api/sync.
const lojas = new Map<string, Map<string, unknown>>();
const loja = (nome: string) => lojas.get(nome) ?? lojas.set(nome, new Map()).get(nome)!;

vi.mock('./banco-local', () => ({
  ler: async (nome: string, chave: string) => loja(nome).get(chave),
  gravar: async (nome: string, valor: { id: string }) => void loja(nome).set(valor.id, valor),
  apagar: async (nome: string, chave: string) => void loja(nome).delete(chave),
  apagarVarios: async (nome: string, chaves: string[]) => chaves.forEach((c) => loja(nome).delete(c)),
  contar: async (nome: string) => loja(nome).size,
  listar: async (nome: string) => [...loja(nome).values()],
  lerParaEnvio: async () => ({
    sessao: { token: 't', usuario: { perfil: 'aluno' } },
    fila: [...loja('fila').values()],
    simulados: [],
    estudados: [],
    meta: undefined,
    redacoes: [...loja('redacoes').values()],
  }),
}));
vi.mock('./api', () => ({ api: vi.fn(), SemInternet: class extends Error {} }));
vi.mock('./pwa', () => ({ pedirSincronizacaoEmSegundoPlano: vi.fn() }));

const { api } = await import('./api');
const { contarPendencias, lerRetornoRedacoes, sincronizar } = await import('./sincronizacao');
const apiMock = vi.mocked(api);

const redacao = (id: string): RedacaoLocal => ({
  id,
  tema: 'Tema',
  texto: 'Texto',
  criada_em: '2026-12-01T10:00:00.000Z',
  atualizada_em: '2026-12-01T10:00:00.000Z',
  enviada_em: '2026-12-01T10:00:00.000Z',
  sincronizada: false,
  correcao: null,
});

beforeEach(() => {
  lojas.clear();
  apiMock.mockReset();
});

describe('lerRetornoRedacoes', () => {
  it('entende o formato novo e o antigo da API', () => {
    expect(lerRetornoRedacoes(['a'])).toEqual({ confirmadas: ['a'], rejeitadas: [] });
    expect(lerRetornoRedacoes(undefined)).toEqual({ confirmadas: [], rejeitadas: [] });
    const novo = { confirmadas: ['a'], rejeitadas: [{ id: 'b', motivo: 'Sem turma' }] };
    expect(lerRetornoRedacoes(novo)).toEqual(novo);
  });
});

describe('sincronizar · redações', () => {
  it('redação recusada sai da fila e volta a ser rascunho com o motivo; as outras seguem', async () => {
    loja('fila').set('r1', { id: 'r1' });
    loja('redacoes').set('ok', redacao('ok'));
    loja('redacoes').set('ruim', redacao('ruim'));
    apiMock.mockResolvedValueOnce({
      respostas: { confirmadas: ['r1'], rejeitadas: [] },
      simulados: [],
      estudados: [],
      redacoes: { confirmadas: ['ok'], rejeitadas: [{ id: 'ruim', motivo: 'Entre numa turma.' }] },
    });

    expect(await sincronizar()).toBe(1);
    expect(apiMock.mock.calls[0]?.[1]?.corpo).toMatchObject({ versao: 2 });
    expect(loja('fila').size).toBe(0);
    expect(loja('redacoes').get('ok')).toMatchObject({ sincronizada: true });
    expect(loja('redacoes').get('ruim')).toMatchObject({
      enviada_em: null,
      sincronizada: false,
      recusada: 'Entre numa turma.',
    });
    // Nada fica pendente: a recusada não é reenviada sozinha
    expect(await contarPendencias()).toBe(0);
    apiMock.mockClear();
    expect(await sincronizar()).toBe(0);
    expect(apiMock).not.toHaveBeenCalled();
  });

  it('API antiga (lista de ids) continua funcionando', async () => {
    loja('redacoes').set('ok', redacao('ok'));
    apiMock.mockResolvedValueOnce({
      respostas: { confirmadas: [], rejeitadas: [] },
      simulados: [],
      estudados: [],
      redacoes: ['ok'],
    });
    await sincronizar();
    expect(loja('redacoes').get('ok')).toMatchObject({ sincronizada: true });
  });
});

import { describe, expect, it, vi } from 'vitest';

// Só regras puras aqui: API, IndexedDB e fila ficam simulados.
vi.mock('./api', () => ({ api: vi.fn() }));
vi.mock('./banco-local', () => ({ apagar: vi.fn(), gravar: vi.fn(), ler: vi.fn(), listar: vi.fn() }));
vi.mock('./sincronizacao', () => ({ pedirEnvio: vi.fn() }));

const { motivoDaRecusa } = await import('./redacoes');

describe('redação recusada pela API', () => {
  it('mostra o motivo no rascunho, com ponto final', () => {
    expect(motivoDaRecusa({ recusada: 'Entre numa turma para enviar ao professor', enviada_em: null })).toBe(
      'Entre numa turma para enviar ao professor.',
    );
    expect(motivoDaRecusa({ recusada: '  O tema está longo demais. ', enviada_em: null })).toBe(
      'O tema está longo demais.',
    );
  });

  it('não mostra nada sem recusa ou depois de enviar de novo', () => {
    expect(motivoDaRecusa({ enviada_em: null })).toBeNull();
    expect(motivoDaRecusa({ recusada: null, enviada_em: null })).toBeNull();
    expect(motivoDaRecusa({ recusada: '   ', enviada_em: null })).toBeNull();
    expect(motivoDaRecusa({ recusada: 'Texto inválido.', enviada_em: '2026-12-05T10:00:00.000Z' })).toBeNull();
  });
});

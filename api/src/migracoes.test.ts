import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// O banco é simulado: confere a trava, o schema.sql e as novas tentativas.
// O teste com PostgreSQL de verdade fica em migracoes.integracao.test.ts.
vi.mock('./db.js', () => ({ pool: { query: vi.fn() } }));

const { pool } = await import('./db.js');
const { aplicarMigracoes } = await import('./migracoes.js');

const queryMock = vi.mocked(pool.query) as unknown as ReturnType<typeof vi.fn>;
const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');

beforeEach(() => {
  queryMock.mockReset();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('aplicarMigracoes', () => {
  it('aplica o schema.sql inteiro numa consulta, depois da trava', async () => {
    queryMock.mockResolvedValueOnce({});
    await aplicarMigracoes();
    expect(queryMock).toHaveBeenCalledTimes(1);
    const sql = queryMock.mock.calls[0]?.[0] as string;
    expect(sql.startsWith('select pg_advisory_xact_lock(')).toBe(true);
    expect(sql.endsWith(schema)).toBe(true);
  });

  it('tenta de novo quando falha e para quando dá certo', async () => {
    queryMock.mockRejectedValueOnce(new Error('banco acordando')).mockResolvedValueOnce({});
    await aplicarMigracoes({ tentativas: 3, esperaMs: 0 });
    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it('desiste depois do número de tentativas e repassa o erro', async () => {
    queryMock.mockRejectedValue(new Error('sem banco'));
    await expect(aplicarMigracoes({ tentativas: 2, esperaMs: 0 })).rejects.toThrow('sem banco');
    expect(queryMock).toHaveBeenCalledTimes(2);
  });
});

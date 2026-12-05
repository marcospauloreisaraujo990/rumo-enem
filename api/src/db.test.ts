import { describe, expect, it, vi } from 'vitest';

// O pg é simulado: confere só que o pool usa o DATABASE_URL e que consulta devolve as linhas.
const pg = vi.hoisted(() => {
  const query = vi.fn();
  const opcoes: unknown[] = [];
  class Pool {
    query = query;
    constructor(opcao: unknown) {
      opcoes.push(opcao);
    }
  }
  return { query, opcoes, Pool };
});
vi.mock('pg', () => ({ default: { Pool: pg.Pool } }));

const { pool, consulta } = await import('./db.js');
const { config } = await import('./config.js');

describe('db', () => {
  it('cria um pool com a connection string da configuração', () => {
    expect(pg.opcoes).toEqual([{ connectionString: config.databaseUrl, max: 10 }]);
    expect(pool).toBeInstanceOf(pg.Pool);
  });

  it('consulta passa os valores e devolve só as linhas', async () => {
    pg.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    await expect(consulta('select $1::int as id', [1])).resolves.toEqual([{ id: 1 }]);
    expect(pg.query).toHaveBeenCalledWith('select $1::int as id', [1]);
  });

  it('consulta sem valores usa uma lista vazia', async () => {
    pg.query.mockResolvedValueOnce({ rows: [] });
    await consulta('select 1');
    expect(pg.query).toHaveBeenLastCalledWith('select 1', []);
  });
});

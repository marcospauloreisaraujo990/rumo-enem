import pg from 'pg';
import { config } from './config.js';

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

/** Executa uma consulta e devolve as linhas. Use sempre $1, $2... para os valores. */
export async function consulta<T = Record<string, unknown>>(sql: string, valores: unknown[] = []): Promise<T[]> {
  const resultado = await pool.query(sql, valores);
  return resultado.rows as T[];
}

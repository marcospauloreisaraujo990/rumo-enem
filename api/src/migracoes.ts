// Migração automática · roda na inicialização da API, antes de aceitar pedidos.
//
// O banco de produção não é migrado no deploy (db:setup é manual), então a API aplica
// o próprio schema.sql ao subir. O script só cria o que falta (if not exists) e pode
// rodar quantas vezes for preciso, inclusive com duas instâncias subindo juntas.
import { readFile } from 'node:fs/promises';
import { pool } from './db.js';

// Trava do PostgreSQL: duas instâncias não aplicam o schema ao mesmo tempo
const TRAVA = 'select pg_advisory_xact_lock(4207150912);';

export async function aplicarMigracoes({ tentativas = 3, esperaMs = 2000 } = {}): Promise<void> {
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  for (let tentativa = 1; ; tentativa++) {
    try {
      // Vários comandos numa só consulta rodam numa única transação
      await pool.query(TRAVA + '\n' + schema);
      return;
    } catch (erro) {
      if (tentativa >= tentativas) throw erro;
      console.warn(`Migração falhou (tentativa ${tentativa} de ${tentativas}), tentando de novo...`, erro);
      await new Promise((pronto) => setTimeout(pronto, esperaMs));
    }
  }
}

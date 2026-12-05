import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Teste com PostgreSQL de verdade: migração automática e autorização pela turma do envio.
// Só roda com TESTE_BANCO_URL apontando para um banco descartável (o nome precisa ter "teste"):
//   docker compose up -d
//   docker exec rumo-enem-banco createdb -U rumo rumo_teste
//   TESTE_BANCO_URL=postgres://rumo:rumo@localhost:5432/rumo_teste npm test -w api
const url = process.env.TESTE_BANCO_URL;
const ativo = !!url && /teste/i.test(new URL(url).pathname);

describe.skipIf(!ativo)('Migração e turma da redação (PostgreSQL)', () => {
  let servidor: Server;
  let base: string;
  let modulos: {
    pool: typeof import('./db.js').pool;
    consulta: typeof import('./db.js').consulta;
    aplicarMigracoes: typeof import('./migracoes.js').aplicarMigracoes;
    gerarToken: typeof import('./modulos/autenticacao/seguranca.js').gerarToken;
  };
  const ids = { profA: 0, profB: 0, aluno: 0, turma1: 0, turma2: 0 };
  const ANTIGA = '00000000-0000-4000-8000-000000000001';
  const NOVA = '00000000-0000-4000-8000-000000000002';

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    const db = await import('./db.js');
    const { aplicarMigracoes } = await import('./migracoes.js');
    const { gerarToken } = await import('./modulos/autenticacao/seguranca.js');
    const { criarApp } = await import('./app.js');
    modulos = { pool: db.pool, consulta: db.consulta, aplicarMigracoes, gerarToken };

    // Banco como estava em produção antes desta mudança: redacao sem turma_id
    await db.pool.query('drop schema public cascade; create schema public;');
    await aplicarMigracoes();
    await db.pool.query('drop index redacao_turma; alter table redacao drop column turma_id;');

    const novo = async (nome: string, perfil: string) =>
      (
        await db.consulta<{ id: number }>(
          `insert into usuario (nome, email, senha_hash, perfil) values ($1, $2, 'x', $3) returning id`,
          [nome, `${nome}@teste.dev`, perfil],
        )
      )[0]!.id;
    const turma = async (codigo: string, professorId: number) =>
      (
        await db.consulta<{ id: number }>(
          `insert into turma (nome, codigo, professor_id) values ($1, $2, $3) returning id`,
          [`Turma ${codigo}`, codigo, professorId],
        )
      )[0]!.id;
    ids.profA = await novo('profa', 'professor');
    ids.profB = await novo('profb', 'professor');
    ids.aluno = await novo('aluna', 'aluno');
    ids.turma1 = await turma('TURMA1', ids.profA);
    ids.turma2 = await turma('TURMA2', ids.profB);
    await db.consulta('update usuario set turma_id = $1 where id = $2', [ids.turma1, ids.aluno]);
    await db.consulta(
      `insert into redacao (id, aluno_id, tema, texto, escrita_em) values ($1, $2, 'Tema antigo', 'Texto', now())`,
      [ANTIGA, ids.aluno],
    );

    servidor = criarApp().listen(0);
    await new Promise<void>((pronto) => servidor.once('listening', () => pronto()));
    base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`;
  });

  afterAll(async () => {
    if (servidor) await new Promise<void>((fim) => servidor.close(() => fim()));
    await modulos?.pool.end();
  });

  const pedir = async (caminho: string, usuario: { id: number; perfil: string }, corpo?: unknown) => {
    const resposta = await fetch(base + caminho, {
      method: corpo === undefined ? 'GET' : 'POST',
      headers: {
        authorization: `Bearer ${modulos.gerarToken(usuario as Parameters<typeof modulos.gerarToken>[0])}`,
        'content-type': 'application/json',
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return { status: resposta.status, corpo: await resposta.json() };
  };
  const professor = (id: number) => ({ id, perfil: 'professor' });
  const turmaDa = async (id: string) =>
    (await modulos.consulta<{ turma_id: number | null }>('select turma_id from redacao where id = $1', [id]))[0]
      ?.turma_id;

  it('a migração cria turma_id, preenche as linhas antigas e pode rodar de novo', async () => {
    await modulos.aplicarMigracoes();
    await modulos.aplicarMigracoes();
    expect(await turmaDa(ANTIGA)).toBe(ids.turma1);
  });

  it('o envio grava a turma do momento e o professor dela continua dono depois da troca de turma', async () => {
    const aluno = { id: ids.aluno, perfil: 'aluno' };
    const envio = await pedir('/sync', aluno, {
      versao: 2,
      redacoes: [{ id: NOVA, tema: 'Tema novo', texto: 'Texto', escrita_em: new Date().toISOString() }],
    });
    expect(envio.corpo.redacoes).toEqual({ confirmadas: [NOVA], rejeitadas: [] });
    expect(await turmaDa(NOVA)).toBe(ids.turma1);

    // A aluna troca para a turma do professor B
    await modulos.consulta('update usuario set turma_id = $1 where id = $2', [ids.turma2, ids.aluno]);

    expect((await pedir(`/redacoes/${NOVA}`, professor(ids.profA))).status).toBe(200);
    expect((await pedir(`/redacoes/${NOVA}`, professor(ids.profB))).status).toBe(404);
    const listaA = await pedir(`/redacoes/turma/${ids.turma1}`, professor(ids.profA));
    expect(listaA.corpo.map((r: { id: string }) => r.id).sort()).toEqual([ANTIGA, NOVA]);
    expect(listaA.corpo[0].recebida_em).toBeTruthy();
    const listaB = await pedir(`/redacoes/turma/${ids.turma2}`, professor(ids.profB));
    expect(listaB.corpo).toEqual([]);

    const correcao = await fetch(`${base}/redacoes/${NOVA}/correcao`, {
      method: 'PUT',
      headers: {
        authorization: `Bearer ${modulos.gerarToken({ id: ids.profB, perfil: 'professor' })}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ notas: [200, 200, 200, 200, 200] }),
    });
    expect(correcao.status).toBe(404);
  });

  it('o professor da turma do envio corrige numa única consulta', async () => {
    const resposta = await fetch(`${base}/redacoes/${NOVA}/correcao`, {
      method: 'PUT',
      headers: {
        authorization: `Bearer ${modulos.gerarToken({ id: ids.profA, perfil: 'professor' })}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ notas: [200, 160, 120, 80, 40], comentario: 'Bom' }),
    });
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({ id: NOVA, total: 600, turma_id: ids.turma1, aluno: 'aluna' });
  });

  it('aluno sem turma tem a redação recusada', async () => {
    await modulos.consulta('update usuario set turma_id = null where id = $1', [ids.aluno]);
    const id = '00000000-0000-4000-8000-000000000003';
    const envio = await pedir(
      '/sync',
      { id: ids.aluno, perfil: 'aluno' },
      { versao: 2, redacoes: [{ id, tema: 'Tema', texto: 'Texto', escrita_em: new Date().toISOString() }] },
    );
    expect(envio.corpo.redacoes.rejeitadas).toEqual([{ id, motivo: 'Entre numa turma para enviar ao professor.' }]);
    expect(await turmaDa(id)).toBeUndefined();
  });
});

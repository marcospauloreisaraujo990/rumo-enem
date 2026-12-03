// Prepara o banco:
//   npm run db:setup  → cria as tabelas e importa os 30 resumos e as 68 questões
//   npm run db:demo   → faz o mesmo e cria uma turma de exemplo com professor e alunos
// Pode rodar quantas vezes quiser: nada é duplicado.
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { consulta, pool } from '../src/db.js';
import { gerarHash } from '../src/modulos/autenticacao/seguranca.js';

const comDemo = process.argv.includes('--demo');
const arquivo = (nome: string) => readFile(new URL(`../db/${nome}`, import.meta.url), 'utf8');

async function criarTabelas() {
  await pool.query(await arquivo('schema.sql'));
  console.log('✓ Tabelas prontas');
}

async function importarConteudo() {
  const { assuntos, questoes } = JSON.parse(await arquivo('conteudo.json'));
  await consulta(
    `insert into assunto (id, area, titulo, resumo, pontos, formula, dica, minutos, ordem)
     select id, area, titulo, resumo, pontos, formula, dica, minutos, ordem
       from jsonb_to_recordset($1::jsonb)
            as a(id text, area text, titulo text, resumo text, pontos jsonb, formula text, dica text,
                 minutos smallint, ordem smallint)
     on conflict (id) do update set
       area = excluded.area, titulo = excluded.titulo, resumo = excluded.resumo, pontos = excluded.pontos,
       formula = excluded.formula, dica = excluded.dica, minutos = excluded.minutos, ordem = excluded.ordem`,
    [JSON.stringify(assuntos)],
  );
  await consulta(
    `insert into questao (id, assunto_id, enunciado, alternativas, correta, resolucao, situacao_campo)
     select id, assunto_id, enunciado, alternativas, correta, resolucao, situacao_campo
       from jsonb_to_recordset($1::jsonb)
            as q(id text, assunto_id text, enunciado text, alternativas jsonb, correta text,
                 resolucao text, situacao_campo boolean)
     on conflict (id) do update set
       assunto_id = excluded.assunto_id, enunciado = excluded.enunciado, alternativas = excluded.alternativas,
       correta = excluded.correta, resolucao = excluded.resolucao, situacao_campo = excluded.situacao_campo`,
    [JSON.stringify(questoes)],
  );
  console.log(`✓ Conteúdo importado: ${assuntos.length} resumos e ${questoes.length} questões`);
}

/** Cria o usuário se o e-mail ainda não existir. Devolve o id e se ele é novo. */
async function garantirUsuario(dados: { nome: string; email: string; perfil: string; turmaId?: number; dias?: number }) {
  const [existente] = await consulta<{ id: number }>('select id from usuario where lower(email) = $1', [dados.email]);
  if (existente) return { id: existente.id, novo: false };
  const [novo] = await consulta<{ id: number }>(
    `insert into usuario (nome, email, senha_hash, perfil, turma_id, dias_de_estudo)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [dados.nome, dados.email, await gerarHash(SENHA_DEMO), dados.perfil, dados.turmaId ?? null, dados.dias ?? null],
  );
  return { id: novo.id, novo: true };
}

const SENHA_DEMO = 'rumo1234';
const CODIGO_DEMO = 'CAMPO1';

/** Gerador previsível, para os dados de exemplo saírem sempre iguais. */
function geradorPrevisivel(semente: number) {
  let x = semente;
  return () => {
    x = (x * 1_103_515_245 + 12_345) % 2_147_483_648;
    return x / 2_147_483_648;
  };
}

async function criarDemo() {
  const professor = await garantirUsuario({ nome: 'Professor Demo', email: 'professor@rumoenem.dev', perfil: 'professor' });

  let [turma] = await consulta<{ id: number }>('select id from turma where codigo = $1', [CODIGO_DEMO]);
  if (!turma) {
    [turma] = await consulta<{ id: number }>(
      `insert into turma (nome, codigo, professor_id) values ('3º ano A · Escola do Campo', $1, $2) returning id`,
      [CODIGO_DEMO, professor.id],
    );
  }

  await garantirUsuario({ nome: 'Aluno Demo', email: 'aluno@rumoenem.dev', perfil: 'aluno', turmaId: turma.id, dias: 3 });

  // Alunos fictícios com respostas, para o painel do professor não começar vazio.
  // Cada número é a chance de acerto em Linguagens, Humanas, Natureza, Matemática e Redação.
  const ficticios: [string, number[], number][] = [
    ['Ana Clara Sousa', [0.8, 0.7, 0.6, 0.5, 0.7], 1],
    ['Francisco Alves', [0.5, 0.6, 0.4, 0.3, 0.5], 2],
    ['Joana Ribeiro', [0.7, 0.8, 0.7, 0.8, 0.6], 1],
    ['Pedro Henrique Lima', [0.4, 0.5, 0.6, 0.7, 0.4], 3],
    ['Luana Carvalho', [0.6, 0.4, 0.3, 0.4, 0.6], 9], // há 9 dias sem estudar (época de colheita)
  ];
  const questoes = await consulta<{ id: string; correta: string; area: string }>(
    'select q.id, q.correta, a.area from questao q join assunto a on a.id = q.assunto_id order by q.id',
  );
  const ordemAreas = ['linguagens', 'humanas', 'natureza', 'matematica', 'redacao'];

  for (const [indice, [nome, chances, diasSemEstudar]] of ficticios.entries()) {
    const aluno = await garantirUsuario({
      nome,
      email: `aluno${indice + 1}@rumoenem.dev`,
      perfil: 'aluno',
      turmaId: turma.id,
      dias: 3 + (indice % 3),
    });
    if (!aluno.novo) continue;

    const aleatorio = geradorPrevisivel(indice + 7);
    const respostas = questoes
      .filter(() => aleatorio() < 0.55)
      .map((q, i) => {
        const acerta = aleatorio() < chances[ordemAreas.indexOf(q.area)];
        const errada = 'ABCDE'.replace(q.correta, '')[Math.floor(aleatorio() * 4)];
        const diasAtras = diasSemEstudar + Math.floor(i / 6);
        return {
          id: randomUUID(),
          questao_id: q.id,
          alternativa: acerta ? q.correta : errada,
          correta: acerta,
          tempo_s: 60 + Math.floor(aleatorio() * 240),
          respondida_em: new Date(Date.now() - diasAtras * 86_400_000 - i * 180_000).toISOString(),
        };
      });

    await consulta(
      `insert into resposta (id, aluno_id, questao_id, alternativa, correta, tempo_s, respondida_em)
       select d.id, $1, d.questao_id, d.alternativa, d.correta, d.tempo_s, d.respondida_em
         from jsonb_to_recordset($2::jsonb)
              as d(id uuid, questao_id text, alternativa text, correta boolean, tempo_s int, respondida_em timestamptz)
       on conflict (id) do nothing`,
      [aluno.id, JSON.stringify(respostas)],
    );
  }

  console.log('✓ Turma de exemplo pronta');
  console.log(`  Código da turma: ${CODIGO_DEMO}`);
  console.log(`  Professor: professor@rumoenem.dev · senha ${SENHA_DEMO}`);
  console.log(`  Aluno:     aluno@rumoenem.dev · senha ${SENHA_DEMO}`);
}

try {
  await criarTabelas();
  await importarConteudo();
  if (comDemo) await criarDemo();
} catch (erro) {
  console.error('✗ Não foi possível preparar o banco.');
  console.error('  Confira se o PostgreSQL está rodando e se o DATABASE_URL do arquivo api/.env está certo.');
  console.error(erro);
  process.exitCode = 1;
} finally {
  await pool.end();
}

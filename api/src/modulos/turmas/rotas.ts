// Módulo Turmas e relatórios · US02, US11, US15 · RF02, RF12, RF16, RN06
import { Router } from 'express';
import { z } from 'zod';
import { consulta } from '../../db.js';
import { ErroHttp } from '../../erros.js';
import {
  AREAS,
  alunosParaReforco,
  gerarCodigoTurma,
  percentual,
  type Area,
  type LinhaAlunoArea,
} from '../../regras.js';
import { autenticar, exigirPerfil, sessaoDe } from '../autenticacao/seguranca.js';

export const rotasTurmas = Router();
rotasTurmas.use(autenticar, exigirPerfil('professor'));

// US02 · o professor cria a turma e recebe o código de convite
rotasTurmas.post('/', async (req, res) => {
  const { nome } = z
    .object({ nome: z.string().trim().min(2, 'Dê um nome para a turma.').max(60, 'Nome muito longo.') })
    .parse(req.body);

  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const [turma] = await consulta(
      `insert into turma (nome, codigo, professor_id) values ($1, $2, $3)
       on conflict (codigo) do nothing
       returning id, nome, codigo, criado_em`,
      [nome, gerarCodigoTurma(), sessaoDe(res).id],
    );
    if (turma) {
      res.status(201).json({ ...turma, alunos: 0 });
      return;
    }
  }
  throw new ErroHttp(500, 'Não foi possível gerar o código da turma. Tente de novo.');
});

// Turmas do professor logado (RNF08: só as próprias)
rotasTurmas.get('/', async (_req, res) => {
  const turmas = await consulta(
    `select t.id, t.nome, t.codigo, t.criado_em,
            (select count(*)::int from usuario u where u.turma_id = t.id and u.perfil = 'aluno') as alunos
       from turma t
      where t.professor_id = $1
      order by t.criado_em desc`,
    [sessaoDe(res).id],
  );
  res.json(turmas);
});

// US11 / US15 · painel da turma. Só entra o que já foi sincronizado (RN06).
rotasTurmas.get('/:id/painel', async (req, res) => {
  const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);

  const [turma] = await consulta('select id, nome, codigo, criado_em from turma where id = $1 and professor_id = $2', [
    id,
    sessaoDe(res).id,
  ]);
  if (!turma) throw new ErroHttp(404, 'Turma não encontrada.');

  const alunos = await consulta<{ id: number; nome: string; respondidas: number; acertos: number }>(
    `select u.id, u.nome,
            count(r.id)::int as respondidas,
            count(r.id) filter (where r.correta)::int as acertos,
            max(r.respondida_em) as ultima_atividade
       from usuario u
       left join resposta r on r.aluno_id = u.id and r.conta
      where u.turma_id = $1 and u.perfil = 'aluno'
      group by u.id
      order by u.nome`,
    [id],
  );

  const porAlunoArea = await consulta<LinhaAlunoArea>(
    `select u.id as aluno_id, u.nome, a.area,
            count(*)::int as respondidas,
            count(*) filter (where r.correta)::int as acertos
       from resposta r
       join usuario u on u.id = r.aluno_id
       join questao q on q.id = r.questao_id
       join assunto a on a.id = q.assunto_id
      where u.turma_id = $1 and u.perfil = 'aluno' and r.conta
      group by u.id, u.nome, a.area`,
    [id],
  );

  // RF12 · percentual de acerto da turma em cada área
  const areas = AREAS.map((area: Area) => {
    const linhas = porAlunoArea.filter((l) => l.area === area);
    const respondidas = linhas.reduce((soma, l) => soma + l.respondidas, 0);
    const acertos = linhas.reduce((soma, l) => soma + l.acertos, 0);
    return { area, respondidas, acertos, percentual: percentual(acertos, respondidas) };
  });

  res.json({
    turma,
    alunos: alunos.map((a) => ({ ...a, percentual: percentual(a.acertos, a.respondidas) })),
    areas,
    reforco: alunosParaReforco(porAlunoArea), // RF16
    atualizado_em: new Date().toISOString(),
  });
});

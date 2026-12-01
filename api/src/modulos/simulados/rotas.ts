// Módulo Simulados · US06, US12 · RF06, RF13, RN02
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { consulta } from '../../db.js';
import { ErroHttp } from '../../erros.js';
import { AREAS, distribuirPorArea, duracaoSimulado, type Area } from '../../regras.js';
import { autenticar, exigirPerfil, sessaoDe } from '../autenticacao/seguranca.js';
import { CAMPOS_QUESTAO } from '../conteudo/rotas.js';

export const rotasSimulados = Router();
rotasSimulados.use(autenticar, exigirPerfil('aluno'));

const esquemaNovo = z.object({
  area: z.enum([...AREAS, 'todas'], { message: 'Escolha uma área.' }),
  quantidade: z.union([z.literal(10), z.literal(20), z.literal(45)], {
    errorMap: () => ({ message: 'O simulado tem 10, 20 ou 45 questões.' }),
  }),
});

// RF06 · monta o simulado. A PWA guarda a resposta no IndexedDB, e o aluno pode fazê-lo offline (RF13).
rotasSimulados.post('/', async (req, res) => {
  const { area, quantidade } = esquemaNovo.parse(req.body);
  const alunoId = sessaoDe(res).id;

  const disponiveis = await consulta<{ id: string; area: Area }>(
    `select q.id, a.area
       from questao q join assunto a on a.id = q.assunto_id
      where ($1::text is null or a.area = $1)`,
    [area === 'todas' ? null : area],
  );
  const porArea: Partial<Record<Area, string[]>> = {};
  for (const q of disponiveis) (porArea[q.area] ??= []).push(q.id);

  const ids = distribuirPorArea(porArea, quantidade);
  if (ids.length === 0) throw new ErroHttp(404, 'Ainda não há questões para esta área.');

  const id = randomUUID();
  const [simulado] = await consulta(
    `insert into simulado (id, aluno_id, area, quantidade, duracao_s)
     values ($1, $2, $3, $4, $5)
     returning id, area, quantidade, duracao_s, criado_em`,
    [id, alunoId, area === 'todas' ? null : area, ids.length, duracaoSimulado(ids.length)],
  );
  await consulta(
    `insert into simulado_questao (simulado_id, ordem, questao_id)
     select $1, ordem, questao_id
       from jsonb_array_elements_text($2::jsonb) with ordinality as lista(questao_id, ordem)`,
    [id, JSON.stringify(ids)],
  );
  const questoes = await consulta(
    `select ${CAMPOS_QUESTAO}
       from simulado_questao sq
       join questao q on q.id = sq.questao_id
       join assunto a on a.id = q.assunto_id
      where sq.simulado_id = $1
      order by sq.ordem`,
    [id],
  );

  res.status(201).json({ simulado, questoes });
});

// US18 · histórico dos simulados já enviados
rotasSimulados.get('/', async (_req, res) => {
  const simulados = await consulta(
    `select s.id, s.area, s.quantidade, s.duracao_s, s.criado_em, s.iniciado_em, s.finalizado_em,
            s.encerrado_por_tempo, s.sincronizado_em,
            count(r.id)::int as respondidas,
            count(r.id) filter (where r.correta)::int as acertos
       from simulado s
       left join resposta r on r.simulado_id = s.id and r.conta
      where s.aluno_id = $1
      group by s.id
      order by s.criado_em desc
      limit 30`,
    [sessaoDe(res).id],
  );
  res.json(simulados);
});

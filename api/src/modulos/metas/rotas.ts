// Módulo Metas de estudo · US14, US16 · RF15, RF17, RN07
// A meta semanal é calculada no próprio celular (funciona offline). A API guarda os dias
// informados e devolve o progresso já sincronizado, para o aluno ver o mesmo em outro aparelho.
import { Router } from 'express';
import { z } from 'zod';
import { consulta } from '../../db.js';
import { AREAS, percentual } from '../../regras.js';
import { autenticar, exigirPerfil, sessaoDe } from '../autenticacao/seguranca.js';

export const rotasMetas = Router();
rotasMetas.use(autenticar, exigirPerfil('aluno'));

// RF17 · o aluno informa quantos dias por semana consegue estudar
rotasMetas.put('/', async (req, res) => {
  const { dias_de_estudo } = z
    .object({ dias_de_estudo: z.number().int().min(1, 'Escolha de 1 a 7 dias.').max(7, 'Escolha de 1 a 7 dias.') })
    .parse(req.body);
  await consulta('update usuario set dias_de_estudo = $1 where id = $2', [dias_de_estudo, sessaoDe(res).id]);
  res.json({ dias_de_estudo });
});

// Progresso do aluno: acertos por área e dias com estudo desde o início da semana
rotasMetas.get('/progresso', async (req, res) => {
  const { desde, fuso } = z
    .object({
      desde: z.string().datetime({ offset: true }).optional(),
      // minutos de diferença para o UTC, como em Date.getTimezoneOffset() (Brasília = 180)
      fuso: z.coerce.number().int().min(-840).max(840).default(180),
    })
    .parse(req.query);
  const alunoId = sessaoDe(res).id;
  const inicioSemana = desde ?? new Date(Date.now() - 7 * 86_400_000).toISOString();

  const porArea = await consulta<{ area: string; respondidas: number; acertos: number }>(
    `select a.area, count(*)::int as respondidas, count(*) filter (where r.correta)::int as acertos
       from resposta r
       join questao q on q.id = r.questao_id
       join assunto a on a.id = q.assunto_id
      where r.aluno_id = $1 and r.conta
      group by a.area`,
    [alunoId],
  );

  const [semana] = await consulta<{ dias: string[]; respondidas: number }>(
    `select coalesce(array_agg(distinct dia order by dia), '{}') as dias,
            coalesce(sum(respostas), 0)::int as respondidas
       from (
         select to_char((respondida_em at time zone 'UTC') - make_interval(mins => $3), 'YYYY-MM-DD') as dia,
                1 as respostas
           from resposta where aluno_id = $1 and respondida_em >= $2
         union all
         select to_char((estudado_em at time zone 'UTC') - make_interval(mins => $3), 'YYYY-MM-DD'), 0
           from progresso_assunto where aluno_id = $1 and estudado_em >= $2
       ) atividade`,
    [alunoId, inicioSemana, fuso],
  );

  const [usuario] = await consulta<{ dias_de_estudo: number | null }>(
    'select dias_de_estudo from usuario where id = $1',
    [alunoId],
  );

  res.json({
    dias_de_estudo: usuario?.dias_de_estudo ?? null,
    areas: AREAS.map((area) => {
      const linha = porArea.find((l) => l.area === area);
      const respondidas = linha?.respondidas ?? 0;
      const acertos = linha?.acertos ?? 0;
      return { area, respondidas, acertos, percentual: percentual(acertos, respondidas) };
    }),
    semana: { dias: semana?.dias ?? [], respondidas: semana?.respondidas ?? 0 },
  });
});

// Módulo Questões e conteúdo · US04, US05, US10, US12 · RF04, RF05, RF11, RF13
import { Router } from 'express';
import { z } from 'zod';
import { consulta } from '../../db.js';
import { AREAS } from '../../regras.js';
import { autenticar } from '../autenticacao/seguranca.js';

export const rotasConteudo = Router();
rotasConteudo.use(autenticar);

/** Campos de questão enviados ao celular. O gabarito vai junto para a correção funcionar offline. */
export const CAMPOS_QUESTAO = `q.id, q.assunto_id, a.area, a.titulo as assunto, q.enunciado, q.alternativas,
  q.correta, q.resolucao, q.situacao_campo`;

// RF11 / RF13 · resumos dos assuntos (a PWA guarda tudo no celular para estudar offline)
rotasConteudo.get('/assuntos', async (req, res) => {
  const { area } = z.object({ area: z.enum(AREAS).optional() }).parse(req.query);
  const assuntos = await consulta(
    `select id, area, titulo, resumo, pontos, formula, dica, minutos
       from assunto
      where ($1::text is null or area = $1)
      order by ordem`,
    [area ?? null],
  );
  res.json(assuntos);
});

// RF04 · questões filtradas por área, assunto e situações do campo
rotasConteudo.get('/questoes', async (req, res) => {
  const filtros = z
    .object({
      area: z.enum(AREAS).optional(),
      assunto: z.string().max(40).optional(),
      campo: z.enum(['true', 'false']).optional(),
      limite: z.coerce.number().int().min(1).max(60).default(30),
    })
    .parse(req.query);

  const questoes = await consulta(
    `select ${CAMPOS_QUESTAO}
       from questao q
       join assunto a on a.id = q.assunto_id
      where ($1::text is null or a.area = $1)
        and ($2::text is null or q.assunto_id = $2)
        and (not $3::boolean or q.situacao_campo)
      order by a.ordem, q.id
      limit $4`,
    [filtros.area ?? null, filtros.assunto ?? null, filtros.campo === 'true', filtros.limite],
  );
  res.json(questoes);
});

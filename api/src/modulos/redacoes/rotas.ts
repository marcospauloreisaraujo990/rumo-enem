// Módulo Redação · correção pelo professor
//
// O aluno escreve no celular, até sem internet, e a redação chega pela fila de
// sincronização (POST /api/sync). Aqui o aluno busca as correções e o professor
// lista, abre e corrige as redações dos alunos das próprias turmas (RNF08).
import { Router } from 'express';
import { z } from 'zod';
import { consulta } from '../../db.js';
import { ErroHttp } from '../../erros.js';
import { notasValidas, notaTotal } from '../../regras.js';
import { autenticar, exigirPerfil, sessaoDe } from '../autenticacao/seguranca.js';

export const rotasRedacoes = Router();
rotasRedacoes.use(autenticar);

interface LinhaRedacao {
  id: string;
  tema: string;
  texto: string;
  escrita_em: string;
  recebida_em: string;
  notas: number[] | null;
  comentario: string | null;
  corrigida_em: string | null;
}

const comTotal = <T extends { notas: number[] | null }>(r: T) => ({ ...r, total: notaTotal(r.notas) });

// Aluno · as próprias redações, com a correção quando já houver
rotasRedacoes.get('/', exigirPerfil('aluno'), async (_req, res) => {
  const redacoes = await consulta<LinhaRedacao>(
    `select id, tema, texto, escrita_em, recebida_em, notas, comentario, corrigida_em
       from redacao
      where aluno_id = $1
      order by escrita_em desc
      limit 100`,
    [sessaoDe(res).id],
  );
  res.json(redacoes.map(comTotal));
});

// Professor · redações dos alunos de uma turma (as que esperam correção primeiro)
rotasRedacoes.get('/turma/:id', exigirPerfil('professor'), async (req, res) => {
  const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
  const [turma] = await consulta('select id from turma where id = $1 and professor_id = $2', [id, sessaoDe(res).id]);
  if (!turma) throw new ErroHttp(404, 'Turma não encontrada.');

  const redacoes = await consulta<{ notas: number[] | null }>(
    `select r.id, r.tema, r.escrita_em, r.recebida_em, r.notas, r.corrigida_em,
            u.id as aluno_id, u.nome as aluno
       from redacao r
       join usuario u on u.id = r.aluno_id
      where u.turma_id = $1 and u.perfil = 'aluno'
      order by (r.corrigida_em is null) desc, r.recebida_em desc
      limit 200`,
    [id],
  );
  res.json(redacoes.map(comTotal));
});

/** RNF08: o professor só abre redações de alunos que estão numa turma dele. */
async function redacaoDoProfessor(redacaoId: string, professorId: number) {
  const [redacao] = await consulta<LinhaRedacao & { aluno: string; turma_id: number; turma: string }>(
    `select r.id, r.tema, r.texto, r.escrita_em, r.recebida_em, r.notas, r.comentario, r.corrigida_em,
            u.nome as aluno, t.id as turma_id, t.nome as turma
       from redacao r
       join usuario u on u.id = r.aluno_id
       join turma t on t.id = u.turma_id
      where r.id = $1 and t.professor_id = $2`,
    [redacaoId, professorId],
  );
  if (!redacao) throw new ErroHttp(404, 'Redação não encontrada.');
  return redacao;
}

const parametroId = z.object({ id: z.string().uuid('Redação não encontrada.') });

// Professor · uma redação para corrigir
rotasRedacoes.get('/:id', exigirPerfil('professor'), async (req, res) => {
  const { id } = parametroId.parse(req.params);
  res.json(comTotal(await redacaoDoProfessor(id, sessaoDe(res).id)));
});

// Professor · grava (ou refaz) a correção
rotasRedacoes.put('/:id/correcao', exigirPerfil('professor'), async (req, res) => {
  const { id } = parametroId.parse(req.params);
  const { notas, comentario } = z
    .object({
      notas: z
        .array(z.number().int())
        .refine(notasValidas, 'Dê uma nota de 0 a 200, de 40 em 40, para cada uma das 5 competências.'),
      comentario: z.string().trim().max(2000, 'O comentário pode ter até 2000 caracteres.').default(''),
    })
    .parse(req.body);

  const professorId = sessaoDe(res).id;
  await redacaoDoProfessor(id, professorId);
  await consulta(
    `update redacao
        set notas = $2, comentario = nullif($3, ''), corrigida_em = now(), corrigida_por = $4
      where id = $1`,
    [id, notas, comentario, professorId],
  );
  res.json(comTotal(await redacaoDoProfessor(id, professorId)));
});

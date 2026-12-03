// Módulo Sincronização · US13, US14, US16 · RF14, RF15, RF17, RN05, RN06, RNF09 · redações
//
// O celular junta numa fila tudo o que o aluno fez sem internet e manda de uma vez.
// Cada resposta tem um id (UUID) gerado no celular: se a mesma resposta chegar duas
// vezes, o banco grava só uma (on conflict do nothing).
import { Router } from 'express';
import { z } from 'zod';
import { consulta } from '../../db.js';
import { respostaConta } from '../../regras.js';
import { autenticar, exigirPerfil, sessaoDe } from '../autenticacao/seguranca.js';

export const rotasSincronizacao = Router();
rotasSincronizacao.use(autenticar, exigirPerfil('aluno'));

const dataHora = z.string().datetime({ offset: true });

const esquemaPacote = z.object({
  respostas: z
    .array(
      z.object({
        id: z.string().uuid(),
        questao_id: z.string().max(40),
        simulado_id: z.string().uuid().nullable(),
        alternativa: z.enum(['A', 'B', 'C', 'D', 'E']),
        tempo_s: z.number().int().min(0).max(36_000),
        respondida_em: dataHora,
      }),
    )
    .max(2000)
    .default([]),
  simulados: z
    .array(
      z.object({
        id: z.string().uuid(),
        iniciado_em: dataHora.nullable(),
        finalizado_em: dataHora.nullable(),
        encerrado_por_tempo: z.boolean(),
      }),
    )
    .max(200)
    .default([]),
  estudados: z
    .array(z.object({ assunto_id: z.string().max(40), estudado: z.boolean(), em: dataHora }))
    .max(500)
    .default([]),
  dias_de_estudo: z.number().int().min(1).max(7).nullable().optional(),
  // Redações enviadas ao professor (o app confere os mesmos limites antes de enviar)
  redacoes: z
    .array(
      z.object({
        id: z.string().uuid(),
        tema: z.string().trim().min(3).max(200),
        texto: z.string().min(1).max(6000),
        escrita_em: dataHora,
      }),
    )
    .max(50)
    .default([]),
});

rotasSincronizacao.post('/', async (req, res) => {
  const pacote = esquemaPacote.parse(req.body);
  const alunoId = sessaoDe(res).id;

  // 1. Horários dos simulados feitos no celular (o início vale para a regra RN05)
  const simuladosConfirmados = pacote.simulados.length
    ? (
        await consulta<{ id: string }>(
          `update simulado s
              set iniciado_em = coalesce(s.iniciado_em, d.iniciado_em),
                  finalizado_em = coalesce(s.finalizado_em, d.finalizado_em),
                  encerrado_por_tempo = s.encerrado_por_tempo or d.encerrado_por_tempo,
                  sincronizado_em = now()
             from jsonb_to_recordset($2::jsonb)
                  as d(id uuid, iniciado_em timestamptz, finalizado_em timestamptz, encerrado_por_tempo boolean)
            where s.id = d.id and s.aluno_id = $1
        returning s.id`,
          [alunoId, JSON.stringify(pacote.simulados)],
        )
      ).map((s) => s.id)
    : [];

  // 2. Respostas
  let confirmadas: string[] = [];
  if (pacote.respostas.length) {
    const idsQuestoes = [...new Set(pacote.respostas.map((r) => r.questao_id))];
    const idsSimulados = [...new Set(pacote.respostas.map((r) => r.simulado_id).filter((id) => id !== null))];

    const gabarito = new Map(
      (
        await consulta<{ id: string; correta: string }>(
          'select id, correta from questao where id in (select jsonb_array_elements_text($1::jsonb))',
          [JSON.stringify(idsQuestoes)],
        )
      ).map((q) => [q.id, q.correta]),
    );
    // RNF08: o aluno só grava respostas nos próprios simulados
    const simulados = new Map(
      (
        await consulta<{ id: string; iniciado_em: string | Date | null; duracao_s: number }>(
          `select id, iniciado_em, duracao_s from simulado
            where aluno_id = $1 and id in (select (jsonb_array_elements_text($2::jsonb))::uuid)`,
          [alunoId, JSON.stringify(idsSimulados)],
        )
      ).map((s) => [s.id, s]),
    );

    const validas = pacote.respostas.flatMap((r) => {
      const correta = gabarito.get(r.questao_id);
      const simulado = r.simulado_id ? simulados.get(r.simulado_id) : null;
      if (!correta || simulado === undefined) return [];
      return [
        {
          ...r,
          correta: r.alternativa === correta, // a correção é sempre feita aqui, nunca no celular
          conta: respostaConta(
            new Date(r.respondida_em),
            simulado?.iniciado_em ? new Date(simulado.iniciado_em) : null,
            simulado ? simulado.duracao_s : null,
          ), // RN05
        },
      ];
    });

    if (validas.length) {
      await consulta(
        `insert into resposta (id, aluno_id, questao_id, simulado_id, alternativa, correta, tempo_s, respondida_em, conta)
         select d.id, $1, d.questao_id, d.simulado_id, d.alternativa, d.correta, d.tempo_s, d.respondida_em, d.conta
           from jsonb_to_recordset($2::jsonb)
                as d(id uuid, questao_id text, simulado_id uuid, alternativa text, correta boolean,
                     tempo_s int, respondida_em timestamptz, conta boolean)
         on conflict (id) do nothing`,
        [alunoId, JSON.stringify(validas)],
      );
    }

    // Confirma tudo o que já está no banco, inclusive o que chegou em um envio anterior
    confirmadas = (
      await consulta<{ id: string }>(
        `select id from resposta
          where aluno_id = $1 and id in (select (jsonb_array_elements_text($2::jsonb))::uuid)`,
        [alunoId, JSON.stringify(pacote.respostas.map((r) => r.id))],
      )
    ).map((r) => r.id);
  }
  const conjuntoConfirmadas = new Set(confirmadas);
  const rejeitadas = pacote.respostas.map((r) => r.id).filter((id) => !conjuntoConfirmadas.has(id));

  // 3. Assuntos marcados como estudados (RF15)
  const marcados = pacote.estudados.filter((e) => e.estudado);
  const desmarcados = pacote.estudados.filter((e) => !e.estudado).map((e) => e.assunto_id);
  if (marcados.length) {
    await consulta(
      `insert into progresso_assunto (aluno_id, assunto_id, estudado_em)
       select $1, d.assunto_id, d.em
         from jsonb_to_recordset($2::jsonb) as d(assunto_id text, em timestamptz)
         join assunto a on a.id = d.assunto_id
       on conflict (aluno_id, assunto_id) do nothing`,
      [alunoId, JSON.stringify(marcados)],
    );
  }
  if (desmarcados.length) {
    await consulta(
      `delete from progresso_assunto
        where aluno_id = $1 and assunto_id in (select jsonb_array_elements_text($2::jsonb))`,
      [alunoId, JSON.stringify(desmarcados)],
    );
  }

  // 4. Dias de estudo da meta semanal (RF17)
  if (pacote.dias_de_estudo !== undefined) {
    await consulta('update usuario set dias_de_estudo = $1 where id = $2', [pacote.dias_de_estudo, alunoId]);
  }

  // 5. Redações: gravadas uma única vez, como as respostas (RNF09)
  let redacoesConfirmadas: string[] = [];
  if (pacote.redacoes.length) {
    await consulta(
      `insert into redacao (id, aluno_id, tema, texto, escrita_em)
       select d.id, $1, d.tema, d.texto, d.escrita_em
         from jsonb_to_recordset($2::jsonb) as d(id uuid, tema text, texto text, escrita_em timestamptz)
       on conflict (id) do nothing`,
      [alunoId, JSON.stringify(pacote.redacoes)],
    );
    redacoesConfirmadas = (
      await consulta<{ id: string }>(
        `select id from redacao
          where aluno_id = $1 and id in (select (jsonb_array_elements_text($2::jsonb))::uuid)`,
        [alunoId, JSON.stringify(pacote.redacoes.map((r) => r.id))],
      )
    ).map((r) => r.id);
  }

  res.json({
    respostas: { confirmadas, rejeitadas },
    simulados: simuladosConfirmados,
    estudados: pacote.estudados.map((e) => e.assunto_id),
    redacoes: redacoesConfirmadas,
  });
});

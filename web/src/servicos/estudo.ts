// Ações de estudo do aluno. Tudo é gravado primeiro no celular e depois enviado (offline first).
import { novoId } from '../lib/id';
import { chaveDoDia, inicioDaSemana, marcacoesValidas, metaSemanal, type Meta } from '../lib/regras';
import type {
  Area,
  Assunto,
  Atividade,
  Letra,
  MarcacaoEstudo,
  ProgressoServidor,
  Questao,
  RespostaPendente,
  SimuladoLocal,
  Usuario,
} from '../tipos';
import { api } from './api';
import { gravar, gravarJunto, gravarVarios, ler, listar } from './banco-local';
import { pedirEnvio } from './sincronizacao';

// ── Respostas ──

/** RF05 / RF14: guarda a resposta da prática na fila de envio. */
export async function registrarRespostaPratica(questao: Questao, letra: Letra, tempoS: number) {
  const agora = new Date().toISOString();
  const resposta: RespostaPendente = {
    id: novoId(),
    questao_id: questao.id,
    simulado_id: null,
    alternativa: letra,
    tempo_s: Math.round(tempoS),
    respondida_em: agora,
  };
  const atividade: Atividade = {
    id: resposta.id,
    em: agora,
    tipo: 'questao',
    area: questao.area,
    correta: letra === questao.correta,
  };
  await gravarJunto([
    { loja: 'fila', valores: [resposta] },
    { loja: 'atividades', valores: [atividade] },
  ]);
  void pedirEnvio();
}

// ── Simulados ──

interface SimuladoDaApi {
  simulado: { id: string; area: Area | null; quantidade: number; duracao_s: number; criado_em: string };
  questoes: Questao[];
}

/** RF06 / RF13: monta o simulado na API e guarda no celular. Depois disso, funciona offline. */
export async function baixarSimulado(area: Area | 'todas', quantidade: number): Promise<SimuladoLocal> {
  const { simulado, questoes } = await api<SimuladoDaApi>('/api/simulados', {
    metodo: 'POST',
    corpo: { area, quantidade },
  });
  const local: SimuladoLocal = {
    ...simulado,
    questoes,
    iniciado_em: null,
    termina_em: null,
    finalizado_em: null,
    encerrado_por_tempo: false,
    marcadas: {},
    tempos: {},
    atual: 0,
    sincronizado: false,
  };
  await gravar('simulados', local);
  return local;
}

export async function listarSimulados(): Promise<SimuladoLocal[]> {
  const todos = await listar<SimuladoLocal>('simulados');
  return todos.sort((a, b) => b.criado_em.localeCompare(a.criado_em));
}

/** RF07: começa a contar. O cronômetro usa o horário de término, então não atrasa com o celular bloqueado. */
export function iniciarSimulado(simulado: SimuladoLocal): SimuladoLocal {
  if (simulado.iniciado_em) return simulado;
  const agora = Date.now();
  return { ...simulado, iniciado_em: new Date(agora).toISOString(), termina_em: agora + simulado.duracao_s * 1000 };
}

/** RF09: encerra o simulado e põe as respostas na fila de envio. */
export async function finalizarSimulado(simulado: SimuladoLocal, porTempo: boolean): Promise<SimuladoLocal> {
  if (simulado.finalizado_em) return simulado;
  const fim = porTempo && simulado.termina_em ? simulado.termina_em : Date.now();
  const final: SimuladoLocal = {
    ...simulado,
    finalizado_em: new Date(Math.min(fim, simulado.termina_em ?? fim)).toISOString(),
    encerrado_por_tempo: porTempo,
  };

  const porQuestao = new Map(final.questoes.map((q) => [q.id, q]));
  // RN05: só entram as marcações feitas até o fim do tempo
  const respostas: RespostaPendente[] = Object.entries(marcacoesValidas(final)).map(([questaoId, m]) => ({
    id: novoId(),
    questao_id: questaoId,
    simulado_id: final.id,
    alternativa: m.letra,
    tempo_s: Math.min(Math.round(final.tempos[questaoId] ?? 0), final.duracao_s),
    respondida_em: m.em,
  }));
  const atividades: Atividade[] = respostas.map((r) => ({
    id: r.id,
    em: r.respondida_em,
    tipo: 'questao',
    area: porQuestao.get(r.questao_id)!.area,
    correta: r.alternativa === porQuestao.get(r.questao_id)!.correta,
  }));

  // Simulado entregue e respostas na fila numa única transação: o envio nunca pega um sem o outro
  await gravarJunto([
    { loja: 'simulados', valores: [final] },
    { loja: 'fila', valores: respostas },
    { loja: 'atividades', valores: atividades },
  ]);
  void pedirEnvio();
  return final;
}

// ── Resumos ──

/** RF13: baixa todos os resumos para estudar sem internet. */
export async function baixarResumos(): Promise<Assunto[]> {
  const assuntos = await api<Assunto[]>('/api/conteudo/assuntos');
  await gravarVarios('assuntos', assuntos);
  await gravar('kv', new Date().toISOString(), 'assuntos_baixados_em');
  return assuntos;
}

export async function listarResumosBaixados(): Promise<Assunto[]> {
  return listar<Assunto>('assuntos');
}

/** RF15: marca ou desmarca um assunto como estudado. */
export async function marcarEstudado(assunto: Assunto, estudado: boolean, usuario: Usuario): Promise<Usuario> {
  const em = new Date().toISOString();
  await gravar('estudados', { assunto_id: assunto.id, estudado, em } satisfies MarcacaoEstudo);
  if (estudado) {
    await gravar('atividades', {
      id: `resumo-${assunto.id}-${em}`,
      em,
      tipo: 'resumo',
      area: assunto.area,
    } satisfies Atividade);
  }
  const lista = new Set(usuario.estudados);
  if (estudado) lista.add(assunto.id);
  else lista.delete(assunto.id);
  void pedirEnvio();
  return { ...usuario, estudados: [...lista] };
}

// ── Meta semanal (RF17 / RN07) ──

export async function definirDiasDeEstudo(dias: number, usuario: Usuario): Promise<Usuario> {
  await gravar('kv', dias, 'meta_pendente');
  void pedirEnvio();
  return { ...usuario, dias_de_estudo: dias };
}

/** Busca na API o progresso já enviado e guarda uma cópia para usar offline. */
export async function atualizarProgresso(): Promise<ProgressoServidor> {
  const desde = inicioDaSemana(new Date()).toISOString();
  const fuso = new Date().getTimezoneOffset();
  const progresso = await api<ProgressoServidor>(
    `/api/metas/progresso?desde=${encodeURIComponent(desde)}&fuso=${fuso}`,
  );
  await gravar('kv', { ...progresso, semanaDe: desde }, 'progresso');
  return progresso;
}

export async function progressoSalvo(): Promise<ProgressoServidor | undefined> {
  const salvo = await ler<ProgressoServidor & { semanaDe?: string }>('kv', 'progresso');
  if (!salvo) return undefined;
  // De outra semana: as áreas continuam valendo, mas os dias da semana não
  if (salvo.semanaDe !== inicioDaSemana(new Date()).toISOString()) {
    return { ...salvo, semana: { dias: [], respondidas: 0 } };
  }
  return salvo;
}

/** Calcula a meta no celular: junta o histórico local com o que veio da API. */
export async function calcularMeta(diasDeEstudo: number): Promise<Meta> {
  const inicio = inicioDaSemana(new Date()).getTime();
  const daSemana = (await listar<Atividade>('atividades')).filter((a) => new Date(a.em).getTime() >= inicio);
  const progresso = await progressoSalvo();
  const dias = new Set([...daSemana.map((a) => chaveDoDia(new Date(a.em))), ...(progresso?.semana.dias ?? [])]);
  const questoesLocais = daSemana.filter((a) => a.tipo === 'questao').length;
  const pendentes = (await listar<RespostaPendente>('fila')).length;
  const questoes = Math.max(questoesLocais, (progresso?.semana.respondidas ?? 0) + pendentes);
  return metaSemanal(diasDeEstudo, dias, questoes);
}

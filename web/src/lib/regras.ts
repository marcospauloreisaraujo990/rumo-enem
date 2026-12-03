// Regras usadas no celular, inclusive sem internet.
import { AREAS, type Area, type Letra, type SimuladoLocal } from '../tipos';

/** RN02: 200 s por questão (ritmo do 2º dia do ENEM). */
export const SEGUNDOS_POR_QUESTAO = 200;
export const TAMANHOS_SIMULADO = [10, 20, 45] as const;
/** RN07: cada dia de estudo da meta equivale a uma sessão de 10 questões. */
export const QUESTOES_POR_DIA = 10;

export function duracaoSimulado(quantidade: number): number {
  return quantidade * SEGUNDOS_POR_QUESTAO;
}

/** 2000 → "33:20"; 9000 → "2:30:00" */
export function formatarRelogio(segundos: number): string {
  const s = Math.max(0, Math.ceil(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

/** 95 → "1 min 35 s"; 4000 → "1 h 6 min" */
export function formatarDuracao(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m ? `${h} h ${m} min` : `${h} h`;
  const resto = s % 60;
  return resto ? `${m} min ${resto} s` : `${m} min`;
}

/** US07: cor do cronômetro. Alerta nos 5 minutos finais. */
export function estadoCronometro(restanteS: number): 'normal' | 'alerta' | 'perigo' {
  if (restanteS <= 60) return 'perigo';
  if (restanteS <= 300) return 'alerta';
  return 'normal';
}

export interface ItemResultado {
  questao: SimuladoLocal['questoes'][number];
  marcada: Letra | null;
  certa: boolean | null;
  tempo_s: number;
}

export interface Resultado {
  total: number;
  acertos: number;
  erros: number;
  brancos: number;
  percentual: number;
  tempoTotalS: number;
  tempoMedioS: number;
  porArea: { area: Area; acertos: number; total: number }[];
  itens: ItemResultado[];
}

/** Marcações válidas: só contam as feitas até o fim do tempo (RN05). */
export function marcacoesValidas(simulado: Pick<SimuladoLocal, 'marcadas' | 'termina_em'>) {
  return Object.fromEntries(
    Object.entries(simulado.marcadas).filter(
      ([, m]) => simulado.termina_em === null || new Date(m.em).getTime() <= simulado.termina_em,
    ),
  );
}

/** RF10: acertos, erros, em branco, tempo total, tempo médio (RN03) e acertos por área. */
export function calcularResultado(
  simulado: Pick<SimuladoLocal, 'questoes' | 'marcadas' | 'tempos' | 'iniciado_em' | 'finalizado_em' | 'termina_em'>,
): Resultado {
  const validas = marcacoesValidas(simulado);
  const itens: ItemResultado[] = simulado.questoes.map((questao) => {
    const marcada = validas[questao.id]?.letra ?? null;
    return {
      questao,
      marcada,
      certa: marcada === null ? null : marcada === questao.correta,
      tempo_s: Math.round(simulado.tempos[questao.id] ?? 0),
    };
  });

  const respondidos = itens.filter((i) => i.marcada !== null);
  const acertos = respondidos.filter((i) => i.certa).length;
  const inicio = simulado.iniciado_em ? new Date(simulado.iniciado_em).getTime() : 0;
  const fim = simulado.finalizado_em ? new Date(simulado.finalizado_em).getTime() : inicio;

  return {
    total: itens.length,
    acertos,
    erros: respondidos.length - acertos,
    brancos: itens.length - respondidos.length,
    percentual: itens.length ? Math.round((acertos * 100) / itens.length) : 0,
    tempoTotalS: Math.max(0, Math.round((fim - inicio) / 1000)),
    // RN03: o tempo médio considera só as questões respondidas
    tempoMedioS: respondidos.length
      ? Math.round(respondidos.reduce((soma, i) => soma + i.tempo_s, 0) / respondidos.length)
      : 0,
    porArea: AREAS.map(({ id }) => {
      const daArea = itens.filter((i) => i.questao.area === id);
      return { area: id, total: daArea.length, acertos: daArea.filter((i) => i.certa).length };
    }).filter((a) => a.total > 0),
    itens,
  };
}

/** Segunda-feira 00:00 (horário do celular) da semana da data. */
export function inicioDaSemana(data: Date): Date {
  const inicio = new Date(data);
  inicio.setHours(0, 0, 0, 0);
  inicio.setDate(inicio.getDate() - ((inicio.getDay() + 6) % 7));
  return inicio;
}

/** "2026-12-01" no horário do celular. */
export function chaveDoDia(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

export interface Meta {
  diasMeta: number;
  diasFeitos: number;
  questoesMeta: number;
  questoesFeitas: number;
  concluida: boolean;
}

/** RF17 / RN07: meta semanal proporcional aos dias que o aluno informou. */
export function metaSemanal(diasDeEstudo: number, diasComEstudo: Iterable<string>, questoesFeitas: number): Meta {
  const diasMeta = Math.min(7, Math.max(1, Math.round(diasDeEstudo)));
  const diasFeitos = new Set(diasComEstudo).size;
  return {
    diasMeta,
    diasFeitos,
    questoesMeta: diasMeta * QUESTOES_POR_DIA,
    questoesFeitas,
    concluida: diasFeitos >= diasMeta,
  };
}

/** "há 3 dias", "hoje", "ontem" */
export function tempoDesde(data: string | null, agora: Date = new Date()): string {
  if (!data) return 'nunca';
  const dias = Math.floor((inicioDoDia(agora) - inicioDoDia(new Date(data))) / 86_400_000);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  return `há ${dias} dias`;
}

function inicioDoDia(data: Date): number {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function diasDesde(data: string | null, agora: Date = new Date()): number | null {
  if (!data) return null;
  return Math.floor((inicioDoDia(agora) - inicioDoDia(new Date(data))) / 86_400_000);
}

// ── Banco de repertório ──

export const MINIMO_LIGACAO = 40;

/** O comentário só abre depois que o aluno marca um tema e escreve a ligação. */
export function podeConferir(escolhidos: readonly number[], ligacao: string): boolean {
  return escolhidos.length > 0 && ligacao.trim().length >= MINIMO_LIGACAO;
}

/** Compara os temas marcados com os que realmente servem. */
export function conferirTemas(serve: readonly boolean[], escolhidos: readonly number[]) {
  const total = serve.filter(Boolean).length;
  const acertos = escolhidos.filter((i) => serve[i]).length;
  const equivocados = escolhidos.length - acertos;
  return { total, acertos, equivocados, tudoCerto: acertos === total && equivocados === 0 };
}

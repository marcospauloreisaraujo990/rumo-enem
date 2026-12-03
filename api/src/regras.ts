// Regras de negócio da API (P1, seção 3.5). Funções puras: fáceis de testar.

export const AREAS = ['linguagens', 'humanas', 'natureza', 'matematica', 'redacao'] as const;
export type Area = (typeof AREAS)[number];

/** RN02: 200 s por questão, o ritmo do 2º dia do ENEM (300 min para 90 questões). */
export const SEGUNDOS_POR_QUESTAO = 200;

/** RF06: tamanhos de simulado oferecidos. */
export const TAMANHOS_SIMULADO = [10, 20, 45] as const;

/** Folga para diferenças de relógio entre a marcação e o fim do tempo (RN05). */
export const TOLERANCIA_FIM_S = 5;

/** RN02: duração total do simulado, em segundos. */
export function duracaoSimulado(quantidade: number): number {
  return quantidade * SEGUNDOS_POR_QUESTAO;
}

const LETRAS_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem I, O, 0 e 1, que confundem

/** RF02: código de convite com 6 caracteres, fácil de ditar em sala. */
export function gerarCodigoTurma(aleatorio: () => number = Math.random): string {
  let codigo = '';
  for (let i = 0; i < 6; i++) {
    codigo += LETRAS_CODIGO[Math.floor(aleatorio() * LETRAS_CODIGO.length)];
  }
  return codigo;
}

/** Embaralha uma cópia da lista (Fisher–Yates). */
export function embaralhar<T>(lista: readonly T[], aleatorio: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * RF06: escolhe as questões do simulado. Com "todas as áreas", reveza entre as áreas
 * para equilibrar. Se faltar questão, devolve as que houver.
 * O resultado sai agrupado por área, como na prova.
 */
export function distribuirPorArea(
  porArea: Partial<Record<Area, readonly string[]>>,
  quantidade: number,
  aleatorio: () => number = Math.random,
): string[] {
  const filas = AREAS.map((area) => ({ area, ids: embaralhar(porArea[area] ?? [], aleatorio) }));
  const escolhidas: Record<string, string[]> = {};
  let total = 0;
  let restouAlguma = true;

  while (total < quantidade && restouAlguma) {
    restouAlguma = false;
    for (const fila of filas) {
      if (total >= quantidade) break;
      const id = fila.ids.shift();
      if (id === undefined) continue;
      (escolhidas[fila.area] ??= []).push(id);
      total++;
      restouAlguma = true;
    }
  }

  return AREAS.flatMap((area) => escolhidas[area] ?? []);
}

/**
 * RN05: a resposta só conta se foi marcada até o fim do tempo do simulado.
 * Respostas da prática livre (sem simulado) sempre contam.
 */
export function respostaConta(
  respondidaEm: Date,
  iniciadoEm: Date | null,
  duracaoS: number | null,
  toleranciaS: number = TOLERANCIA_FIM_S,
): boolean {
  if (!iniciadoEm || duracaoS === null) return true;
  const fim = iniciadoEm.getTime() + (duracaoS + toleranciaS) * 1000;
  return respondidaEm.getTime() <= fim;
}

/** Redação: notas possíveis em cada uma das 5 competências do ENEM. */
export const NOTAS_COMPETENCIA = [0, 40, 80, 120, 160, 200] as const;

/** Redação: confere se são 5 notas válidas (0 a 200, de 40 em 40). */
export function notasValidas(notas: readonly number[]): boolean {
  return notas.length === 5 && notas.every((n) => (NOTAS_COMPETENCIA as readonly number[]).includes(n));
}

/** Redação: nota final, de 0 a 1000. */
export function notaTotal(notas: readonly number[] | null): number | null {
  if (!notas) return null;
  return notas.reduce((soma, n) => soma + n, 0);
}

/** Percentual inteiro de 0 a 100, ou null quando não há respostas. */
export function percentual(acertos: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((acertos * 100) / total);
}

export interface LinhaAlunoArea {
  aluno_id: number;
  nome: string;
  area: Area;
  respondidas: number;
  acertos: number;
}

export interface AlunoReforco {
  aluno_id: number;
  nome: string;
  respondidas: number;
  percentual: number;
}

/**
 * RF16: por área, os alunos com menor percentual de acerto.
 * Só entra quem respondeu pelo menos `minimoRespostas` questões da área.
 */
export function alunosParaReforco(
  linhas: readonly LinhaAlunoArea[],
  minimoRespostas = 3,
  limitePorArea = 3,
): Record<Area, AlunoReforco[]> {
  const resultado = Object.fromEntries(AREAS.map((area) => [area, [] as AlunoReforco[]])) as Record<
    Area,
    AlunoReforco[]
  >;

  for (const linha of linhas) {
    if (linha.respondidas < minimoRespostas) continue;
    resultado[linha.area]?.push({
      aluno_id: linha.aluno_id,
      nome: linha.nome,
      respondidas: linha.respondidas,
      percentual: percentual(linha.acertos, linha.respondidas) ?? 0,
    });
  }

  for (const area of AREAS) {
    resultado[area] = resultado[area]
      .sort((a, b) => a.percentual - b.percentual || b.respondidas - a.respondidas || a.nome.localeCompare(b.nome))
      .slice(0, limitePorArea);
  }
  return resultado;
}

export type Area = 'linguagens' | 'humanas' | 'natureza' | 'matematica' | 'redacao';
export type Letra = 'A' | 'B' | 'C' | 'D' | 'E';
export type Perfil = 'aluno' | 'professor' | 'coordenacao';

export const LETRAS: Letra[] = ['A', 'B', 'C', 'D', 'E'];

export const AREAS: { id: Area; nome: string; curto: string; cor: string }[] = [
  { id: 'linguagens', nome: 'Linguagens', curto: 'Ling.', cor: '#B4235A' },
  { id: 'humanas', nome: 'Ciências Humanas', curto: 'Hum.', cor: '#A04A06' },
  { id: 'natureza', nome: 'Ciências da Natureza', curto: 'Nat.', cor: '#0F766E' },
  { id: 'matematica', nome: 'Matemática', curto: 'Mat.', cor: '#4338CA' },
  { id: 'redacao', nome: 'Redação', curto: 'Red.', cor: '#0E7490' },
];

export function nomeDaArea(area: Area | null | undefined): string {
  return AREAS.find((a) => a.id === area)?.nome ?? 'Todas as áreas';
}

export function corDaArea(area: Area): string {
  return AREAS.find((a) => a.id === area)?.cor ?? '#13244F';
}

export interface Turma {
  id: number;
  nome: string;
  codigo: string;
}

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  perfil: Perfil;
  dias_de_estudo: number | null;
  turma: Turma | null;
  estudados: string[];
}

export interface Sessao {
  token: string;
  usuario: Usuario;
}

export interface Assunto {
  id: string;
  area: Area;
  titulo: string;
  resumo: string;
  pontos: string[];
  formula: string | null;
  dica: string | null;
  minutos: number;
}

export interface Questao {
  id: string;
  assunto_id: string;
  area: Area;
  assunto: string;
  enunciado: string;
  alternativas: string[];
  correta: Letra;
  resolucao: string;
  situacao_campo: boolean;
}

/** Simulado guardado no celular (IndexedDB). Tudo o que o aluno faz fica aqui até ser enviado. */
export interface SimuladoLocal {
  id: string;
  area: Area | null;
  quantidade: number;
  duracao_s: number;
  criado_em: string;
  questoes: Questao[];
  iniciado_em: string | null;
  /** RF07: horário de término, em ms. O cronômetro é calculado a partir dele. */
  termina_em: number | null;
  finalizado_em: string | null;
  encerrado_por_tempo: boolean;
  /** Última alternativa marcada em cada questão e quando foi marcada. */
  marcadas: Record<string, { letra: Letra; em: string }>;
  /** RF08: segundos gastos em cada questão. */
  tempos: Record<string, number>;
  atual: number;
  sincronizado: boolean;
}

/** Resposta na fila de envio (RF14). O id é gerado no celular (RNF09). */
export interface RespostaPendente {
  id: string;
  questao_id: string;
  simulado_id: string | null;
  alternativa: Letra;
  tempo_s: number;
  respondida_em: string;
}

/** Registro local de estudo, usado na meta semanal (RN07: funciona sem internet). */
export interface Atividade {
  id: string;
  em: string;
  tipo: 'questao' | 'resumo';
  area: Area;
  correta?: boolean;
}

export interface MarcacaoEstudo {
  assunto_id: string;
  estudado: boolean;
  em: string;
}

export interface ProgressoServidor {
  dias_de_estudo: number | null;
  areas: { area: Area; respondidas: number; acertos: number; percentual: number | null }[];
  semana: { dias: string[]; respondidas: number };
}

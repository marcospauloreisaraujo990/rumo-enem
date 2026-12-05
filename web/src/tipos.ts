export type Area = 'linguagens' | 'humanas' | 'natureza' | 'matematica' | 'redacao';
export type Letra = 'A' | 'B' | 'C' | 'D' | 'E';
export type Perfil = 'aluno' | 'professor' | 'coordenacao';

export const LETRAS: Letra[] = ['A', 'B', 'C', 'D', 'E'];

export const AREAS: { id: Area; nome: string; curto: string; cor: string }[] = [
  { id: 'linguagens', nome: 'Linguagens', curto: 'Ling.', cor: '#2563EB' },
  { id: 'humanas', nome: 'Ciências Humanas', curto: 'Hum.', cor: '#3B7BF6' },
  { id: 'natureza', nome: 'Ciências da Natureza', curto: 'Nat.', cor: '#0D9488' },
  { id: 'matematica', nome: 'Matemática', curto: 'Mat.', cor: '#9333EA' },
  { id: 'redacao', nome: 'Redação', curto: 'Red.', cor: '#F5A800' },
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

/** Competências da redação do ENEM, na ordem da correção. */
export const COMPETENCIAS: { numero: 1 | 2 | 3 | 4 | 5; nome: string; resumo: string }[] = [
  { numero: 1, nome: 'Escrita formal', resumo: 'Norma formal da língua portuguesa' },
  { numero: 2, nome: 'Tema e tipo de texto', resumo: 'Entender o tema e escrever um texto dissertativo-argumentativo' },
  { numero: 3, nome: 'Argumentação', resumo: 'Selecionar, organizar e explicar as ideias' },
  { numero: 4, nome: 'Coesão', resumo: 'Ligar frases e parágrafos' },
  { numero: 5, nome: 'Proposta de intervenção', resumo: 'Solução detalhada que respeita os direitos humanos' },
];

/** Notas possíveis em cada competência. */
export const NOTAS_COMPETENCIA = [0, 40, 80, 120, 160, 200] as const;

export interface CorrecaoRedacao {
  notas: number[];
  total: number;
  comentario: string | null;
  corrigida_em: string;
}

/** Redação guardada no celular. Fica aqui do rascunho até a correção chegar. */
export interface RedacaoLocal {
  id: string;
  tema: string;
  texto: string;
  criada_em: string;
  atualizada_em: string;
  /** Quando o aluno tocou em "Enviar ao professor". Depois disso o texto não muda. */
  enviada_em: string | null;
  /** true quando a API confirmou o recebimento. */
  sincronizada: boolean;
  /** Motivo quando a API recusou o envio: a redação volta a ser rascunho para corrigir e reenviar. */
  recusada?: string | null;
  correcao: CorrecaoRedacao | null;
}

export interface ProgressoServidor {
  dias_de_estudo: number | null;
  areas: { area: Area; respondidas: number; acertos: number; percentual: number | null }[];
  semana: { dias: string[]; respondidas: number };
}

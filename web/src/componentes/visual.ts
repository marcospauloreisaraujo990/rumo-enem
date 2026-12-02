// Escolhas puramente visuais ligadas ao conteúdo (ícones por área e por resumo).
import type { Area } from '../tipos';
import type { NomeIcone } from './Icone';

const ICONE_DA_AREA: Record<Area, NomeIcone> = {
  linguagens: 'livroAberto',
  humanas: 'turma',
  natureza: 'frasco',
  matematica: 'calculadora',
  redacao: 'lapis',
};

const ICONE_DO_ASSUNTO: Record<string, NomeIcone> = {
  'l-funcoes': 'livroAberto',
  'l-conectivos': 'corrente',
  'l-variacao': 'balao',
  'l-generos': 'letras',
  'l-figuras': 'lapis',
  'h-abolicao': 'globo',
  'h-vargas': 'coluna',
  'h-urbanizacao': 'predios',
  'h-clima': 'termometro',
  'h-contratualistas': 'balanca',
  'n-ecologia': 'broto',
  'n-bioenergetica': 'sol',
  'n-cinematica': 'velocimetro',
  'n-eletricidade': 'raio',
  'n-ph': 'frasco',
  'n-calor': 'termometro',
  'm-porcentagem': 'porcentagem',
  'm-estatistica': 'grafico',
  'm-volumes': 'cubo',
  'm-proporcao': 'regua',
  'm-probabilidade': 'dado',
  'r-estrutura': 'documento',
  'r-competencias': 'trofeu',
  'r-intervencao': 'lampada',
};

export function iconeDaArea(area: Area): NomeIcone {
  return ICONE_DA_AREA[area];
}

/** Resumos novos que ainda não têm ícone próprio usam o ícone da área. */
export function iconeDoAssunto(id: string, area: Area): NomeIcone {
  return ICONE_DO_ASSUNTO[id] ?? ICONE_DA_AREA[area];
}

/** Iniciais para o avatar: "Walterdes Machado Batista Júnior" → "WJ". */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  const primeira = partes[0].charAt(0);
  const ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : '';
  return (primeira + ultima).toUpperCase();
}

/** Comparação sem acento e sem maiúsculas, para a busca. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

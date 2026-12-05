// Redações do aluno. Tudo fica no IndexedDB, então dá para escrever sem internet.
// Ao tocar em "Enviar ao professor", a redação entra na fila de sincronização,
// como as respostas (RF14): vai sozinha quando o sinal voltar.
import { novoId } from '../lib/id';
import type { CorrecaoRedacao, RedacaoLocal } from '../tipos';
import { api } from './api';
import { apagar, gravar, ler, listar } from './banco-local';
import { pedirEnvio } from './sincronizacao';

/** Os mesmos limites que a API confere (api/src/modulos/sincronizacao/rotas.ts). */
export const LIMITES_REDACAO = { temaMin: 3, temaMax: 200, textoMax: 6000 } as const;

/** Temas para treinar, ligados à realidade do campo e do interior. */
export const TEMAS_SUGERIDOS = [
  'Desafios para a permanência dos jovens no campo',
  'Caminhos para ampliar o acesso à internet na zona rural',
  'A importância da agricultura familiar para a alimentação no Brasil',
  'Desafios para garantir o transporte escolar nas comunidades rurais',
  'O uso consciente da água em tempos de seca',
  'Valorização da cultura e dos saberes das comunidades tradicionais',
];

export async function listarRedacoes(): Promise<RedacaoLocal[]> {
  const todas = await listar<RedacaoLocal>('redacoes');
  return todas.sort((a, b) => b.atualizada_em.localeCompare(a.atualizada_em));
}

export function lerRedacao(id: string): Promise<RedacaoLocal | undefined> {
  return ler<RedacaoLocal>('redacoes', id);
}

export async function novaRedacao(tema = ''): Promise<RedacaoLocal> {
  const agora = new Date().toISOString();
  const redacao: RedacaoLocal = {
    id: novoId(),
    tema,
    texto: '',
    criada_em: agora,
    atualizada_em: agora,
    enviada_em: null,
    sincronizada: false,
    correcao: null,
  };
  await gravar('redacoes', redacao);
  return redacao;
}

/** Salva o rascunho. Depois de enviada, a redação não muda mais. */
export async function salvarRascunho(id: string, mudancas: { tema?: string; texto?: string }): Promise<void> {
  const atual = await lerRedacao(id);
  if (!atual || atual.enviada_em) return;
  await gravar('redacoes', { ...atual, ...mudancas, atualizada_em: new Date().toISOString() });
}

export async function apagarRascunho(id: string): Promise<void> {
  const atual = await lerRedacao(id);
  if (atual && !atual.enviada_em) await apagar('redacoes', id);
}

/** Motivo para não enviar ainda, ou null quando pode enviar. */
export function motivoParaNaoEnviar(r: Pick<RedacaoLocal, 'tema' | 'texto'>, temTurma: boolean): string | null {
  if (!temTurma) return 'Entre numa turma (em Conta) para enviar ao professor.';
  if (r.tema.trim().length < LIMITES_REDACAO.temaMin) return 'Escreva o tema da redação.';
  if (r.tema.trim().length > LIMITES_REDACAO.temaMax) return 'O tema está longo demais.';
  if (!r.texto.trim()) return 'Escreva o texto antes de enviar.';
  if (r.texto.length > LIMITES_REDACAO.textoMax) return 'O texto passou do limite de caracteres.';
  return null;
}

/**
 * Motivo da recusa para mostrar no rascunho, com ponto final, ou null quando não há recusa.
 * A redação recusada pela API volta a ser rascunho (ver servicos/sincronizacao.ts).
 */
export function motivoDaRecusa(r: Pick<RedacaoLocal, 'recusada' | 'enviada_em'>): string | null {
  const motivo = r.recusada?.trim();
  if (!motivo || r.enviada_em) return null;
  return /[.!?]$/.test(motivo) ? motivo : `${motivo}.`;
}

export async function enviarRedacao(id: string): Promise<void> {
  const atual = await lerRedacao(id);
  if (!atual || atual.enviada_em) return;
  const agora = new Date().toISOString();
  await gravar('redacoes', {
    ...atual,
    tema: atual.tema.trim(),
    enviada_em: agora,
    atualizada_em: agora,
    recusada: null,
  });
  await pedirEnvio();
}

interface RedacaoServidor {
  id: string;
  tema: string;
  texto: string;
  escrita_em: string;
  notas: number[] | null;
  total: number | null;
  comentario: string | null;
  corrigida_em: string | null;
}

/**
 * Busca as correções na API e guarda no celular, para ver depois sem internet.
 * Redações enviadas de outro celular também aparecem.
 */
export async function baixarCorrecoes(): Promise<void> {
  const doServidor = await api<RedacaoServidor[]>('/api/redacoes');
  for (const r of doServidor) {
    const correcao: CorrecaoRedacao | null =
      r.notas && r.corrigida_em
        ? { notas: r.notas, total: r.total ?? 0, comentario: r.comentario, corrigida_em: r.corrigida_em }
        : null;
    const atual = await lerRedacao(r.id);
    if (atual) {
      if (JSON.stringify(atual.correcao) !== JSON.stringify(correcao) || !atual.sincronizada) {
        await gravar('redacoes', { ...atual, sincronizada: true, correcao });
      }
    } else {
      await gravar('redacoes', {
        id: r.id,
        tema: r.tema,
        texto: r.texto,
        criada_em: r.escrita_em,
        atualizada_em: r.escrita_em,
        enviada_em: r.escrita_em,
        sincronizada: true,
        correcao,
      } satisfies RedacaoLocal);
    }
  }
}

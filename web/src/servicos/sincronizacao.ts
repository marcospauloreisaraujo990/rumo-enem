// Envio da fila offline para a API (US13 · RF14 · RNF09).
// 1. Cada resposta entra na fila do IndexedDB com um id único gerado no celular.
// 2. Quando há internet, a fila vai para POST /api/sync.
// 3. A API grava cada resposta uma única vez e devolve os ids confirmados.
// 4. Só então apagamos da fila. Se cair no meio, nada se perde: reenviar não duplica.
// O service worker (public/sw.js) faz o mesmo em segundo plano, com o app fechado.
import type { MarcacaoEstudo, RespostaPendente, Sessao, SimuladoLocal } from '../tipos';
import { api, SemInternet } from './api';
import { apagar, apagarVarios, contar, gravar, ler, lerParaEnvio, listar } from './banco-local';
import { pedirSincronizacaoEmSegundoPlano } from './pwa';

interface RetornoSync {
  respostas: { confirmadas: string[]; rejeitadas: string[] };
  simulados: string[];
  estudados: string[];
}

const ouvintes = new Set<() => void>();

/** Avisa as telas que a fila mudou (para atualizar o contador de pendências). */
export function aoMudarPendencias(funcao: () => void): () => void {
  ouvintes.add(funcao);
  return () => ouvintes.delete(funcao);
}

export function avisarMudanca() {
  for (const funcao of ouvintes) funcao();
}

export async function contarPendencias(): Promise<number> {
  const [respostas, simulados, estudados, meta] = await Promise.all([
    contar('fila'),
    listar<SimuladoLocal>('simulados'),
    contar('estudados'),
    ler<number>('kv', 'meta_pendente'),
  ]);
  return respostas + simulados.filter((s) => s.finalizado_em && !s.sincronizado).length + estudados + (meta ? 1 : 0);
}

let emAndamento: Promise<number | null> | null = null;

/** Envia tudo o que está pendente. Devolve quantas respostas foram confirmadas, ou null sem internet. */
export function sincronizar(): Promise<number | null> {
  emAndamento ??= enviar().finally(() => {
    emAndamento = null;
    avisarMudanca();
  });
  return emAndamento;
}

async function enviar(): Promise<number | null> {
  // Uma "foto" do banco local tirada de uma vez só (ver lerParaEnvio)
  const foto = await lerParaEnvio<Sessao, RespostaPendente, SimuladoLocal, MarcacaoEstudo>();
  if (!foto.sessao || foto.sessao.usuario.perfil !== 'aluno') return 0;

  const respostas = foto.fila.slice(0, 2000);
  const simulados = foto.simulados.filter((s) => s.finalizado_em && !s.sincronizado);
  const estudados = foto.estudados;
  const dias = foto.meta;
  if (!respostas.length && !simulados.length && !estudados.length && dias === undefined) return 0;

  let retorno: RetornoSync;
  try {
    retorno = await api<RetornoSync>('/api/sync', {
      metodo: 'POST',
      corpo: {
        respostas,
        simulados: simulados.map((s) => ({
          id: s.id,
          iniciado_em: s.iniciado_em,
          finalizado_em: s.finalizado_em,
          encerrado_por_tempo: s.encerrado_por_tempo,
        })),
        estudados,
        ...(dias !== undefined ? { dias_de_estudo: dias } : {}),
      },
    });
  } catch (erro) {
    if (erro instanceof SemInternet) return null;
    throw erro;
  }

  await apagarVarios('fila', [...retorno.respostas.confirmadas, ...retorno.respostas.rejeitadas]);

  // A API já respondeu: marcamos os simulados como enviados (RN06: agora entram no painel)
  for (const simulado of simulados) {
    const atual = await ler<SimuladoLocal>('simulados', simulado.id);
    if (atual) await gravar('simulados', { ...atual, sincronizado: true });
  }

  // Só apaga a marcação se o aluno não mudou de ideia enquanto enviava
  for (const enviada of estudados) {
    const atual = await ler<MarcacaoEstudo>('estudados', enviada.assunto_id);
    if (atual && atual.em === enviada.em) await apagar('estudados', enviada.assunto_id);
  }
  if (dias !== undefined && (await ler<number>('kv', 'meta_pendente')) === dias) {
    await apagar('kv', 'meta_pendente');
  }

  return retorno.respostas.confirmadas.length;
}

/** Chame depois de colocar algo na fila. Com internet envia já; sem internet, agenda no service worker. */
export async function pedirEnvio() {
  avisarMudanca();
  if (navigator.onLine) {
    try {
      const resultado = await sincronizar();
      if (resultado !== null) return;
    } catch (erro) {
      console.warn('Falha ao enviar a fila', erro);
    }
  }
  await pedirSincronizacaoEmSegundoPlano();
}

/** Tenta enviar ao abrir o app, quando a internet volta, ao voltar para o app e a cada minuto. */
export function iniciarSincronizacaoAutomatica(): () => void {
  const tentar = () => {
    if (!navigator.onLine) return;
    sincronizar().catch((erro) => console.warn('Falha ao enviar a fila', erro));
  };
  const aoVoltar = () => {
    if (document.visibilityState === 'visible') tentar();
  };
  const aoMensagem = (evento: MessageEvent) => {
    if (evento.data?.tipo === 'sincronizado') avisarMudanca();
  };

  window.addEventListener('online', tentar);
  document.addEventListener('visibilitychange', aoVoltar);
  navigator.serviceWorker?.addEventListener('message', aoMensagem);
  const intervalo = window.setInterval(tentar, 60_000);
  tentar();

  return () => {
    window.removeEventListener('online', tentar);
    document.removeEventListener('visibilitychange', aoVoltar);
    navigator.serviceWorker?.removeEventListener('message', aoMensagem);
    window.clearInterval(intervalo);
  };
}

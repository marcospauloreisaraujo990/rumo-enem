// De quem são os dados guardados no celular (fila de envio, rascunhos, progresso).
// Separado de sessao.tsx para poder testar sem React e sem IndexedDB.
import type { apagar, gravar, ler, limparTudo } from '../servicos/banco-local';
import type { Sessao } from '../tipos';

export interface BancoConta {
  ler: typeof ler;
  gravar: typeof gravar;
  apagar: typeof apagar;
  limparTudo: typeof limparTudo;
}

/** Id do último usuário que entrou neste celular (fica mesmo depois de a sessão vencer). */
const CHAVE_DONO = 'dono';

export const AVISO_SESSAO_EXPIRADA = 'Sua sessão expirou, entre de novo.';

/**
 * Sessão vencida: tira só o login. A fila e os rascunhos ficam guardados para
 * serem enviados quando o mesmo usuário entrar de novo.
 */
export async function encerrarSessaoVencida(banco: BancoConta): Promise<void> {
  const salva = await banco.ler<Sessao>('kv', 'sessao');
  if (salva) await banco.gravar('kv', salva.usuario.id, CHAVE_DONO);
  await banco.apagar('kv', 'sessao');
}

/** Antes de guardar a nova sessão: se os dados no celular são de outra conta, apaga tudo. */
export async function guardarEntrada(banco: BancoConta, nova: Sessao): Promise<void> {
  const dono = (await banco.ler<number>('kv', CHAVE_DONO)) ?? (await banco.ler<Sessao>('kv', 'sessao'))?.usuario.id;
  if (dono !== undefined && dono !== nova.usuario.id) await banco.limparTudo();
  await banco.gravar('kv', nova.usuario.id, CHAVE_DONO);
  await banco.gravar('kv', nova, 'sessao');
}

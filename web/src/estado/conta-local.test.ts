import { describe, expect, it } from 'vitest';
import type { Sessao } from '../tipos';
import { encerrarSessaoVencida, guardarEntrada, type BancoConta } from './conta-local';

/** Banco do celular de mentira: um Map por loja. */
function bancoFalso() {
  const lojas = new Map<string, Map<IDBValidKey, unknown>>();
  const loja = (nome: string) => {
    if (!lojas.has(nome)) lojas.set(nome, new Map());
    return lojas.get(nome)!;
  };
  const banco = {
    ler: async (nome: string, chave: IDBValidKey) => loja(nome).get(chave),
    gravar: async (nome: string, valor: unknown, chave?: IDBValidKey) => {
      loja(nome).set(chave!, valor);
    },
    apagar: async (nome: string, chave: IDBValidKey) => {
      loja(nome).delete(chave);
    },
    limparTudo: async () => {
      lojas.clear();
    },
  } as unknown as BancoConta;
  return { banco, loja };
}

const sessao = (id: number, token = `token-${id}`): Sessao => ({
  token,
  usuario: {
    id,
    nome: `Aluno ${id}`,
    email: `a${id}@escola.br`,
    perfil: 'aluno',
    dias_de_estudo: null,
    turma: null,
    estudados: [],
  },
});

/** Celular com a sessão do aluno 1 e uma resposta e um rascunho esperando envio. */
async function celularComPendencias() {
  const falso = bancoFalso();
  await guardarEntrada(falso.banco, sessao(1));
  falso.loja('fila').set('r1', { id: 'r1' });
  falso.loja('redacoes').set('d1', { id: 'd1', texto: 'rascunho' });
  return falso;
}

describe('Sessão vencida', () => {
  it('tira só o login e mantém a fila e os rascunhos', async () => {
    const { banco, loja } = await celularComPendencias();
    await encerrarSessaoVencida(banco);
    expect(loja('kv').get('sessao')).toBeUndefined();
    expect(loja('fila').size).toBe(1);
    expect(loja('redacoes').get('d1')).toEqual({ id: 'd1', texto: 'rascunho' });
  });

  it('o mesmo usuário entra de novo e as pendências continuam lá para enviar', async () => {
    const { banco, loja } = await celularComPendencias();
    await encerrarSessaoVencida(banco);
    await guardarEntrada(banco, sessao(1, 'token-novo'));
    expect(loja('fila').size).toBe(1);
    expect(loja('redacoes').size).toBe(1);
    expect((loja('kv').get('sessao') as Sessao).token).toBe('token-novo');
  });

  it('outro usuário entra: apaga tudo do anterior antes', async () => {
    const { banco, loja } = await celularComPendencias();
    await encerrarSessaoVencida(banco);
    await guardarEntrada(banco, sessao(2));
    expect(loja('fila').size).toBe(0);
    expect(loja('redacoes').size).toBe(0);
    expect((loja('kv').get('sessao') as Sessao).usuario.id).toBe(2);
  });
});

describe('Entrar', () => {
  it('no celular vazio só guarda a sessão', async () => {
    const { banco, loja } = bancoFalso();
    await guardarEntrada(banco, sessao(1));
    expect((loja('kv').get('sessao') as Sessao).usuario.id).toBe(1);
  });

  it('reconhece o dono pela sessão salva antes desta versão (sem a chave dono)', async () => {
    const { banco, loja } = bancoFalso();
    loja('kv').set('sessao', sessao(1));
    loja('fila').set('r1', { id: 'r1' });
    await guardarEntrada(banco, sessao(2));
    expect(loja('fila').size).toBe(0);
  });
});

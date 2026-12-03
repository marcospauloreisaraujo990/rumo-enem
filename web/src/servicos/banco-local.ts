// IndexedDB: o "banco" dentro do celular. É o que permite estudar sem internet (RF13, RF14).
// O service worker (public/sw.js) abre este mesmo banco para enviar a fila em segundo plano.

const NOME = 'rumo-enem';
const VERSAO = 2; // 2: loja de redações

/** Lojas e suas chaves. Se mudar algo aqui, mude também no public/sw.js. */
const LOJAS = {
  kv: null, // pares chave/valor: sessao, meta_pendente, progresso, pratica...
  simulados: 'id', // simulados baixados e o que o aluno marcou
  assuntos: 'id', // resumos baixados
  fila: 'id', // respostas esperando envio
  estudados: 'assunto_id', // assuntos marcados/desmarcados esperando envio
  atividades: 'id', // histórico local para a meta semanal
  redacoes: 'id', // redações: rascunhos, enviadas e corrigidas
} as const;

export type Loja = keyof typeof LOJAS;
export const TODAS_AS_LOJAS = Object.keys(LOJAS) as Loja[];

let conexao: Promise<IDBDatabase> | null = null;

function abrirBanco(): Promise<IDBDatabase> {
  conexao ??= new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(NOME, VERSAO);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      for (const [loja, chave] of Object.entries(LOJAS)) {
        if (!db.objectStoreNames.contains(loja)) {
          db.createObjectStore(loja, chave ? { keyPath: chave } : undefined);
        }
      }
    };
    pedido.onsuccess = () => {
      const db = pedido.result;
      db.onversionchange = () => {
        db.close();
        conexao = null;
      };
      resolver(db);
    };
    pedido.onerror = () => {
      conexao = null;
      rejeitar(pedido.error);
    };
  });
  return conexao;
}

async function transacao<T>(
  loja: Loja,
  modo: IDBTransactionMode,
  acao: (objeto: IDBObjectStore) => IDBRequest | void,
): Promise<T> {
  const db = await abrirBanco();
  return new Promise<T>((resolver, rejeitar) => {
    const tx = db.transaction(loja, modo);
    const pedido = acao(tx.objectStore(loja));
    tx.oncomplete = () => resolver((pedido ? pedido.result : undefined) as T);
    tx.onerror = () => rejeitar(tx.error);
    tx.onabort = () => rejeitar(tx.error);
  });
}

export function ler<T>(loja: Loja, chave: IDBValidKey): Promise<T | undefined> {
  return transacao<T | undefined>(loja, 'readonly', (o) => o.get(chave));
}

export function listar<T>(loja: Loja): Promise<T[]> {
  return transacao<T[]>(loja, 'readonly', (o) => o.getAll());
}

export function contar(loja: Loja): Promise<number> {
  return transacao<number>(loja, 'readonly', (o) => o.count());
}

/** Grava um valor. Nas lojas com chave própria (keyPath), não passe `chave`. */
export function gravar(loja: Loja, valor: unknown, chave?: IDBValidKey): Promise<void> {
  return transacao<void>(loja, 'readwrite', (o) => {
    o.put(valor, LOJAS[loja] ? undefined : chave);
  });
}

export function gravarVarios(loja: Loja, valores: unknown[]): Promise<void> {
  return transacao<void>(loja, 'readwrite', (o) => {
    for (const valor of valores) o.put(valor);
  });
}

export function apagar(loja: Loja, chave: IDBValidKey): Promise<void> {
  return transacao<void>(loja, 'readwrite', (o) => {
    o.delete(chave);
  });
}

export function apagarVarios(loja: Loja, chaves: IDBValidKey[]): Promise<void> {
  if (!chaves.length) return Promise.resolve();
  return transacao<void>(loja, 'readwrite', (o) => {
    for (const chave of chaves) o.delete(chave);
  });
}

/** Grava em várias lojas numa única transação: ou grava tudo, ou nada. */
export async function gravarJunto(gravacoes: { loja: Loja; valores: unknown[] }[]): Promise<void> {
  const db = await abrirBanco();
  return new Promise((resolver, rejeitar) => {
    const tx = db.transaction(
      gravacoes.map((g) => g.loja),
      'readwrite',
    );
    for (const { loja, valores } of gravacoes) {
      for (const valor of valores) tx.objectStore(loja).put(valor);
    }
    tx.oncomplete = () => resolver();
    tx.onerror = () => rejeitar(tx.error);
    tx.onabort = () => rejeitar(tx.error);
  });
}

/**
 * Lê numa única transação tudo o que vai para o envio. Assim o envio nunca pega um
 * simulado já entregue sem as respostas dele (as duas coisas são gravadas juntas).
 */
export async function lerParaEnvio<S, F, Si, E, R>(): Promise<{
  sessao: S | undefined;
  meta: number | undefined;
  fila: F[];
  simulados: Si[];
  estudados: E[];
  redacoes: R[];
}> {
  const db = await abrirBanco();
  return new Promise((resolver, rejeitar) => {
    const tx = db.transaction(['kv', 'fila', 'simulados', 'estudados', 'redacoes'], 'readonly');
    const sessao = tx.objectStore('kv').get('sessao');
    const meta = tx.objectStore('kv').get('meta_pendente');
    const fila = tx.objectStore('fila').getAll();
    const simulados = tx.objectStore('simulados').getAll();
    const estudados = tx.objectStore('estudados').getAll();
    const redacoes = tx.objectStore('redacoes').getAll();
    tx.oncomplete = () =>
      resolver({
        sessao: sessao.result,
        meta: meta.result,
        fila: fila.result,
        simulados: simulados.result,
        estudados: estudados.result,
        redacoes: redacoes.result,
      });
    tx.onerror = () => rejeitar(tx.error);
  });
}

/** Apaga tudo (ao sair da conta, para o próximo aluno no mesmo celular não ver nada). */
export async function limparTudo(): Promise<void> {
  for (const loja of TODAS_AS_LOJAS) {
    await transacao<void>(loja, 'readwrite', (o) => {
      o.clear();
    });
  }
}

/* Service worker do Rumo ENEM
 * 1. Guarda os arquivos do app no cache: o app abre mesmo sem internet (RNF03).
 * 2. Envia a fila de respostas quando a internet volta, mesmo com o app fechado (RF14, US13).
 *    Usa a Background Sync API (Chrome no Android). Nos outros navegadores, o próprio app envia.
 * O conteúdo (simulados e resumos) fica no IndexedDB, não neste cache.
 */
const CACHE = 'rumo-enem-v3';
const API = new URL(self.location.href).searchParams.get('api') || '';

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(['/', '/manifest.webmanifest', '/icon.svg', '/fontes/inter-latin.woff2']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      for (const nome of await caches.keys()) {
        if (nome !== CACHE) await caches.delete(nome);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  const url = new URL(pedido.url);
  if (pedido.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Páginas: tenta a rede (versão nova) e, sem internet, usa a cópia salva
  if (pedido.mode === 'navigate') {
    evento.respondWith(
      fetch(pedido)
        .then((resposta) => {
          const copia = resposta.clone();
          caches.open(CACHE).then((cache) => cache.put('/', copia));
          return resposta;
        })
        .catch(async () => (await caches.match('/')) || Response.error()),
    );
    return;
  }

  // Arquivos (JS, CSS, ícones, fonte): usa o cache e, se não tiver, busca e guarda
  evento.respondWith(
    // ignoreVary: o servidor responde com "Vary: Origin" e o navegador pede os módulos com
    // cabeçalhos diferentes dos que foram guardados; sem isso o JS e o CSS não saem do cache offline.
    caches.match(pedido, { ignoreVary: true }).then(
      (salvo) =>
        salvo ||
        fetch(pedido).then((resposta) => {
          if (resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE).then((cache) => cache.put(pedido, copia));
          }
          return resposta;
        }),
    ),
  );
});

self.addEventListener('message', (evento) => {
  const dados = evento.data || {};
  if (dados.tipo === 'guardar' && Array.isArray(dados.urls)) {
    evento.waitUntil(
      caches.open(CACHE).then((cache) => Promise.all(dados.urls.map((u) => cache.add(u).catch(() => undefined)))),
    );
  }
  if (dados.tipo === 'sincronizar') evento.waitUntil(enviarPendencias().catch(() => undefined));
});

self.addEventListener('sync', (evento) => {
  if (evento.tag === 'enviar-pendencias') evento.waitUntil(enviarPendencias());
});

// ── IndexedDB (mesmos nomes de src/servicos/banco-local.ts) ──
const LOJAS = {
  kv: null,
  simulados: 'id',
  assuntos: 'id',
  fila: 'id',
  estudados: 'assunto_id',
  atividades: 'id',
  redacoes: 'id',
};
const VERSAO_BANCO = 2; // igual a VERSAO em banco-local.ts

function abrirBanco() {
  return new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open('rumo-enem', VERSAO_BANCO);
    pedido.onupgradeneeded = () => {
      for (const [loja, chave] of Object.entries(LOJAS)) {
        if (!pedido.result.objectStoreNames.contains(loja)) {
          pedido.result.createObjectStore(loja, chave ? { keyPath: chave } : undefined);
        }
      }
    };
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rejeitar(pedido.error);
  });
}

function emTransacao(db, loja, modo, acao) {
  return new Promise((resolver, rejeitar) => {
    const tx = db.transaction(loja, modo);
    const pedido = acao(tx.objectStore(loja));
    tx.oncomplete = () => resolver(pedido ? pedido.result : undefined);
    tx.onerror = () => rejeitar(tx.error);
  });
}

async function enviarPendencias() {
  const db = await abrirBanco();
  try {
    // Lê tudo numa única transação, como o app (lerParaEnvio em banco-local.ts)
    const foto = await new Promise((resolver, rejeitar) => {
      const tx = db.transaction(['kv', 'fila', 'simulados', 'estudados', 'redacoes'], 'readonly');
      const pedidos = {
        sessao: tx.objectStore('kv').get('sessao'),
        dias: tx.objectStore('kv').get('meta_pendente'),
        fila: tx.objectStore('fila').getAll(),
        simulados: tx.objectStore('simulados').getAll(),
        estudados: tx.objectStore('estudados').getAll(),
        redacoes: tx.objectStore('redacoes').getAll(),
      };
      tx.oncomplete = () =>
        resolver(Object.fromEntries(Object.entries(pedidos).map(([nome, pedido]) => [nome, pedido.result])));
      tx.onerror = () => rejeitar(tx.error);
    });
    const { sessao, dias, estudados } = foto;
    if (!sessao || !sessao.token || sessao.usuario.perfil !== 'aluno') return;

    const respostas = foto.fila.slice(0, 2000);
    const simulados = foto.simulados.filter((s) => s.finalizado_em && !s.sincronizado);
    const redacoes = foto.redacoes.filter((r) => r.enviada_em && !r.sincronizada).slice(0, 50);
    if (!respostas.length && !simulados.length && !estudados.length && dias === undefined && !redacoes.length) return;

    const resposta = await fetch(`${API}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessao.token}` },
      body: JSON.stringify({
        versao: 2, // entende redacoes: { confirmadas, rejeitadas }
        respostas,
        simulados: simulados.map((s) => ({
          id: s.id,
          iniciado_em: s.iniciado_em,
          finalizado_em: s.finalizado_em,
          encerrado_por_tempo: s.encerrado_por_tempo,
        })),
        estudados,
        ...(dias !== undefined ? { dias_de_estudo: dias } : {}),
        redacoes: redacoes.map((r) => ({ id: r.id, tema: r.tema, texto: r.texto, escrita_em: r.enviada_em })),
      }),
    });
    // Erro: lança para o navegador tentar de novo mais tarde
    if (!resposta.ok) throw new Error(`Falha no envio: ${resposta.status}`);
    const retorno = await resposta.json();

    const enviadas = [...retorno.respostas.confirmadas, ...retorno.respostas.rejeitadas];
    await emTransacao(db, 'fila', 'readwrite', (o) => {
      for (const id of enviadas) o.delete(id);
    });
    for (const s of simulados) {
      const atual = await emTransacao(db, 'simulados', 'readonly', (o) => o.get(s.id));
      if (atual) await emTransacao(db, 'simulados', 'readwrite', (o) => o.put({ ...atual, sincronizado: true }));
    }
    for (const e of estudados) {
      const atual = await emTransacao(db, 'estudados', 'readonly', (o) => o.get(e.assunto_id));
      if (atual && atual.em === e.em) await emTransacao(db, 'estudados', 'readwrite', (o) => o.delete(e.assunto_id));
    }
    if (dias !== undefined) {
      const atual = await emTransacao(db, 'kv', 'readonly', (o) => o.get('meta_pendente'));
      if (atual === dias) await emTransacao(db, 'kv', 'readwrite', (o) => o.delete('meta_pendente'));
    }
    // API nova: { confirmadas, rejeitadas }; API antiga: só os ids confirmados (lerRetornoRedacoes)
    const retornoRedacoes = Array.isArray(retorno.redacoes)
      ? { confirmadas: retorno.redacoes, rejeitadas: [] }
      : { confirmadas: [], rejeitadas: [], ...retorno.redacoes };
    for (const id of retornoRedacoes.confirmadas) {
      const atual = await emTransacao(db, 'redacoes', 'readonly', (o) => o.get(id));
      if (atual) {
        await emTransacao(db, 'redacoes', 'readwrite', (o) => o.put({ ...atual, sincronizada: true, recusada: null }));
      }
    }
    // Recusada: sai da fila e volta a ser rascunho, com o motivo (como em sincronizacao.ts)
    for (const { id, motivo } of retornoRedacoes.rejeitadas) {
      const atual = await emTransacao(db, 'redacoes', 'readonly', (o) => o.get(id));
      if (atual && !atual.sincronizada) {
        await emTransacao(db, 'redacoes', 'readwrite', (o) => o.put({ ...atual, enviada_em: null, recusada: motivo }));
      }
    }

    // Avisa as telas abertas para atualizarem o contador
    for (const cliente of await self.clients.matchAll()) cliente.postMessage({ tipo: 'sincronizado' });
  } finally {
    db.close();
  }
}

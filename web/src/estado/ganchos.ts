import { useEffect, useState } from 'react';
import { aoMudarPendencias, contarPendencias } from '../servicos/sincronizacao';

/** Rota atual a partir do endereço: #/simulado/abc → ['simulado', 'abc'] */
export function useRota(): string[] {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const aoMudar = () => setHash(location.hash);
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
}

export function ir(caminho: string) {
  location.hash = `#/${caminho}`;
  window.scrollTo(0, 0);
}

/** true quando o navegador acha que há conexão. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const ligar = () => setOnline(true);
    const desligar = () => setOnline(false);
    window.addEventListener('online', ligar);
    window.addEventListener('offline', desligar);
    return () => {
      window.removeEventListener('online', ligar);
      window.removeEventListener('offline', desligar);
    };
  }, []);
  return online;
}

/** Quantos itens estão esperando envio. Atualiza sozinho. */
export function usePendencias(): number {
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let ativo = true;
    const atualizar = () => {
      contarPendencias()
        .then((n) => ativo && setTotal(n))
        .catch(() => undefined);
    };
    atualizar();
    const parar = aoMudarPendencias(atualizar);
    return () => {
      ativo = false;
      parar();
    };
  }, []);
  return total;
}

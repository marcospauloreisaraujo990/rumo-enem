// Service worker e instalação no celular (PWA).
import { URL_API } from './api';

/** Registra o service worker (só no build de produção, que roda em HTTPS ou localhost). */
export function registrarServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

  const registrar = async () => {
    try {
      const registro = await navigator.serviceWorker.register(`/sw.js?api=${encodeURIComponent(URL_API)}`);
      await navigator.serviceWorker.ready;
      // Guarda no cache os arquivos que esta página já carregou, para abrir sem internet
      const urls = [
        `${location.origin}/`,
        ...performance
          .getEntriesByType('resource')
          .map((entrada) => entrada.name)
          .filter((url) => url.startsWith(location.origin) && !url.includes('/api/')),
      ];
      (registro.active ?? navigator.serviceWorker.controller)?.postMessage({ tipo: 'guardar', urls });
    } catch (erro) {
      console.warn('Não foi possível registrar o service worker', erro);
    }
  };

  if (document.readyState === 'complete') void registrar();
  else window.addEventListener('load', () => void registrar(), { once: true });
}

interface RegistroComSync extends ServiceWorkerRegistration {
  sync?: { register(tag: string): Promise<void> };
}

/** Background Sync: o navegador acorda o service worker quando a internet voltar. */
export async function pedirSincronizacaoEmSegundoPlano(): Promise<boolean> {
  try {
    const registro = (await navigator.serviceWorker?.getRegistration()) as RegistroComSync | undefined;
    if (!registro?.sync) return false;
    await registro.sync.register('enviar-pendencias');
    return true;
  } catch {
    return false;
  }
}

// ── Botão "Instalar no celular" ──
interface EventoInstalar extends Event {
  prompt(): Promise<void>;
}

let eventoInstalar: EventoInstalar | null = null;
const ouvintesInstalar = new Set<() => void>();

window.addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  eventoInstalar = evento as EventoInstalar;
  ouvintesInstalar.forEach((f) => f());
});

export function podeInstalar(): boolean {
  return eventoInstalar !== null;
}

export function aoMudarInstalacao(funcao: () => void): () => void {
  ouvintesInstalar.add(funcao);
  return () => ouvintesInstalar.delete(funcao);
}

export async function instalarApp() {
  if (!eventoInstalar) return;
  await eventoInstalar.prompt();
  eventoInstalar = null;
  ouvintesInstalar.forEach((f) => f());
}

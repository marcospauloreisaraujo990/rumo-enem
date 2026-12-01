// Cliente da API REST. Em desenvolvimento, /api passa pelo proxy do Vite.
// Em produção (Vercel), defina VITE_API_URL com o endereço da API no Render.

export const URL_API = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export class ErroApi extends Error {
  readonly status: number;
  constructor(status: number, mensagem: string) {
    super(mensagem);
    this.status = status;
  }
}

export class SemInternet extends Error {
  constructor() {
    super('Sem conexão com a internet. Tente de novo quando o sinal voltar.');
  }
}

let token: string | null = null;
let aoExpirar: (() => void) | null = null;

export function definirToken(novo: string | null) {
  token = novo;
}

/** Chamado quando a API responde 401 com um token salvo (sessão vencida). */
export function quandoExpirar(funcao: () => void) {
  aoExpirar = funcao;
}

export async function api<T>(caminho: string, opcoes: { metodo?: string; corpo?: unknown } = {}): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(URL_API + caminho, {
      method: opcoes.metodo ?? 'GET',
      headers: {
        ...(opcoes.corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
    });
  } catch {
    throw new SemInternet();
  }

  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    if (resposta.status === 401 && token) aoExpirar?.();
    throw new ErroApi(resposta.status, dados?.erro ?? `Erro ${resposta.status} na API.`);
  }
  return dados as T;
}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof Error) return erro.message;
  return 'Algo deu errado. Tente de novo.';
}

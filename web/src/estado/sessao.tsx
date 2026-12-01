// Sessão do usuário. Fica salva no celular por 30 dias (RF03), então o app abre mesmo sem internet.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, definirToken, quandoExpirar } from '../servicos/api';
import { gravar, ler, limparTudo, listar } from '../servicos/banco-local';
import type { MarcacaoEstudo, Sessao, Usuario } from '../tipos';

interface ValorSessao {
  sessao: Sessao | null;
  carregando: boolean;
  entrar(sessao: Sessao): Promise<void>;
  sair(): Promise<void>;
  atualizarUsuario(usuario: Usuario): Promise<void>;
}

const Contexto = createContext<ValorSessao | null>(null);

/** O que veio da API, mais o que o aluno mudou offline e ainda não foi enviado. */
async function comPendencias(usuario: Usuario): Promise<Usuario> {
  const marcacoes = await listar<MarcacaoEstudo>('estudados');
  const estudados = new Set(usuario.estudados);
  for (const m of marcacoes) {
    if (m.estudado) estudados.add(m.assunto_id);
    else estudados.delete(m.assunto_id);
  }
  const dias = await ler<number>('kv', 'meta_pendente');
  return { ...usuario, estudados: [...estudados], dias_de_estudo: dias ?? usuario.dias_de_estudo };
}

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [carregando, setCarregando] = useState(true);

  const sair = useCallback(async () => {
    definirToken(null);
    await limparTudo();
    setSessao(null);
    location.hash = '#/';
  }, []);

  const entrar = useCallback(async (nova: Sessao) => {
    definirToken(nova.token);
    await gravar('kv', nova, 'sessao');
    setSessao(nova);
  }, []);

  const atualizarUsuario = useCallback(async (usuario: Usuario) => {
    const atual = await ler<Sessao>('kv', 'sessao');
    if (!atual) return;
    const nova = { ...atual, usuario };
    await gravar('kv', nova, 'sessao');
    setSessao(nova);
  }, []);

  useEffect(() => {
    quandoExpirar(() => void sair());
  }, [sair]);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const salva = await ler<Sessao>('kv', 'sessao').catch(() => undefined);
      if (!ativo) return;
      if (salva) {
        definirToken(salva.token);
        setSessao(salva);
      }
      setCarregando(false);

      // Com internet, atualiza os dados (turma, assuntos estudados...)
      if (salva && navigator.onLine) {
        try {
          const usuario = await comPendencias(await api<Usuario>('/api/auth/me'));
          if (ativo) await atualizarUsuario(usuario);
        } catch {
          // Sem internet ou API dormindo: segue com o que está salvo
        }
      }
    })();
    return () => {
      ativo = false;
    };
  }, [atualizarUsuario]);

  const valor = useMemo(
    () => ({ sessao, carregando, entrar, sair, atualizarUsuario }),
    [sessao, carregando, entrar, sair, atualizarUsuario],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): ValorSessao {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSessao precisa estar dentro de <ProvedorSessao>');
  return valor;
}

/** Usuário logado (use só em telas que exigem login). */
export function useUsuario(): Usuario {
  const { sessao } = useSessao();
  if (!sessao) throw new Error('Nenhum usuário logado');
  return sessao.usuario;
}

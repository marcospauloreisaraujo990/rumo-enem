// Tela inicial do aluno: meta semanal (US16), atalhos e desempenho por área
import { useEffect, useState } from 'react';
import { BarraProgresso, EstadoEnvio, Marca } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { ir, useOnline } from '../estado/ganchos';
import { useSessao, useUsuario } from '../estado/sessao';
import { formatarRelogio, type Meta } from '../lib/regras';
import { aoMudarPendencias } from '../servicos/sincronizacao';
import {
  atualizarProgresso,
  calcularMeta,
  definirDiasDeEstudo,
  listarSimulados,
  progressoSalvo,
} from '../servicos/estudo';
import { AREAS, type ProgressoServidor, type SimuladoLocal } from '../tipos';

export function Inicio() {
  const usuario = useUsuario();
  const { atualizarUsuario } = useSessao();
  const online = useOnline();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [progresso, setProgresso] = useState<ProgressoServidor | undefined>();
  const [emAndamento, setEmAndamento] = useState<SimuladoLocal | null>(null);
  const [editandoMeta, setEditandoMeta] = useState(false);
  const [agora, setAgora] = useState(Date.now());

  const dias = usuario.dias_de_estudo;

  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      const simulados = await listarSimulados();
      const salvo = await progressoSalvo();
      if (!ativo) return;
      setEmAndamento(simulados.find((s) => s.iniciado_em && !s.finalizado_em) ?? null);
      setProgresso(salvo);
      if (dias) setMeta(await calcularMeta(dias));
    };
    void carregar();
    if (online) {
      atualizarProgresso()
        .then(() => {
          if (ativo) void carregar();
        })
        .catch(() => undefined);
    }
    // Depois de cada envio, o progresso do servidor muda
    const parar = aoMudarPendencias(() => {
      const recarregar = () => {
        if (ativo) void carregar();
      };
      if (navigator.onLine) atualizarProgresso().then(recarregar).catch(recarregar);
      else recarregar();
    });
    const relogio = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => {
      ativo = false;
      parar();
      window.clearInterval(relogio);
    };
  }, [dias, online]);

  async function escolherDias(n: number) {
    await atualizarUsuario(await definirDiasDeEstudo(n, usuario));
    setEditandoMeta(false);
  }

  const primeiroNome = usuario.nome.split(' ')[0];
  const restante = emAndamento?.termina_em ? (emAndamento.termina_em - agora) / 1000 : 0;

  return (
    <main className="pagina">
      <div className="inicio-topo">
        <Marca pequena />
      </div>
      <section className="saudacao">
        <h1>Olá, {primeiroNome}!</h1>
        <p>{usuario.turma ? usuario.turma.nome : 'Você ainda não está em uma turma.'}</p>
      </section>

      <EstadoEnvio />

      {emAndamento && (
        <button className="cartao destaque continuar" onClick={() => ir(`prova/${emAndamento.id}`)}>
          <span>
            <b>Continuar simulado</b>
            <small>
              {restante > 0 ? `${formatarRelogio(restante)} restantes` : 'Tempo esgotado · ver resultado'}
            </small>
          </span>
          <Icone nome="seta" />
        </button>
      )}

      {/* RF17 · meta semanal flexível */}
      <section className="cartao meta">
        <div className="cartao-cabeca">
          <h2>Meta da semana</h2>
          {dias && !editandoMeta && (
            <button className="link" onClick={() => setEditandoMeta(true)}>
              Ajustar
            </button>
          )}
        </div>
        {!dias || editandoMeta ? (
          <>
            <p className="texto-suave">
              Quantos dias por semana você consegue estudar? Na época de plantio e colheita, pode diminuir.
            </p>
            <div className="dias" role="radiogroup" aria-label="Dias de estudo por semana">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  role="radio"
                  aria-checked={dias === n}
                  className={dias === n ? 'ativo' : ''}
                  onClick={() => void escolherDias(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </>
        ) : (
          meta && (
            <>
              <p className="meta-numero">
                <b>{meta.diasFeitos}</b> de {meta.diasMeta} dias
                {meta.concluida && <span className="selo-ok">Meta cumprida!</span>}
              </p>
              <BarraProgresso valor={(meta.diasFeitos / meta.diasMeta) * 100} rotulo="Dias estudados na semana" />
              <p className="texto-suave">
                {meta.questoesFeitas} de {meta.questoesMeta} questões sugeridas nesta semana
              </p>
            </>
          )
        )}
      </section>

      <section className="atalhos">
        <button className="cartao atalho principal" onClick={() => ir('simulados')}>
          <Icone nome="relogio" tamanho={26} />
          <b>Fazer simulado</b>
          <small>No ritmo do ENEM</small>
        </button>
        <button className="cartao atalho" onClick={() => ir('questoes')}>
          <Icone nome="questoes" tamanho={26} />
          <b>Praticar questões</b>
          <small>Com resolução comentada</small>
        </button>
        <button className="cartao atalho" onClick={() => ir('estudar')}>
          <Icone nome="livro" tamanho={26} />
          <b>Resumos</b>
          <small>{usuario.estudados.length} assuntos estudados</small>
        </button>
      </section>

      <section className="cartao">
        <h2>Seus acertos por área</h2>
        {!progresso || progresso.areas.every((a) => a.respondidas === 0) ? (
          <p className="texto-suave">
            Responda questões para ver aqui seu desempenho. Os números aparecem depois que suas respostas são enviadas.
          </p>
        ) : (
          <ul className="lista-areas">
            {AREAS.map((a) => {
              const dado = progresso.areas.find((p) => p.area === a.id);
              return (
                <li key={a.id}>
                  <div className="lista-areas-linha">
                    <span>{a.nome}</span>
                    <span className="numero">
                      {dado?.percentual === null || !dado ? '—' : `${dado.percentual}%`}
                      <small> · {dado?.respondidas ?? 0} questões</small>
                    </span>
                  </div>
                  <BarraProgresso valor={dado?.percentual ?? 0} cor={a.cor} rotulo={`Acertos em ${a.nome}`} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

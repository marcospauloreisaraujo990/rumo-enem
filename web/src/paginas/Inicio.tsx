// Tela inicial do aluno: meta semanal (US16), atalhos e desempenho por área
import { useEffect, useState } from 'react';
import { BarraProgresso, EstadoEnvio, IconeCaixa, SeloMarca, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { AlvoColorido, IlustracaoFormatura } from '../componentes/Ilustracoes';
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
  const [agora, setAgora] = useState(() => Date.now());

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

  const primeiroNome = usuario.nome.split(' ')[0].toLocaleUpperCase('pt-BR');
  const restante = emAndamento?.termina_em ? (emAndamento.termina_em - agora) / 1000 : 0;

  return (
    <main className="pagina inicio">
      <Topo
        selo={<SeloMarca />}
        titulo={`Olá, ${primeiroNome}!`}
        subtitulo="Bora continuar sua jornada rumo ao ENEM?"
        ilustracao={<IlustracaoFormatura className="ilustracao-formatura" />}
      />

      <div className="inicio-chips">
        <p className="chip-incentivo">
          <AlvoColorido tamanho={22} /> Todo esforço te aproxima do seu sonho!
        </p>
        <p className="chip-turma">
          <Icone nome="turma" tamanho={18} />
          {usuario.turma ? usuario.turma.nome : 'Você ainda não está em uma turma.'}
        </p>
        <EstadoEnvio />
      </div>

      {emAndamento && (
        <button className="cartao continuar" onClick={() => ir(`prova/${emAndamento.id}`)}>
          <IconeCaixa nome="relogio" tom="amarelo" />
          <span className="continuar-texto">
            <b>Continuar simulado</b>
            <small>{restante > 0 ? `${formatarRelogio(restante)} restantes` : 'Tempo esgotado · ver resultado'}</small>
          </span>
          <span className="seta-circulo">
            <Icone nome="setaDireita" tamanho={20} />
          </span>
        </button>
      )}

      {/* RF17 · meta semanal flexível */}
      <section className="cartao meta">
        <IconeCaixa nome="calendario" tamanho={34} />
        <div className="meta-corpo">
          <div className="cartao-cabeca">
            <h2>Meta da semana</h2>
            {dias && !editandoMeta && (
              <button className="botao-ajustar" onClick={() => setEditandoMeta(true)}>
                Ajustar <Icone nome="lapis" tamanho={16} />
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
                  {meta.diasFeitos} de {meta.diasMeta} {meta.diasMeta === 1 ? 'dia' : 'dias'}
                  {meta.concluida && <span className="selo-ok">Meta cumprida!</span>}
                </p>
                <BarraProgresso
                  valor={(meta.diasFeitos / meta.diasMeta) * 100}
                  cor="var(--amarelo)"
                  rotulo="Dias estudados na semana"
                />
                <p className="texto-suave">
                  {meta.questoesFeitas} de {meta.questoesMeta} questões sugeridas nesta semana
                </p>
              </>
            )
          )}
        </div>
      </section>

      <section className="atalhos" aria-label="Atalhos">
        <button className="cartao atalho principal" onClick={() => ir('simulados')}>
          <span className="atalho-icone">
            <Icone nome="relogio" tamanho={28} />
          </span>
          <span className="atalho-texto">
            <b>Fazer simulado</b>
            <small>Teste seus conhecimentos</small>
          </span>
          <span className="seta-circulo">
            <Icone nome="setaDireita" tamanho={20} />
          </span>
        </button>
        <button className="cartao atalho" onClick={() => ir('questoes')}>
          <span className="atalho-icone">
            <Icone nome="questoes" tamanho={28} />
          </span>
          <span className="atalho-texto">
            <b>Praticar questões</b>
            <small>Ganhe mais prática</small>
          </span>
          <span className="seta-circulo">
            <Icone nome="setaDireita" tamanho={20} />
          </span>
        </button>
        <button className="cartao atalho" onClick={() => ir('estudar')}>
          <span className="atalho-icone">
            <Icone nome="documento" tamanho={28} />
          </span>
          <span className="atalho-texto">
            <b>Resumos</b>
            <small>
              {usuario.estudados.length} {usuario.estudados.length === 1 ? 'assunto estudado' : 'assuntos estudados'}
            </small>
          </span>
          <span className="seta-circulo">
            <Icone nome="setaDireita" tamanho={20} />
          </span>
        </button>
      </section>

      <section className="cartao desempenho">
        <h2 className="titulo-com-icone">
          <Icone nome="barras" tamanho={26} /> Seus acertos por área
        </h2>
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
                  <span className="lista-areas-nome">{a.nome}</span>
                  <BarraProgresso valor={dado?.percentual ?? 0} cor={a.cor} rotulo={`Acertos em ${a.nome}`} />
                  <span className="lista-areas-numero numero">
                    <b>{dado?.percentual === null || !dado ? '—' : `${dado.percentual}%`}</b>
                    <small>
                      {' '}
                      · {dado?.respondidas ?? 0} {dado?.respondidas === 1 ? 'questão' : 'questões'}
                    </small>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

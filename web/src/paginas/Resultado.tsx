// US09 · resultado do simulado (RF10, RN03, RN06). Calculado no celular: funciona offline.
import { useEffect, useState, type CSSProperties } from 'react';
import { Alternativas, BarraProgresso, Carregando, EstadoEnvio, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { ir, usePendencias } from '../estado/ganchos';
import { calcularResultado, formatarDuracao } from '../lib/regras';
import { ler } from '../servicos/banco-local';
import { corDaArea, nomeDaArea, type SimuladoLocal } from '../tipos';

export function Resultado({ id }: { id: string }) {
  const pendencias = usePendencias();
  const [simulado, setSimulado] = useState<SimuladoLocal | null | undefined>(undefined);

  useEffect(() => {
    ler<SimuladoLocal>('simulados', id)
      .then((s) => setSimulado(s ?? null))
      .catch(() => setSimulado(null));
  }, [id, pendencias]);

  if (simulado === undefined) return <Carregando />;
  if (simulado === null || !simulado.finalizado_em) {
    return (
      <main className="pagina">
        <Topo titulo="Resultado" voltar="simulados" />
        <p className="vazio">Resultado não encontrado neste celular.</p>
      </main>
    );
  }

  const r = calcularResultado(simulado);

  return (
    <main className="pagina">
      <Topo titulo="Resultado" voltar="simulados" />

      <section className="cartao placar-final">
        <div className="anel" style={{ '--p': r.percentual } as CSSProperties} aria-hidden="true">
          <div className="anel-miolo">
            <b>
              {r.acertos}/{r.total}
            </b>
            <span>acertos</span>
          </div>
        </div>
        <div>
          <p className="placar-percentual">{r.percentual}% de acerto</p>
          <p className="texto-suave">
            {nomeDaArea(simulado.area)} · {r.total} questões
          </p>
          {simulado.encerrado_por_tempo && <p className="selo-tempo">Entregue quando o tempo acabou</p>}
        </div>
      </section>

      <section className="numeros">
        <div className="cartao numero-cartao certo">
          <b>{r.acertos}</b>
          <span>acertos</span>
        </div>
        <div className="cartao numero-cartao errado">
          <b>{r.erros}</b>
          <span>erros</span>
        </div>
        <div className="cartao numero-cartao">
          <b>{r.brancos}</b>
          <span>em branco</span>
        </div>
        <div className="cartao numero-cartao largo">
          <b>{formatarDuracao(r.tempoTotalS)}</b>
          <span>tempo total</span>
        </div>
        <div className="cartao numero-cartao largo">
          <b>{formatarDuracao(r.tempoMedioS)}</b>
          <span>por questão respondida</span>
        </div>
      </section>

      <section className="cartao">
        <h2>Acertos por área</h2>
        <ul className="lista-areas">
          {r.porArea.map((a) => (
            <li key={a.area}>
              <div className="lista-areas-linha">
                <span>{nomeDaArea(a.area)}</span>
                <span className="numero">
                  {a.acertos} de {a.total}
                </span>
              </div>
              <BarraProgresso
                valor={(a.acertos / a.total) * 100}
                cor={corDaArea(a.area)}
                rotulo={`Acertos em ${nomeDaArea(a.area)}`}
              />
            </li>
          ))}
        </ul>
      </section>

      {/* RN06: o professor só vê depois do envio */}
      <section className={`cartao envio ${simulado.sincronizado ? 'ok' : 'pendente'}`}>
        <Icone nome={simulado.sincronizado ? 'check' : 'nuvem'} />
        <p>
          {simulado.sincronizado
            ? 'Resultado enviado. Seu professor já pode ver no painel da turma.'
            : 'Resultado salvo no celular. Ele será enviado ao professor sozinho quando houver internet.'}
        </p>
      </section>
      {!simulado.sincronizado && <EstadoEnvio />}

      <section>
        <h2 className="titulo-secao">Revise as questões</h2>
        <ul className="lista-cartoes">
          {r.itens.map((item, i) => (
            <li key={item.questao.id}>
              <details className="cartao revisao">
                <summary>
                  <span
                    className={`revisao-numero ${item.certa === null ? 'branco' : item.certa ? 'certo' : 'errado'}`}
                  >
                    {i + 1}
                  </span>
                  <span className="revisao-texto">
                    <b>{item.certa === null ? 'Em branco' : item.certa ? 'Acertou' : 'Errou'}</b>
                    <small>
                      {nomeDaArea(item.questao.area)} · {item.questao.assunto}
                    </small>
                  </span>
                  <span className="revisao-tempo">{formatarDuracao(item.tempo_s)}</span>
                </summary>
                <div className="revisao-corpo">
                  <p className="enunciado">{item.questao.enunciado}</p>
                  <Alternativas questao={item.questao} marcada={item.marcada} revelar aoMarcar={() => undefined} />
                  <div className="resolucao">
                    <p>
                      <b>Resolução comentada.</b> {item.questao.resolucao}
                    </p>
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <div className="acoes-finais">
        <button className="botao primario grande" onClick={() => ir('simulados')}>
          Fazer outro simulado
        </button>
        <button className="botao secundario grande" onClick={() => ir('inicio')}>
          Voltar ao início
        </button>
      </div>
    </main>
  );
}

// US06 · montar simulado · US12 · baixar para fazer offline (RF06, RF13, RN02)
import { useEffect, useState } from 'react';
import { Aviso, IconeCaixa, SeloMarca, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { IlustracaoPrancheta } from '../componentes/Ilustracoes';
import { ir, useOnline, usePendencias } from '../estado/ganchos';
import { duracaoSimulado, formatarRelogio, calcularResultado, TAMANHOS_SIMULADO } from '../lib/regras';
import { mensagemDeErro } from '../servicos/api';
import { gravar } from '../servicos/banco-local';
import { baixarSimulado, iniciarSimulado, listarSimulados } from '../servicos/estudo';
import { AREAS, nomeDaArea, type Area, type SimuladoLocal } from '../tipos';

function situacao(s: SimuladoLocal, agora: number) {
  if (s.finalizado_em) {
    const r = calcularResultado(s);
    return {
      texto: `Concluído · ${r.acertos} de ${r.total} acertos`,
      acao: 'Ver resultado',
      rota: `resultado/${s.id}`,
    };
  }
  if (s.termina_em) {
    const restante = (s.termina_em - agora) / 1000;
    return {
      texto: restante > 0 ? `Em andamento · ${formatarRelogio(restante)} restantes` : 'Tempo esgotado',
      acao: 'Continuar',
      rota: `prova/${s.id}`,
    };
  }
  return { texto: 'Baixado · pode fazer sem internet', acao: 'Começar', rota: `prova/${s.id}` };
}

export function Simulados() {
  const online = useOnline();
  const pendencias = usePendencias(); // a lista atualiza quando um envio termina
  const [area, setArea] = useState<Area | 'todas'>('todas');
  const [quantidade, setQuantidade] = useState<number>(10);
  const [simulados, setSimulados] = useState<SimuladoLocal[]>([]);
  const [ocupado, setOcupado] = useState<'' | 'comecar' | 'baixar'>('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  // Horário de referência do tempo restante: lido junto com a lista, e não durante a renderização
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    listarSimulados()
      .then((lista) => {
        setSimulados(lista);
        setAgora(Date.now());
      })
      .catch(() => undefined);
  }, [aviso, pendencias]);

  async function criar(comecarAgora: boolean) {
    setErro('');
    setAviso('');
    setOcupado(comecarAgora ? 'comecar' : 'baixar');
    try {
      const simulado = await baixarSimulado(area, quantidade);
      if (comecarAgora) {
        await gravar('simulados', iniciarSimulado(simulado));
        ir(`prova/${simulado.id}`);
        return;
      }
      setAviso(
        `Simulado baixado com ${simulado.quantidade} questões. Ele funciona mesmo sem internet.` +
          (simulado.quantidade < quantidade ? ' (Esta área ainda tem menos questões que o pedido.)' : ''),
      );
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setOcupado('');
    }
  }

  return (
    <main className="pagina simulados">
      <Topo
        selo={<SeloMarca rotulo="Simulados" />}
        titulo="Teste seus conhecimentos!"
        subtitulo="Realize simulados e acompanhe sua evolução rumo ao ENEM."
        ilustracao={<IlustracaoPrancheta className="ilustracao-prancheta" />}
      />

      <section className="cartao formulario novo-simulado">
        <div className="novo-simulado-cabeca">
          <IconeCaixa nome="barras" tamanho={30} />
          <div>
            <h2>Novo simulado</h2>
            <p className="texto-suave">Escolha a área, a quantidade de questões e comece agora.</p>
          </div>
        </div>

        <div className="novo-simulado-campos">
          <label>
            Área
            <span className="seletor">
              <select value={area} onChange={(e) => setArea(e.target.value as Area | 'todas')}>
                <option value="todas">Todas as áreas (equilibrado)</option>
                {AREAS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome}
                  </option>
                ))}
              </select>
              <Icone nome="chevronBaixo" tamanho={20} />
            </span>
          </label>

          <fieldset className="tamanhos">
            <legend>Quantidade de questões</legend>
            <div className="tamanhos-opcoes">
              {TAMANHOS_SIMULADO.map((n) => (
                <label key={n} className={quantidade === n ? 'tamanho ativo' : 'tamanho'}>
                  <input type="radio" name="quantidade" checked={quantidade === n} onChange={() => setQuantidade(n)} />
                  <b>{n}</b>
                  <span className="sr-only">questões, {formatarRelogio(duracaoSimulado(n))}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <p className="tempo-estimado">
          <Icone nome="relogio" tamanho={18} />
          <span>
            Tempo estimado: <b className="numero">{formatarRelogio(duracaoSimulado(quantidade))}</b> · ritmo do ENEM, 3
            min 20 s por questão
          </span>
        </p>

        {!online && (
          <Aviso icone="semSinal">
            Para montar um simulado novo, conecte-se. Os já baixados funcionam sem internet.
          </Aviso>
        )}
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        {aviso && (
          <p className="sucesso" role="status">
            {aviso}
          </p>
        )}

        <div className="novo-simulado-acoes">
          <button className="botao amarelo grande" disabled={!online || !!ocupado} onClick={() => void criar(true)}>
            <Icone nome="play" tamanho={20} />
            {ocupado === 'comecar' ? 'Preparando…' : 'Começar simulado'}
          </button>
          <button className="botao secundario grande" disabled={!online || !!ocupado} onClick={() => void criar(false)}>
            <Icone nome="baixar" tamanho={20} />
            {ocupado === 'baixar' ? 'Baixando…' : 'Baixar para fazer depois, sem internet'}
          </button>
        </div>
      </section>

      <section className="meus-simulados">
        <h2 className="titulo-com-icone">
          <Icone nome="barras" tamanho={26} /> Meus simulados
        </h2>
        {!simulados.length ? (
          <p className="vazio cartao">Nenhum simulado ainda. Monte o primeiro acima.</p>
        ) : (
          <ul className="lista-cartoes">
            {simulados.map((s) => {
              const st = situacao(s, agora);
              return (
                <li key={s.id}>
                  <button className="cartao item-simulado" onClick={() => ir(st.rota)}>
                    <IconeCaixa
                      nome={s.finalizado_em ? 'checkCirculo' : 'documento'}
                      tom={s.finalizado_em ? 'verde' : 'azul'}
                    />
                    <span className="item-simulado-texto">
                      <b>
                        {nomeDaArea(s.area)} · {s.quantidade} questões
                      </b>
                      <small>
                        <Icone nome={s.finalizado_em ? 'check' : s.termina_em ? 'relogio' : 'baixar'} tamanho={15} />
                        {st.texto}
                      </small>
                      {s.finalizado_em && (
                        <small className={s.sincronizado ? 'enviado' : 'pendente'}>
                          <Icone nome={s.sincronizado ? 'nuvem' : 'semSinal'} tamanho={15} />
                          {s.sincronizado ? 'Enviado ao professor' : 'Aguardando internet para enviar'}
                        </small>
                      )}
                    </span>
                    <span className="item-simulado-acao">
                      {st.acao} <Icone nome="seta" tamanho={18} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

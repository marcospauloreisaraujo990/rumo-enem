// US04 / US05 · prática com filtros e resolução na hora (RF04, RF05)
import { useEffect, useRef, useState } from 'react';
import { Alternativas, Aviso, BarraProgresso, Carregando, EtiquetaArea, IconeCaixa, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { AlvoColorido, IlustracaoAlvo } from '../componentes/Ilustracoes';
import { iconeDaArea } from '../componentes/visual';
import { api, mensagemDeErro } from '../servicos/api';
import { gravar, ler } from '../servicos/banco-local';
import { listarResumosBaixados, registrarRespostaPratica } from '../servicos/estudo';
import { AREAS, type Area, type Assunto, type Letra, type Questao } from '../tipos';

interface Filtros {
  area: Area | '';
  assunto: string;
  campo: boolean;
}

export function Questoes() {
  const [filtros, setFiltros] = useState<Filtros>({ area: '', assunto: '', campo: false });
  const [assuntos, setAssuntos] = useState<Assunto[]>([]);
  const [questoes, setQuestoes] = useState<Questao[] | null>(null);
  const [daMemoria, setDaMemoria] = useState(false);
  const [erro, setErro] = useState('');
  const [indice, setIndice] = useState(0);
  // Respostas desta lista: ao voltar a uma questão já respondida, ela aparece corrigida e não conta de novo
  const [respostas, setRespostas] = useState<Record<string, Letra>>({});
  const [placar, setPlacar] = useState({ certas: 0, feitas: 0 });
  // Marcado quando a lista chega e a cada questão (não durante a renderização)
  const inicioQuestao = useRef(0);

  useEffect(() => {
    listarResumosBaixados()
      .then(setAssuntos)
      .catch(() => undefined);
    if (navigator.onLine) {
      api<Assunto[]>('/api/conteudo/assuntos')
        .then(setAssuntos)
        .catch(() => undefined);
    }
  }, []);

  /** Novo filtro: a lista volta a "carregando" até o efeito abaixo buscar as questões. */
  function mudarFiltros(novos: Filtros) {
    setFiltros(novos);
    setQuestoes(null);
    setErro('');
  }

  useEffect(() => {
    let ativo = true;
    const parametros = new URLSearchParams();
    if (filtros.area) parametros.set('area', filtros.area);
    if (filtros.assunto) parametros.set('assunto', filtros.assunto);
    if (filtros.campo) parametros.set('campo', 'true');
    parametros.set('limite', '50');

    (async () => {
      try {
        const lista = await api<Questao[]>(`/api/conteudo/questoes?${parametros}`);
        await gravar('kv', lista, 'pratica');
        if (!ativo) return;
        setQuestoes(lista);
        setDaMemoria(false);
      } catch (falha) {
        // Sem internet: usa a última lista carregada
        const salva = await ler<Questao[]>('kv', 'pratica');
        if (!ativo) return;
        if (salva?.length) {
          setQuestoes(salva);
          setDaMemoria(true);
        } else {
          setErro(mensagemDeErro(falha));
          setQuestoes([]);
        }
      }
      setIndice(0);
      setRespostas({});
      inicioQuestao.current = performance.now();
    })();
    return () => {
      ativo = false;
    };
  }, [filtros]);

  const questao = questoes?.[indice];
  const marcada = questao ? (respostas[questao.id] ?? null) : null;
  const assuntosDaArea = assuntos.filter((a) => !filtros.area || a.area === filtros.area);

  async function responder(letra: Letra) {
    if (!questao || respostas[questao.id]) return;
    setRespostas((r) => ({ ...r, [questao.id]: letra }));
    setPlacar((p) => ({ certas: p.certas + (letra === questao.correta ? 1 : 0), feitas: p.feitas + 1 }));
    await registrarRespostaPratica(questao, letra, (performance.now() - inicioQuestao.current) / 1000);
  }

  function irPara(novo: number) {
    setIndice(novo);
    inicioQuestao.current = performance.now();
    window.scrollTo(0, 0);
  }

  function recomecar() {
    setRespostas({});
    irPara(0);
  }

  const total = questoes?.length ?? 0;

  return (
    <main className="pagina questoes">
      <Topo
        icone={<AlvoColorido tamanho={72} />}
        titulo="Praticar questões"
        subtitulo="Resolva questões e evolua ainda mais na sua preparação!"
        ilustracao={<IlustracaoAlvo className="ilustracao-alvo" />}
        direita={
          placar.feitas > 0 && (
            <span className="placar" aria-label="Acertos nesta sessão">
              <Icone nome="check" tamanho={16} espessura={3} />
              {placar.certas}/{placar.feitas}
            </span>
          )
        }
      />

      <section className="filtros" aria-label="Filtros">
        <div className="chips" role="radiogroup" aria-label="Área">
          <button
            role="radio"
            aria-checked={filtros.area === ''}
            className={filtros.area === '' ? 'chip ativo' : 'chip'}
            onClick={() => mudarFiltros({ ...filtros, area: '', assunto: '' })}
          >
            <Icone nome="grade" tamanho={20} />
            Todas
          </button>
          {AREAS.map((a) => (
            <button
              key={a.id}
              role="radio"
              aria-checked={filtros.area === a.id}
              className={filtros.area === a.id ? 'chip ativo' : 'chip'}
              onClick={() => mudarFiltros({ ...filtros, area: a.id, assunto: '' })}
            >
              <Icone nome={iconeDaArea(a.id)} tamanho={20} />
              {a.nome}
            </button>
          ))}
        </div>
        <div className="filtros-linha">
          <label className="seletor">
            <Icone nome="filtro" tamanho={20} />
            <span className="sr-only">Assunto</span>
            <select value={filtros.assunto} onChange={(e) => mudarFiltros({ ...filtros, assunto: e.target.value })}>
              <option value="">Todos os assuntos</option>
              {assuntosDaArea.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.titulo}
                </option>
              ))}
            </select>
            <Icone nome="chevronBaixo" tamanho={20} />
          </label>
          <label className={filtros.campo ? 'interruptor ativo' : 'interruptor'}>
            <input
              type="checkbox"
              checked={filtros.campo}
              onChange={(e) => mudarFiltros({ ...filtros, campo: e.target.checked })}
            />
            <Icone nome="broto" tamanho={20} /> Situações do campo
          </label>
        </div>
      </section>

      {daMemoria && (
        <Aviso icone="semSinal">
          Sem internet: mostrando as últimas questões carregadas. Os filtros voltam com o sinal.
        </Aviso>
      )}

      {questoes === null ? (
        <Carregando texto="Buscando questões…" />
      ) : erro ? (
        <Aviso>
          {erro} Os <a href="#/simulados">simulados baixados</a> funcionam sem internet.
        </Aviso>
      ) : !questoes.length ? (
        <p className="vazio">Nenhuma questão com esses filtros.</p>
      ) : !questao ? (
        <section className="cartao fim-lista">
          <IconeCaixa nome="trofeu" tom="amarelo" tamanho={32} />
          <h2>Você chegou ao fim da lista!</h2>
          <p>
            Acertou {placar.certas} de {placar.feitas} nesta sessão.
          </p>
          <div className="fim-lista-acoes">
            <button className="botao secundario" onClick={() => irPara(total - 1)}>
              <Icone nome="setaEsquerda" tamanho={20} /> Voltar
            </button>
            <button className="botao amarelo" onClick={recomecar}>
              Recomeçar
            </button>
          </div>
        </section>
      ) : (
        <>
          <article className="cartao questao" key={questao.id}>
            <div className="questao-cabeca">
              <EtiquetaArea area={questao.area} comIcone />
              {questao.situacao_campo && (
                <span className="etiqueta campo">
                  <Icone nome="broto" tamanho={15} espessura={2.4} /> Campo
                </span>
              )}
              <span className="contador">
                {indice + 1} de {total}
              </span>
              <div className="setas">
                <button
                  className="seta-nav"
                  aria-label="Questão anterior"
                  disabled={indice === 0}
                  onClick={() => irPara(indice - 1)}
                >
                  <Icone nome="voltar" />
                </button>
                <button
                  className="seta-nav"
                  aria-label="Pular para a próxima questão"
                  onClick={() => irPara(indice + 1)}
                >
                  <Icone nome="seta" />
                </button>
              </div>
            </div>
            <h2 className="questao-assunto">{questao.assunto}</h2>
            <p className="enunciado">{questao.enunciado}</p>
            <Alternativas questao={questao} marcada={marcada} revelar={marcada !== null} aoMarcar={responder} />

            {marcada && (
              <div className="resolucao" role="status">
                <p className={marcada === questao.correta ? 'veredito certo' : 'veredito errado'}>
                  <Icone nome={marcada === questao.correta ? 'checkCirculo' : 'fechar'} tamanho={22} />
                  {marcada === questao.correta ? 'Você acertou!' : `Resposta certa: ${questao.correta}`}
                </p>
                <p>
                  <b>Resolução comentada.</b> {questao.resolucao}
                </p>
              </div>
            )}
          </article>

          <footer className="rodape-questoes">
            <button className="botao secundario" disabled={indice === 0} onClick={() => irPara(indice - 1)}>
              <Icone nome="setaEsquerda" tamanho={20} /> Voltar
            </button>
            <div className="rodape-progresso">
              <BarraProgresso valor={((indice + 1) / total) * 100} rotulo="Posição na lista de questões" />
              <span className="numero">
                {indice + 1} de {total} questões
              </span>
            </div>
            <button className="botao amarelo" onClick={() => irPara(indice + 1)}>
              {marcada ? 'Próxima questão' : 'Pular questão'} <Icone nome="setaDireita" tamanho={20} />
            </button>
          </footer>
        </>
      )}
    </main>
  );
}

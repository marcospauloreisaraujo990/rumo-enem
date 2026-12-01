// US04 / US05 · prática com filtros e resolução na hora (RF04, RF05)
import { useEffect, useRef, useState } from 'react';
import { Alternativas, Aviso, Carregando, EtiquetaArea, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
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
  const [marcada, setMarcada] = useState<Letra | null>(null);
  const [placar, setPlacar] = useState({ certas: 0, feitas: 0 });
  const inicioQuestao = useRef(performance.now());

  useEffect(() => {
    listarResumosBaixados().then(setAssuntos).catch(() => undefined);
    if (navigator.onLine) {
      api<Assunto[]>('/api/conteudo/assuntos')
        .then(setAssuntos)
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    setQuestoes(null);
    setErro('');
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
      setMarcada(null);
      inicioQuestao.current = performance.now();
    })();
    return () => {
      ativo = false;
    };
  }, [filtros]);

  const questao = questoes?.[indice];
  const assuntosDaArea = assuntos.filter((a) => !filtros.area || a.area === filtros.area);

  async function responder(letra: Letra) {
    if (!questao || marcada) return;
    setMarcada(letra);
    setPlacar((p) => ({ certas: p.certas + (letra === questao.correta ? 1 : 0), feitas: p.feitas + 1 }));
    await registrarRespostaPratica(questao, letra, (performance.now() - inicioQuestao.current) / 1000);
  }

  function proxima() {
    setIndice((i) => i + 1);
    setMarcada(null);
    inicioQuestao.current = performance.now();
    window.scrollTo(0, 0);
  }

  return (
    <main className="pagina">
      <Topo
        titulo="Praticar questões"
        direita={
          placar.feitas > 0 && (
            <span className="placar" aria-label="Acertos nesta sessão">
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
            onClick={() => setFiltros({ ...filtros, area: '', assunto: '' })}
          >
            Todas
          </button>
          {AREAS.map((a) => (
            <button
              key={a.id}
              role="radio"
              aria-checked={filtros.area === a.id}
              className={filtros.area === a.id ? 'chip ativo' : 'chip'}
              onClick={() => setFiltros({ ...filtros, area: a.id, assunto: '' })}
            >
              {a.nome}
            </button>
          ))}
        </div>
        <div className="filtros-linha">
          <select
            aria-label="Assunto"
            value={filtros.assunto}
            onChange={(e) => setFiltros({ ...filtros, assunto: e.target.value })}
          >
            <option value="">Todos os assuntos</option>
            {assuntosDaArea.map((a) => (
              <option key={a.id} value={a.id}>
                {a.titulo}
              </option>
            ))}
          </select>
          <label className="interruptor">
            <input
              type="checkbox"
              checked={filtros.campo}
              onChange={(e) => setFiltros({ ...filtros, campo: e.target.checked })}
            />
            <Icone nome="broto" tamanho={18} /> Situações do campo
          </label>
        </div>
      </section>

      {daMemoria && (
        <Aviso icone="semSinal">Sem internet: mostrando as últimas questões carregadas. Os filtros voltam com o sinal.</Aviso>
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
          <h2>Você chegou ao fim da lista!</h2>
          <p>
            Acertou {placar.certas} de {placar.feitas} nesta sessão.
          </p>
          <button className="botao primario" onClick={() => setIndice(0)}>
            Recomeçar
          </button>
        </section>
      ) : (
        <article className="cartao questao" key={questao.id}>
          <div className="questao-cabeca">
            <EtiquetaArea area={questao.area} />
            {questao.situacao_campo && (
              <span className="etiqueta campo">
                <Icone nome="broto" tamanho={14} /> Campo
              </span>
            )}
            <span className="contador">
              {indice + 1} de {questoes.length}
            </span>
          </div>
          <p className="questao-assunto">{questao.assunto}</p>
          <p className="enunciado">{questao.enunciado}</p>
          <Alternativas questao={questao} marcada={marcada} revelar={marcada !== null} aoMarcar={responder} />

          {marcada && (
            <div className="resolucao" role="status">
              <p className={marcada === questao.correta ? 'veredito certo' : 'veredito errado'}>
                <Icone nome={marcada === questao.correta ? 'check' : 'fechar'} tamanho={20} />
                {marcada === questao.correta ? 'Você acertou!' : `Resposta certa: ${questao.correta}`}
              </p>
              <p>
                <b>Resolução comentada.</b> {questao.resolucao}
              </p>
              <button className="botao primario grande" onClick={proxima}>
                Próxima questão
              </button>
            </div>
          )}
        </article>
      )}
    </main>
  );
}

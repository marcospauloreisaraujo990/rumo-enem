// US10 · resumos curtos · US12 · baixar para offline · US14 · marcar como estudado (RF11, RF13, RF15)
import { useEffect, useState, type CSSProperties } from 'react';
import { Aviso, Carregando, EtiquetaArea, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { iconeDoAssunto } from '../componentes/visual';
import { ir, useOnline } from '../estado/ganchos';
import { useSessao, useUsuario } from '../estado/sessao';
import { mensagemDeErro } from '../servicos/api';
import { ler } from '../servicos/banco-local';
import { baixarResumos, listarResumosBaixados, marcarEstudado } from '../servicos/estudo';
import { AREAS, type Assunto } from '../tipos';

/** Resumos do celular; com internet, baixa (ou atualiza) automaticamente. */
function useResumos() {
  const online = useOnline();
  const [assuntos, setAssuntos] = useState<Assunto[] | null>(null);
  const [baixadosEm, setBaixadosEm] = useState<string | undefined>();
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;
    (async () => {
      const locais = await listarResumosBaixados();
      const quando = await ler<string>('kv', 'assuntos_baixados_em');
      if (!ativo) return;
      setAssuntos(locais);
      setBaixadosEm(quando);
      if (online) {
        try {
          const novos = await baixarResumos();
          if (!ativo) return;
          setAssuntos(novos);
          setBaixadosEm(new Date().toISOString());
          setErro('');
        } catch (falha) {
          if (ativo && !locais.length) setErro(mensagemDeErro(falha));
        }
      }
    })();
    return () => {
      ativo = false;
    };
  }, [online]);

  return { assuntos, baixadosEm, erro };
}

export function Estudar() {
  const usuario = useUsuario();
  const { assuntos, baixadosEm, erro } = useResumos();
  const estudados = new Set(usuario.estudados);

  return (
    <main className="pagina resumos">
      <Topo icone={<Icone nome="documento" tamanho={46} espessura={2.2} />} titulo="Resumos" />
      {baixadosEm && assuntos?.length ? (
        <p className="faixa-offline" role="status">
          <Icone nome="checkCirculo" tamanho={24} />
          <span>
            <b>{assuntos.length} resumos salvos no celular</b> · funcionam sem internet
          </span>
          <Icone nome="wifi" tamanho={24} />
        </p>
      ) : null}
      {erro && <Aviso icone="semSinal">{erro} Conecte-se uma vez para baixar os resumos.</Aviso>}
      <section className="atalhos atalhos-redacao" aria-label="Redação">
        <button className="cartao atalho principal" onClick={() => ir('redacoes')}>
          <span className="atalho-icone">
            <Icone nome="lapis" tamanho={28} />
          </span>
          <span className="atalho-texto">
            <b>Escrever redação</b>
            <small>Analise o rascunho e envie ao professor para correção</small>
          </span>
          <span className="seta-circulo">
            <Icone nome="setaDireita" tamanho={20} />
          </span>
        </button>
        <button className="cartao atalho" onClick={() => ir('repertorios')}>
          <span className="atalho-icone">
            <Icone nome="livroAberto" tamanho={28} />
          </span>
          <span className="atalho-texto">
            <b>Banco de repertório para redação</b>
            <small>Treine em quais temas cada referência se aplica</small>
          </span>
          <span className="seta-circulo">
            <Icone nome="setaDireita" tamanho={20} />
          </span>
        </button>
      </section>
      {assuntos === null ? (
        <Carregando />
      ) : (
        AREAS.map((area) => {
          const daArea = assuntos.filter((a) => a.area === area.id);
          if (!daArea.length) return null;
          const feitos = daArea.filter((a) => estudados.has(a.id)).length;
          return (
            <section key={area.id} className="grupo-area" aria-labelledby={`area-${area.id}`}>
              <div className="grupo-area-cabeca">
                <h2 id={`area-${area.id}`}>{area.nome}</h2>
                {/* RF15: progresso por área */}
                <span
                  className={`contagem numero${feitos === daArea.length ? ' completa' : ''}`}
                  role="progressbar"
                  aria-label={`Progresso em ${area.nome}`}
                  aria-valuemin={0}
                  aria-valuemax={daArea.length}
                  aria-valuenow={feitos}
                  aria-valuetext={`${feitos} de ${daArea.length} estudados`}
                  style={{ '--p': `${(feitos / daArea.length) * 100}%` } as CSSProperties}
                >
                  {feitos}/{daArea.length}
                </span>
              </div>
              <ul className="lista-cartoes">
                {daArea.map((a, i) => {
                  const feito = estudados.has(a.id);
                  return (
                    <li key={a.id}>
                      <button
                        className={`cartao item-assunto${feito ? ' feito' : ''}`}
                        onClick={() => ir(`assunto/${a.id}`)}
                      >
                        <span className={`icone-caixa ${i % 2 ? 'amarelo' : 'azul'}`} aria-hidden="true">
                          <Icone nome={iconeDoAssunto(a.id, a.area)} tamanho={30} />
                          {feito && (
                            <span className="marcador feito">
                              <Icone nome="check" tamanho={13} espessura={3.2} />
                            </span>
                          )}
                        </span>
                        <span className="item-assunto-texto">
                          <b>{a.titulo}</b>
                          <small>
                            {a.resumo} <span className="minutos">· {a.minutos} min</span>
                            {feito && <span className="selo-estudado"> · Estudado</span>}
                          </small>
                        </span>
                        <span className="sr-only">{feito ? 'estudado' : 'não estudado'}</span>
                        <span className="seta-circulo" aria-hidden="true">
                          <Icone nome="seta" tamanho={20} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </main>
  );
}

export function AssuntoTela({ id }: { id: string }) {
  const usuario = useUsuario();
  const { atualizarUsuario } = useSessao();
  const [assunto, setAssunto] = useState<Assunto | null | undefined>(undefined);

  useEffect(() => {
    ler<Assunto>('assuntos', id)
      .then((a) => setAssunto(a ?? null))
      .catch(() => setAssunto(null));
  }, [id]);

  if (assunto === undefined) return <Carregando />;
  if (assunto === null) {
    return (
      <main className="pagina">
        <Topo titulo="Resumo" voltar="estudar" />
        <p className="vazio">Este resumo ainda não foi baixado. Abra a lista de resumos com internet.</p>
      </main>
    );
  }

  const estudado = usuario.estudados.includes(assunto.id);
  async function alternar() {
    if (!assunto) return;
    await atualizarUsuario(await marcarEstudado(assunto, !estudado, usuario));
  }

  return (
    <main className="pagina leitura">
      <Topo titulo="Resumo" voltar="estudar" />
      <article className="cartao">
        <div className="leitura-cabeca">
          <span className="icone-caixa azul" aria-hidden="true">
            <Icone nome={iconeDoAssunto(assunto.id, assunto.area)} tamanho={30} />
          </span>
          <div>
            <EtiquetaArea area={assunto.area} comIcone />
            <h1 className="titulo-assunto">{assunto.titulo}</h1>
            <p className="texto-suave">
              <Icone nome="relogio" tamanho={16} /> {assunto.minutos} min de leitura
              {estudado && <span className="selo-estudado"> · Estudado</span>}
            </p>
          </div>
        </div>
        <p className="resumo-lead">{assunto.resumo}</p>

        <h2>Pontos-chave</h2>
        <ol className="pontos">
          {assunto.pontos.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>

        {assunto.formula && (
          <div className="formula">
            <p className="rotulo">Fórmula</p>
            {assunto.formula.split('\n').map((linha) => (
              <p key={linha}>{linha}</p>
            ))}
          </div>
        )}

        {assunto.dica && (
          <div className="como-cai">
            <p className="rotulo">Como cai no ENEM</p>
            <p>{assunto.dica}</p>
          </div>
        )}
      </article>

      <div className="acoes-finais">
        <button className={`botao grande ${estudado ? 'secundario' : 'amarelo'}`} onClick={() => void alternar()}>
          <Icone nome="check" tamanho={20} />
          {estudado ? 'Estudado · toque para desmarcar' : 'Marcar como estudado'}
        </button>
        <button className="botao secundario grande" onClick={() => ir(`questoes`)}>
          <Icone nome="play" tamanho={18} /> Praticar questões
        </button>
      </div>
    </main>
  );
}

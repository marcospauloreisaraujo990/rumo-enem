// US10 · resumos curtos · US12 · baixar para offline · US14 · marcar como estudado (RF11, RF13, RF15)
import { useEffect, useState } from 'react';
import { Aviso, BarraProgresso, Carregando, EtiquetaArea, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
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
    <main className="pagina">
      <Topo titulo="Resumos" />
      {baixadosEm && assuntos?.length ? (
        <p className="estado-envio ok">
          <Icone nome="check" tamanho={18} /> {assuntos.length} resumos salvos no celular · funcionam sem internet
        </p>
      ) : null}
      {erro && <Aviso icone="semSinal">{erro} Conecte-se uma vez para baixar os resumos.</Aviso>}
      <button className="cartao item-assunto" onClick={() => ir('redacoes')}>
        <Icone nome="lapis" />
        <span className="item-assunto-texto">
          <b>Escrever redação</b>
          <small>Analise o rascunho e envie ao professor para correção</small>
        </span>
      </button>
      <button className="cartao item-assunto" onClick={() => ir('repertorios')}>
        <Icone nome="livro" />
        <span className="item-assunto-texto">
          <b>Banco de repertório para redação</b>
          <small>Treine em quais temas cada referência se aplica</small>
        </span>
      </button>
      {assuntos === null ? (
        <Carregando />
      ) : (
        AREAS.map((area) => {
          const daArea = assuntos.filter((a) => a.area === area.id);
          if (!daArea.length) return null;
          const feitos = daArea.filter((a) => estudados.has(a.id)).length;
          return (
            <section key={area.id} className="grupo-area">
              <div className="grupo-area-cabeca">
                <h2>{area.nome}</h2>
                <span className="numero">
                  {feitos}/{daArea.length}
                </span>
              </div>
              {/* RF15: progresso por área */}
              <BarraProgresso
                valor={(feitos / daArea.length) * 100}
                cor={area.cor}
                rotulo={`Progresso em ${area.nome}`}
              />
              <ul className="lista-cartoes">
                {daArea.map((a) => (
                  <li key={a.id}>
                    <button className="cartao item-assunto" onClick={() => ir(`assunto/${a.id}`)}>
                      <span className={`marcador${estudados.has(a.id) ? ' feito' : ''}`} aria-hidden="true">
                        {estudados.has(a.id) && <Icone nome="check" tamanho={16} />}
                      </span>
                      <span className="item-assunto-texto">
                        <b>{a.titulo}</b>
                        <small>
                          {a.resumo} · {a.minutos} min
                        </small>
                      </span>
                      <span className="sr-only">{estudados.has(a.id) ? 'estudado' : 'não estudado'}</span>
                    </button>
                  </li>
                ))}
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
      <article>
        <EtiquetaArea area={assunto.area} />
        <h1 className="titulo-assunto">{assunto.titulo}</h1>
        <p className="texto-suave">{assunto.minutos} min de leitura</p>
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
        <button className={`botao grande ${estudado ? 'secundario' : 'primario'}`} onClick={() => void alternar()}>
          <Icone nome="check" tamanho={20} />
          {estudado ? 'Estudado · toque para desmarcar' : 'Marcar como estudado'}
        </button>
        <button className="botao secundario grande" onClick={() => ir(`questoes`)}>
          Praticar questões
        </button>
      </div>
    </main>
  );
}

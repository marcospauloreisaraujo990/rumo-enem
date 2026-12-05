// Redações da turma e correção pelo professor (5 competências, 0 a 200 cada).
import { useCallback, useEffect, useState } from 'react';
import { AnaliseRascunho } from '../../componentes/Analise';
import { Aviso, Carregando } from '../../componentes/comuns';
import { Icone } from '../../componentes/Icone';
import { ir } from '../../estado/ganchos';
import { api, mensagemDeErro } from '../../servicos/api';
import { COMPETENCIAS, NOTAS_COMPETENCIA } from '../../tipos';
import { CabecalhoProfessor } from './comum';

interface ItemLista {
  id: string;
  tema: string;
  aluno: string;
  escrita_em: string;
  /** Quando chegou ao servidor. O horário de escrita vem do relógio do celular, que pode estar errado. */
  recebida_em?: string;
  total: number | null;
  corrigida_em: string | null;
}

interface RedacaoCompleta {
  id: string;
  tema: string;
  texto: string;
  escrita_em: string;
  recebida_em?: string;
  aluno: string;
  turma_id: number;
  turma: string;
  notas: number[] | null;
  comentario: string | null;
  total: number | null;
  corrigida_em: string | null;
}

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
/** Data em que a redação chegou ao servidor (ou a do celular, se a API não mandar). */
const recebida = (r: { recebida_em?: string; escrita_em: string }) => data(r.recebida_em ?? r.escrita_em);

/** Seção do painel da turma: as que esperam correção aparecem primeiro. */
/** atualizadoEm: muda a cada atualização do painel (30 s), e a lista acompanha. */
export function RedacoesDaTurma({ turmaId, atualizadoEm }: { turmaId: number; atualizadoEm: string }) {
  const [lista, setLista] = useState<ItemLista[] | null>(null);
  const [erro, setErro] = useState('');

  // Se uma recarga falhar, a última lista continua na tela com o aviso acima dela
  useEffect(() => {
    api<ItemLista[]>(`/api/redacoes/turma/${turmaId}`)
      .then((l) => {
        setLista(l);
        setErro('');
      })
      .catch((falha) => setErro(mensagemDeErro(falha)));
  }, [turmaId, atualizadoEm]);

  const esperando = lista?.filter((r) => !r.corrigida_em).length ?? 0;

  return (
    <section className="cartao">
      <div className="cartao-cabeca">
        <h2>Redações</h2>
        {esperando > 0 && <span className="selo-alerta">{esperando} para corrigir</span>}
      </div>
      {erro && <Aviso>{lista ? `Não foi possível atualizar as redações. ${erro}` : erro}</Aviso>}
      {lista === null ? (
        erro ? null : (
          <Carregando />
        )
      ) : !lista.length ? (
        <p className="texto-suave">Nenhuma redação enviada ainda. Os alunos escrevem em Resumos → Redação.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Aluno</th>
                <th scope="col">Tema</th>
                <th scope="col">Recebida</th>
                <th scope="col">Nota</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.id}>
                  <td>{r.aluno}</td>
                  <td>
                    <a href={`#/redacao/${r.id}`}>{r.tema}</a>
                  </td>
                  <td>{recebida(r)}</td>
                  <td className="numero">{r.corrigida_em ? r.total : <a href={`#/redacao/${r.id}`}>Corrigir</a>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function CorrigirRedacao({ id }: { id: string }) {
  const [redacao, setRedacao] = useState<RedacaoCompleta | null>(null);
  const [erro, setErro] = useState('');
  const [notas, setNotas] = useState<(number | null)[]>([null, null, null, null, null]);
  const [comentario, setComentario] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);

  const usar = useCallback((r: RedacaoCompleta) => {
    setRedacao(r);
    setNotas(r.notas ?? [null, null, null, null, null]);
    setComentario(r.comentario ?? '');
  }, []);

  useEffect(() => {
    api<RedacaoCompleta>(`/api/redacoes/${encodeURIComponent(id)}`)
      .then(usar)
      .catch((falha) => setErro(mensagemDeErro(falha)));
  }, [id, usar]);

  function darNota(competencia: number, nota: number) {
    setNotas((atuais) => atuais.map((n, i) => (i === competencia ? nota : n)));
    setSalvo(false);
  }

  const completas = notas.every((n) => n !== null);
  const total = notas.reduce<number>((soma, n) => soma + (n ?? 0), 0);

  async function salvar() {
    setSalvando(true);
    setErro('');
    try {
      usar(
        await api<RedacaoCompleta>(`/api/redacoes/${encodeURIComponent(id)}/correcao`, {
          metodo: 'PUT',
          corpo: { notas, comentario },
        }),
      );
      setSalvo(true);
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="professor">
      <CabecalhoProfessor />
      <main className="pagina larga">
        <button className="link voltar-link" onClick={() => ir(redacao ? `turma/${redacao.turma_id}` : 'turmas')}>
          <Icone nome="voltar" tamanho={18} /> {redacao ? redacao.turma : 'Minhas turmas'}
        </button>
        {!redacao ? (
          erro ? (
            <Aviso>{erro}</Aviso>
          ) : (
            <Carregando texto="Abrindo a redação…" />
          )
        ) : (
          <div className="correcao-grade">
            <div className="correcao-coluna">
              <section className="cartao">
                <p className="rotulo">Tema</p>
                <h1 className="titulo-pagina">{redacao.tema}</h1>
                <p className="texto-suave">
                  {redacao.aluno} · recebida em {recebida(redacao)}
                </p>
                <div className="texto-lido">{redacao.texto}</div>
              </section>
              <details className="cartao">
                <summary>Análise automática do texto (apoio para a correção)</summary>
                <AnaliseRascunho texto={redacao.texto} tema={redacao.tema} titulo="Análise automática" />
              </details>
            </div>

            <section className="cartao correcao-form" aria-label="Correção">
              <h2>Correção</h2>
              {COMPETENCIAS.map((c, i) => (
                <fieldset key={c.numero} className="competencia">
                  <legend>
                    {c.numero}. {c.nome}
                    <small>{c.resumo}</small>
                  </legend>
                  {/* Rádios nativos: um Tab por competência e setas para trocar a nota */}
                  <div className="notas-competencia">
                    {NOTAS_COMPETENCIA.map((n) => (
                      <label key={n} className={notas[i] === n ? 'ativo' : ''}>
                        <input
                          type="radio"
                          name={`competencia-${c.numero}`}
                          value={n}
                          checked={notas[i] === n}
                          onChange={() => darNota(i, n)}
                        />
                        {n}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <p className="nota-total">
                <b className="numero">{completas ? total : '—'}</b> <span>de 1000 pontos</span>
              </p>
              <label>
                Comentário para o aluno
                <textarea
                  className="ligacao"
                  rows={5}
                  maxLength={2000}
                  value={comentario}
                  onChange={(e) => {
                    setComentario(e.target.value);
                    setSalvo(false);
                  }}
                />
                <small>Diga o que está bom e o que melhorar na próxima. Opcional.</small>
              </label>
              {erro && (
                <p className="erro" role="alert">
                  {erro}
                </p>
              )}
              {salvo && (
                <p className="sucesso" role="status">
                  Correção salva. O aluno vê a nota na próxima vez que abrir o app com internet.
                </p>
              )}
              <button className="botao primario grande" disabled={!completas || salvando} onClick={() => void salvar()}>
                {salvando ? 'Salvando…' : redacao.corrigida_em ? 'Salvar nova correção' : 'Salvar correção'}
              </button>
              {!completas && <p className="texto-suave">Escolha uma nota em cada competência.</p>}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

// US11 · desempenho da turma por área · US15 · quem precisa de reforço (RF12, RF16, RN06)
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Aviso, BarraProgresso, Carregando } from '../../componentes/comuns';
import { Icone } from '../../componentes/Icone';
import { ir } from '../../estado/ganchos';
import { diasDesde, tempoDesde } from '../../lib/regras';
import { api, mensagemDeErro } from '../../servicos/api';
import { AREAS, type Area } from '../../tipos';
import { BotaoCopiar, CabecalhoProfessor } from './comum';
import { RedacoesDaTurma } from './Redacoes';

interface DadosPainel {
  turma: { id: number; nome: string; codigo: string };
  alunos: {
    id: number;
    nome: string;
    respondidas: number;
    acertos: number;
    percentual: number | null;
    ultima_atividade: string | null;
  }[];
  areas: { area: Area; respondidas: number; acertos: number; percentual: number | null }[];
  reforco: Record<Area, { aluno_id: number; nome: string; respondidas: number; percentual: number }[]>;
  atualizado_em: string;
}

/** Atualiza sozinho a cada 30 s: o resultado sincronizado aparece em até 1 minuto. */
const INTERVALO_MS = 30_000;

const buscarPainel = (id: string) => api<DadosPainel>(`/api/turmas/${encodeURIComponent(id)}/painel`);

export function Painel({ id }: { id: string }) {
  const [dados, setDados] = useState<DadosPainel | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  /** Guarda o resultado de uma busca do painel (o estado só muda quando a resposta chega). */
  const aplicar = useCallback(
    (busca: Promise<DadosPainel>) =>
      busca.then(
        (novos) => {
          setDados(novos);
          setErro('');
        },
        (falha) => setErro(mensagemDeErro(falha)),
      ),
    [],
  );

  /** Atualização (botão e a cada 30 s): desabilita o botão enquanto busca. */
  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      await aplicar(buscarPainel(id));
    } finally {
      setCarregando(false);
    }
  }, [aplicar, id]);

  // Na primeira carga o botão ainda não aparece (a tela mostra "Montando o painel…")
  useEffect(() => {
    void aplicar(buscarPainel(id));
    const intervalo = window.setInterval(() => void carregar(), INTERVALO_MS);
    return () => window.clearInterval(intervalo);
  }, [aplicar, carregar, id]);

  if (!dados) {
    return (
      <div className="professor">
        <CabecalhoProfessor />
        <main className="pagina larga">{erro ? <Aviso>{erro}</Aviso> : <Carregando texto="Montando o painel…" />}</main>
      </div>
    );
  }

  const totalRespondidas = dados.alunos.reduce((s, a) => s + a.respondidas, 0);
  const totalAcertos = dados.alunos.reduce((s, a) => s + a.acertos, 0);
  const ativosSemana = dados.alunos.filter((a) => (diasDesde(a.ultima_atividade) ?? 99) < 7).length;

  return (
    <div className="professor">
      <CabecalhoProfessor />
      <main className="pagina larga">
        <button className="link voltar-link" onClick={() => ir('turmas')}>
          <Icone nome="voltar" tamanho={18} /> Minhas turmas
        </button>

        <div className="painel-cabeca">
          <div>
            <h1 className="titulo-pagina">{dados.turma.nome}</h1>
            <p className="texto-suave">
              Código da turma <b className="codigo-inline">{dados.turma.codigo}</b>
            </p>
          </div>
          <div className="painel-acoes">
            <BotaoCopiar texto={dados.turma.codigo} />
            <button className="botao secundario pequeno" onClick={() => void carregar()} disabled={carregando}>
              <Icone nome="atualizar" tamanho={18} /> Atualizar
            </button>
          </div>
        </div>
        <p className="texto-suave atualizado" role="status">
          Atualizado às {new Date(dados.atualizado_em).toLocaleTimeString('pt-BR')} · atualiza sozinho a cada 30 s. Só
          aparecem respostas já enviadas pelos celulares.
        </p>
        {erro && <Aviso icone="semSinal">{erro}</Aviso>}

        {!dados.alunos.length ? (
          <section className="cartao destaque-codigo">
            <p>Nenhum aluno ainda. Passe este código para a turma:</p>
            <p className="codigo-grande">{dados.turma.codigo}</p>
          </section>
        ) : (
          <>
            <section className="kpis">
              <div className="cartao kpi">
                <b>{dados.alunos.length}</b>
                <span>alunos</span>
              </div>
              <div className="cartao kpi">
                <b>{ativosSemana}</b>
                <span>estudaram nos últimos 7 dias</span>
              </div>
              <div className="cartao kpi">
                <b>{totalRespondidas}</b>
                <span>questões respondidas</span>
              </div>
              <div className="cartao kpi">
                <b>{totalRespondidas ? `${Math.round((totalAcertos * 100) / totalRespondidas)}%` : '—'}</b>
                <span>de acerto geral</span>
              </div>
            </section>

            <div className="painel-grade">
              {/* RF12 · percentual de acerto por área */}
              <section className="cartao">
                <h2>Acerto da turma por área</h2>
                <ul className="lista-areas">
                  {AREAS.map((a) => {
                    const dado = dados.areas.find((x) => x.area === a.id);
                    return (
                      <li key={a.id}>
                        <div className="lista-areas-linha">
                          <span>{a.nome}</span>
                          <span className="numero">
                            {dado?.percentual == null ? 'sem respostas' : `${dado.percentual}%`}
                            {dado?.respondidas ? <small> · {dado.respondidas} questões</small> : null}
                          </span>
                        </div>
                        <BarraProgresso valor={dado?.percentual ?? 0} cor={a.cor} rotulo={`Acerto em ${a.nome}`} />
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* RF16 · alunos com menor acerto em cada área */}
              <section className="cartao">
                <h2>Precisam de reforço</h2>
                <p className="texto-suave">Menor acerto em cada área (mínimo de 3 questões respondidas).</p>
                <ul className="reforco">
                  {AREAS.map((a) => (
                    <li key={a.id}>
                      <p className="reforco-area" style={{ '--cor': a.cor } as CSSProperties}>
                        {a.nome}
                      </p>
                      {dados.reforco[a.id]?.length ? (
                        <ul>
                          {dados.reforco[a.id].map((aluno) => (
                            <li key={aluno.aluno_id}>
                              <span>{aluno.nome}</span>
                              <span className={`percentual ${aluno.percentual < 50 ? 'baixo' : ''}`}>
                                {aluno.percentual}%
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="texto-suave">Ainda sem dados suficientes.</p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="cartao">
              <h2>Alunos</h2>
              <div className="tabela-rolagem">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th scope="col">Aluno</th>
                      <th scope="col">Questões</th>
                      <th scope="col">Acerto</th>
                      <th scope="col">Último estudo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.alunos.map((a) => {
                      const parado = diasDesde(a.ultima_atividade);
                      return (
                        <tr key={a.id}>
                          <td>{a.nome}</td>
                          <td className="numero">{a.respondidas}</td>
                          <td className="numero">{a.percentual == null ? '—' : `${a.percentual}%`}</td>
                          <td>
                            {tempoDesde(a.ultima_atividade)}
                            {/* US19: quem se afastou, por exemplo na colheita */}
                            {parado !== null && parado > 7 && <span className="selo-alerta">mais de 7 dias</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <RedacoesDaTurma turmaId={dados.turma.id} atualizadoEm={dados.atualizado_em} />
          </>
        )}
      </main>
    </div>
  );
}

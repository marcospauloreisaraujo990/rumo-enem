// Redação: o aluno escreve (até sem internet), vê a análise do rascunho, envia ao
// professor e depois recebe as notas das 5 competências e o comentário.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnaliseRascunho } from '../componentes/Analise';
import { Aviso, BarraProgresso, Carregando, Dialogo, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { ir, useOnline } from '../estado/ganchos';
import { useUsuario } from '../estado/sessao';
import {
  LIMITES_REDACAO,
  TEMAS_SUGERIDOS,
  apagarRascunho,
  baixarCorrecoes,
  enviarRedacao,
  lerRedacao,
  listarRedacoes,
  motivoDaRecusa,
  motivoParaNaoEnviar,
  novaRedacao,
  salvarRascunho,
} from '../servicos/redacoes';
import { aoMudarPendencias } from '../servicos/sincronizacao';
import { COMPETENCIAS, type RedacaoLocal } from '../tipos';

function situacao(r: RedacaoLocal): { texto: string; classe: string } {
  if (r.correcao) return { texto: `Corrigida · ${r.correcao.total} pontos`, classe: 'enviado' };
  if (r.sincronizada) return { texto: 'Enviada · esperando a correção', classe: '' };
  if (r.enviada_em) return { texto: 'Vai ser enviada quando a internet voltar', classe: 'pendente' };
  if (r.recusada) return { texto: `Não foi enviada · ${r.recusada}`, classe: 'pendente' };
  return { texto: 'Rascunho', classe: '' };
}

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** Busca correções quando há internet e recarrega a lista local quando algo muda. */
function useAtualizarCorrecoes(recarregar: () => void) {
  const online = useOnline();
  useEffect(() => {
    if (!online) return;
    baixarCorrecoes()
      .then(recarregar)
      .catch(() => undefined); // sem sinal bom: fica com o que já está no celular
  }, [online, recarregar]);
  useEffect(() => aoMudarPendencias(recarregar), [recarregar]);
}

export function Redacoes() {
  const [redacoes, setRedacoes] = useState<RedacaoLocal[] | null>(null);
  const recarregar = useCallback(() => {
    void listarRedacoes().then(setRedacoes);
  }, []);
  useEffect(recarregar, [recarregar]);
  useAtualizarCorrecoes(recarregar);

  async function comecar() {
    const nova = await novaRedacao();
    ir(`redacao/${nova.id}`);
  }

  return (
    <main className="pagina">
      <Topo titulo="Redação" voltar="estudar" />
      <p className="texto-suave">
        Escreva o rascunho aqui, mesmo sem internet. O app aponta o que conferir e, quando você enviar, o professor da
        sua turma corrige as 5 competências do ENEM.
      </p>
      <button className="botao primario grande" onClick={() => void comecar()}>
        <Icone nome="lapis" tamanho={20} /> Escrever nova redação
      </button>
      {redacoes === null ? (
        <Carregando />
      ) : !redacoes.length ? (
        <p className="vazio">Você ainda não escreveu nenhuma redação.</p>
      ) : (
        <ul className="lista-cartoes">
          {redacoes.map((r) => {
            const s = situacao(r);
            return (
              <li key={r.id}>
                <button className="cartao item-simulado" onClick={() => ir(`redacao/${r.id}`)}>
                  <span className="item-simulado-texto">
                    <b>{r.tema.trim() || 'Sem tema'}</b>
                    <small>{dataCurta(r.enviada_em ?? r.atualizada_em)}</small>
                    <small className={s.classe}>{s.texto}</small>
                  </span>
                  <Icone nome="seta" tamanho={20} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

export function RedacaoTela({ id }: { id: string }) {
  const [redacao, setRedacao] = useState<RedacaoLocal | null | undefined>(undefined);
  const recarregar = useCallback(() => {
    void lerRedacao(id).then((r) => setRedacao(r ?? null));
  }, [id]);
  useEffect(recarregar, [recarregar]);
  useAtualizarCorrecoes(recarregar);

  if (redacao === undefined) return <Carregando />;
  if (redacao === null) {
    return (
      <main className="pagina">
        <Topo titulo="Redação" voltar="redacoes" />
        <p className="vazio">Redação não encontrada neste celular.</p>
      </main>
    );
  }
  return redacao.enviada_em ? (
    <RedacaoEnviada redacao={redacao} />
  ) : (
    <Editor key={redacao.id} inicial={redacao} aoEnviar={recarregar} />
  );
}

function Editor({ inicial, aoEnviar }: { inicial: RedacaoLocal; aoEnviar: () => void }) {
  const usuario = useUsuario();
  const [tema, setTema] = useState(inicial.tema);
  const [texto, setTexto] = useState(inicial.texto);
  const [dialogo, setDialogo] = useState<'enviar' | 'apagar' | null>(null);
  const [mostrarAnalise, setMostrarAnalise] = useState(false);
  const pendente = useRef<{ tema?: string; texto?: string }>({});
  const relogio = useRef<number | undefined>(undefined);

  // Salva no celular pouco depois de parar de digitar, e ao sair da tela
  const salvar = useCallback(async () => {
    window.clearTimeout(relogio.current);
    const mudancas = pendente.current;
    pendente.current = {};
    if (Object.keys(mudancas).length) await salvarRascunho(inicial.id, mudancas);
  }, [inicial.id]);
  useEffect(() => () => void salvar(), [salvar]);

  function mudar(campo: 'tema' | 'texto', valor: string) {
    if (campo === 'tema') setTema(valor);
    else setTexto(valor);
    pendente.current[campo] = valor;
    window.clearTimeout(relogio.current);
    relogio.current = window.setTimeout(() => void salvar(), 600);
  }

  const motivo = motivoParaNaoEnviar({ tema, texto }, usuario.turma !== null);
  const recusa = motivoDaRecusa(inicial);

  async function enviar() {
    setDialogo(null);
    await salvar();
    await enviarRedacao(inicial.id);
    aoEnviar();
  }

  async function apagar() {
    setDialogo(null);
    window.clearTimeout(relogio.current);
    pendente.current = {};
    await apagarRascunho(inicial.id);
    ir('redacoes');
  }

  return (
    <main className="pagina">
      <Topo titulo="Redação" voltar="redacoes" />

      {recusa && (
        <Aviso>
          <b>O professor não recebeu esta redação.</b> Motivo: {recusa} O texto continua salvo aqui: corrija o que o
          motivo indica e toque em "Enviar ao professor" de novo.
        </Aviso>
      )}

      <label>
        Tema
        <input
          value={tema}
          maxLength={LIMITES_REDACAO.temaMax}
          placeholder="Escreva o tema ou escolha um abaixo"
          onChange={(e) => mudar('tema', e.target.value)}
        />
      </label>
      {!tema.trim() && (
        <div className="chips" role="group" aria-label="Temas para treinar">
          {TEMAS_SUGERIDOS.map((t) => (
            <button key={t} className="chip" onClick={() => mudar('tema', t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      <label>
        Texto
        <textarea
          className="texto-redacao"
          value={texto}
          rows={16}
          maxLength={LIMITES_REDACAO.textoMax}
          placeholder="Tecle Enter para começar um parágrafo novo. Na folha da prova, use recuo, sem pular linha."
          onChange={(e) => mudar('texto', e.target.value)}
        />
        <small>Salvo neste celular enquanto você escreve. Funciona sem internet.</small>
      </label>

      <button
        className="botao secundario grande"
        aria-expanded={mostrarAnalise}
        onClick={() => setMostrarAnalise((m) => !m)}
      >
        <Icone nome="questoes" tamanho={20} /> {mostrarAnalise ? 'Esconder a análise' : 'Analisar rascunho'}
      </button>
      {mostrarAnalise && <AnaliseRascunho texto={texto} tema={tema} />}

      {motivo && texto.trim() && <Aviso>{motivo}</Aviso>}
      <div className="acoes-finais">
        <button className="botao primario grande" disabled={motivo !== null} onClick={() => setDialogo('enviar')}>
          Enviar ao professor
        </button>
        <button className="botao simples" onClick={() => setDialogo('apagar')}>
          Apagar rascunho
        </button>
      </div>

      {dialogo === 'enviar' && (
        <Dialogo
          titulo="Enviar ao professor?"
          aoFechar={() => setDialogo(null)}
          acoes={[
            { texto: 'Enviar', tipo: 'primario', aoClicar: () => void enviar() },
            { texto: 'Continuar escrevendo', aoClicar: () => setDialogo(null) },
          ]}
        >
          <p>
            Depois de enviar, o texto não pode mais ser mudado. Sem internet, ele vai sozinho quando o sinal voltar.
          </p>
        </Dialogo>
      )}
      {dialogo === 'apagar' && (
        <Dialogo
          titulo="Apagar este rascunho?"
          aoFechar={() => setDialogo(null)}
          acoes={[
            { texto: 'Apagar', tipo: 'perigo', aoClicar: () => void apagar() },
            { texto: 'Cancelar', aoClicar: () => setDialogo(null) },
          ]}
        />
      )}
    </main>
  );
}

function RedacaoEnviada({ redacao }: { redacao: RedacaoLocal }) {
  const s = situacao(redacao);
  const { correcao } = redacao;
  return (
    <main className="pagina leitura">
      <Topo titulo="Redação" voltar="redacoes" />
      <article>
        <p className="rotulo">Tema</p>
        <h1 className="titulo-assunto">{redacao.tema}</h1>
        <p className={`texto-suave status-redacao ${s.classe}`}>
          Enviada em {dataCurta(redacao.enviada_em ?? redacao.atualizada_em)} · {s.texto}
        </p>
      </article>

      {correcao ? (
        <section className="cartao correcao" aria-label="Correção do professor">
          <p className="nota-total">
            <b className="numero">{correcao.total}</b> <span>de 1000 pontos</span>
          </p>
          <ul className="lista-areas">
            {COMPETENCIAS.map((c, i) => (
              <li key={c.numero}>
                <div className="lista-areas-linha">
                  <span>
                    {c.numero}. {c.nome}
                  </span>
                  <span className="numero">{correcao.notas[i]} / 200</span>
                </div>
                <BarraProgresso valor={(correcao.notas[i] / 200) * 100} rotulo={`Competência ${c.numero}`} />
              </li>
            ))}
          </ul>
          {correcao.comentario && (
            <div className="como-cai">
              <p className="rotulo">Comentário do professor</p>
              <p className="pre">{correcao.comentario}</p>
            </div>
          )}
        </section>
      ) : (
        <Aviso icone={redacao.sincronizada ? 'nuvem' : 'semSinal'}>
          {redacao.sincronizada
            ? 'O professor ainda não corrigiu. A nota aparece aqui quando a correção chegar.'
            : 'A redação está guardada no celular e será enviada sozinha quando a internet voltar.'}
        </Aviso>
      )}

      <section className="cartao">
        <h2>Seu texto</h2>
        <div className="texto-lido">{redacao.texto}</div>
      </section>

      {!correcao && (
        <AnaliseRascunho texto={redacao.texto} tema={redacao.tema} titulo="Enquanto espera: análise do texto" />
      )}
    </main>
  );
}

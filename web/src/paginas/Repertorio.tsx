// Banco de repertório: o aluno escolhe os temas e explica a ligação antes de ver o comentário.
import { useEffect, useState } from 'react';
import { Carregando, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { ir } from '../estado/ganchos';
import { REPERTORIOS, type Repertorio } from '../dados/repertorios';
import { MINIMO_LIGACAO, conferirTemas, podeConferir } from '../lib/regras';
import { gravar, ler } from '../servicos/banco-local';

interface Tentativa {
  escolhidos: number[];
  ligacao: string;
  conferido: boolean;
}

type Tentativas = Record<string, Tentativa>;

const lerTentativas = async () => (await ler<Tentativas>('kv', 'repertorio').catch(() => undefined)) ?? {};

export function Repertorios() {
  const [tentativas, setTentativas] = useState<Tentativas>({});

  useEffect(() => {
    void lerTentativas().then(setTentativas);
  }, []);

  return (
    <main className="pagina">
      <Topo titulo="Repertório" voltar="estudar" />
      <p className="texto-suave">
        Escolha uma referência, diga em quais temas ela serve e explique a ligação. Repertório só ajuda quando sustenta
        o seu argumento.
      </p>
      <ul className="lista-cartoes">
        {REPERTORIOS.map((r) => {
          const feito = tentativas[r.id]?.conferido;
          return (
            <li key={r.id}>
              <button className="cartao item-assunto" onClick={() => ir(`repertorio/${r.id}`)}>
                <span className={`marcador${feito ? ' feito' : ''}`} aria-hidden="true">
                  {feito && <Icone nome="check" tamanho={16} />}
                </span>
                <span className="item-assunto-texto">
                  <b>{r.titulo}</b>
                  <small>{r.tipo}</small>
                </span>
                <span className="sr-only">{feito ? 'praticado' : 'não praticado'}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

function Exercicio({ ficha }: { ficha: Repertorio }) {
  const [tentativa, setTentativa] = useState<Tentativa | null>(null);

  useEffect(() => {
    void lerTentativas().then((t) => setTentativa(t[ficha.id] ?? { escolhidos: [], ligacao: '', conferido: false }));
  }, [ficha.id]);

  if (!tentativa) return <Carregando />;
  const { escolhidos, ligacao, conferido } = tentativa;

  function mudar(nova: Tentativa) {
    setTentativa(nova);
    void lerTentativas().then((todas) => gravar('kv', { ...todas, [ficha.id]: nova }, 'repertorio'));
  }

  const alternar = (i: number) =>
    mudar({
      ...tentativa,
      escolhidos: escolhidos.includes(i) ? escolhidos.filter((x) => x !== i) : [...escolhidos, i],
    });

  const resultado = conferirTemas(
    ficha.temas.map((t) => t.serve),
    escolhidos,
  );

  return (
    <>
      <fieldset className="temas-repertorio" disabled={conferido}>
        <legend>Em quais temas essa referência serve?</legend>
        {ficha.temas.map((t, i) => (
          <label key={t.tema} className="tema-opcao">
            <input type="checkbox" checked={escolhidos.includes(i)} onChange={() => alternar(i)} />
            <span>{t.tema}</span>
          </label>
        ))}
      </fieldset>

      <label>
        Escolha um dos temas marcados e escreva como a referência ajuda a defender uma opinião
        <textarea
          className="ligacao"
          rows={5}
          maxLength={600}
          value={ligacao}
          readOnly={conferido}
          onChange={(e) => mudar({ ...tentativa, ligacao: e.target.value })}
        />
        <small>Escreva pelo menos {MINIMO_LIGACAO} caracteres.</small>
      </label>

      {!conferido ? (
        <button
          className="botao primario grande"
          disabled={!podeConferir(escolhidos, ligacao)}
          onClick={() => mudar({ ...tentativa, conferido: true })}
        >
          Ver comentário
        </button>
      ) : (
        <section className="resolucao" role="status">
          <p className={`veredito ${resultado.tudoCerto ? 'certo' : 'errado'}`}>
            {resultado.tudoCerto
              ? 'Você escolheu os temas certos.'
              : `Temas: ${resultado.acertos} de ${resultado.total} encontrados, ${resultado.equivocados} ${
                  resultado.equivocados === 1 ? 'marcado' : 'marcados'
                } sem relação.`}
          </p>
          <ul>
            {ficha.temas.map((t) => (
              <li key={t.tema}>
                <b>
                  {t.serve ? 'Serve' : 'Não serve'}: {t.tema}.
                </b>{' '}
                {t.porque}
              </li>
            ))}
          </ul>
          <p>
            <b>Um exemplo de ligação:</b> {ficha.exemplo}
          </p>
          <p>
            <b>Compare com o seu texto:</b> você explicou a ideia da referência? Mostrou a relação com o tema? Se tirar
            a referência, o argumento perde força? O app não corrige o que você escreveu: se puder, mostre ao professor.
          </p>
          <button className="botao secundario" onClick={() => mudar({ escolhidos: [], ligacao: '', conferido: false })}>
            Tentar de novo
          </button>
        </section>
      )}
    </>
  );
}

export function RepertorioTela({ id }: { id: string }) {
  const ficha = REPERTORIOS.find((r) => r.id === id);
  return (
    <main className="pagina leitura">
      <Topo titulo="Repertório" voltar="repertorios" />
      {ficha ? (
        <>
          <article>
            <p className="rotulo">{ficha.tipo}</p>
            <h1 className="titulo-assunto">{ficha.titulo}</h1>
            <p className="resumo-lead">{ficha.ideia}</p>
          </article>
          <Exercicio key={ficha.id} ficha={ficha} />
        </>
      ) : (
        <p className="vazio">Referência não encontrada.</p>
      )}
    </main>
  );
}

// US02 · o professor cria turmas com código de convite (RF02)
import { useEffect, useState, type FormEvent } from 'react';
import { Aviso, Carregando } from '../../componentes/comuns';
import { Icone } from '../../componentes/Icone';
import { ir } from '../../estado/ganchos';
import { api, mensagemDeErro } from '../../servicos/api';
import { BotaoCopiar, CabecalhoProfessor } from './comum';

interface TurmaResumo {
  id: number;
  nome: string;
  codigo: string;
  alunos: number;
}

export function Turmas() {
  const [turmas, setTurmas] = useState<TurmaResumo[] | null>(null);
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [nova, setNova] = useState<TurmaResumo | null>(null);
  const [criando, setCriando] = useState(false);

  useEffect(() => {
    api<TurmaResumo[]>('/api/turmas')
      .then(setTurmas)
      .catch((falha) => {
        setErro(mensagemDeErro(falha));
        setTurmas([]);
      });
  }, [nova]);

  async function criar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    setCriando(true);
    try {
      setNova(await api<TurmaResumo>('/api/turmas', { metodo: 'POST', corpo: { nome } }));
      setNome('');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setCriando(false);
    }
  }

  return (
    <div className="professor">
      <CabecalhoProfessor />
      <main className="pagina larga">
        <h1 className="titulo-pagina">Minhas turmas</h1>

        {nova && (
          <section className="cartao destaque-codigo" role="status">
            <p>
              Turma <b>{nova.nome}</b> criada. Passe este código para os alunos:
            </p>
            <p className="codigo-grande">{nova.codigo}</p>
            <BotaoCopiar texto={nova.codigo} />
          </section>
        )}

        <form className="cartao linha-form criar-turma" onSubmit={criar}>
          <label className="sr-only" htmlFor="nome-turma">
            Nome da turma
          </label>
          <input
            id="nome-turma"
            placeholder="Nome da nova turma (ex.: 3º ano A)"
            required
            minLength={2}
            maxLength={60}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          <button className="botao primario" disabled={criando}>
            <Icone nome="mais" tamanho={20} /> {criando ? 'Criando…' : 'Criar turma'}
          </button>
        </form>
        {erro && <Aviso>{erro}</Aviso>}

        {turmas === null ? (
          <Carregando />
        ) : !turmas.length ? (
          <p className="vazio">Você ainda não tem turmas. Crie a primeira acima.</p>
        ) : (
          <ul className="grade-turmas">
            {turmas.map((t) => (
              <li key={t.id}>
                <button className="cartao item-turma" onClick={() => ir(`turma/${t.id}`)}>
                  <span className="item-turma-icone" aria-hidden="true">
                    <Icone nome="turma" tamanho={26} />
                  </span>
                  <span className="item-turma-texto">
                    <b>{t.nome}</b>
                    <small>
                      Código {t.codigo} · {t.alunos} {t.alunos === 1 ? 'aluno' : 'alunos'}
                    </small>
                  </span>
                  <Icone nome="seta" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

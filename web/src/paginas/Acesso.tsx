// US01, US02, US03 · cadastro e login (RF01, RF02, RF03)
import { useState, type FormEvent } from 'react';
import type { ReactNode } from 'react';
import { Aviso, Marca } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { IlustracaoFormatura } from '../componentes/Ilustracoes';
import { ir, useOnline } from '../estado/ganchos';
import { useSessao } from '../estado/sessao';
import { api, mensagemDeErro } from '../servicos/api';
import type { Sessao } from '../tipos';

/** Moldura das telas de acesso: painel da marca (telas grandes) + formulário. */
function MolduraAcesso({ children }: { children: ReactNode }) {
  return (
    <div className="acesso-pagina">
      <aside className="acesso-lado" aria-hidden="true">
        <Marca clara />
        <IlustracaoFormatura className="acesso-ilustracao" />
        <p className="acesso-lado-titulo">Reforço para o ENEM feito para quem estuda no campo e no interior.</p>
        <ul>
          <li>
            <Icone nome="semSinal" tamanho={20} /> Funciona sem internet
          </li>
          <li>
            <Icone nome="relogio" tamanho={20} /> Simulados no ritmo do ENEM
          </li>
          <li>
            <Icone nome="broto" tamanho={20} /> Questões com situações do campo
          </li>
        </ul>
      </aside>
      {children}
    </div>
  );
}

function SemInternetAviso() {
  return (
    <Aviso icone="semSinal">
      <b>Sem internet.</b> Para entrar pela primeira vez neste celular, conecte-se. Depois disso, o app funciona
      offline.
    </Aviso>
  );
}

export function Entrar() {
  const { entrar, aviso } = useSessao();
  const online = useOnline();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const sessao = await api<Sessao>('/api/auth/login', { metodo: 'POST', corpo: { email, senha } });
      await entrar(sessao);
      ir(sessao.usuario.perfil === 'aluno' ? 'inicio' : 'turmas');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <MolduraAcesso>
      <main className="acesso">
        <Marca />
        <p className="acesso-sub">Reforço para o ENEM feito para quem estuda no campo e no interior.</p>
        {!online && <SemInternetAviso />}
        {aviso && <Aviso>{aviso}</Aviso>}
        <form className="cartao formulario" onSubmit={enviar}>
          <h1>Entrar</h1>
          <label>
            E-mail
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Senha
            <input
              type="password"
              autoComplete="current-password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
          </label>
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          <button className="botao primario grande" disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
        <p className="acesso-troca">
          Ainda não tem conta? <a href="#/cadastro">Criar conta</a>
        </p>
      </main>
    </MolduraAcesso>
  );
}

export function Cadastro() {
  const { entrar } = useSessao();
  const online = useOnline();
  const [perfil, setPerfil] = useState<'aluno' | 'professor'>('aluno');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [codigoProfessor, setCodigoProfessor] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const sessao = await api<Sessao>('/api/auth/cadastro', {
        metodo: 'POST',
        corpo: {
          perfil,
          nome,
          email,
          senha,
          ...(perfil === 'aluno' ? { codigoTurma: codigo } : {}),
          ...(perfil === 'professor' && codigoProfessor ? { codigoProfessor } : {}),
        },
      });
      await entrar(sessao);
      ir(perfil === 'aluno' ? 'inicio' : 'turmas');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <MolduraAcesso>
      <main className="acesso">
        <Marca />
        {!online && <SemInternetAviso />}
        <form className="cartao formulario" onSubmit={enviar}>
          <h1>Criar conta</h1>
          <div className="segmentos" role="radiogroup" aria-label="Tipo de conta">
            {(['aluno', 'professor'] as const).map((p) => (
              <button
                type="button"
                key={p}
                role="radio"
                aria-checked={perfil === p}
                className={perfil === p ? 'ativo' : ''}
                onClick={() => setPerfil(p)}
              >
                {p === 'aluno' ? 'Sou aluno' : 'Sou professor'}
              </button>
            ))}
          </div>
          <label>
            Nome
            <input autoComplete="name" required value={nome} onChange={(e) => setNome(e.target.value)} />
          </label>
          <label>
            E-mail
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Senha <small>(mínimo de 6 caracteres)</small>
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
          </label>
          {perfil === 'aluno' && (
            <label>
              Código da turma <small>(o professor passa para você)</small>
              <input
                className="campo-codigo"
                required
                maxLength={6}
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="Ex.: CAMPO1"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              />
            </label>
          )}
          {perfil === 'professor' && (
            <label>
              Código de professor <small>(se a coordenação passou um)</small>
              <input autoComplete="off" value={codigoProfessor} onChange={(e) => setCodigoProfessor(e.target.value)} />
            </label>
          )}
          <p className="privacidade">Guardamos só seu nome, e-mail e turma (LGPD).</p>
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          <button className="botao primario grande" disabled={enviando}>
            {enviando ? 'Criando…' : 'Criar conta'}
          </button>
        </form>
        <p className="acesso-troca">
          Já tem conta? <a href="#/">Entrar</a>
        </p>
      </main>
    </MolduraAcesso>
  );
}

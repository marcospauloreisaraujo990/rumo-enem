// Conta: dados (RNF08), troca de turma (RN04), instalar o app e sair
import { useEffect, useState, type FormEvent } from 'react';
import { Aviso, Dialogo, Topo } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { IlustracaoNotebook } from '../componentes/Ilustracoes';
import { useOnline, usePendencias } from '../estado/ganchos';
import { useSessao, useUsuario } from '../estado/sessao';
import { api, mensagemDeErro } from '../servicos/api';
import { aoMudarInstalacao, instalarApp, podeInstalar } from '../servicos/pwa';
import { useTema } from '../servicos/tema';
import type { Usuario } from '../tipos';

export function Conta() {
  const usuario = useUsuario();
  const { sair, atualizarUsuario } = useSessao();
  const online = useOnline();
  const pendencias = usePendencias();
  const [codigo, setCodigo] = useState('');
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const [instalavel, setInstalavel] = useState(podeInstalar());
  const [tema, definirTema] = useTema();

  useEffect(() => aoMudarInstalacao(() => setInstalavel(podeInstalar())), []);

  async function trocarTurma(e: FormEvent) {
    e.preventDefault();
    setMensagem(null);
    try {
      const atualizado = await api<Usuario>('/api/auth/me/turma', { metodo: 'PUT', corpo: { codigo } });
      await atualizarUsuario({ ...atualizado, estudados: usuario.estudados, dias_de_estudo: usuario.dias_de_estudo });
      setCodigo('');
      setMensagem({ tipo: 'sucesso', texto: `Pronto! Agora você está na turma ${atualizado.turma?.nome}.` });
    } catch (falha) {
      setMensagem({ tipo: 'erro', texto: mensagemDeErro(falha) });
    }
  }

  return (
    <main className="pagina conta">
      <Topo icone={<Icone nome="usuario" tamanho={44} espessura={2.4} />} titulo="Conta" />

      <section className="cartao dados-conta">
        <div className="avatar" aria-hidden="true">
          {usuario.nome.charAt(0).toUpperCase()}
        </div>
        <div className="dados-conta-texto">
          <h2>{usuario.nome}</h2>
          <p>
            <Icone nome="email" tamanho={20} /> {usuario.email}
          </p>
          <p className="selo-perfil">
            <Icone nome="checkCirculo" tamanho={18} /> {usuario.perfil === 'aluno' ? 'Aluno' : 'Professor'}
          </p>
        </div>
      </section>

      <section className="cartao tema">
        <div className="tema-conteudo">
          <div className="cartao-titulo">
            <Icone nome="paleta" tamanho={36} />
            <div>
              <h2>Tema</h2>
              <p className="texto-suave">Personalize a aparência do Rumo ENEM</p>
            </div>
          </div>
          <div className="tema-opcoes" role="radiogroup" aria-label="Tema">
            {(
              [
                ['claro', 'Claro', 'sol'],
                ['escuro', 'Escuro', 'lua'],
              ] as const
            ).map(([valor, nome, icone]) => (
              <button
                key={valor}
                role="radio"
                aria-checked={tema === valor}
                className={tema === valor ? 'tema-escolha ativo' : 'tema-escolha'}
                onClick={() => definirTema(valor)}
              >
                <Icone nome={icone} tamanho={26} />
                <span>{nome}</span>
                <i className="radio" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
        <div className="tema-ilustracao">
          <IlustracaoNotebook escuro={tema === 'escuro'} />
        </div>
      </section>

      {usuario.perfil === 'aluno' && (
        <section className="cartao formulario">
          <div className="cartao-titulo">
            <Icone nome="turma" tamanho={34} />
            <div>
              <h2>Turma</h2>
              <p className="texto-suave">Para entrar em outra turma, use o código que o professor passar.</p>
            </div>
          </div>
          <p className="turma-atual">
            {usuario.turma ? (
              <>
                <b>{usuario.turma.nome}</b> · código {usuario.turma.codigo}
              </>
            ) : (
              'Você ainda não está em uma turma.'
            )}
          </p>
          <form className="linha-form" onSubmit={trocarTurma}>
            <input
              className="campo-codigo"
              aria-label="Código da nova turma"
              placeholder="Código da nova turma"
              maxLength={6}
              required
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            />
            <button className="botao secundario" disabled={!online || codigo.length !== 6}>
              Trocar
            </button>
          </form>
          {!online && <p className="texto-suave">Para trocar de turma, conecte-se.</p>}
          {mensagem && (
            <p className={mensagem.tipo} role={mensagem.tipo === 'erro' ? 'alert' : 'status'}>
              {mensagem.texto}
            </p>
          )}
        </section>
      )}

      {instalavel && (
        <section className="cartao">
          <div className="cartao-titulo">
            <Icone nome="celular" tamanho={34} />
            <div>
              <h2>Instalar no celular</h2>
              <p className="texto-suave">O Rumo ENEM fica na tela inicial, como um aplicativo, e abre sem internet.</p>
            </div>
          </div>
          <button className="botao amarelo grande" onClick={() => void instalarApp()}>
            <Icone nome="baixar" tamanho={20} /> Instalar
          </button>
        </section>
      )}

      <section className="cartao privacidade-cartao">
        <div className="cartao-titulo">
          <Icone nome="escudo" tamanho={36} />
          <div>
            <h2>Seus dados</h2>
            <p className="texto-suave">Confira suas informações pessoais cadastradas na plataforma.</p>
          </div>
        </div>
        <dl className="dados-lista">
          <div>
            <Icone nome="usuario" tamanho={20} />
            <dt>Nome:</dt>
            <dd>{usuario.nome}</dd>
          </div>
          <div>
            <Icone nome="email" tamanho={20} />
            <dt>Email:</dt>
            <dd>{usuario.email}</dd>
          </div>
          {usuario.perfil === 'aluno' && (
            <div>
              <Icone nome="turma" tamanho={20} />
              <dt>Turma:</dt>
              <dd>{usuario.turma ? usuario.turma.nome : 'Nenhuma'}</dd>
            </div>
          )}
        </dl>
        <p className="texto-suave lgpd">
          Guardamos só nome, e-mail e turma. Você vê só os seus resultados, e o professor vê só as turmas dele (LGPD).
          Ao sair, tudo o que estava salvo neste celular é apagado, para o próximo aluno não ver seus dados.
        </p>
        <button className="botao perigo grande" onClick={() => setConfirmarSaida(true)}>
          <Icone nome="sair" tamanho={20} /> Sair da conta
        </button>
      </section>

      {confirmarSaida && (
        <Dialogo
          titulo="Sair da conta?"
          aoFechar={() => setConfirmarSaida(false)}
          acoes={[
            { texto: 'Sair', tipo: 'perigo', aoClicar: () => void sair() },
            { texto: 'Cancelar', aoClicar: () => setConfirmarSaida(false) },
          ]}
        >
          {pendencias > 0 ? (
            <Aviso>
              <b>
                {pendencias} {pendencias === 1 ? 'item ainda não foi enviado' : 'itens ainda não foram enviados'}.
              </b>{' '}
              Se sair agora, eles serão perdidos. Espere ter internet para enviar.
            </Aviso>
          ) : (
            <p>Os dados salvos neste celular serão apagados. Seu progresso continua guardado na sua conta.</p>
          )}
        </Dialogo>
      )}
    </main>
  );
}

// Estrutura das telas do aluno: menu lateral (telas grandes), topo com busca e barra de abas (celular).
import type { ReactNode } from 'react';
import { useUsuario } from '../estado/sessao';
import { Busca } from './Busca';
import { Marca } from './comuns';
import { Icone, type NomeIcone } from './Icone';
import { iniciais } from './visual';

const ABAS: { rota: string; nome: string; icone: NomeIcone; ativaEm: string[] }[] = [
  { rota: 'inicio', nome: 'Início', icone: 'inicio', ativaEm: ['inicio'] },
  { rota: 'questoes', nome: 'Questões', icone: 'play', ativaEm: ['questoes'] },
  { rota: 'simulados', nome: 'Simulados', icone: 'barras', ativaEm: ['simulados', 'resultado'] },
  {
    rota: 'estudar',
    nome: 'Resumos',
    icone: 'livroAberto',
    ativaEm: ['estudar', 'assunto', 'repertorios', 'repertorio', 'redacoes', 'redacao'],
  },
  { rota: 'conta', nome: 'Conta', icone: 'usuario', ativaEm: ['conta'] },
];

function Links({ atual, classe }: { atual: string; classe: string }) {
  return ABAS.map((aba) => {
    const ativa = aba.ativaEm.includes(atual);
    return (
      <a
        key={aba.rota}
        href={`#/${aba.rota}`}
        className={ativa ? `${classe} ativa` : classe}
        aria-current={ativa ? 'page' : undefined}
      >
        <Icone nome={aba.icone} tamanho={24} />
        <span>{aba.nome}</span>
      </a>
    );
  });
}

function Avatar() {
  const usuario = useUsuario();
  return (
    <a href="#/conta" className="avatar-topo" aria-label={`Conta de ${usuario.nome}`} title={usuario.nome}>
      {iniciais(usuario.nome)}
    </a>
  );
}

export function LayoutAluno({ atual, children }: { atual: string; children: ReactNode }) {
  return (
    <div className="app-aluno">
      <aside className="lateral">
        <a href="#/inicio" className="lateral-marca" aria-label="Rumo ENEM, início">
          <Marca clara />
        </a>
        <nav className="lateral-nav" aria-label="Navegação principal">
          <Links atual={atual} classe="lateral-item" />
        </nav>
        <div className="lateral-incentivo" aria-hidden="true">
          <Icone nome="raio" tamanho={34} />
          <b>Você consegue!</b>
          <span>
            Continue firme
            <br />
            no seu objetivo!
          </span>
        </div>
      </aside>

      <div className="area">
        <div className="area-decoracao" aria-hidden="true" />
        <header className="barra-topo">
          <a href="#/inicio" className="barra-topo-marca" aria-label="Rumo ENEM, início">
            <Marca pequena />
          </a>
          <Busca />
          <Avatar />
        </header>
        {children}
      </div>

      <nav className="abas" aria-label="Navegação principal">
        <Links atual={atual} classe="aba" />
      </nav>
    </div>
  );
}

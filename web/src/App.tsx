import { useEffect, type ReactNode } from 'react';
import { Carregando } from './componentes/comuns';
import { Icone, type NomeIcone } from './componentes/Icone';
import { ir, useRota } from './estado/ganchos';
import { useSessao } from './estado/sessao';
import { Cadastro, Entrar } from './paginas/Acesso';
import { Conta } from './paginas/Conta';
import { AssuntoTela, Estudar } from './paginas/Estudar';
import { Inicio } from './paginas/Inicio';
import { Painel } from './paginas/professor/Painel';
import { Turmas } from './paginas/professor/Turmas';
import { Prova } from './paginas/Prova';
import { CorrigirRedacao } from './paginas/professor/Redacoes';
import { Questoes } from './paginas/Questoes';
import { RedacaoTela, Redacoes } from './paginas/Redacao';
import { RepertorioTela, Repertorios } from './paginas/Repertorio';
import { Resultado } from './paginas/Resultado';
import { Simulados } from './paginas/Simulados';
import { iniciarSincronizacaoAutomatica } from './servicos/sincronizacao';

const ABAS: { rota: string; nome: string; icone: NomeIcone; ativaEm: string[] }[] = [
  { rota: 'inicio', nome: 'Início', icone: 'inicio', ativaEm: ['inicio'] },
  { rota: 'questoes', nome: 'Questões', icone: 'questoes', ativaEm: ['questoes'] },
  { rota: 'simulados', nome: 'Simulados', icone: 'relogio', ativaEm: ['simulados', 'resultado'] },
  {
    rota: 'estudar',
    nome: 'Resumos',
    icone: 'livro',
    ativaEm: ['estudar', 'assunto', 'repertorios', 'repertorio', 'redacoes', 'redacao'],
  },
  { rota: 'conta', nome: 'Conta', icone: 'usuario', ativaEm: ['conta'] },
];

function BarraAbas({ atual }: { atual: string }) {
  return (
    <nav className="abas" aria-label="Navegação principal">
      {ABAS.map((aba) => {
        const ativa = aba.ativaEm.includes(atual);
        return (
          <a
            key={aba.rota}
            href={`#/${aba.rota}`}
            className={ativa ? 'aba ativa' : 'aba'}
            aria-current={ativa ? 'page' : undefined}
          >
            <Icone nome={aba.icone} />
            <span>{aba.nome}</span>
          </a>
        );
      })}
    </nav>
  );
}

function AppAluno({ rota }: { rota: string[] }) {
  const [pagina = 'inicio', parametro = ''] = rota;

  useEffect(() => iniciarSincronizacaoAutomatica(), []);

  let tela: ReactNode;
  switch (pagina) {
    case 'questoes':
      tela = <Questoes />;
      break;
    case 'simulados':
      tela = <Simulados />;
      break;
    case 'prova':
      // Durante a prova não há barra de abas, como no dia do ENEM
      return <Prova id={parametro} />;
    case 'resultado':
      tela = <Resultado id={parametro} />;
      break;
    case 'estudar':
      tela = <Estudar />;
      break;
    case 'assunto':
      tela = <AssuntoTela id={parametro} />;
      break;
    case 'repertorios':
      tela = <Repertorios />;
      break;
    case 'repertorio':
      tela = <RepertorioTela id={parametro} />;
      break;
    case 'redacoes':
      tela = <Redacoes />;
      break;
    case 'redacao':
      tela = <RedacaoTela id={parametro} />;
      break;
    case 'conta':
      tela = <Conta />;
      break;
    default:
      tela = <Inicio />;
  }

  return (
    <div className="app-aluno">
      {tela}
      <BarraAbas atual={pagina} />
    </div>
  );
}

function AppProfessor({ rota }: { rota: string[] }) {
  const [pagina, parametro = ''] = rota;
  if (pagina === 'turma' && parametro) return <Painel id={parametro} />;
  if (pagina === 'redacao' && parametro) return <CorrigirRedacao id={parametro} />;
  return <Turmas />;
}

export function App() {
  const { sessao, carregando } = useSessao();
  const rota = useRota();

  // Quem já está logado e abre a tela de entrada vai para a tela inicial do seu perfil
  useEffect(() => {
    if (sessao && (rota[0] === 'cadastro' || rota.length === 0)) {
      ir(sessao.usuario.perfil === 'aluno' ? 'inicio' : 'turmas');
    }
  }, [sessao, rota]);

  if (carregando) return <Carregando texto="Abrindo o Rumo ENEM…" />;
  if (!sessao) return rota[0] === 'cadastro' ? <Cadastro /> : <Entrar />;
  if (sessao.usuario.perfil === 'aluno') return <AppAluno rota={rota} />;
  return <AppProfessor rota={rota} />;
}

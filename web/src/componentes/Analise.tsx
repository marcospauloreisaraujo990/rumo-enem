// Mostra o resultado do analisador de rascunho (lib/analisador.ts).
// Usado pelo aluno enquanto escreve e pelo professor como apoio na correção.
import { useMemo } from 'react';
import { analisarRascunho, type Situacao } from '../lib/analisador';
import { Icone, type NomeIcone } from './Icone';

const ICONE: Record<Situacao, NomeIcone> = { ok: 'check', atencao: 'alerta', alerta: 'alerta' };
const ROTULO: Record<Situacao, string> = { ok: 'Certo', atencao: 'Atenção', alerta: 'Importante' };
const ORDEM: Record<Situacao, number> = { alerta: 0, atencao: 1, ok: 2 };

export function AnaliseRascunho({
  texto,
  tema,
  titulo = 'Análise do rascunho',
}: {
  texto: string;
  tema: string;
  titulo?: string;
}) {
  const analise = useMemo(() => analisarRascunho(texto, tema), [texto, tema]);
  const itens = [...analise.itens].sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao]);

  return (
    <section className="analise" aria-label={titulo}>
      <div className="analise-cabeca">
        <h2>{titulo}</h2>
        {analise.palavras > 0 && (
          <p className="texto-suave numero">
            ≈ {analise.linhas} linhas · {analise.paragrafos} {analise.paragrafos === 1 ? 'parágrafo' : 'parágrafos'} ·{' '}
            {analise.palavras} palavras
          </p>
        )}
      </div>
      <ul className="analise-itens">
        {itens.map((item) => (
          <li key={item.id} className={`analise-item ${item.situacao}`}>
            <Icone nome={ICONE[item.situacao]} tamanho={20} />
            <div>
              <p className="analise-titulo">
                <span className="sr-only">{ROTULO[item.situacao]}: </span>
                {item.titulo}
                {item.competencia && <span className="analise-competencia">Competência {item.competencia}</span>}
              </p>
              <p className="analise-detalhe">{item.detalhe}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="texto-suave analise-aviso">
        Análise automática: aponta sinais para você conferir, não dá nota. Quem corrige é o professor.
      </p>
    </section>
  );
}

// US07 · cronômetro regressivo · US08 · entrega automática (RF07, RF08, RF09, RN05)
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alternativas, Carregando, Dialogo, EtiquetaArea, Marca } from '../componentes/comuns';
import { Icone } from '../componentes/Icone';
import { ir } from '../estado/ganchos';
import { estadoCronometro, formatarRelogio } from '../lib/regras';
import { gravar, ler } from '../servicos/banco-local';
import { finalizarSimulado, iniciarSimulado } from '../servicos/estudo';
import type { Letra, SimuladoLocal } from '../tipos';

export function Prova({ id }: { id: string }) {
  const [simulado, setSimulado] = useState<SimuladoLocal | null>(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const [dialogo, setDialogo] = useState<'' | 'entregar' | 'sair' | 'tempo'>('');

  // Referências para os eventos sempre lerem o estado mais novo
  const atualRef = useRef<SimuladoLocal | null>(null);
  const inicioQuestao = useRef<number | null>(null);
  const encerrando = useRef(false);

  const salvar = useCallback((novo: SimuladoLocal) => {
    atualRef.current = novo;
    setSimulado(novo);
    void gravar('simulados', novo); // salva a cada marcação: se o celular desligar, nada se perde
  }, []);

  /** RF08: soma o tempo gasto na questão atual (só enquanto a tela está visível). */
  const acumularTempo = useCallback((): SimuladoLocal | null => {
    const s = atualRef.current;
    if (!s || inicioQuestao.current === null) return s;
    const questao = s.questoes[s.atual];
    const decorrido = (performance.now() - inicioQuestao.current) / 1000;
    inicioQuestao.current = performance.now();
    return { ...s, tempos: { ...s.tempos, [questao.id]: (s.tempos[questao.id] ?? 0) + decorrido } };
  }, []);

  const encerrar = useCallback(
    async (porTempo: boolean) => {
      if (encerrando.current) return;
      encerrando.current = true;
      const s = acumularTempo();
      if (!s) return;
      inicioQuestao.current = null;
      const final = await finalizarSimulado(s, porTempo);
      atualRef.current = final;
      setSimulado(final);
      if (porTempo) setDialogo('tempo');
      else ir(`resultado/${final.id}`);
    },
    [acumularTempo],
  );

  // Abre o simulado salvo no celular
  useEffect(() => {
    let ativo = true;
    (async () => {
      let s = await ler<SimuladoLocal>('simulados', id);
      if (!ativo) return;
      if (!s) {
        setNaoEncontrado(true);
        return;
      }
      if (s.finalizado_em) {
        ir(`resultado/${id}`);
        return;
      }
      if (!s.iniciado_em) {
        s = iniciarSimulado(s);
        await gravar('simulados', s);
      }
      atualRef.current = s;
      inicioQuestao.current = document.visibilityState === 'visible' ? performance.now() : null;
      setSimulado(s);
    })();
    return () => {
      ativo = false;
    };
  }, [id]);

  // RF07 / RF09: o relógio é recalculado pelo horário de término e encerra sozinho em 00:00
  const emCurso = simulado !== null && !simulado.finalizado_em;
  useEffect(() => {
    if (!emCurso) return;
    const tique = () => {
      const t = Date.now();
      setAgora(t);
      const termino = atualRef.current?.termina_em;
      if (termino && t >= termino) void encerrar(true);
    };
    tique();
    const intervalo = window.setInterval(tique, 250);
    return () => window.clearInterval(intervalo);
  }, [emCurso, encerrar]);

  // RF08: pausa a contagem da questão quando o app vai para segundo plano
  useEffect(() => {
    const aoMudar = () => {
      if (document.visibilityState === 'hidden') {
        const s = acumularTempo();
        inicioQuestao.current = null;
        if (s && !s.finalizado_em) salvar(s);
      } else if (atualRef.current && !atualRef.current.finalizado_em) {
        inicioQuestao.current = performance.now();
      }
    };
    document.addEventListener('visibilitychange', aoMudar);
    return () => document.removeEventListener('visibilitychange', aoMudar);
  }, [acumularTempo, salvar]);

  function irPara(indice: number) {
    const s = acumularTempo();
    if (!s) return;
    salvar({ ...s, atual: indice });
    window.scrollTo(0, 0);
  }

  function marcar(letra: Letra) {
    const s = atualRef.current;
    if (!s || s.finalizado_em) return;
    if (s.termina_em && Date.now() >= s.termina_em) {
      void encerrar(true); // RN05: depois do fim do tempo não dá mais para marcar
      return;
    }
    const questao = s.questoes[s.atual];
    const marcadas = { ...s.marcadas };
    if (marcadas[questao.id]?.letra === letra)
      delete marcadas[questao.id]; // tocar de novo desmarca
    else marcadas[questao.id] = { letra, em: new Date().toISOString() };
    salvar({ ...s, marcadas });
  }

  if (naoEncontrado) {
    return (
      <main className="pagina">
        <p className="vazio">
          Este simulado não está salvo neste celular. <a href="#/simulados">Voltar aos simulados</a>
        </p>
      </main>
    );
  }
  if (!simulado) return <Carregando texto="Abrindo simulado…" />;

  const total = simulado.questoes.length;
  const questao = simulado.questoes[simulado.atual];
  const respondidas = Object.keys(simulado.marcadas).length;
  const restante = simulado.termina_em ? Math.max(0, (simulado.termina_em - agora) / 1000) : simulado.duracao_s;
  const estado = estadoCronometro(restante);

  return (
    <main className="prova">
      <div className="area-decoracao" aria-hidden="true" />
      <div className="prova-marca" aria-hidden="true">
        <Marca pequena />
      </div>
      <header className="prova-topo">
        <button className="topo-voltar" onClick={() => setDialogo('sair')} aria-label="Sair do simulado">
          <Icone nome="fechar" />
        </button>
        <div className={`cronometro ${estado}`}>
          <p className="cronometro-tempo" aria-live={estado === 'normal' ? 'off' : 'polite'}>
            <Icone nome="relogio" tamanho={24} />
            <span>{formatarRelogio(restante)}</span>
          </p>
          <div className="barra" aria-hidden="true">
            <i style={{ width: `${(restante / simulado.duracao_s) * 100}%` }} />
          </div>
        </div>
        <button className="botao primario" onClick={() => setDialogo('entregar')}>
          Entregar
        </button>
      </header>

      <nav className="mapa-questoes" aria-label="Questões do simulado">
        {simulado.questoes.map((q, i) => (
          <button
            key={q.id}
            className={`mapa-bolha${simulado.marcadas[q.id] ? ' respondida' : ''}${i === simulado.atual ? ' atual' : ''}`}
            aria-label={`Questão ${i + 1}${simulado.marcadas[q.id] ? ', respondida' : ''}`}
            aria-current={i === simulado.atual ? 'step' : undefined}
            onClick={() => irPara(i)}
          >
            {i + 1}
          </button>
        ))}
      </nav>

      <article className="cartao questao" key={questao.id}>
        <div className="questao-cabeca">
          <EtiquetaArea area={questao.area} />
          <span className="contador">
            Questão {simulado.atual + 1} de {total}
          </span>
        </div>
        <p className="enunciado">{questao.enunciado}</p>
        <Alternativas
          questao={questao}
          marcada={simulado.marcadas[questao.id]?.letra ?? null}
          revelar={false}
          aoMarcar={marcar}
        />
        <p className="dica-desmarcar">
          <Icone nome="info" tamanho={18} /> Toque de novo na alternativa para deixar a questão em branco.
        </p>
      </article>

      <footer className="prova-rodape">
        <button className="botao secundario" disabled={simulado.atual === 0} onClick={() => irPara(simulado.atual - 1)}>
          <Icone nome="setaEsquerda" tamanho={20} /> Anterior
        </button>
        {simulado.atual < total - 1 ? (
          <button className="botao primario" onClick={() => irPara(simulado.atual + 1)}>
            Próxima <Icone nome="setaDireita" tamanho={20} />
          </button>
        ) : (
          <button className="botao amarelo" onClick={() => setDialogo('entregar')}>
            Entregar <Icone nome="check" tamanho={20} />
          </button>
        )}
      </footer>

      {dialogo === 'entregar' && (
        <Dialogo
          titulo="Entregar o simulado?"
          aoFechar={() => setDialogo('')}
          acoes={[
            { texto: 'Entregar agora', tipo: 'primario', aoClicar: () => void encerrar(false) },
            { texto: 'Continuar respondendo', aoClicar: () => setDialogo('') },
          ]}
        >
          <p>
            Você respondeu {respondidas} de {total} questões.
            {respondidas < total && ' As que ficarem em branco não pontuam.'}
          </p>
        </Dialogo>
      )}
      {dialogo === 'sair' && (
        <Dialogo
          titulo="Sair do simulado?"
          aoFechar={() => setDialogo('')}
          acoes={[
            { texto: 'Continuar a prova', tipo: 'primario', aoClicar: () => setDialogo('') },
            {
              texto: 'Sair',
              aoClicar: () => {
                const s = acumularTempo();
                if (s) salvar(s);
                ir('simulados');
              },
            },
          ]}
        >
          <p>Suas respostas ficam salvas, mas o cronômetro continua correndo, como no dia da prova.</p>
        </Dialogo>
      )}
      {dialogo === 'tempo' && (
        <Dialogo
          titulo="Tempo esgotado"
          acoes={[{ texto: 'Ver resultado', tipo: 'primario', aoClicar: () => ir(`resultado/${simulado.id}`) }]}
        >
          <p>O simulado foi entregue e suas respostas foram salvas.</p>
        </Dialogo>
      )}
    </main>
  );
}

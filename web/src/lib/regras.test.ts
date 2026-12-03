import { describe, expect, it } from 'vitest';
import type { Questao, SimuladoLocal } from '../tipos';
import {
  calcularResultado,
  conferirTemas,
  podeConferir,
  chaveDoDia,
  duracaoSimulado,
  estadoCronometro,
  formatarDuracao,
  formatarRelogio,
  inicioDaSemana,
  metaSemanal,
  tempoDesde,
} from './regras';

function questao(id: string, area: Questao['area'], correta: Questao['correta']): Questao {
  return {
    id,
    area,
    correta,
    assunto_id: 'x',
    assunto: 'x',
    enunciado: '',
    alternativas: ['1', '2', '3', '4', '5'],
    resolucao: '',
    situacao_campo: false,
  };
}

describe('US07 · cronômetro', () => {
  it('simulado de 10 questões começa em 33:20', () => {
    expect(formatarRelogio(duracaoSimulado(10))).toBe('33:20');
  });
  it('mostra horas no simulado de 45 questões', () => {
    expect(formatarRelogio(duracaoSimulado(45))).toBe('2:30:00');
  });
  it('fica em alerta nos 5 minutos finais', () => {
    expect(estadoCronometro(301)).toBe('normal');
    expect(estadoCronometro(300)).toBe('alerta');
    expect(estadoCronometro(30)).toBe('perigo');
  });
  it('nunca mostra tempo negativo', () => {
    expect(formatarRelogio(-5)).toBe('00:00');
  });
});

describe('formatarDuracao', () => {
  it('formata segundos, minutos e horas', () => {
    expect(formatarDuracao(42)).toBe('42 s');
    expect(formatarDuracao(95)).toBe('1 min 35 s');
    expect(formatarDuracao(120)).toBe('2 min');
    expect(formatarDuracao(4000)).toBe('1 h 6 min');
  });
});

describe('RF10 · resultado do simulado', () => {
  const inicio = new Date('2026-12-01T10:00:00Z');
  const simulado: Pick<
    SimuladoLocal,
    'questoes' | 'marcadas' | 'tempos' | 'iniciado_em' | 'finalizado_em' | 'termina_em'
  > = {
    questoes: [
      questao('q1', 'matematica', 'A'),
      questao('q2', 'matematica', 'B'),
      questao('q3', 'natureza', 'C'),
      questao('q4', 'natureza', 'D'),
    ],
    marcadas: {
      q1: { letra: 'A', em: '2026-12-01T10:05:00Z' },
      q2: { letra: 'C', em: '2026-12-01T10:10:00Z' },
      q3: { letra: 'C', em: '2026-12-01T10:20:00Z' }, // depois do fim do tempo
    },
    tempos: { q1: 100, q2: 200, q3: 50, q4: 30 },
    iniciado_em: inicio.toISOString(),
    termina_em: inicio.getTime() + 800_000,
    finalizado_em: new Date(inicio.getTime() + 800_000).toISOString(),
  };
  const r = calcularResultado(simulado);

  it('conta acertos, erros e questões em branco', () => {
    expect(r.acertos).toBe(1);
    expect(r.erros).toBe(1);
    expect(r.brancos).toBe(2);
    expect(r.percentual).toBe(25);
  });
  it('RN05: marcação depois do tempo não conta', () => {
    expect(r.itens[2].marcada).toBeNull();
  });
  it('RN03: tempo médio só das respondidas', () => {
    expect(r.tempoMedioS).toBe(150);
    expect(r.tempoTotalS).toBe(800);
  });
  it('separa os acertos por área', () => {
    expect(r.porArea).toEqual([
      { area: 'natureza', total: 2, acertos: 0 },
      { area: 'matematica', total: 2, acertos: 1 },
    ]);
  });
});

describe('RN07 · meta semanal', () => {
  it('é proporcional aos dias informados', () => {
    const meta = metaSemanal(3, ['2026-11-30', '2026-12-01', '2026-12-01'], 12);
    expect(meta.diasMeta).toBe(3);
    expect(meta.diasFeitos).toBe(2);
    expect(meta.questoesMeta).toBe(30);
    expect(meta.concluida).toBe(false);
  });
  it('fica concluída ao atingir os dias', () => {
    expect(metaSemanal(1, ['2026-12-01'], 0).concluida).toBe(true);
  });
  it('a semana começa na segunda-feira', () => {
    const segunda = inicioDaSemana(new Date(2026, 11, 3, 15, 0)); // quinta, 3/12
    expect(chaveDoDia(segunda)).toBe('2026-11-30');
    expect(segunda.getHours()).toBe(0);
  });
  it('domingo ainda pertence à semana que começou na segunda', () => {
    expect(chaveDoDia(inicioDaSemana(new Date(2026, 11, 6, 20, 0)))).toBe('2026-11-30');
  });
});

describe('tempoDesde', () => {
  const agora = new Date(2026, 11, 10, 12, 0);
  it('descreve hoje, ontem e dias atrás', () => {
    expect(tempoDesde(new Date(2026, 11, 10, 8, 0).toISOString(), agora)).toBe('hoje');
    expect(tempoDesde(new Date(2026, 11, 9, 23, 0).toISOString(), agora)).toBe('ontem');
    expect(tempoDesde(new Date(2026, 11, 1, 9, 0).toISOString(), agora)).toBe('há 9 dias');
    expect(tempoDesde(null, agora)).toBe('nunca');
  });
});

describe('banco de repertório', () => {
  it('só abre o comentário com tema marcado e ligação escrita', () => {
    expect(podeConferir([], 'a'.repeat(60))).toBe(false);
    expect(podeConferir([0], '   curto   ')).toBe(false);
    expect(podeConferir([0], 'a'.repeat(40))).toBe(true);
  });
  it('acerta quando marca todos os temas que servem e nenhum outro', () => {
    expect(conferirTemas([true, false, true, false], [2, 0]).tudoCerto).toBe(true);
  });
  it('conta os esquecidos e os marcados sem relação', () => {
    expect(conferirTemas([true, false, true, false], [0, 1])).toEqual({
      total: 2,
      acertos: 1,
      equivocados: 1,
      tudoCerto: false,
    });
  });
});

import { describe, expect, it } from 'vitest';
import {
  alunosParaReforco,
  distribuirPorArea,
  duracaoSimulado,
  embaralhar,
  gerarCodigoTurma,
  notaTotal,
  notasValidas,
  percentual,
  respostaConta,
} from './regras.js';

/** Gerador previsível para os testes. */
function sequencia(...valores: number[]) {
  let i = 0;
  return () => valores[i++ % valores.length];
}

describe('RN02 · duração do simulado', () => {
  it('10 questões duram 2.000 s (33:20)', () => {
    expect(duracaoSimulado(10)).toBe(2000);
  });
  it('45 questões duram 2 h 30 min', () => {
    expect(duracaoSimulado(45)).toBe(9000);
  });
});

describe('RF02 · código da turma', () => {
  it('tem 6 caracteres sem letras que confundem', () => {
    for (let i = 0; i < 200; i++) {
      expect(gerarCodigoTurma()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    }
  });
  it('usa o gerador recebido', () => {
    expect(gerarCodigoTurma(() => 0)).toBe('AAAAAA');
  });
});

describe('embaralhar', () => {
  it('não perde nem repete itens e não altera a lista original', () => {
    const original = [1, 2, 3, 4, 5];
    const resultado = embaralhar(original, sequencia(0.9, 0.1, 0.5, 0.3));
    expect([...resultado].sort()).toEqual(original);
    expect(original).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('RF06 · distribuição das questões por área', () => {
  const porArea = {
    matematica: ['m1', 'm2', 'm3', 'm4'],
    natureza: ['n1', 'n2', 'n3', 'n4'],
    humanas: ['h1', 'h2'],
    linguagens: ['l1', 'l2', 'l3'],
  };

  it('equilibra as áreas quando o aluno escolhe todas', () => {
    const ids = distribuirPorArea(porArea, 8, () => 0);
    const contagem = (prefixo: string) => ids.filter((id) => id.startsWith(prefixo)).length;
    expect(ids).toHaveLength(8);
    expect(contagem('m')).toBe(2);
    expect(contagem('n')).toBe(2);
    expect(contagem('h')).toBe(2);
    expect(contagem('l')).toBe(2);
  });

  it('agrupa por área, na ordem da prova', () => {
    const ids = distribuirPorArea(porArea, 8, () => 0);
    const areas = ids.map((id) => id[0]);
    expect(areas).toEqual(['l', 'l', 'h', 'h', 'n', 'n', 'm', 'm']);
  });

  it('devolve o que houver quando faltam questões', () => {
    expect(distribuirPorArea({ humanas: ['h1', 'h2'] }, 10)).toHaveLength(2);
    expect(distribuirPorArea({}, 10)).toEqual([]);
  });

  it('não repete questões', () => {
    const ids = distribuirPorArea(porArea, 45);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(13);
  });
});

describe('RN05 · resposta depois do fim do tempo', () => {
  const inicio = new Date('2026-12-01T10:00:00Z');

  it('conta se foi marcada dentro do tempo', () => {
    expect(respostaConta(new Date('2026-12-01T10:33:00Z'), inicio, 2000)).toBe(true);
  });
  it('conta dentro da folga de 5 s', () => {
    expect(respostaConta(new Date('2026-12-01T10:33:24Z'), inicio, 2000)).toBe(true);
  });
  it('não conta depois do fim do tempo', () => {
    expect(respostaConta(new Date('2026-12-01T10:34:00Z'), inicio, 2000)).toBe(false);
  });
  it('prática livre sempre conta', () => {
    expect(respostaConta(new Date(), null, null)).toBe(true);
  });
});

describe('percentual', () => {
  it('arredonda para inteiro', () => {
    expect(percentual(2, 3)).toBe(67);
  });
  it('é null sem respostas', () => {
    expect(percentual(0, 0)).toBeNull();
  });
});

describe('RF16 · alunos para reforço', () => {
  const linhas = [
    { aluno_id: 1, nome: 'Ana', area: 'matematica' as const, respondidas: 10, acertos: 9 },
    { aluno_id: 2, nome: 'Bruno', area: 'matematica' as const, respondidas: 10, acertos: 3 },
    { aluno_id: 3, nome: 'Carla', area: 'matematica' as const, respondidas: 8, acertos: 4 },
    { aluno_id: 4, nome: 'Davi', area: 'matematica' as const, respondidas: 2, acertos: 0 },
    { aluno_id: 5, nome: 'Edu', area: 'matematica' as const, respondidas: 6, acertos: 6 },
    { aluno_id: 2, nome: 'Bruno', area: 'natureza' as const, respondidas: 4, acertos: 4 },
  ];

  it('lista primeiro quem acerta menos', () => {
    const reforco = alunosParaReforco(linhas);
    expect(reforco.matematica.map((a) => a.nome)).toEqual(['Bruno', 'Carla', 'Ana']);
    expect(reforco.matematica[0].percentual).toBe(30);
  });
  it('ignora quem respondeu poucas questões', () => {
    const reforco = alunosParaReforco(linhas);
    expect(reforco.matematica.some((a) => a.nome === 'Davi')).toBe(false);
  });
  it('devolve todas as áreas, mesmo vazias', () => {
    const reforco = alunosParaReforco(linhas);
    expect(reforco.natureza).toHaveLength(1);
    expect(reforco.redacao).toEqual([]);
  });
});

describe('Redação · notas das competências', () => {
  it('aceita 5 notas de 0 a 200, de 40 em 40', () => {
    expect(notasValidas([200, 160, 120, 80, 0])).toBe(true);
  });
  it('recusa nota fora da escala ou quantidade errada', () => {
    expect(notasValidas([200, 150, 120, 80, 0])).toBe(false);
    expect(notasValidas([240, 160, 120, 80, 0])).toBe(false);
    expect(notasValidas([200, 160, 120, 80])).toBe(false);
  });
  it('soma a nota final de 0 a 1000', () => {
    expect(notaTotal([200, 200, 200, 200, 200])).toBe(1000);
    expect(notaTotal([120, 80, 120, 40, 0])).toBe(360);
    expect(notaTotal(null)).toBeNull();
  });
});

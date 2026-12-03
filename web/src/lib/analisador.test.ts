import { describe, expect, it } from 'vitest';
import { analisarRascunho, estimarLinhas, normalizar } from './analisador';

const BOA = [
  'O êxodo rural entre os jovens é um desafio antigo no país. Muitos deixam o campo porque não encontram trabalho, estudo e lazer perto de casa, e as comunidades ficam envelhecidas.',
  'Em primeiro lugar, a falta de renda empurra os jovens para as cidades. Quando a pequena propriedade não recebe crédito nem assistência técnica, a produção rende pouco e o jovem procura emprego fora.',
  'Além disso, a falta de internet limita o futuro de quem fica. Sem sinal, o estudante não consegue pesquisar nem fazer cursos a distância, o que reduz as chances de trabalho qualificado na região.',
  'Portanto, o Ministério do Desenvolvimento Agrário deve ampliar a assistência técnica às famílias, por meio de visitas regulares de técnicos agrícolas, a fim de aumentar a renda no campo e manter os jovens na comunidade.',
].join('\n\n');

const item = (texto: string, id: string, tema = '') => analisarRascunho(texto, tema).itens.find((i) => i.id === id);

describe('analisador de rascunho', () => {
  it('não analisa texto vazio', () => {
    const a = analisarRascunho('   ');
    expect(a.palavras).toBe(0);
    expect(a.itens.map((i) => i.id)).toEqual(['vazio']);
  });

  it('estima as linhas por parágrafo e normaliza acentos', () => {
    expect(estimarLinhas('a'.repeat(130) + '\n\n' + 'b')).toBe(3);
    expect(normalizar('Ação É')).toBe('acao e');
  });

  it('avisa que até 7 linhas zera a redação', () => {
    expect(item('Texto curto demais.', 'tamanho')?.situacao).toBe('alerta');
  });

  it('conta parágrafos e acha a proposta completa', () => {
    const a = analisarRascunho(BOA);
    expect(a.paragrafos).toBe(4);
    expect(item(BOA, 'paragrafos')?.situacao).toBe('ok');
    expect(item(BOA, 'proposta')?.titulo).toContain('4 de 4');
    expect(item(BOA, 'conectivos')?.situacao).toBe('ok');
    expect(item(BOA, 'informal')).toBeUndefined();
  });

  it('aponta o elemento que falta na proposta', () => {
    const semAgente = BOA.replace('o Ministério do Desenvolvimento Agrário deve ampliar', 'é preciso ampliar');
    const proposta = item(semAgente, 'proposta');
    expect(proposta?.titulo).toContain('3 de 4');
    expect(proposta?.detalhe).toContain('agente');
  });

  it('não confunde quem recebe a ação com o agente', () => {
    // Mesmo caso da questão q-r10: moradores e escola não são o agente
    const texto =
      'Portanto, é preciso oferecer cursos de informática aos moradores da zona rural, por meio de aulas aos sábados na escola da comunidade, a fim de facilitar o acesso deles a serviços pela internet.';
    expect(item(texto, 'proposta')?.detalhe).toContain('agente');
    expect(
      item('Cabe ao governo federal criar rotas, por meio de parcerias, a fim de ajudar.', 'proposta')?.titulo,
    ).toContain('4 de 4');
  });

  it('acha marcas de fala informal e opinião pessoal', () => {
    const texto = 'Eu acho que a gente tem que ir pra escola, né? Tipo assim, vc sabe.';
    expect(item(texto, 'informal')?.detalhe).toContain('pra / pro');
    expect(item(texto, 'informal')?.detalhe).toContain('né');
    expect(item(texto, 'opiniao')).toBeDefined();
  });

  it('não confunde palavras parecidas com fala informal', () => {
    expect(item('A prática esportiva protege a saúde. O prazo acabou.', 'informal')).toBeUndefined();
  });

  it('confere as palavras do tema', () => {
    const tema = 'Desafios para a permanência dos jovens no campo';
    expect(item(BOA, 'tema', tema)?.detalhe).toContain('permanencia');
    expect(item(BOA, 'tema', 'Os jovens e o campo')?.situacao).toBe('ok');
  });

  it('não conta "ir embora" como conectivo', () => {
    expect(item('O jovem acaba indo embora. Embora difícil, ele volta.', 'conectivos')?.detalhe).toContain('"embora"');
    expect(item('O jovem acaba indo embora do campo.', 'conectivos')?.titulo).toBe('0 conectivos diferentes');
  });

  it('aponta palavras muito repetidas', () => {
    const texto =
      'A escola do campo é importante. A escola fica longe. A escola tem poucos recursos. A escola precisa de ajuda.';
    expect(item(texto, 'repeticao')?.detalhe).toContain('"escola" (4 vezes)');
  });

  it('avisa sobre proposta que desrespeita os direitos humanos', () => {
    expect(item(BOA + ' A solução é a pena de morte.', 'direitos-humanos')?.situacao).toBe('alerta');
  });
});

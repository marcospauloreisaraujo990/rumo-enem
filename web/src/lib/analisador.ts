// Analisador de rascunho de redação. Roda no celular, sem internet, e não dá nota:
// aponta sinais que o aluno pode conferir antes de passar a limpo (e que ajudam o
// professor na correção). Cada item diz a que competência do ENEM ele se liga.

export type Situacao = 'ok' | 'atencao' | 'alerta';

export interface ItemAnalise {
  id: string;
  competencia: 1 | 2 | 3 | 4 | 5 | null;
  situacao: Situacao;
  titulo: string;
  detalhe: string;
}

export interface Analise {
  palavras: number;
  linhas: number;
  paragrafos: number;
  itens: ItemAnalise[];
}

/** Quantos caracteres cabem, em média, numa linha da folha de redação escrita à mão. */
export const CARACTERES_POR_LINHA = 65;
export const MINIMO_LINHAS = 8; // até 7 linhas a redação recebe zero
export const MAXIMO_LINHAS = 30; // a folha tem 30 linhas

/** Minúsculas e sem acento, para comparar palavras. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function palavrasDe(texto: string): string[] {
  return normalizar(texto).match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [];
}

export function separarParagrafos(texto: string): string[] {
  return texto
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Linhas que o texto ocuparia na folha: cada parágrafo começa numa linha nova. */
export function estimarLinhas(texto: string): number {
  return separarParagrafos(texto).reduce((soma, p) => soma + Math.ceil(p.length / CARACTERES_POR_LINHA), 0);
}

const regexDe = (expressao: string) => new RegExp(`(^|[^a-z0-9])${expressao.replace(/ /g, '\\s+')}($|[^a-z0-9])`);

/** Procura expressões inteiras (com limite de palavra) no texto já normalizado. */
function encontrar(textoNormalizado: string, expressoes: readonly string[]): string[] {
  return [...new Set(expressoes.filter((e) => regexDe(e).test(textoNormalizado)))];
}

/**
 * Agente da proposta: quem faz a ação. Fica antes do verbo ("O governo deve…"), logo
 * depois de "cabe a" ("Cabe ao governo…") ou de "é preciso que" ("É preciso que o governo…").
 * Quem recebe a ação ("às famílias") não conta.
 */
function temAgente(conclusao: string): boolean {
  for (const frase of conclusao.split(/[.!?;]+/)) {
    for (const acao of ACOES) {
      const achou = regexDe(acao).exec(frase);
      if (!achou) continue;
      const depois = frase.slice(achou.index + achou[0].length);
      const trecho =
        acao.startsWith('cabe') || acao.startsWith('compete')
          ? frase.slice(achou.index, achou.index + achou[0].length + 50)
          : /^\s*que(\s|$)/.test(depois)
            ? depois.slice(0, 60)
            : frase.slice(0, achou.index);
      if (encontrar(trecho, AGENTES).length) return true;
    }
  }
  return false;
}

const CONECTIVOS = [
  'alem disso',
  'ademais',
  'outrossim',
  'tambem',
  'no entanto',
  'entretanto',
  'contudo',
  'todavia',
  'porem',
  'embora',
  'apesar de',
  'apesar disso',
  'portanto',
  'dessa forma',
  'desse modo',
  'dessa maneira',
  'por isso',
  'consequentemente',
  'por conseguinte',
  'em suma',
  'em sintese',
  'pois',
  'porque',
  'visto que',
  'ja que',
  'uma vez que',
  'haja vista',
  'em primeiro lugar',
  'em segundo lugar',
  'por fim',
  'nesse sentido',
  'nesse contexto',
  'diante disso',
  'sob essa otica',
  'ou seja',
  'isto e',
  'por exemplo',
  'sobretudo',
  'enquanto',
] as const;

/**
 * "Logo" e "assim" só contam como conectivo no começo da oração ("Assim, …", "…; logo, …")
 * ou seguidos de vírgula. "Logo após a aula" e "fez assim" não ligam ideias.
 */
const CONECTIVOS_AMBIGUOS: { nome: string; padrao: RegExp }[] = [
  {
    nome: 'logo',
    padrao:
      /(^|[.,;:!?]\s*)logo(?!\s+(apos|depois|cedo|mais|em seguida|no inicio|a seguir|ali|ai)([^a-z0-9]|$))([^a-z0-9]|$)|(^|[^a-z0-9])logo\s*,/,
  },
  { nome: 'assim', padrao: /(^|[.,;:!?]\s*)assim([^a-z0-9]|$)|(^|[^a-z0-9])assim\s*,/ },
];

/** Conectivos diferentes encontrados no texto já normalizado. */
function conectivosEm(textoNormalizado: string): string[] {
  return [
    ...encontrar(textoNormalizado, CONECTIVOS),
    ...CONECTIVOS_AMBIGUOS.filter((c) => c.padrao.test(textoNormalizado)).map((c) => c.nome),
  ];
}

const PALAVRAS_VAZIAS = new Set(
  `porque quando sobre entre tambem assim ainda mesmo muito muitos muitas outro outra outros outras
   sendo desse dessa desses dessas nesse nessa nesses nessas pelos pelas esses essas estes estas
   todos todas apenas maior menor forma modo portanto entanto alem disso porem contudo devem deve
   podem pode existe fazer aquele aquela aqueles aquelas atraves desde seja sejam estao esta sao
   foram fosse tendo tinha seriam seria havia quais qual onde como cujo cuja ser sua seus suas
   nosso nossa nossos nossas brasil brasileira brasileiro brasileiros brasileiras
   para pelo pela isso isto esse este aquilo mais menos cada numa nunca
   caminho caminhos desafio desafios perspectiva perspectivas importancia relevancia
   papel efeitos impactos consequencias`
    .split(/\s+/)
    .filter(Boolean),
);

const INFORMAIS: { padrao: RegExp; exemplo: string }[] = [
  { padrao: /(^|[^\p{L}])né($|[^\p{L}])/iu, exemplo: 'né' },
  { padrao: /(^|[^\p{L}])tá($|[^\p{L}])/iu, exemplo: 'tá' },
  { padrao: /(^|[^\p{L}])tô($|[^\p{L}])/iu, exemplo: 'tô' },
  { padrao: /(^|[^\p{L}])pr[ao]s?($|[^\p{L}])/iu, exemplo: 'pra / pro' },
  { padrao: /(^|[^\p{L}])(vc|vcs|tb|tbm|mto|msm|blz|q)($|[^\p{L}])/iu, exemplo: 'abreviação (vc, tb, q…)' },
  { padrao: /tipo assim/iu, exemplo: 'tipo assim' },
  { padrao: /(^|[^\p{L}])a gente($|[^\p{L}])/iu, exemplo: 'a gente' },
  { padrao: /(^|[^\p{L}])galera($|[^\p{L}])/iu, exemplo: 'galera' },
];

const OPINIAO_PESSOAL = ['eu acho', 'eu penso', 'na minha opiniao', 'eu creio', 'pra mim'] as const;
/** "Para mim, …" no começo da frase é opinião; "é difícil para mim" não é. */
const PARA_MIM_OPINIAO = /(^|[.!?;:]\s*)para mim\s*,/;

const AGENTES = [
  'governo',
  'governos',
  'ministerio',
  'secretaria',
  'secretarias',
  'prefeitura',
  'prefeituras',
  'poder publico',
  'estado',
  'municipio',
  'municipios',
  'escola',
  'escolas',
  'universidade',
  'universidades',
  'midia',
  'imprensa',
  'ong',
  'ongs',
  'sociedade civil',
  'familia',
  'familias',
  'congresso',
  'congresso nacional',
  'poder legislativo',
  'camara',
  'senado',
  'empresa',
  'empresas',
  'cooperativa',
  'cooperativas',
  'associacao',
  'associacoes',
  'sindicato',
  'sindicatos',
  'conselho',
  'conselhos',
  'mec',
  'inep',
  'sus',
  'instituicoes',
] as const;

const ACOES = [
  'deve',
  'devem',
  'deveria',
  'deveriam',
  'cabe a',
  'cabe ao',
  'cabe aos',
  'cabe as',
  'compete ao',
  'compete a',
  'precisa',
  'precisam',
  'e preciso',
  'e necessario',
  'e fundamental',
  'faz-se necessario',
  'urge',
] as const;

const MEIOS = [
  'por meio de',
  'por meio do',
  'por meio da',
  'por meio dos',
  'por meio das',
  'mediante',
  'atraves de',
  'atraves do',
  'atraves da',
  'atraves dos',
  'atraves das',
  'por intermedio',
  'com o apoio',
  'a partir de',
  'por meio',
] as const;

const FINALIDADES = [
  'a fim de',
  'para que',
  'com o intuito',
  'com o objetivo',
  'com a finalidade',
  'com o proposito',
  'de modo a',
  'de forma a',
  'visando',
] as const;

/**
 * Expressões que, numa proposta, desrespeitam os direitos humanos. Só são procuradas no
 * último parágrafo: "matar a fome" ou um argumento que denuncia a tortura não contam.
 */
const DIREITOS_HUMANOS = [
  'pena de morte',
  'justica com as proprias maos',
  'linchamento',
  'linchar',
  'castracao',
  'castrar',
  'tortura',
  'torturar',
  'matar os',
  'matar as',
  'matar quem',
  'matar bandidos',
  'exterminar',
  'eliminar os bandidos',
  'eliminar os criminosos',
  'expulsar os imigrantes',
] as const;

const lista = (itens: readonly string[]) => itens.map((i) => `"${i}"`).join(', ');

export function analisarRascunho(texto: string, tema = ''): Analise {
  const paragrafos = separarParagrafos(texto);
  const palavras = palavrasDe(texto);
  const linhas = estimarLinhas(texto);
  const normal = normalizar(texto);
  const itens: ItemAnalise[] = [];

  if (!palavras.length) {
    return {
      palavras: 0,
      linhas: 0,
      paragrafos: 0,
      itens: [
        {
          id: 'vazio',
          competencia: null,
          situacao: 'atencao',
          titulo: 'Comece a escrever',
          detalhe: 'A análise aparece aqui enquanto você escreve o rascunho.',
        },
      ],
    };
  }

  // ── Tamanho (nota zero com até 7 linhas) ──
  if (linhas < MINIMO_LINHAS) {
    itens.push({
      id: 'tamanho',
      competencia: null,
      situacao: 'alerta',
      titulo: `Cerca de ${linhas} ${linhas === 1 ? 'linha' : 'linhas'}: muito curto`,
      detalhe: 'Redação com até 7 linhas recebe nota zero. Procure escrever de 20 a 30 linhas.',
    });
  } else if (linhas < 20) {
    itens.push({
      id: 'tamanho',
      competencia: null,
      situacao: 'atencao',
      titulo: `Cerca de ${linhas} linhas`,
      detalhe: 'Já passa do mínimo, mas textos de 20 a 30 linhas desenvolvem melhor os argumentos.',
    });
  } else if (linhas > MAXIMO_LINHAS) {
    itens.push({
      id: 'tamanho',
      competencia: null,
      situacao: 'alerta',
      titulo: `Cerca de ${linhas} linhas: passa da folha`,
      detalhe: 'A folha de redação tem 30 linhas e o que passar disso não é lido. Corte repetições.',
    });
  } else {
    itens.push({
      id: 'tamanho',
      competencia: null,
      situacao: 'ok',
      titulo: `Cerca de ${linhas} linhas`,
      detalhe: 'Bom tamanho para a folha de 30 linhas. A conta é aproximada: confira ao passar a limpo.',
    });
  }

  // ── Tema (competência 2) ──
  const chavesTema = [...new Set(palavrasDe(tema).filter((p) => p.length >= 4 && !PALAVRAS_VAZIAS.has(p)))];
  if (chavesTema.length) {
    const radicais = new Set(palavras.map((p) => p.slice(0, 5)));
    const faltando = chavesTema.filter((p) => !radicais.has(p.slice(0, 5)));
    itens.push(
      faltando.length
        ? {
            id: 'tema',
            competencia: 2,
            // Sinônimos não são reconhecidos, então isto nunca passa de "atenção"
            situacao: 'atencao',
            titulo: 'Palavras do tema que não aparecem',
            detalhe: `Não encontrei ${lista(faltando)}. Trate de todas as partes do tema, com as mesmas palavras ou com sinônimos; falar só de uma parte é tangenciar.`,
          }
        : {
            id: 'tema',
            competencia: 2,
            situacao: 'ok',
            titulo: 'As palavras-chave do tema aparecem no texto',
            detalhe: 'Confira se você discute cada parte do tema, e não só cita as palavras.',
          },
    );
  }

  // ── Estrutura em parágrafos (competência 2) ──
  const np = paragrafos.length;
  itens.push(
    np >= 4 && np <= 5
      ? {
          id: 'paragrafos',
          competencia: 2,
          situacao: 'ok',
          titulo: `${np} parágrafos`,
          detalhe: 'Estrutura esperada: introdução, desenvolvimento em dois ou três parágrafos e conclusão.',
        }
      : {
          id: 'paragrafos',
          competencia: 2,
          situacao: np === 1 ? 'alerta' : 'atencao',
          titulo: `${np} ${np === 1 ? 'parágrafo' : 'parágrafos'}`,
          detalhe:
            np < 4
              ? 'O texto dissertativo-argumentativo costuma ter 4 ou 5 parágrafos: introdução com a tese, dois ou três de desenvolvimento e a conclusão com a proposta. Comece cada parágrafo numa linha nova: aqui no app, tecle Enter; na folha, marque com recuo, sem pular linha.'
              : 'Mais de 5 parágrafos deixa os argumentos curtos e soltos. O esperado são 4 ou 5: junte ideias ligadas no mesmo parágrafo.',
        },
  );

  // ── Opinião defendida com argumento, não com "eu acho" (competência 3) ──
  const opinioes = encontrar(normal, OPINIAO_PESSOAL);
  if (PARA_MIM_OPINIAO.test(normal)) opinioes.push('para mim');
  if (opinioes.length) {
    itens.push({
      id: 'opiniao',
      competencia: 3,
      situacao: 'atencao',
      titulo: 'Opinião apresentada como gosto pessoal',
      detalhe: `Encontrei ${lista(opinioes)}. Prefira afirmar a tese e prová-la com argumentos: "A falta de transporte prejudica…" em vez de "Eu acho que…".`,
    });
  }

  // ── Conectivos (competência 4) ──
  // "ir embora" não é o conectivo de concessão "embora"
  const semIrEmbora = normal.replace(/(^|[^a-z])(ir|indo|ido|vai|vao|vou|foi|foram|ia|iam|vamos|va)\s+embora/g, '$1');
  const conectivos = conectivosEm(semIrEmbora);
  const iniciosLigados = paragrafos
    .slice(1)
    .filter((p) => conectivosEm(normalizar(p.split(/\s+/).slice(0, 4).join(' '))).length > 0).length;
  itens.push(
    conectivos.length >= 4
      ? {
          id: 'conectivos',
          competencia: 4,
          situacao: 'ok',
          titulo: `${conectivos.length} conectivos diferentes`,
          detalhe: `Você usou ${lista(conectivos.slice(0, 8))}. Confira se cada um tem o sentido certo (oposição, causa, conclusão…).`,
        }
      : {
          id: 'conectivos',
          competencia: 4,
          situacao: conectivos.length < 2 ? 'alerta' : 'atencao',
          titulo: conectivos.length === 1 ? '1 conectivo' : `${conectivos.length} conectivos diferentes`,
          detalhe: `${conectivos.length ? `Encontrei ${lista(conectivos)}. ` : ''}Varie os conectivos para ligar as ideias: "além disso", "no entanto", "dessa forma", "portanto".`,
        },
  );
  if (np >= 3 && iniciosLigados === 0) {
    itens.push({
      id: 'inicio-paragrafos',
      competencia: 4,
      situacao: 'atencao',
      titulo: 'Parágrafos sem ligação no começo',
      detalhe:
        'Nenhum parágrafo depois da introdução começa com conectivo. Expressões como "Em primeiro lugar", "Além disso" e "Portanto" mostram a ligação entre eles.',
    });
  }

  // ── Repetição de palavras (competência 4) ──
  const contagem = new Map<string, number>();
  const radicaisTema = new Set(chavesTema.map((p) => p.slice(0, 5)));
  for (const p of palavras) {
    if (p.length < 5 || PALAVRAS_VAZIAS.has(p) || radicaisTema.has(p.slice(0, 5))) continue;
    contagem.set(p, (contagem.get(p) ?? 0) + 1);
  }
  const repetidas = [...contagem]
    .filter(([, n]) => n >= 4)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  if (repetidas.length) {
    itens.push({
      id: 'repeticao',
      competencia: 4,
      situacao: 'atencao',
      titulo: 'Palavras repetidas',
      detalhe: `${repetidas.map(([p, n]) => `"${p}" (${n} vezes)`).join(', ')}. Troque algumas por sinônimos ou retomadas como "essa situação", "ela", "esse problema".`,
    });
  }

  // ── Escrita formal (competência 1) ──
  const informais = INFORMAIS.filter((i) => i.padrao.test(texto)).map((i) => i.exemplo);
  if (informais.length) {
    itens.push({
      id: 'informal',
      competencia: 1,
      situacao: 'alerta',
      titulo: 'Marcas de fala informal',
      detalhe: `Encontrei ${lista(informais)}. Na redação, use a escrita formal: "para", "está", "nós" ou "as pessoas", e palavras sem abreviação.`,
    });
  }
  const frasesLongas = texto
    .split(/[.!?]+/)
    .map((f) => palavrasDe(f).length)
    .filter((n) => n > 55);
  if (frasesLongas.length) {
    itens.push({
      id: 'frases-longas',
      competencia: 1,
      situacao: 'atencao',
      titulo: frasesLongas.length === 1 ? 'Uma frase muito longa' : `${frasesLongas.length} frases muito longas`,
      detalhe: `Frase com ${frasesLongas[0]} palavras. Frases longas demais costumam ter erros de pontuação: divida com ponto final.`,
    });
  }

  // ── Proposta de intervenção (competência 5), no último parágrafo ──
  const conclusao = normalizar(np >= 2 ? paragrafos[np - 1] : texto);
  const elementos = [
    { nome: 'agente (quem?)', achou: temAgente(conclusao) },
    { nome: 'ação (o quê?)', achou: encontrar(conclusao, ACOES).length > 0 },
    { nome: 'meio (como?)', achou: encontrar(conclusao, MEIOS).length > 0 },
    { nome: 'finalidade (para quê?)', achou: encontrar(conclusao, FINALIDADES).length > 0 },
  ];
  const faltam = elementos.filter((e) => !e.achou).map((e) => e.nome);
  const achados = elementos.length - faltam.length;
  itens.push({
    id: 'proposta',
    competencia: 5,
    situacao: achados === 4 ? 'ok' : achados === 3 ? 'atencao' : 'alerta',
    titulo: `Proposta de intervenção: ${achados} de 4 elementos encontrados`,
    detalhe: `${faltam.length ? `Não encontrei no último parágrafo: ${faltam.join(', ')}. ` : ''}A proposta completa tem 5 elementos. O 5º, o detalhamento, você confere: uma informação a mais sobre qualquer um dos outros (quem é o agente, como a ação vai ser feita, quem será beneficiado…).`,
  });
  const riscos = encontrar(conclusao, DIREITOS_HUMANOS);
  if (riscos.length) {
    itens.push({
      id: 'direitos-humanos',
      competencia: 5,
      situacao: 'atencao',
      titulo: 'Confira o respeito aos direitos humanos',
      detalhe: `Encontrei ${lista(riscos)} no último parágrafo. Se a sua proposta defende isso, ela desrespeita os direitos humanos e a competência 5 fica com nota zero.`,
    });
  }

  return { palavras: palavras.length, linhas, paragrafos: np, itens };
}

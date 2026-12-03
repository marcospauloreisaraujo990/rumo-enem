// Banco de repertório. Fica dentro do app, por isso funciona sem internet.
// Confira a fonte oficial antes de criar ou mudar uma ficha.
export interface OpcaoTema {
  tema: string;
  serve: boolean;
  porque: string;
}

export interface Repertorio {
  id: string;
  tipo: 'Lei' | 'Constituição' | 'Literatura';
  titulo: string;
  ideia: string;
  temas: OpcaoTema[];
  exemplo: string;
}

export const REPERTORIOS: Repertorio[] = [
  {
    id: 'cf-art-205',
    tipo: 'Constituição',
    titulo: 'Constituição de 1988, artigo 205',
    ideia: 'Diz que a educação é direito de todos e dever do Estado e da família, com a colaboração da sociedade.',
    temas: [
      {
        tema: 'Dificuldade de acesso à escola na zona rural',
        serve: true,
        porque:
          'Se a educação é direito de todos, a distância e a falta de transporte mostram um direito que não se cumpre.',
      },
      {
        tema: 'Desperdício de água nas cidades',
        serve: false,
        porque: 'O artigo trata de educação. Para ligar à água seria preciso forçar a relação.',
      },
      {
        tema: 'Evasão escolar entre jovens que trabalham',
        serve: true,
        porque: 'O abandono dos estudos afeta diretamente o direito à educação.',
      },
      {
        tema: 'Poluição do ar nas grandes cidades',
        serve: false,
        porque: 'O artigo não trata de meio ambiente nem de poluição.',
      },
    ],
    exemplo:
      'A Constituição de 1988 define a educação como direito de todos. Entretanto, quando o transporte escolar falha, alunos da zona rural perdem aulas e esse direito deixa de ser garantido.',
  },
  {
    id: 'cf-art-6',
    tipo: 'Constituição',
    titulo: 'Constituição de 1988, artigo 6º',
    ideia: 'Lista os direitos sociais, entre eles educação, saúde, alimentação, trabalho, moradia e transporte.',
    temas: [
      {
        tema: 'O uso de gírias na internet',
        serve: false,
        porque: 'Gíria é assunto de linguagem e não aparece entre os direitos sociais.',
      },
      {
        tema: 'Insegurança alimentar no Brasil',
        serve: true,
        porque: 'A alimentação é um dos direitos sociais citados no artigo.',
      },
      { tema: 'A moda entre os adolescentes', serve: false, porque: 'O artigo não ajuda a discutir moda.' },
      {
        tema: 'Falta de postos de saúde em comunidades distantes',
        serve: true,
        porque: 'A saúde é direito social, e a falta de atendimento mostra que ele não chega a todos.',
      },
    ],
    exemplo:
      'A alimentação está entre os direitos sociais do artigo 6º da Constituição. Apesar disso, muitas famílias ainda não têm comida suficiente, o que revela a distância entre a lei e a realidade.',
  },
  {
    id: 'lei-11326',
    tipo: 'Lei',
    titulo: 'Lei nº 11.326/2006, a Lei da Agricultura Familiar',
    ideia:
      'Estabelece diretrizes para a política nacional voltada à agricultura familiar e define quem é o agricultor familiar.',
    temas: [
      {
        tema: 'Valorização da agricultura familiar',
        serve: true,
        porque: 'A lei reconhece essa atividade e orienta políticas públicas para ela.',
      },
      {
        tema: 'Êxodo rural entre os jovens',
        serve: true,
        porque: 'Dá para argumentar que, sem apoio efetivo à produção familiar, muitos jovens deixam o campo.',
      },
      { tema: 'Violência no trânsito', serve: false, porque: 'A lei não trata de trânsito.' },
      { tema: 'Vício em jogos eletrônicos', serve: false, porque: 'Não há relação entre a lei e o uso de jogos.' },
    ],
    exemplo:
      'Desde 2006, a Lei nº 11.326 orienta a política voltada à agricultura familiar. Contudo, quando o apoio não chega à propriedade, o jovem encontra poucos motivos para permanecer no campo.',
  },
  {
    id: 'pnae',
    tipo: 'Lei',
    titulo: 'Merenda escolar e agricultura familiar (Leis nº 11.947/2009 e nº 15.226/2025)',
    ideia:
      'Desde 2026, pelo menos 45% do dinheiro federal repassado para a merenda deve ser usado na compra direta da agricultura familiar.',
    temas: [
      {
        tema: 'Preconceito linguístico',
        serve: false,
        porque: 'A regra trata de compra de alimentos, não de linguagem.',
      },
      {
        tema: 'Alimentação saudável nas escolas',
        serve: true,
        porque: 'A compra de produtores familiares ajuda a levar alimentos locais à merenda.',
      },
      {
        tema: 'Geração de renda no campo',
        serve: true,
        porque: 'A compra obrigatória cria um mercado para os pequenos produtores.',
      },
      {
        tema: 'Segurança de dados na internet',
        serve: false,
        porque: 'Não há ligação entre merenda e proteção de dados.',
      },
    ],
    exemplo:
      'A lei determina que pelo menos 45% dos recursos federais da merenda sejam usados na compra da agricultura familiar. Quando a regra é cumprida, a escola oferece comida local e a família produtora ganha renda.',
  },
  {
    id: 'ldb-art-28',
    tipo: 'Lei',
    titulo: 'Lei de Diretrizes e Bases da Educação, artigo 28',
    ideia:
      'Prevê adaptações no ensino da população rural, como calendário escolar adequado às fases do ciclo agrícola e ao clima.',
    temas: [
      {
        tema: 'Escola do campo e a realidade do aluno',
        serve: true,
        porque: 'O artigo trata exatamente de adaptar o ensino à vida no campo.',
      },
      {
        tema: 'Faltas às aulas no período de colheita',
        serve: true,
        porque: 'O calendário adequado ao ciclo agrícola responde a esse problema.',
      },
      { tema: 'Obesidade infantil', serve: false, porque: 'O artigo não trata de alimentação nem de saúde.' },
      {
        tema: 'Falta de moradia nas capitais',
        serve: false,
        porque: 'O artigo fala do ensino na zona rural, não de habitação urbana.',
      },
    ],
    exemplo:
      'O artigo 28 da Lei de Diretrizes e Bases permite adequar o calendário escolar ao ciclo agrícola. Ignorar essa possibilidade obriga muitos alunos a escolher entre a aula e a ajuda na colheita.',
  },
  {
    id: 'marco-civil',
    tipo: 'Lei',
    titulo: 'Marco Civil da Internet (Lei nº 12.965/2014), artigo 7º',
    ideia: 'Afirma que o acesso à internet é essencial ao exercício da cidadania.',
    temas: [
      {
        tema: 'Falta de internet na zona rural',
        serve: true,
        porque: 'Quem fica sem acesso tem a cidadania limitada, segundo a própria lei.',
      },
      { tema: 'Desmatamento', serve: false, porque: 'A lei trata do uso da internet, não de meio ambiente.' },
      {
        tema: 'Inclusão digital de idosos',
        serve: true,
        porque: 'O acesso essencial à cidadania vale também para quem tem dificuldade com a tecnologia.',
      },
      {
        tema: 'Falta de saneamento básico',
        serve: false,
        porque: 'Saneamento é outro direito, e a lei não o discute.',
      },
    ],
    exemplo:
      'Segundo o Marco Civil da Internet, o acesso à rede é essencial à cidadania. Assim, a falta de sinal na zona rural afasta moradores de estudos e de serviços públicos.',
  },
  {
    id: 'vidas-secas',
    tipo: 'Literatura',
    titulo: 'Vidas Secas, de Graciliano Ramos (1938)',
    ideia: 'Romance sobre uma família de retirantes no sertão, marcada pela seca, pela pobreza e pela exploração.',
    temas: [
      {
        tema: 'Uso excessivo do celular',
        serve: false,
        porque: 'A obra não ajuda a explicar a relação das pessoas com o celular.',
      },
      { tema: 'Migração provocada pela seca', serve: true, porque: 'A família se desloca em busca de sobrevivência.' },
      {
        tema: 'Exploração do trabalhador rural',
        serve: true,
        porque: 'Fabiano, o pai, é prejudicado nas contas com o patrão.',
      },
      { tema: 'Doação de órgãos', serve: false, porque: 'Não há relação entre o enredo e a doação de órgãos.' },
    ],
    exemplo:
      'Em Vidas Secas, Graciliano Ramos mostra uma família forçada a se deslocar por causa da seca. Fora da ficção, a falta de água ainda pressiona famílias a deixar o lugar onde vivem.',
  },
  {
    id: 'morte-e-vida-severina',
    tipo: 'Literatura',
    titulo: 'Morte e Vida Severina, de João Cabral de Melo Neto',
    ideia: 'Poema dramático dos anos 1950 que acompanha Severino, um retirante que sai do sertão em direção ao Recife.',
    temas: [
      {
        tema: 'Êxodo rural e busca por vida melhor',
        serve: true,
        porque: 'A viagem de Severino representa quem deixa o interior em busca de condições de viver.',
      },
      {
        tema: 'Notícias falsas nas redes sociais',
        serve: false,
        porque: 'A obra não trata de informação nem de redes sociais.',
      },
      {
        tema: 'Desigualdade no acesso à terra',
        serve: true,
        porque: 'O poema expõe a pobreza de quem não tem terra para viver.',
      },
      {
        tema: 'Sedentarismo entre jovens',
        serve: false,
        porque: 'A longa caminhada do personagem não tem relação com falta de exercício.',
      },
    ],
    exemplo:
      'Em Morte e Vida Severina, o retirante deixa o sertão à procura de uma vida possível. A obra ajuda a entender por que a falta de condições no interior ainda empurra pessoas para as cidades.',
  },
];

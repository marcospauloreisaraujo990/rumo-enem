-- Rumo ENEM · modelo de dados (P1, seção 4.3)
-- 9 tabelas em 4 grupos: Pessoas (usuario, turma), Conteúdo (assunto, questao),
-- Estudo (simulado, simulado_questao, resposta, progresso_assunto) e Redação (redacao).
-- O script pode rodar várias vezes: só cria o que ainda não existe.

-- ───────── Pessoas ─────────
create table if not exists usuario (
  id              serial primary key,
  nome            text        not null check (length(trim(nome)) between 2 and 80),
  email           text        not null,
  senha_hash      text        not null,
  perfil          text        not null check (perfil in ('aluno', 'professor', 'coordenacao')),
  dias_de_estudo  smallint    check (dias_de_estudo between 1 and 7), -- RF17 / RN07: meta semanal
  criado_em       timestamptz not null default now()
);
create unique index if not exists usuario_email_unico on usuario (lower(email));

create table if not exists turma (
  id            serial primary key,
  nome          text        not null check (length(trim(nome)) between 2 and 60),
  codigo        char(6)     not null unique,                      -- RF02: código de convite
  professor_id  integer     not null references usuario (id) on delete cascade,
  criado_em     timestamptz not null default now()
);
create index if not exists turma_professor on turma (professor_id);

-- RN04: o aluno pertence a uma turma por vez
alter table usuario add column if not exists turma_id integer references turma (id) on delete set null;
create index if not exists usuario_turma on usuario (turma_id);

-- ───────── Conteúdo ─────────
create table if not exists assunto (
  id        text     primary key,                     -- ex.: m-porcentagem
  area      text     not null check (area in ('linguagens', 'humanas', 'natureza', 'matematica', 'redacao')),
  titulo    text     not null,
  resumo    text     not null,
  pontos    jsonb    not null default '[]',            -- RF11: pontos-chave
  formula   text,
  dica      text,                                     -- como o tema cai no ENEM
  minutos   smallint not null default 5,
  ordem     smallint not null default 0
);

create table if not exists questao (
  id              text    primary key,               -- ex.: q-m01
  assunto_id      text    not null references assunto (id),
  enunciado       text    not null,
  alternativas    jsonb   not null check (jsonb_typeof(alternativas) = 'array' and jsonb_array_length(alternativas) = 5), -- RN01
  correta         char(1) not null check (correta in ('A', 'B', 'C', 'D', 'E')),                                            -- RN01
  resolucao       text    not null,
  situacao_campo  boolean not null default false     -- RF04: filtro "situações do campo"
);
create index if not exists questao_assunto on questao (assunto_id);

-- ───────── Estudo ─────────
create table if not exists simulado (
  id                   uuid        primary key,
  aluno_id             integer     not null references usuario (id) on delete cascade,
  area                 text,                         -- null = todas as áreas
  quantidade           smallint    not null,
  duracao_s            integer     not null,         -- RN02: 200 s por questão
  criado_em            timestamptz not null default now(),
  iniciado_em          timestamptz,                  -- horário do celular quando o aluno começou
  finalizado_em        timestamptz,
  encerrado_por_tempo  boolean     not null default false,  -- RF09
  sincronizado_em      timestamptz                   -- RN06: só entra no painel depois disso
);
create index if not exists simulado_aluno on simulado (aluno_id);

create table if not exists simulado_questao (
  simulado_id  uuid     not null references simulado (id) on delete cascade,
  ordem        smallint not null,
  questao_id   text     not null references questao (id),
  primary key (simulado_id, ordem)
);

create table if not exists resposta (
  id             uuid        primary key,            -- gerado no celular: a mesma resposta nunca entra duas vezes (RNF09)
  aluno_id       integer     not null references usuario (id) on delete cascade,
  questao_id     text        not null references questao (id),
  simulado_id    uuid        references simulado (id) on delete cascade,  -- null = prática livre
  alternativa    char(1)     not null check (alternativa in ('A', 'B', 'C', 'D', 'E')),
  correta        boolean     not null,               -- calculado pela API, nunca pelo celular
  tempo_s        integer     not null default 0 check (tempo_s >= 0),     -- RF08
  respondida_em  timestamptz not null,               -- horário do celular
  recebida_em    timestamptz not null default now(),
  conta          boolean     not null default true   -- RN05: false se marcada depois do fim do tempo
);
create index if not exists resposta_aluno on resposta (aluno_id, respondida_em);
create index if not exists resposta_simulado on resposta (simulado_id);

create table if not exists progresso_assunto (
  aluno_id     integer     not null references usuario (id) on delete cascade,
  assunto_id   text        not null references assunto (id),
  estudado_em  timestamptz not null default now(),
  primary key (aluno_id, assunto_id)
);

-- ───────── Redação ─────────
-- O aluno escreve no celular (até sem internet) e envia; o professor da turma corrige
-- as 5 competências do ENEM, de 0 a 200 cada, de 40 em 40.
create table if not exists redacao (
  id             uuid        primary key,            -- gerado no celular: a mesma redação nunca entra duas vezes (RNF09)
  aluno_id       integer     not null references usuario (id) on delete cascade,
  tema           text        not null check (length(trim(tema)) between 3 and 200),
  texto          text        not null check (length(texto) between 1 and 6000),
  escrita_em     timestamptz not null,               -- horário do celular ao tocar em Enviar
  recebida_em    timestamptz not null default now(),
  notas          smallint[]  check (notas is null or (array_length(notas, 1) = 5 and notas <@ '{0,40,80,120,160,200}')),
  comentario     text        check (length(comentario) <= 2000),
  corrigida_em   timestamptz,
  corrigida_por  integer     references usuario (id) on delete set null
);
create index if not exists redacao_aluno on redacao (aluno_id, recebida_em desc);

-- Turma em que a redação foi enviada: o professor dessa turma corrige, mesmo que o
-- aluno troque de turma depois (RNF08). Linhas antigas recebem a turma atual do aluno.
alter table redacao add column if not exists turma_id integer references turma (id) on delete set null;
update redacao r
   set turma_id = u.turma_id
  from usuario u
 where r.turma_id is null and u.id = r.aluno_id and u.turma_id is not null;
create index if not exists redacao_turma on redacao (turma_id, recebida_em desc);

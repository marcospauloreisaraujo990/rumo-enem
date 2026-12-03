# Rumo ENEM

Plataforma web de reforço para o ENEM voltada a estudantes de **escolas do campo e do interior**. Funciona com internet fraca e **sem internet**: o aluno baixa simulados e resumos na escola, estuda em casa e as respostas são enviadas sozinhas quando o sinal volta.

Projeto da disciplina **Estágio Supervisionado – Fábrica de Software I**. A documentação, os requisitos e a arquitetura estão na Avaliação 1 (P1); este repositório é o MVP da Avaliação 2.

**Equipe:** Marcos Paulo Reis Araújo (Scrum Master) · José Roberto · Walterdes Júnior · Alexandre Medeiros · Gustavo

---

## O que já funciona

| História | O que faz | Onde está |
|---|---|---|
| US01 · US02 · US03 | Cadastro do aluno com código da turma, cadastro do professor, login que dura 30 dias | `api/src/modulos/autenticacao` · `web/src/paginas/Acesso.tsx` |
| US04 · US05 | Questões com filtro por área, assunto e **situações do campo**; resolução comentada na hora | `api/src/modulos/conteudo` · `web/src/paginas/Questoes.tsx` |
| US06 | Simulado de 10, 20 ou 45 questões, equilibrado entre as áreas | `api/src/modulos/simulados` · `web/src/paginas/Simulados.tsx` |
| US07 · US08 | Cronômetro no ritmo do ENEM (33:20 para 10 questões), alerta nos 5 min finais, entrega automática em 00:00 | `web/src/paginas/Prova.tsx` |
| US09 | Acertos, erros, em branco, tempo total, tempo médio e acertos por área | `web/src/paginas/Resultado.tsx` |
| US10 · US14 | Resumos curtos, marcar como estudado, progresso por área | `web/src/paginas/Estudar.tsx` |
| US11 · US15 | Painel do professor: acerto por área e alunos que precisam de reforço | `api/src/modulos/turmas` · `web/src/paginas/professor` |
| US12 · US13 | Baixar simulados e resumos; fila offline enviada sozinha quando a internet volta | `web/src/servicos` · `web/public/sw.js` · `api/src/modulos/sincronizacao` |
| US16 | Meta semanal pelos dias que o aluno consegue estudar (plantio e colheita) | `web/src/servicos/estudo.ts` · `api/src/modulos/metas` |
| Redação | **Banco de repertório**: 8 fichas (Constituição, leis e literatura). O aluno marca em quais temas a referência serve, escreve a ligação e só então vê o comentário e um exemplo. Funciona sem internet; o texto escrito não é corrigido pelo app | `web/src/dados/repertorios.ts` · `web/src/paginas/Repertorio.tsx` |
| Redação | **Escrever, analisar e enviar**: o aluno escreve o rascunho no celular (até sem internet) e o **analisador** aponta tamanho, parágrafos, palavras do tema, conectivos, repetições, fala informal e os elementos da proposta de intervenção. Ao enviar, a redação entra na fila offline. **Correção pelo professor**: notas de 0 a 200 nas 5 competências e comentário; o aluno vê a nota no app | `web/src/lib/analisador.ts` · `web/src/paginas/Redacao.tsx` · `web/src/paginas/professor/Redacoes.tsx` · `api/src/modulos/redacoes` |

O banco já vem com **30 resumos e 68 questões** (21 com situações do campo: ração, safra, hectare, irrigação, calcário…). As fichas do banco de repertório ficam dentro do app, não no banco de dados. O `db:demo` também cria duas redações de exemplo (uma corrigida e uma esperando correção).

---

## Tecnologias

- **Front-end:** React 19 + TypeScript + Vite, como PWA (service worker + IndexedDB)
- **API:** Node.js + Express 5 + TypeScript, validação com Zod, JWT e bcrypt
- **Banco:** PostgreSQL 16 (as 8 tabelas do modelo da P1 e a de redações)
- **Testes:** Vitest · **Lint:** ESLint + Prettier
- **Publicação:** Vercel (web), Render (API), Neon (banco)

```
rumo-enem/
├── api/                      API REST (Node.js + Express)
│   ├── db/schema.sql         as 9 tabelas
│   ├── db/conteudo.json      resumos e questões
│   ├── scripts/banco.ts      cria tabelas, importa conteúdo e dados de exemplo
│   ├── requisicoes.http      chamadas prontas para testar no VS Code
│   └── src/
│       ├── regras.ts         regras de negócio (RN02, RN05…) + regras.test.ts
│       └── modulos/          autenticacao · conteudo · simulados · turmas · sincronizacao · metas · redacoes
├── web/                      PWA (React + Vite)
│   ├── public/sw.js          service worker: abre offline e envia a fila em segundo plano
│   └── src/
│       ├── paginas/          telas do aluno e do professor
│       ├── servicos/         api, banco-local (IndexedDB), sincronizacao, estudo, pwa
│       └── lib/regras.ts     cronômetro, resultado e meta + regras.test.ts
├── docker-compose.yml        PostgreSQL local
└── render.yaml               publicação da API no Render
```

---

## Como rodar no VS Code

> **Primeira vez no projeto?** Siga o tutorial passo a passo em [`docs/como-rodar.md`](docs/como-rodar.md).

### 1. Instale (uma vez só)

- **Node.js 22 LTS** — https://nodejs.org
- **Docker Desktop** — https://www.docker.com/products/docker-desktop  
  (ou o PostgreSQL instalado direto no computador, veja a nota abaixo)
- **Git** e o **VS Code**

Abra a pasta `rumo-enem` no VS Code. Ele vai sugerir as extensões recomendadas (ESLint, Prettier, Vitest, SQLTools, REST Client): clique em **Instalar todas**.

### 2. Abra o terminal do VS Code (Ctrl + ') e rode

```bash
npm install                      # instala tudo (api e web)
docker compose up -d             # sobe o PostgreSQL
```

Copie o arquivo de configuração da API:

```bash
# Windows (PowerShell)
copy api\.env.example api\.env
# Linux / Mac
cp api/.env.example api/.env
```

Prepare o banco com o conteúdo e uma turma de exemplo:

```bash
npm run db:demo
```

Suba a API e o site juntos:

```bash
npm run dev
```

Abra **http://localhost:5173**. Para ver no celular, use o endereço que o Vite mostra em `Network` (o celular precisa estar no mesmo Wi-Fi).

### Contas de exemplo

| Perfil | E-mail | Senha |
|---|---|---|
| Aluno | aluno@rumoenem.dev | rumo1234 |
| Professor | professor@rumoenem.dev | rumo1234 |

Código da turma de exemplo: **CAMPO1**. A turma já tem 5 alunos fictícios com respostas, para o painel do professor não começar vazio.

> **Sem Docker?** Instale o PostgreSQL 16, crie o usuário e o banco e rode `npm run db:demo`:
> ```sql
> create role rumo login password 'rumo';
> create database rumo_enem owner rumo;
> ```

---

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | API em http://localhost:3333 e site em http://localhost:5173 |
| `npm run db:setup` | Cria as tabelas e importa resumos e questões |
| `npm run db:demo` | O mesmo, mais professor, turma CAMPO1 e alunos de exemplo |
| `npm test` | Testes das regras de negócio (API e web) |
| `npm run test:cov -w api` | Cobertura dos testes da API (RNF10 pede no mínimo 60%) |
| `npm run lint` | ESLint em todo o projeto |
| `npm run typecheck` | Confere os tipos do TypeScript |
| `npm run build` | Gera as versões de produção |

No VS Code também dá para usar **Terminal → Executar tarefa** (tarefas prontas) e **Executar e depurar → API (depurar com breakpoints)**.

---

## Como o estudo sem internet funciona

1. **Na escola**, com internet, o aluno toca em *Baixar*. O simulado (com o gabarito) e os resumos ficam no **IndexedDB** do celular.
2. **Em casa**, sem sinal, ele faz o simulado. O cronômetro usa o **horário de término**, então não atrasa se o celular bloquear.
3. Cada resposta entra numa **fila** com um **id único gerado no celular** (UUID), o horário e o tempo gasto.
4. **Quando a internet volta**, a fila vai para `POST /api/sync`: pelo próprio app (evento `online`) ou pelo **service worker** (Background Sync, mesmo com o app fechado no Android).
5. A API grava cada resposta **uma única vez** (`on conflict do nothing`), corrige pelo gabarito, aplica a RN05 (resposta depois do tempo não conta) e confirma. Só então o celular apaga da fila.
6. O painel do professor se atualiza a cada 30 s e só mostra o que já foi enviado (RN06).

Para testar o offline no computador: deixe a API rodando (`npm run dev -w api`) e, em outro terminal, rode `npm run build -w web` e depois `npm run preview -w web`. Abra http://localhost:4173, entre e baixe um simulado. No Chrome, **F12 → Network → Offline** e recarregue a página. O roteiro completo está em [`docs/roteiro-de-testes.md`](docs/roteiro-de-testes.md).

> O service worker só funciona em `localhost` ou em HTTPS. No celular, teste o modo offline pelo endereço da Vercel.

---

## API

Todas as rotas começam com `/api`. Menos cadastro, login e saúde, todas pedem `Authorization: Bearer <token>`.

| Método | Rota | Quem | Requisito |
|---|---|---|---|
| POST | `/auth/cadastro` | todos | RF01, RF02 |
| POST | `/auth/login` | todos | RF03 |
| GET | `/auth/me` | logado | — |
| PUT | `/auth/me/turma` | aluno | RN04 |
| GET | `/conteudo/assuntos` | logado | RF11, RF13 |
| GET | `/conteudo/questoes?area=&assunto=&campo=true` | logado | RF04, RF05 |
| POST | `/simulados` | aluno | RF06, RN02 |
| GET | `/simulados` | aluno | US18 |
| POST | `/sync` | aluno | RF14, RF15, RF17, RN05, RNF09 (também leva as redações) |
| GET | `/metas/progresso` · PUT `/metas` | aluno | RF17, RN07 |
| GET | `/redacoes` | aluno | Redação: as próprias, com a correção |
| POST · GET | `/turmas` | professor | RF02 |
| GET | `/turmas/:id/painel` | professor (só as próprias turmas) | RF12, RF16, RNF08 |
| GET | `/redacoes/turma/:id` · GET `/redacoes/:id` · PUT `/redacoes/:id/correcao` | professor (só alunos das próprias turmas) | Redação: correção, RNF08 |

O arquivo `api/requisicoes.http` tem essas chamadas prontas para testar no VS Code.

---

## Publicação

1. **Banco (Neon):** crie um projeto em https://neon.tech e copie a *connection string*. No seu computador, coloque-a no `DATABASE_URL` do `api/.env` e rode `npm run db:setup` (ou `db:demo`).
2. **API (Render):** em https://render.com, *New → Blueprint* e escolha o repositório (usa o `render.yaml`). Preencha `DATABASE_URL` e `CORS_ORIGIN` (o endereço da Vercel). No plano grátis, a API "dorme" depois de 15 min sem uso, e a primeira chamada pode levar cerca de 1 minuto.
3. **Site (Vercel):** em https://vercel.com, importe o repositório com **Root Directory = `web`** e a variável `VITE_API_URL` com o endereço da API no Render.

Cada push na `main` publica sozinho na Vercel e no Render.

---

## Como a equipe trabalha

- Uma **branch por história** (ex.: `us15-reforco-por-area`) e **pull request** revisado por outro integrante.
- O GitHub Actions (`.github/workflows/ci.yml`) roda lint, tipos e testes em cada push e pull request.
- **Definição de Pronto:** atende aos critérios de aceitação · código revisado · testes passando · publicado e testado em celular real · aceito pelo PO na Sprint Review.

Partes de cada um, conforme a P1:

| Integrante | Começa por |
|---|---|
| Marcos Paulo | Telas do aluno: `Inicio`, `Simulados`, `Prova`, `Resultado`; modo offline (`web/src/servicos`, `web/public/sw.js`) |
| José Roberto | API: `autenticacao`, `sincronizacao`, `metas` (`api/src/modulos`) |
| Walterdes Júnior | Painel do professor e resumos (`web/src/paginas/professor`, `Estudar.tsx`), integração com a API |
| Alexandre Medeiros | Banco: `api/db/schema.sql`, `api/db/conteudo.json`, `api/scripts/banco.ts` |
| Gustavo | Testes: `*.test.ts`, roteiro de testes no celular e evidências |

---

## Problemas comuns

- **`ECONNREFUSED 5432` ao rodar `db:demo`:** o banco não está rodando. Abra o Docker Desktop e rode `docker compose up -d`.
- **Porta 5432 ocupada:** já existe um PostgreSQL no computador. Use ele (veja "Sem Docker?") ou mude a porta no `docker-compose.yml` e no `DATABASE_URL`.
- **"Código de turma não encontrado":** rode `npm run db:demo` para criar a turma CAMPO1, ou crie uma turma entrando como professor.
- **O site abre, mas nada carrega:** confira se a API está rodando (http://localhost:3333/api/saude).

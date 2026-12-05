# Como rodar o Rumo ENEM no seu computador

Siga na ordem. Os passos 1 a 5 são feitos **uma vez só**; depois, o dia a dia é o passo 6.

## 1. O que instalar

| Programa           | Para quê                 | Onde                                              |
| ------------------ | ------------------------ | ------------------------------------------------- |
| Node.js **22 LTS** | rodar a API e o site     | https://nodejs.org                                |
| Git                | baixar e enviar o código | https://git-scm.com                               |
| VS Code            | editor                   | https://code.visualstudio.com                     |
| PostgreSQL         | banco de dados           | Docker Desktop **ou** instalação direta (passo 4) |

Confira no terminal:

```bash
node -v    # precisa ser v22.12 ou mais
git --version
```

## 2. Baixar o projeto

O repositório é privado. Antes, peça ao Marcos para adicionar seu usuário do GitHub e **aceite o convite** (chega por e-mail).

```bash
git clone https://github.com/marcospauloreisaraujo990/rumo-enem.git
cd rumo-enem
code .
```

Na primeira vez, o Git pede para você entrar na sua conta do GitHub. A senha da conta não funciona no terminal: use a janela de login que abrir no navegador ou o comando `gh auth login`.

Se o VS Code sugerir extensões recomendadas, clique em **Instalar todas**.

## 3. Instalar as dependências

No terminal do VS Code (Ctrl + '), na pasta `rumo-enem`:

```bash
npm install
```

Esse comando instala tudo, da API e do site. **Não rode `npm audit fix --force`**: ele troca versões e quebra o projeto.

## 4. Ligar o banco de dados

Escolha **uma** das opções. O banco é local: cada pessoa tem o seu.

### Opção A: Docker (Windows, Mac ou Linux)

Instale o [Docker Desktop](https://www.docker.com/products/docker-desktop), abra o programa e rode:

```bash
docker compose up -d
```

Pronto: usuário, senha e banco já são criados.

### Opção B: PostgreSQL no Ubuntu, sem Docker

```bash
sudo apt install postgresql
sudo -u postgres psql -c "create role rumo login password 'rumo';"
sudo -u postgres psql -c "create database rumo_enem owner rumo;"
```

### Opção C: PostgreSQL no Windows, sem Docker

Instale pelo https://www.postgresql.org/download/windows/, abra o **SQL Shell (psql)**, entre com o usuário `postgres` e rode:

```sql
create role rumo login password 'rumo';
create database rumo_enem owner rumo;
```

## 5. Configurar e preparar o banco

Crie o arquivo `api/.env` a partir do exemplo:

```bash
# Linux e Mac
cp api/.env.example api/.env

# Windows (PowerShell)
copy api\.env.example api\.env
```

Para rodar no seu computador, não precisa mudar nada nele. O `.env` **nunca** vai para o GitHub.

Crie as tabelas, o conteúdo e a turma de exemplo:

```bash
npm run db:demo
```

No fim aparece `✓ Turma de exemplo pronta`. Pode rodar de novo quando quiser: nada é duplicado.

## 6. Rodar

Com o banco ligado:

```bash
npm run dev
```

Abra **http://localhost:5173**. Para parar, aperte Ctrl + C.

| Perfil    | E-mail                 | Senha    |
| --------- | ---------------------- | -------- |
| Aluno     | aluno@rumoenem.dev     | rumo1234 |
| Professor | professor@rumoenem.dev | rumo1234 |

Código da turma de exemplo: **CAMPO1**.

Quem usa Docker precisa rodar `docker compose up -d` antes, se o contêiner estiver parado.

## 7. Antes de enviar código

Trabalhe sempre em uma branch, nunca direto na `main`:

```bash
git switch main
git pull
git switch -c us15-reforco-por-area   # use o ID da sua história

# ...faça as mudanças...

npm run lint
npm run typecheck
npm test

git add .
git commit -m "US15: descreva o que mudou"
git push -u origin us15-reforco-por-area
```

Depois, abra um **pull request** no GitHub e peça a revisão de outro integrante. Se o `package.json` mudou depois de um `git pull`, rode `npm install` de novo.

## Problemas comuns

| O que aparece                                           | O que fazer                                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `Repository not found` ao clonar                        | Aceite o convite do GitHub e confira se entrou com a conta certa                                  |
| `ECONNREFUSED ... 5432`                                 | O banco está desligado. Docker: `docker compose up -d`. Ubuntu: `sudo systemctl start postgresql` |
| `password authentication failed`                        | Usuário ou senha do banco diferentes do `api/.env`. Refaça o passo 4                              |
| Porta 5432 ocupada ao subir o Docker                    | Já existe um PostgreSQL instalado. Use-o (opção B ou C)                                           |
| No PowerShell, "a execução de scripts foi desabilitada" | Rode `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` e abra outro terminal                  |
| "Código de turma não encontrado"                        | Rode `npm run db:demo`                                                                            |
| O site abre, mas nada carrega                           | Confira http://localhost:3333/api/saude e o terminal da API                                       |

Para testar o modo sem internet, veja a seção "Como o estudo sem internet funciona" no [README](../README.md).

# Roteiro de testes manuais · Rumo ENEM

Casos de teste para a Avaliação 2, com os mesmos IDs dos requisitos da P1. Use o celular real sempre que o caso pedir (Definição de Pronto, item 4). Registre a evidência (print ou vídeo) e o resultado na última coluna.

**Preparação:** `npm run db:demo` · contas `aluno@rumoenem.dev` e `professor@rumoenem.dev` (senha `rumo1234`) · turma `CAMPO1`.

| ID | Requisito | Passos | Resultado esperado | Resultado |
|---|---|---|---|---|
| CT01 | RF01 · US01 | Criar conta de aluno com nome, e-mail, senha e o código `CAMPO1` (pode digitar em minúsculas) | Conta criada, aluno entra na tela inicial com a turma "3º ano A · Escola do Campo" | |
| CT02 | RF01 | Criar conta com código `ZZZZZZ` | Mensagem "Código de turma não encontrado" | |
| CT03 | RF02 · US02 | Entrar como professor → criar turma "2º ano B" | Aparece um código de 6 caracteres, sem as letras I e O | |
| CT04 | RF03 · US03 | Entrar, fechar o navegador, abrir de novo (inclusive sem internet) | Continua logado | |
| CT05 | RF04 · US04 | Questões → marcar "Situações do campo" → escolher Matemática | Só aparecem questões de Matemática com a etiqueta "Campo" | |
| CT06 | RF05 · US05 | Responder uma questão | Mostra se acertou, a alternativa certa e a resolução comentada | |
| CT07 | RF06 · US06 | Simulados → Todas as áreas, 10 questões → Começar agora | 10 questões, 2 de cada área | |
| CT08 | RF07 · US07 | Abrir um simulado de 10 questões | Cronômetro começa em 33:20 | |
| CT09 | RF07 · US07 | Durante o simulado, bloquear o celular por 2 minutos e voltar | O tempo restante caiu cerca de 2 minutos (não parou) | |
| CT10 | US07 | Esperar o cronômetro chegar a 5:00 | O cronômetro muda para a cor de alerta | |
| CT11 | RF09 · US08 | Deixar o tempo acabar | Aviso "Tempo esgotado" com o botão "Ver resultado"; respostas marcadas foram salvas | |
| CT12 | RF10 · US09 | Entregar um simulado com questões em branco | Mostra acertos, erros, em branco, tempo total, tempo por questão e acertos por área | |
| CT13 | RF11 · US10 | Resumos → abrir um assunto | Mostra resumo, pontos-chave, fórmula (se houver) e "Como cai no ENEM" | |
| CT14 | RF13 · US12 · RNF03 | Com internet, baixar um simulado e abrir Resumos. Ativar o **modo avião** e abrir o app | O app abre, o simulado baixado e os resumos funcionam | |
| CT15 | RF14 · US13 | Em modo avião, fazer o simulado baixado e entregar. Desligar o modo avião | Sem tocar em nada, aparece "Tudo enviado ao professor" e o resultado entra no painel em até 1 minuto | |
| CT16 | RNF09 | Repetir o CT15 desligando o Wi-Fi bem no meio do envio | Nenhuma resposta some e nenhuma aparece duplicada no painel | |
| CT17 | RF15 · US14 | Marcar 2 resumos de Matemática como estudados | Resumos mostra "2/5" em Matemática | |
| CT18 | RF17 · US16 · RN07 | Início → meta de 3 dias → estudar hoje, sem internet | A meta mostra "1 de 3 dias" mesmo offline | |
| CT19 | RF12 · US11 | Entrar como professor → turma CAMPO1 | Percentual de acerto da turma nas 5 áreas | |
| CT20 | RF16 · US15 | Painel → "Precisam de reforço" | Em cada área, até 3 alunos com menor acerto (mínimo de 3 questões) | |
| CT21 | RN04 | Aluno → Conta → trocar de turma com outro código | Aluno passa a aparecer só no painel da nova turma | |
| CT22 | RNF08 | Entrar como outro professor e abrir `#/turma/1` | Mensagem "Turma não encontrada" | |
| CT23 | RNF04 | Abrir no Chrome de um Android 10 e num computador com a janela em 360 px | Tudo legível, sem rolagem lateral | |
| CT24 | RNF05 | Aluno novo: da tela inicial até começar um simulado | No máximo 3 toques (Fazer simulado → Começar agora) | |
| CT25 | — | Aluno com respostas pendentes → Conta → Sair | Aviso de que há itens não enviados antes de sair | |
| CT26 | Redação · repertório | Resumos → "Banco de repertório para redação" | Lista com 8 fichas (Constituição, leis e literatura), cada uma com o tipo | |
| CT27 | Redação · repertório | Abrir uma ficha → marcar um tema e escrever menos de 40 caracteres; depois completar o texto | "Ver comentário" só fica ativo com pelo menos um tema marcado e 40 caracteres escritos | |
| CT28 | Redação · repertório | Marcar um tema que serve e um que não serve → "Ver comentário" | Mostra "Temas: 1 de 2 encontrados, 1 marcado sem relação.", o motivo de cada tema e um exemplo de ligação; "Tentar de novo" limpa a ficha | |
| CT29 | Redação · repertório · RNF03 | Com internet, abrir o app uma vez. Ativar o **modo avião** → abrir o banco de repertório e fazer uma ficha | As fichas abrem e o exercício funciona; a ficha feita aparece marcada na lista, mesmo depois de fechar e abrir o app | |
| CT30 | RNF04 | Repetir CT26 a CT28 com a janela em 360 px | Tudo legível, sem rolagem lateral | |
| CT31 | Redação · analisador | Resumos → "Escrever redação" → "Escrever nova redação" → escolher um tema e escrever com "pra", "né" e uma proposta sem agente ("é preciso…") → "Analisar rascunho" | Aparecem "Marcas de fala informal" (competência 1) e "Proposta de intervenção: 3 de 4 elementos", apontando que falta o agente | |
| CT32 | Redação · RNF03 | Em **modo avião**, escrever uma redação, sair do app e abrir de novo | O rascunho continua lá, com o tema e o texto | |
| CT33 | Redação · RF14 | Em modo avião → "Enviar ao professor" → confirmar. Desligar o modo avião | Antes: "Vai ser enviada quando a internet voltar". Depois, sem tocar em nada: "Enviada · esperando a correção" | |
| CT34 | Redação · RNF09 | Repetir o CT33 desligando o Wi-Fi bem no meio do envio | A redação aparece uma vez só na lista do professor | |
| CT35 | Redação · correção | Professor → turma CAMPO1 → "Redações" → abrir uma com "Corrigir" → dar uma nota em cada competência e escrever um comentário → "Salvar correção" | O total (0 a 1000) aparece; a redação sai do topo da lista e mostra a nota | |
| CT36 | Redação · correção | Aluno, com internet → Resumos → "Escrever redação" → abrir a redação corrigida. Depois, em modo avião, abrir de novo | Mostra o total, a nota das 5 competências e o comentário, também sem internet | |
| CT37 | RNF08 | Outro professor abre `#/redacao/<id>` de uma redação da turma CAMPO1 | Mensagem "Redação não encontrada." | |
| CT38 | Redação | Aluno sem turma tenta enviar | O botão fica desativado com o aviso "Entre numa turma (em Conta) para enviar ao professor." | |

## Testes automáticos

```bash
npm test                 # regras de negócio da API e do app
npm run test:cov -w api  # cobertura (RNF10: mínimo de 60% em api/src/regras.ts)
```

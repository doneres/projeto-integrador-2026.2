# 3. Sessões de usabilidade (09 a 13/11)

## O que o repositório registra

**Nada sobre o resultado das sessões.** Procurei em `docs/`, nas issues e nos PRs do GitHub e não há relato, roteiro de tarefas, lista de participantes nem achados. A #18 declara "roteiro de testes funcionais, sessões de usabilidade e relatório técnico" como **entregáveis posteriores à implementação**, e o `docs/09-roteiro-demonstracao/README.md` apenas prevê um *reset + seed* "antes de cada rodada de testes com usuários, a de 09–13/11".

Por isso este arquivo é um **modelo para o grupo preencher** com o que de fato aconteceu. Se as sessões não foram feitas ou foram parciais, escreva isso com clareza e registre só o que ocorreu de fato.

## Contas de teste que o seed oferece (pista, não prova)

O seed `demo` cria os Vendedores `2002` a `2006` com a rota 100 % Pendente justamente para testadores; Lia, Davi e Rita (`2004` a `2006`) são descritas como "reservas (e testadores)". Isso indica a intenção, não que as sessões ocorreram.

## Commits do período, para conferir se algum virou mudança por causa das sessões

Entre 09 e 13/11 entraram, entre outros: seed demo com equipes, clientes e rotas (#65) e histórico (#66); no mobile, "rota atualizada às HH:mm" com atualização ao abrir ou voltar ao app e lista de Prospecções no app (12/11); no web, dashboard, aprovação de Prospecções, catálogos, usuários e metas (11/11). **Não sei se alguma delas veio de um achado de usabilidade**: só quem estava nas sessões pode ligar o achado ao commit.

## Modelo para preencher

### Visão geral

| Campo | Valor |
|---|---|
| Datas das sessões | `PREENCHER` (09 a 13/11) |
| Método | `PREENCHER` (presencial / remoto; pensar em voz alta; tarefas guiadas) |
| Versão testada | `PREENCHER` (APK/Expo Go, commit ou data) |
| Ambiente | `PREENCHER` (aparelho, API local ou Render) |
| Nº de participantes | `PREENCHER` |

### Participantes

| ID | Perfil (Vendedor / Coordenador / outro) | Experiência com apps de campo | Frente testada (app / web) | Data |
|---|---|---|---|---|
| P1 | `PREENCHER` | | | |

> Use o ID (P1, P2…) no relatório; só ponha o nome se a pessoa autorizou.

### Tarefas aplicadas

| # | Tarefa dada ao participante | Sucesso? | Tempo | Onde travou |
|---|---|---|---|---|
| T1 | Entrar no app e achar a rota do dia | `PREENCHER` | | |
| T2 | Fazer o check-in numa Visita | | | |
| T3 | Auditar o PDV e registrar um item avariado com foto | | | |
| T4 | Emitir um Pedido e finalizar a Visita | | | |
| T5 | (Coordenador) aprovar uma Prospecção / ver o dashboard | | | |

### Achados e o que mudou depois

| # | Achado (o que o participante fez ou disse) | Gravidade | Mudança feita | Commit/PR | Ainda aberto? |
|---|---|---|---|---|---|
| 1 | `PREENCHER` | | | | |

### Resumo para a documentação (3 a 5 linhas)

`PREENCHER`: quantas pessoas, o que funcionou bem, as 2 ou 3 mudanças mais importantes e o que ficou para depois.

## Pontos de acessibilidade já cobertos no código (para citar junto)

Independentemente das sessões, o app já foi construído com: rótulo e papel de acessibilidade obrigatórios nos componentes base (RNF03), estados **em texto e ícone** (não só cor), alvo de toque mínimo, contraste de 4,5:1 verificado por teste (`src/theme/contrast.test.ts`, 13 casos), erros anunciados para leitor de tela e botão desabilitado sem esmaecer. O **passe manual com TalkBack** no aparelho continua pendente (ver [02](02-apk-e-dispositivo-fisico.md)).

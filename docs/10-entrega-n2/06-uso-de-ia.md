# 6. Uso de IA: material para a declaração da seção 9.1

A seção 9.1 pede as **finalidades** de uso de IA. Só cada integrante sabe para que usou. Este arquivo traz (a) o que o **histórico do git** mostra, que é evidência objetiva, e (b) um **modelo por integrante** para preencher. **Não declare mais nem menos do que de fato houve:** o git mostra só o que deixou rastro.

## (a) Rastros de IA no repositório (git, 02/12/2026)

Contagem de commits sem merge, por autor, com o trailer `Co-Authored-By` de IA:

| Autor (git) | Commits | Com trailer de Claude (Claude Code) | Com trailer do Copilot Autofix |
|---|---:|---:|---:|
| jvfsccp (João Victor) | 36 | 35 | 0 |
| Guilherme Breder | 21 | 5 | 0 |
| Douglas Cavalcanti | 22 + 3 | 3 + 3 | 4 |
| `copilot-swe-agent[bot]` | 2 | n/a (o autor do commit é o bot) | n/a |

Observações:

- O trailer só existe quando a ferramenta o escreveu. **A ausência dele não prova que não houve uso**, e a presença não diz *para quê*.
- Os commits `fix: include required active field in session fixture and user mapper` (12/11) e outro têm como **autor o agente de código do Copilot** (`copilot-swe-agent[bot]`); vale dizer isso na declaração.
- O `Copilot Autofix` apareceu em 4 commits como coautor (correções sugeridas pelo GitHub em revisão de código).
- Os modelos vistos nos trailers: Claude Sonnet 5.5 (34 commits) e Claude Opus 5.5 (13).
- As skills de método (grilling, domain-modeling, research, to-spec, to-tickets) são citadas na #18 como forma de **conduzir a especificação**; ver o que cada um fez com elas.

## (b) Modelo por integrante

Preencha uma tabela por pessoa. As finalidades abaixo são **opções**: marque só as que valem.

**Finalidades possíveis:** geração de código · revisão de código · geração de testes · depuração/diagnóstico (builds, erros) · pesquisa técnica (documentação de bibliotecas) · redação de documentação · modelagem e especificação (domínio, ADRs, tickets) · geração de dados de seed · tradução/revisão de texto · outra.

### João Victor (mobile)

| Finalidade | Ferramenta / modelo | Onde (arquivos, PRs, issues) | Como validei o resultado |
|---|---|---|---|
| `PREENCHER` | | | |

**O que o histórico e a sessão de 02/12 mostram sobre o mobile** (use como ponto de partida e confirme): a IA (Claude Code) foi usada para o **mapa da Visita** (componente, testes, integração), a **configuração do build e da chave do Google Maps**, o **diagnóstico dos defeitos do APK de release** (Babel no pnpm, crash do R8, marcador do check-in), a **compilação no WSL**, os **prints** e estes **rascunhos de documentação**. Em todos, o resultado foi conferido rodando a suíte (288 testes), o lint, o typecheck e o app no emulador.

### Douglas (backend)

| Finalidade | Ferramenta / modelo | Onde (arquivos, PRs, issues) | Como validei o resultado |
|---|---|---|---|
| `PREENCHER` | | | |

> No git: 6 commits com trailer de Claude e 4 com o Copilot Autofix.

### Guilherme (web)

| Finalidade | Ferramenta / modelo | Onde (arquivos, PRs, issues) | Como validei o resultado |
|---|---|---|---|
| `PREENCHER` | | | |

> No git: 5 commits com trailer de Claude.

## Texto-base para a seção 9.1 (ajuste depois de preencher)

> Utilizamos ferramentas de IA generativa (Claude Code, GitHub Copilot) como apoio, com as seguintes finalidades: `PREENCHER` (por exemplo: geração e revisão de código, geração de testes automatizados, diagnóstico de erros de build, pesquisa em documentação técnica e redação de documentação). Todo código e texto gerados foram **lidos, executados e revisados** por um integrante antes do commit; as mudanças passam por Pull Request com CI (lint, tipos, testes) e revisão de outro integrante. As decisões de arquitetura e de escopo (issues #18 a #30 e ADRs) foram tomadas pelo grupo. `PREENCHER` o que a IA **não** fez.

## Perguntas que a banca pode fazer sobre IA

- "O que a IA errou e como vocês perceberam?" Resposta pronta com evidência: os bugs de release de [05](05-testes-mobile.md) (o R8 e o Babel) só apareceram rodando o APK; o marcador do check-in apareceu ao capturar prints.
- "Quem responde pelo código?" Cada PR tem autor humano e revisão de outro integrante (merge exige 1 aprovação).
- "Vocês entendem o que o código faz?" Cada um deve conseguir explicar a própria frente (ver [07](07-decisoes-tecnicas.md)).

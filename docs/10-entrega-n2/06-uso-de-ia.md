# 6. Uso de IA: material para a declaração da seção 9.1

A seção 9.1 pede as **finalidades** de uso de IA. Só cada integrante sabe para que usou. Este arquivo traz (a) o que o **histórico do git** mostra, que é evidência objetiva, e (b) um **modelo por integrante** para preencher. **Não declare mais nem menos do que de fato houve:** o git mostra só o que deixou rastro.

## (a) Rastros de IA no repositório (git, 02/12/2026)

Contagem de commits sem merge, por autor, com o trailer `Co-Authored-By` de IA:

| Autor (git) | Commits | Com trailer de Claude (Claude Code) | Com trailer do Copilot Autofix |
|---|---:|---:|---:|
| jvfsccp (João Victor) | 36 | 35 | 0 |
| Guilherme Breder | 21 | 5 | 0 |
| Douglas Cavalcanti | 22 + 3 | 3 + 3 | 4 |
| `copilot-swe-agent[bot]` | 2 | n/a (o autor do commit é o bot; coautor registrado: jvfsccp) | n/a |

Observações:

- O trailer só existe quando a ferramenta o escreveu. **A ausência dele não prova que não houve uso**, e a presença não diz *para quê*.
- Os commits `fix: include required active field in session fixture and user mapper` (12/11) e outro têm como **autor o agente de código do Copilot** (`copilot-swe-agent[bot]`); vale dizer isso na declaração.
- O `Copilot Autofix` apareceu em 4 commits como coautor (correções sugeridas pelo GitHub em revisão de código).
- Os modelos vistos nos trailers: Claude Sonnet 5.5 (34 commits) e Claude Opus 5.5 (13).
- As skills de método (grilling, domain-modeling, research, to-spec, to-tickets) são citadas na #18 como forma de **conduzir a especificação**; ver o que cada um fez com elas.

## (b) Modelo por integrante

Preencha uma tabela por pessoa. As finalidades abaixo são **opções**: marque só as que valem.

**Finalidades possíveis:** geração de código · revisão de código · geração de testes · depuração/diagnóstico (builds, erros) · pesquisa técnica (documentação de bibliotecas) · redação de documentação · modelagem e especificação (domínio, ADRs, tickets) · geração de dados de seed · tradução/revisão de texto · outra.

### João Victor (mobile, com partes da API e dos contratos)

Preenchido em 03/12 a partir da declaração do João (usou o Claude Code), dos commits e dos PRs dele. Modelos nos trailers: **Claude Opus 5.5** e **Claude Sonnet 5.5**.

| Finalidade | Ferramenta | Onde (PRs e issues) | Como o resultado foi conferido |
|---|---|---|---|
| Pesquisa técnica | Claude Code | Recursos nativos e APK no Expo, persistência e sync offline, hospedagem gratuita (#22 a #24) | Pesquisas registradas em Markdown no repositório |
| Modelagem e especificação | Claude Code (skills de grilling, domínio, spec e tickets) | Mapa de decisões (#18 a #30), glossário (#49), modelo de dados e ADRs (#50, #51), spec e tickets (#52 a #73) | Decisões registradas nas issues e ADRs |
| Geração de código | Claude Code | App: #74, #78, #81, #93, #97, #100, #102. API e contratos: #75, #76, #77, #94, #100 | Lint, tipos, testes e build no CI dos PRs |
| Geração de testes | Claude Code | Testes automatizados dos mesmos PRs | Execução da suíte localmente e no CI |
| Revisão de código | Claude Code (`/code-review`) | Ajustes antes do merge, por exemplo em #74, #75, #78, #81 e #97 | Correções commitadas e cobertas pela suíte |
| Depuração e build | Claude Code | Teste instável no CI (#98); Babel no pnpm, crash do R8, marcador do check-in e compilação no WSL (#102) | Suíte e APK executado no emulador em 02/12 (verificação conduzida pela própria IA) |
| Configuração de build e serviços | Claude Code | Configuração do APK e do EAS, chave do Google Maps (#100, #102) | APK gerado e mapa carregando no emulador |
| Documentação | Claude Code | Guia do mapa de decisões (#32), roteiro de demonstração (#99), roteiro da chave (#102), material da N2 (#103) | Material da N2 conferido contra o código e o `git log`; todos publicados por PR |
| Correção de falha em teste e tipos | Agente de código do GitHub Copilot | 2 commits em PRs do web (#80 e #92), com jvfsccp como coautor no git | CI dos PRs |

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

> Utilizamos ferramentas de IA generativa (Claude Code e GitHub Copilot) como apoio, com as seguintes finalidades: pesquisa técnica, modelagem e especificação, geração e revisão de código, geração de testes automatizados, diagnóstico de erros e de build, configuração e redação de documentação. As mudanças entram na `main` por Pull Request, com CI que roda lint, tipos, testes e build. As decisões de arquitetura e de escopo foram tomadas por integrantes do grupo e registradas nas issues e ADRs, com a IA apoiando a condução. `PREENCHER` (finalidades de Douglas e Guilherme, como cada um revisa o que a IA gera e o que a IA **não** fez).

## Perguntas que a banca pode fazer sobre IA

- "O que a IA errou e como vocês perceberam?" Resposta pronta com evidência: os bugs de release de [05](05-testes-mobile.md) (o R8 e o Babel) só apareceram rodando o APK; o marcador do check-in apareceu ao capturar prints.
- "Quem responde pelo código?" Cada PR tem um autor humano. **Não afirmem que houve revisão por pares em todo PR:** o `CONTRIBUTING.md` pede 1 aprovação, mas a regra da `main` no GitHub exige 0 e não há aprovação humana registrada nos PRs mesclados (conferido em 03/12).
- "Vocês entendem o que o código faz?" Cada um deve conseguir explicar a própria frente (ver [07](07-decisoes-tecnicas.md)).

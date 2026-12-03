# 6. Uso de IA: material para a declaração da seção 9.1

A seção 9.1 pede as **finalidades** de uso de IA. Só cada integrante sabe para que usou. Este arquivo traz (a) o que o **histórico do git** mostra, que é evidência objetiva, e (b) um **modelo por integrante** para preencher. **Não declare mais nem menos do que de fato houve:** o git mostra só o que deixou rastro.

## (a) Rastros de IA no repositório (git, 03/12/2026)

Contagem de commits sem merge na `main` (`6d8dc10`), por autor, com o trailer `Co-Authored-By` de IA:

| Autor (git) | Commits | Com trailer de Claude (Claude Code) | Com trailer do Copilot Autofix |
|---|---:|---:|---:|
| jvfsccp (João Victor) | 38 | 37 | 0 |
| Guilherme Breder | 21 | 5 | 0 |
| Douglas Cavalcanti | 22 + 3 | 3 + 3 | 4 |
| `copilot-swe-agent[bot]` | 2 | n/a (o autor do commit é o bot; coautor registrado: jvfsccp) | n/a |

Observações:

- No total da `main` em 03/12, **48 commits** trazem o trailer do Claude e **4** o do `Copilot Autofix`.
- O trailer só existe quando a ferramenta o escreveu. **A ausência dele não prova que não houve uso**, e a presença não diz *para quê*.
- Os commits `fix: include required active field in session fixture and user mapper` (12/11) e outro têm como **autor o agente de código do Copilot** (`copilot-swe-agent[bot]`); vale dizer isso na declaração.
- O `Copilot Autofix` apareceu em 4 commits como coautor (correções sugeridas pelo GitHub em revisão de código).
- Os modelos vistos nos trailers: Claude Sonnet 5.5 e Claude Opus 5.5.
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

### Douglas (backend) — levantado pelo histórico do git (`A CONFIRMAR` com o Douglas)

Levantado em 03/12 a partir dos PRs, issues e trailers do git, caso o Douglas precise só confirmar ou ajustar antes da entrega. Modelos nos trailers: **Claude Opus 5.5** (6 commits) e **GitHub Copilot Autofix** (4 commits).

| Finalidade | Ferramenta / modelo | Onde (arquivos, PRs, issues) | Como o resultado foi conferido |
|---|---|---|---|
| Geração de código e migrations | Claude Code (`Claude Opus 5.5`) | Estrutura Fastify + Drizzle + Postgres, auth/JWT/argon2, clientes, rotas (#95), pedidos, metas e auditoria com fotos (#96), seed `base`/`demo` e reset (#84, #85), endpoints administrativos e dashboard do painel (#101) | 33 suítes e 340 testes de integração HTTP (`app.inject()`) contra Postgres real localmente e no CI |
| Geração de testes e invariantes de seed | Claude Code | Suítes de rotas, escopo por perfil e invariantes do seed `demo` (`apps/api/src/**/*.test.ts`) | Execução contra banco real em dev e no GitHub Actions |
| Sugestões automáticas de revisão | GitHub Copilot Autofix | 4 commits com ajustes pontuais de código na API | Revisão pelo autor e reexecução do CI |
| Documentação e diagramas UML | Claude Code (`Claude Opus 5.5`) | `apps/api/README.md` e diagramas Mermaid de casos de uso, classes e sequência (#7, #8, #9 no PR #101) | Conferência contra o modelo de dados (#26) e as rotas da API |

### Guilherme (web e fundação de contratos)

Preenchido em 03/12. Embora apenas 5 dos 21 commits da frente web tragam o trailer automático (`Co-Authored-By: Claude Opus 5.5`, gerados pelo Claude Code), houve apoio de IA em todo o ciclo do painel web, declarado integralmente abaixo.

| Finalidade | Ferramenta / modelo | Onde (arquivos, PRs, issues) | Como validei o resultado |
|---|---|---|---|
| Fatiamento de escopo e prototipação inicial | Claude | Roteiro/mockups da N1 (#33), fluxo navegável inicial (#34) e proposta de corte beta/pós-beta do painel web (#19) | Revisão e aprovação do grupo registradas na issue #19 |
| Geração de código | Claude Code (`Claude Opus 5.5`) e Claude | Setup do monorepo, pacote `@axis/contracts`, painel inicial, clientes e CEP (#47), migração para o contrato em inglês e proxy da API (#80), rotas (#82), dashboard (#86), polling de 30 s e frescor (#87), prospecções (#88), produtos (#89), materiais e comodatos (#90), metas e Score RN02 (#91) e usuários (#92) | Checagem estrita de tipos (`tsc -b`), Biome (`pnpm lint`), suíte Vitest e conferência manual das telas no navegador |
| Geração de testes automatizados | Claude Code e Claude | Schemas compartilhados em `packages/contracts` (15 suítes, 159 testes) e testes do painel em `apps/web` (24 suítes, 160 testes: validadores puros `formulario.test.ts`, cliente HTTP/Problem Details, consulta viva, CEP com fallback e handlers MSW contra o contrato) | Execução local (`pnpm test`) e CI verde nos PRs (#47, #80, #82, #86 a #92) |
| Revisão de diffs, auditoria cruzada e verificação E2E | Google Antigravity e Claude | Revisão de diffs antes de abrir PR, auditoria cruzada entre código, requisitos R1–R14 e documentação da N2, e bateria ponta a ponta no navegador com os 4 perfis contra a API real pós-#101 | Correção de overflow responsivo na barra de filtros de `/usuarios` e conferência de 0 erros HTTP/console com o seed `demo` |
| Redação e atualização de documentação | Claude e Google Antigravity | `apps/web/README.md` e seções da frente web em `docs/10-entrega-n2/` (`04`, `06` e `07`) | Conferência linha a linha contra `apps/web/package.json` e `apps/web/src/` |

## Texto-base para a seção 9.1

> Utilizamos ferramentas de IA generativa (**Claude Code**, **Claude**, **Google Antigravity** e **GitHub Copilot**) como apoio ao longo do projeto, com as seguintes finalidades: pesquisa técnica de bibliotecas e infraestrutura gratuita, modelagem de domínio e especificação (issues, ADRs e fatiamento de escopo), geração de código nas três frentes e no pacote de contratos, geração de testes automatizados, revisão de diffs e auditoria de aderência aos requisitos, diagnóstico de erros de build/integração e redação de documentação técnica e diagramas.
>
> Toda alteração entrou na `main` por Pull Request validado pelo pipeline de integração contínua (Biome, checagem estrita de tipos em TypeScript, 947 testes automatizados com PostgreSQL real e build das aplicações), complementado por verificação manual do APK em emulador Android e do painel web contra a API real com massa de dados `demo`. As ferramentas de IA **não** substituíram as decisões de escopo, a definição das regras de negócio (RN01–RN05) nem a responsabilidade técnica de cada autor sobre a sua frente.

## Perguntas que a banca pode fazer sobre IA

- "O que a IA errou e como vocês perceberam?" Resposta pronta com evidência: os bugs de release de [05](05-testes-mobile.md) (o R8 e o Babel) só apareceram rodando o APK; o marcador do check-in apareceu ao capturar prints.
- "Quem responde pelo código?" Cada PR tem um autor humano. **Não afirmem que houve revisão por pares em todo PR:** o `CONTRIBUTING.md` pede 1 aprovação, mas a regra da `main` no GitHub exige 0 e não há aprovação humana registrada nos PRs mesclados (conferido em 03/12).
- "Vocês entendem o que o código faz?" Cada um deve conseguir explicar a própria frente (ver [07](07-decisoes-tecnicas.md)).

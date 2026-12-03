# 7. Decisões técnicas por frente (para a arguição)

Cada decisão segue o mesmo formato, para ensaiar a defesa: **o que decidimos**, **por quê**, **o que descartamos** e **onde está a evidência**. As decisões vêm das issues #18 a #30, dos ADRs e do código em 02/12/2026.

> **Status por frente:** o **mobile** foi conferido no código e no emulador; o **web** foi conferido no código e validado no navegador contra a API real em 03/12. O **backend** vem dos tickets e do que se vê no repositório (**Douglas precisa confirmar**, marcado `A CONFIRMAR`).

## Transversal (as três frentes)

| Decisão | Por quê | Descartado / custo | Evidência |
|---|---|---|---|
| **Monorepo pnpm** com `apps/api`, `apps/mobile`, `apps/web` e `packages/contracts` | Um único repositório, um CI e o contrato compartilhado | Repositórios separados (contrato duplicado) | `pnpm-workspace.yaml`, #21 |
| **Contrato único em Zod** (`@axis/contracts`) usado pela API, pelo app e pelo web | Mesmo schema valida os dois lados; mudou o contrato, o TypeScript e os testes quebram | Documentar à parte (diverge) | `packages/contracts`, #21 |
| **Código, banco e API em inglês; interface em português** | Nomes consistentes (`customer`, `/v1/customers`); o glossário em português liga termo ↔ nome | Nomes em português no código (convenção da #21, substituída) | ADR 0001, #26 |
| **Local-first com fila de envio** no app | O offline (RF14) é o requisito de maior risco; um só caminho (online e offline iguais) mantém o modo offline testado em todo uso | Mutations persistidas do TanStack Query (estado em um blob, `maxAge` de 24 h, podem perder ação se o app for morto) | ADR 0002, #27 |
| **Servidor vence nos dados mestres**; escritas por `PUT` com UUID v7 do aparelho | Reenviar nunca duplica; recusa do servidor trava só a Visita | `POST` com Idempotency-Key | #27, README do app |
| **Teste proporcional ao risco** e CI único | Backend com Postgres real; web com MSW validado contra o contrato; mobile com Jest + RNTL; GPS/câmera/TalkBack em checklist | Meta de cobertura; e2e | #30 |
| **Fluxo**: mudança na `main` só por Pull Request, Conventional Commits, CI em todo PR (o `CONTRIBUTING.md` pede 1 aprovação; o GitHub não obriga) | Rastreabilidade | Commit direto na `main` | `CONTRIBUTING.md` |

## Mobile (João Victor)

| # | Decisão | Por quê | Descartado / custo | Evidência |
|---|---|---|---|---|
| M1 | **Expo SDK 58**, desenvolvimento no **Expo Go** e **APK** só para Android real | O Expo Go das lojas só aceita o SDK mais recente; o APK é necessário para provar a RN01 (o Expo Go não) | iOS e development build como caminho único | #29, README do app |
| M2 | **Camadas** `screens → components → hooks → repositories → services`, com **teste que impede import fora das regras** | Tela não chama `fetch`; trocar a fonte de dados (rede, arquivo) não muda a tela | Telas chamando a API direto | `src/layers.test.ts` (7 testes), #29 |
| M3 | **Check-in por GPS no aparelho** (RN01): distância pela fórmula de haversine (a mesma da API), raio de 100 m, fora do raio só com justificativa + Flag, `mocked` bloqueia | Reduz fraude de localização e mantém o fluxo se o Vendedor estiver fora do raio por motivo real | Aceitar qualquer posição; bloquear fora do raio sem saída | #25, `src/services/geo.ts` |
| M4 | **Fila de envio própria**, gravada em **arquivos JSON**, em ordem por Visita; recusa 4xx trava só a Visita; 5xx e 401 não são recusa | Simples de manter e de testar; o contrato `SendQueue` não muda se o SQLite entrar | `expo-sqlite` + Drizzle (decidido, não implementado), WatermelonDB, PowerSync (plano B) | README do app, `outbox.test.ts` (9 testes), #22 |
| M5 | **Mapa**: `react-native-maps` + Google Maps; **prévia** com marcador, círculo do raio e **Navegar por link** (sem chave); o check-in **não depende** do mapa | É estável e roda no Expo Go; o link de navegação dispensa API paga | `expo-maps` (alpha, exige a mesma chave), MapLibre/OSM (plano B sem billing) | #24, #29, `visit-map.tsx` |
| M6 | **Chave do Google restrita** à API *Maps SDK for Android*, ao pacote e ao SHA-1; fica no EAS, nunca no repositório | A chave vai embutida no APK; a proteção real é a restrição | Chave irrestrita | `google-maps-chave.md`, `app.config.ts` |
| M7 | **Sessão**: JWT de 8 h **sem refresh** no `expo-secure-store`; um 401 derruba a sessão (mas não um 401 tardio de token antigo) | Keystore/Keychain do aparelho; sem refresh, menos superfície | `AsyncStorage` (texto puro) | #20, `b080968` |
| M8 | **Foto** pela câmera, reduzida a 1280 px JPEG (q 0,7); RN03 cobra a foto | Economiza dados e armazenamento; garante evidência da auditoria | Foto no tamanho original; galeria | #28, #29 |
| M9 | **Acessibilidade por construção**: componentes base **exigem rótulo e papel no TypeScript**, contraste de 4,5:1 testado, estado em texto e ícone | RNF03 vale para todas as telas, não só para as revisadas | Revisão manual tela a tela | `accessibility.ts`, `contrast.test.ts` |
| M10 | **NativeWind** (Tailwind) com tokens de cor numa fonte única | Estilo consistente e verificável por teste | StyleSheet solto | `theme/colors.ts` |
| M11 | **Build**: EAS (`preview`, APK) e, como reserva, **build local no WSL**; R8 desligado; `NODE_PATH` no perfil | A fila gratuita do EAS levou mais de 1 h; o R8 derrubava o app | AAB (só loja) | [05](05-testes-mobile.md) |

### Decidido versus implementado no mobile

| Decidido (#27, #29) | Implementado | Motivo |
|---|---|---|
| `expo-sqlite` + Drizzle | Arquivos JSON (`expo-file-system`) | README do app: "mais simples"; registrado na nota de implementação do ADR 0002 |
| TanStack Query como cache de leitura | **Não usado**; o snapshot em arquivo e os repositórios cumprem o papel | `PREENCHER` (João) |
| `react-hook-form` + Zod | **Zod sim; react-hook-form não** (formulários simples, estado local) | `PREENCHER` (João) |
| Passe manual com TalkBack | **Pendente** | Precisa do celular |
| Rota desenhada no mapa | **Só a prévia** (rota é pós-beta) | Corte de escopo, #29 |

### Perguntas prováveis (mobile)

- *Por que o check-in é calculado no aparelho e não só no servidor?* O app mostra o resultado na hora e funciona offline; o servidor **reaplica** as regras (RN03 no check-out) e rejeita passo fora de sequência. A RN01 usa a mesma fórmula nos dois lados.
- *O que acontece sem rede no meio da Visita?* Tudo fica "Aguardando envio" e a fila retoma do passo que parou; recusa do servidor vira erro que o Vendedor resolve (Tentar de novo ou Descartar).
- *Se o mapa falhar, o Vendedor fica parado?* Não: o check-in usa o GPS, e o mapa é só conferência visual.
- *Por que SQLite foi trocado por arquivos?* Simplicidade; o contrato da fila e as telas não mudam se ele voltar. É um trade-off assumido e documentado.
- *Por que dois bugs só apareceram no APK?* Teste unitário não exercita o R8 nem o Gradle; por isso o teste em dispositivo é parte do processo.

## Backend (Douglas), `A CONFIRMAR`

| # | Decisão | Por quê | Descartado / custo | Evidência |
|---|---|---|---|---|
| B1 | **Node.js + Fastify**, tipos e validação por **Zod** (`fastify-type-provider-zod`) | O mesmo schema do contrato valida a entrada e tipa a resposta | Express sem tipagem | #18, `apps/api/package.json` |
| B2 | **Drizzle ORM + PostgreSQL**, migrations aplicadas na subida | SQL tipado e migrations versionadas; Postgres real em dev e no CI | ORM pesado; SQLite no servidor | #26, #28 |
| B3 | **Modelo de dados**: Equipe não é tabela (`user.coordinatorId`); Visita nasce com a Rota, check-in/out nas colunas dela, **estado derivado**; pedido com **preço congelado**; meta mensal com **Score calculado na leitura** | Menos estado para dessincronizar; o número do Score nunca fica velho | Tabela de Equipe; Score gravado | #26, `docs/05-modelo-dados` |
| B4 | **Login**: JWT de 8 h sem refresh (`jose`), senha com **argon2**, conta ativa conferida **a cada requisição**, limite de tentativas por endereço (`@fastify/rate-limit`, 30/min) | O acesso cai na hora ao desativar o usuário; protege contra força bruta | Sessão longa com refresh | #20, README da API |
| B5 | **Sync**: `GET /v1/sync/snapshot` completo (hoje e amanhã), escritas `PUT` idempotentes por UUID v7, servidor rejeita passo **fora de sequência**, reaplica a RN03 no check-out e **corta `occurredAt` futuro** | Reenvio seguro; o relógio do aparelho não pode mentir | Sync incremental; `POST` | #27, `docs/pesquisas/sync-offline-expo.md` |
| B6 | **RN01 no servidor** com a mesma fórmula (`src/geo`); `mocked` e permissão aproximada bloqueiam | O servidor não confia só no aparelho | Confiar no cliente | #25 |
| B7 | **Documentação da API** com Swagger + Scalar; **seed** `base` e `demo` | Demonstrar e testar sem improviso | Postman solto | README da API |
| B8 | **Hospedagem** planejada em Render Free + Neon Free; **a banca roda no notebook** (Docker Compose) | O Norteador não exige deploy; Render dorme em 15 min | Render Postgres (expira em 30 dias); Supabase (pausa em 7) | #23, #28, `docs/09` |
| B9 | **Testes**: integração HTTP (`app.inject()`) com **Postgres real** | Pega erro de SQL e de migration que mock esconde | Testcontainers; mocks do banco | #30 |

Perguntas prováveis: por que Fastify e não Express; por que `PUT` idempotente com UUID do cliente; como a API impede que o Vendedor mande um check-in com hora falsa; por que o Score é calculado na leitura. `A CONFIRMAR`: respostas do Douglas com o que ele implementou.

## Web (Guilherme)

| # | Decisão | Por quê | Descartado / custo | Evidência |
|---|---|---|---|---|
| W1 | **Vite 8 + React 19 + TypeScript estrito**, **React Router 8** e **Tailwind CSS 4** com tokens em `src/index.css` (`@theme`) | SPA autenticada sem necessidade de SEO; caminhos de página em português (`/clientes`, `/rotas`, `/metas`) e tipos da API em inglês (ADR 0001) | Next.js / SSR (complexidade sem ganho para painel interno) | `apps/web/package.json`, `src/app/router.tsx` |
| W2 | **Validação de contrato na fronteira HTTP (`apiFetch`)** e erros em **Problem Details (RFC 9457)** | `apiFetch` passa toda resposta por `schema.safeParse` de `@axis/contracts` e converte erro de rede, HTTP ou quebra de contrato em `ApiError` traduzido por `mensagemDeErro` | `fetch`/Axios com cast `as T` (esconde divergência entre front e API) | `src/lib/api.ts`, `src/lib/erros.ts` |
| W3 | **TanStack Query** com política seletiva de retentativa (`deveTentarDeNovo`) e `keepPreviousData` | Cache compartilhado e invalidação por domínio (`features/*/queries.ts`); **não repete 4xx** e tenta de novo até 2 vezes em falha de conexão ou 5xx | Redux; `useEffect + fetch` manual em cada tela | `src/lib/query-client.ts`, `query-client.test.ts` |
| W4 | **API simulada (MSW) validada contra `@axis/contracts`** + **proxy `/v1` do Vite** para a API real | Permitiu construir todo o painel em paralelo com o backend; desligando `VITE_USE_MOCKS`, o proxy do Vite fala com `localhost:3000` na mesma origem (sem CORS) sem mudar código de tela | Esperar os endpoints da API ficarem prontos; mocks ad-hoc sem validar contrato | `src/mocks/handlers.test.ts` (15 fluxos), `vite.config.ts`, #19, #57 |
| W5 | **Sessão no `localStorage`** com `RotaProtegida`, bloqueio de Vendedor no login e logout global em `401` | Guarda token JWT de 8 h + expiração; qualquer `401` no `QueryCache`/`MutationCache` encerra a sessão, limpa o cache e devolve ao login preservando a rota de retorno | Cookie `httpOnly` (exigiria sessão stateful/CORS na API; risco de XSS mitigado pelo escape do React e zero HTML bruto) | `src/lib/sessao.ts`, `RotaProtegida.tsx`, #20 |
| W6 | **Menu por perfil (`secoesDoPerfil`)** alinhado à API + **modo somente leitura** explícito | Administrador vê só `Painel`, `Produtos`, `Materiais de PDV` e `Usuários`; Coordenador e Diretor veem as 8 seções, com aviso de somente leitura onde apenas consulta é permitida (a API continua sendo a autoridade real de escopo) | Esconder ação só no front sem validação no servidor; duplicar telas por perfil | `src/components/secoes.ts` (`cb8b30f`), `MetasPage.tsx`, `UsuariosPage.tsx` |
| W7 | **"Tempo quase real" por polling de 30 s** (`opcoesDeConsultaViva`) + **`IndicadorDeFrescor`** em Painel, Rotas e Metas | Consulta só com a aba visível (`refetchIntervalInBackground: false`), busca ao focar a aba, preserva o último dado se a API falhar ("sem atualizar desde HH:mm") e poupa os 100 CU-h/mês do Neon; cadastros não fazem polling para não perder digitação | WebSocket / SSE (custo operacional desnecessário para janela de até ~1 min ponta a ponta) | `src/lib/query-client.ts`, `IndicadorDeFrescor.tsx`, #52, #61, #62, #63 |
| W8 | **Busca de CEP em cascata** (`ViaCEP` → fallback `BrasilAPI` → preenchimento manual) | Timeout de 5 s por provedor (`AbortSignal.timeout`) e validação Zod da resposta externa (RF07, R7); queda de serviço externo nunca bloqueia o cadastro do Cliente | Depender só do ViaCEP sem timeout nem fallback | `src/features/clientes/cep.ts`, `cep.test.ts` (6 testes) |
| W9 | **Formulários híbridos** (`react-hook-form` na Beta; `useState` + validadores Zod puros `formulario.ts` no Pós-Beta) e **filtros na URL** | Login e Cliente usam `react-hook-form` + `zodResolver`; nas 6 telas pós-beta, extrair `validar*` puro facilitou testar conversões (reais→centavos, datas, SKU) sem DOM; `useSearchParams` preserva busca e página ao navegar | Estado de filtro só em memória (perde ao voltar da edição) | `ClienteFormPage.tsx`, `features/*/formulario.ts` |
| W10 | **Suíte rápida em Node (`Vitest + MSW + Zod`)**: 24 suítes e 160 testes | Cobre regras de formulário, formatação, cálculo de progresso/Score, frescor, massa fictícia (`data.test.ts`, 54 testes) e contrato completo dos handlers MSW (`handlers.test.ts`, 15 testes), somado a teste manual no navegador contra a API real | Playwright/Cypress e suítes pesadas de DOM para cada tabela | `apps/web/src/**/*.test.ts`, #30 |

### Decidido versus implementado no web

| Decidido (#18, #19, #30) | Implementado | Motivo |
|---|---|---|
| `react-hook-form` em todos os formulários (#18) | **Híbrido**: `react-hook-form` em Login e Cliente (Beta); `useState` + funções puras `features/*/formulario.ts` com Zod nas 6 telas do Pós-Beta | Nas telas com modais e conversões numéricas (Metas, Produtos, Materiais/Comodatos, Usuários), isolar validadores puros simplificou o código e permitiu testar todas as regras direto em Node |
| `Vitest + Testing Library + MSW` (#30) | **`Vitest + MSW + Zod` em Node** (sem `@testing-library/react`) + verificação no navegador contra a API real | Toda regra de negócio, filtro, máscara e contrato HTTP foi extraída das páginas `.tsx` para módulos `.ts` testáveis sem JSDOM |
| Exibir Fotos da Auditoria de PDV no painel (`docs/09`) | **Pendente**: o detalhe da rota mostra estado, horário, distância/justificativa da Flag fora do raio e desfecho, sem galeria de Fotos | A API já grava as Fotos em `.storage/`, mas a visualização no painel ficou fora do corte até o congelamento |
| Ajuste de Parâmetros do sistema pelo Administrador (`UC19`) | **Só via banco/seed** (`system_settings`: raio de 100 m e pesos 50/30/20) | Não entrou endpoint nem tela de edição na N2; o menu do Administrador cobre Usuários, Produtos e Materiais/Comodatos |

### Perguntas prováveis (web)

- *Por que polling de 30 s e não WebSocket ou SSE?* Porque o Vendedor trabalha local-first (inclusive offline) e envia pela fila: na prática, atualizar em até 30 s no painel entrega visibilidade de ~1 min ponta a ponta sem manter conexões abertas no servidor nem estourar a cota gratuita do banco quando a aba está em segundo plano (`refetchIntervalInBackground: false`).
- *Como o painel garante que o Coordenador A não vê dados da Equipe B?* O painel adapta o menu e exibe avisos de somente leitura para boa experiência, mas **toda filtragem de Equipe acontece no servidor** (`apps/api/src/access/scope.ts`) a partir do JWT. Mesmo chamando a URL manualmente, a API filtra por `coordinatorId` ou responde `403`.
- *Como desenvolveram o painel inteiro antes da API ficar pronta sem quebrar na integração?* Os handlers do MSW (`src/mocks/handlers.ts`) e o `apiFetch` usam os mesmos schemas Zod de `@axis/contracts` que o Fastify usa no backend, com 15 testes de integração verificando cada rota simulada contra o contrato. Quando o PR #101 completou a API real, bastou `VITE_USE_MOCKS=false`.
- *Por que só Login e Clientes usam `react-hook-form` e as demais telas usam `useState`?* Na Beta começamos com `react-hook-form` + `zodResolver`; nas ondas pós-beta optamos por `useState` + funções puras `validar*` em `features/*/formulario.ts`, o que deixou as transformações (reais para centavos, regras condicionais de perfil/comodato) 100 % testáveis em Vitest sem montar DOM.
- *Qual é o trade-off de salvar o token no `localStorage`?* É vulnerável se houver XSS, risco assumido e documentado (#20 e README do web): o painel não injeta HTML bruto (`dangerouslySetInnerHTML`), o React escapa toda saída, o token expira em 8 h sem refresh e qualquer `401` limpa a sessão e o cache do TanStack Query.

## Como usar este arquivo no ensaio da arguição

1. Cada integrante lê **a própria seção** e a transversal, e cria 3 ou 4 respostas curtas no formato *"decidimos X porque Y; descartamos Z por W"*.
2. Para cada linha `A CONFIRMAR`, escreve o motivo real (se diverge do ticket, anotar a mudança e por quê).
3. Ensaiar a pergunta mais incômoda de cada frente. Sugestão: **o SQLite trocado por arquivos** (mobile), **por que não há deploy** (backend) e **por que polling** (web).

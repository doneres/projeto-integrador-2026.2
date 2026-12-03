# 7. Decisões técnicas por frente (para a arguição)

Cada decisão segue o mesmo formato, para ensaiar a defesa: **o que decidimos**, **por quê**, **o que descartamos** e **onde está a evidência**. As decisões vêm das issues #18 a #30, dos ADRs e do código em 02/12/2026.

> **Status por frente:** o **mobile** foi conferido no código e no emulador. **Backend** e **web** vêm dos tickets e do que se vê no repositório; **Douglas e Guilherme precisam confirmar** cada ponto e acrescentar o que sabem de dentro (marcado `A CONFIRMAR`).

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
| `expo-sqlite` + Drizzle | Arquivos JSON (`expo-file-system`) | README do app: "mais simples"; o ADR 0002 ainda diz SQLite, **atualizar o ADR** |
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

## Web (Guilherme), `A CONFIRMAR`

| # | Decisão | Por quê | Descartado / custo | Evidência |
|---|---|---|---|---|
| W1 | **React + TypeScript + Tailwind**, **Zod** (contrato), **TanStack Query** | Estado de servidor com cache e revalidação; tipos do contrato | Redux; fetch manual | #18 |
| W2 | **API simulada (MSW)** até a real ficar pronta, **validada contra o contrato** | Permitiu desenvolver em paralelo com o backend | Esperar a API | #19, #30 |
| W3 | **Painel por perfil**: Coordenador, Diretor e Administrador; **menu no mesmo recorte de acesso da API** | O que a tela mostra não pode divergir do que a API autoriza | Esconder só no cliente | #20, commit `cb8b30f` |
| W4 | **"Tempo quase real" por polling de 30 s** com **indicador de frescor** no dashboard e nas rotas | Simples e suficiente para o dado do painel | SSE/websocket | #61, #62 (commits de 11/11) |
| W5 | **Fatia do painel**: beta = login, clientes, CEP, rotas, dashboard simples; pós-beta = aprovação de Prospecções, materiais de PDV, metas/Score, catálogo e usuários | Cabia até o congelamento | Tudo no beta | #19 |
| W6 | **Testes**: Vitest + Testing Library + MSW, sem e2e | Custo/benefício para o prazo | Playwright/Cypress | #30 |

Pendências conhecidas do painel (de `docs/09`): **mostrar as Fotos** da auditoria (a API as guarda em `.storage/`). Perguntas prováveis: por que polling e não websocket; como o painel garante que um Coordenador vê só a própria Equipe. `A CONFIRMAR`: respostas do Guilherme.

## Como usar este arquivo no ensaio da arguição

1. Cada integrante lê **a própria seção** e a transversal, e cria 3 ou 4 respostas curtas no formato *"decidimos X porque Y; descartamos Z por W"*.
2. Para cada linha `A CONFIRMAR`, escreve o motivo real (se diverge do ticket, anotar a mudança e por quê).
3. Ensaiar a pergunta mais incômoda de cada frente. Sugestão: **o SQLite trocado por arquivos** (mobile), **por que não há deploy** (backend) e **por que polling** (web).

# AXIS: Painel web de gestão

Painel usado por Coordenadores, Diretores e Administradores para gerenciar Clientes, Prospecções, Rotas, Metas, catálogos (Produtos e Materiais de PDV), Comodatos, Usuários e indicadores operacionais.

## Stack

- Vite 8 + React 19 + TypeScript (modo estrito)
- React Router 8 (rotas em português)
- TanStack Query 5 (estado de servidor, cache e polling de 30 s)
- Contrato da API em [`@axis/contracts`](../../packages/contracts/README.md) (schemas Zod validados nas respostas)
- React Hook Form + Zod (formulários de login e clientes) e validadores Zod puros (`features/*/formulario.ts`)
- Tailwind CSS 4 (tokens visuais centralizados em `src/index.css`)
- MSW (API simulada em desenvolvimento, testada contra `@axis/contracts`)
- Vitest (24 suítes, 160 testes automatizados)
- Biome (lint e formatação, configurado na raiz do repositório)

## Como rodar

Pré-requisitos: Node.js 24 LTS e pnpm (veja o README da raiz).

Na raiz do repositório:

```bash
pnpm install
pnpm dev:web
```

Abra o endereço mostrado no terminal (normalmente `http://localhost:5173`).

Em desenvolvimento, `.env.development` liga a API simulada (`VITE_USE_MOCKS=true`), então o painel funciona sem o backend. Para usar a API real local, suba a API (`pnpm db:up` e `pnpm dev:api`, veja [`apps/api`](../api/README.md)) e crie `.env.development.local` a partir de `.env.example` (`VITE_USE_MOCKS=false`, `VITE_API_URL` vazio). Tem que ser esse nome: no Vite, o `.env.development` vale mais que o `.env.local`, e com `.env.local` a API simulada continuaria ligada: o servidor do Vite repassa `/v1/...` para `http://localhost:3000`, sem CORS. As contas da API real vêm do seed: os e-mails e as matrículas são os mesmos da tabela abaixo, e as senhas estão no `.env` da API (veja [Seed e reset](../api/README.md#seed-e-reset)).

A API simulada roda num service worker. O recarregamento forçado (Ctrl+Shift+R) e a opção "Bypass for network" do DevTools pulam o service worker: as chamadas `/v1/...` vão para o Vite e voltam 404. Recarregue com F5. O "banco" simulado fica na memória e volta aos dados de exemplo a cada recarga.

### Usuários de teste (API simulada)

| Perfil | E-mail | Matrícula | Senha |
|---|---|---|---|
| Coordenador (Equipe A) | `gestor@axis.example` | `1001` | `axis-demo-2026` |
| Coordenador (Equipe B) | `coordenador.b@axis.example` | `1002` | `axis-demo-2026` |
| Diretor | `diretor@axis.example` | `3001` | `axis-demo-2026` |
| Administrador | `administrador@axis.example` | `4001` | `axis-demo-2026` |
| Vendedor | `vendedor@axis.example` | `2001` | `axis-demo-2026` |

São dados fictícios que só existem na API simulada (`src/mocks/data.ts`). O vendedor é barrado no painel, que é da gestão (RF02).

## Scripts

Dentro de `apps/web` (ou na raiz, com `pnpm --filter @axis/web <script>`):

| Comando | O que faz |
|---|---|
| `pnpm dev` | Servidor de desenvolvimento |
| `pnpm build` | Checagem de tipos (`tsc`) e build de produção |
| `pnpm typecheck` | Só a checagem de tipos |
| `pnpm test` | Testes automatizados (Vitest) |
| `pnpm preview` | Serve o build de produção localmente |

Lint e formatação rodam na raiz: `pnpm lint` verifica e `pnpm lint:fix` corrige.

## Tempo quase real (polling)

Decisão do spec #52: **"tempo real" = até 30 s depois de o servidor receber o dado** (cerca de um minuto ponta a ponta, somando o envio da fila do app). Sem SSE nem websocket.

- **Consultas vivas** usam `opcoesDeConsultaViva` (`src/lib/query-client.ts`): repetem a cada 30 s **só com a aba visível** e buscam na hora ao voltar o foco. Telas vivas: **Painel** (#61), **Rotas e detalhe com estado das Visitas e Flags de auditoria** (#62) e **Metas e Score da RN02** (#63).
- **Cadastros e formulários não fazem polling** (Clientes, Prospecções, montagem de Rota, Produtos, Materiais/Comodatos e Usuários). A atualização automática não mexe no que está sendo digitado: os formulários guardam o próprio estado.
- Cada tela viva mostra **"Atualizado às HH:mm:ss"**, um sinal de "Atualizando...", o botão **Atualizar** e a nota de que Visitas feitas sem sinal aparecem quando o Vendedor sincronizar.
- Se a busca falhar, o último dado continua na tela com o aviso **"sem atualizar desde HH:mm"** e o polling segue tentando sozinho. Um 401 durante o polling encerra a sessão e leva ao login, como no resto do painel.
- **Custo no Neon:** um painel visível mantém o banco acordado (autosuspend de ~5 min; ≈ 6 CU-h por dia de painel aberto, contra 100 CU-h/mês do plano grátis). Não deixe o painel aberto por dias fora das janelas de teste e de apresentação.

## Sessão e segurança

- O login devolve um token e o instante em que ele expira. O painel guarda os dois no `localStorage` até a expiração ou até o usuário clicar em **Sair** (RF04).
- As rotas internas exigem sessão válida. Se a sessão expira ou a API responde 401, o painel volta ao login e, depois de entrar, retorna à página em que o usuário estava.
- Risco conhecido do `localStorage`: um script malicioso injetado na página (XSS) conseguiria ler o token. O React escapa todo o conteúdo exibido e o painel não usa HTML bruto. A alternativa, um cookie `httpOnly`, depende da API e entra na decisão da issue #20.

## Telas

O rascunho de baixa fidelidade das telas da beta está na página **Painel web — rascunho** do arquivo AXIS no Figma.

## O que funciona no painel

- **Login, sessão e recorte por perfil (RF01, RF02, RF04):** login por e-mail ou matrícula, bloqueio de Vendedor no painel, menu adaptado ao perfil (`secoesDoPerfil`: Administrador vê Painel, Produtos, Materiais de PDV e Usuários; Coordenador e Diretor veem as 8 seções, com modo somente leitura onde aplicável) e encerramento imediato em qualquer `401`.
- **Painel consolidado (RF24, #40, #61):** visitas planejadas × realizadas na data escolhida, faturamento e pedidos emitidos no mês, andamento das rotas e barras de visitas por Vendedor (Coordenador vê a própria Equipe; Diretor vê todas), com polling de 30 s e `IndicadorDeFrescor`.
- **Clientes e CEP (RF05, RF06, RF07):** listagem com busca por nome ou CPF/CNPJ, filtros na URL e paginação; cadastro e edição com validação de CPF/CNPJ (inclusive alfanumérico) e autocompletar de CEP via **ViaCEP** com fallback automático na **BrasilAPI** (5 s por provedor) e preenchimento manual; inativação e reativação com confirmação.
- **Prospecções (RF09, RN04, #41):** fila de Prospecções pendentes da Equipe para o Coordenador aprovar (entrando ativa na carteira e contando na meta do mês) ou rejeitar com motivo obrigatório.
- **Rotas e Flags de auditoria (RF10, RN01, #39, #62):** montagem manual ordenada de Visitas para um Vendedor e data, exclusão de Rota ainda não iniciada e acompanhamento ao vivo (polling de 30 s) do progresso e das Flags de check-in **Fora do Raio** com distância e justificativa. *(Pendente de pós-N2: exibir no detalhe as Fotos da Auditoria salvas pela API em `.storage/`.)*
- **Metas e Score comercial (RF23, RN02, #43, #63):** acompanhamento mensal com polling de 30 s do realizado e do Score ponderado (pesos padrão 50/30/20 com teto de 100 % por indicador e redistribuição quando não há meta em um indicador); definição e edição de metas pelo Diretor.
- **Catálogo de Produtos (RF20, #44):** busca, filtro por categoria/status, cadastro, edição de preço/estoque de referência e inativação/reativação pelo Administrador.
- **Materiais de PDV e Comodatos (RF16, RF17, #42):** abas de catálogo de Materiais (cadastro, edição, inativação e exclusão física quando sem histórico de Comodato, R3) e de Comodatos por Cliente (registro com patrimônio/série e encerramento sem exclusão física).
- **Usuários e senhas (R2, RF03, #45):** listagem paginada com filtros e ordenação, criação de contas nos 4 perfis (com vínculo obrigatório de Vendedor a Coordenador), edição, ativação/desativação e redefinição administrativa de senha.

## Estrutura

```
src/
  app/          rotas da aplicação (router.tsx)
  components/   layout por perfil (AppLayout, secoes) e componentes base (Botao, Campo, CampoSelecao, IndicadorDeFrescor)
  features/     domínios: auth, clientes, dashboard, materiais, metas, produtos, rotas e usuarios
  lib/          cliente HTTP (apiFetch), sessão, datas, formatação, mensagens de erro e TanStack Query
  mocks/        API simulada (MSW): handlers e dados fictícios validados contra o contrato
  pages/        telas do painel
public/
  mockServiceWorker.js   worker do MSW (gerado por `msw init`, não editar)
```

Os testes ficam ao lado do arquivo testado (`*.test.ts`).

## Convenções

- Toda chamada à API passa por `apiFetch` (`src/lib/api.ts`), que valida a resposta com o schema do contrato. Qualquer falha vira `ApiError`: sem conexão, erro HTTP no formato Problem Details (RFC 9457) ou resposta fora do contrato.
- As telas mostram erros com `mensagemDeErro` (`src/lib/erros.ts`) e tratam os estados de carregamento, erro e lista vazia.
- Erros 4xx não são repetidos automaticamente; falhas de conexão e erros 5xx são tentados de novo até duas vezes.
- As queries de cada domínio ficam em `features/<dominio>/queries.ts`.
- Os handlers da API simulada imitam a API real (`/v1/...`, mesmas regras e códigos de erro). Os testes passam cada resposta pelo schema do contrato (`src/mocks/handlers.test.ts`) e os dados em `src/mocks/data.ts` são fictícios e também validados.
- Cores e fontes ficam só em `src/index.css`. A paleta da marca ainda está pendente.
- Nomes: o que vem do contrato fica em inglês, como na API (`customer`, `tradeName`, `status: 'active'`, ADR 0001); a interface traduz para o usuário (ex.: `ROTULO_STATUS`). O código próprio do painel (componentes, funções, caminhos de página como `/clientes`) segue em português.

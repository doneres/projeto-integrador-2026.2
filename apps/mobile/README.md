# AXIS: App do Vendedor

Aplicativo usado pelo Vendedor em campo para executar a rota do dia, fazer check-in e check-out, auditar o ponto de venda e emitir pedidos. Abre no Expo Go, tem a estrutura de camadas, os componentes base acessíveis e o login contra a API real.

## Stack

- Expo SDK 58 (React Native 0.88) e Expo Router, com rotas em português
- NativeWind 4 (Tailwind CSS 3 para React Native)
- Contrato da API em [`@axis/contracts`](../../packages/contracts/README.md) (schemas Zod)
- Jest (`jest-expo`) e React Native Testing Library
- Biome (lint e formatação, configurado na raiz do repositório)

## Como rodar no Expo Go

O app roda no **Expo Go**, sem build nativo. Você precisa de:

- Node.js 24 e pnpm (veja o README da raiz).
- Expo Go instalado no celular (iPhone ou Android) e uma conta Expo gratuita, ou um emulador Android.
- Celular e computador na **mesma rede Wi-Fi**.

Passo a passo, a partir da raiz do repositório:

```bash
pnpm install
cp apps/mobile/.env.example apps/mobile/.env   # ajuste o IP (veja abaixo)
pnpm --filter @axis/mobile start
```

1. O terminal mostra um QR code.
2. **iPhone:** abra a câmera e aponte para o QR code. **Android:** abra o Expo Go e use *Scan QR code*.
3. A tela inicial do AXIS abre no Expo Go.

Se o celular não encontrar o computador (rede da faculdade com isolamento, por exemplo), rode `pnpm --filter @axis/mobile start --tunnel`.

> O Expo Go das lojas só aceita o SDK mais recente. O projeto está no SDK 58; se o Expo Go reclamar de versão, atualize o app pela loja.

## Variável de ambiente

Só a URL da API entra no app. O Expo embute no bundle tudo que começa com `EXPO_PUBLIC_`, então nunca coloque segredo aqui.

| Variável | Para quê |
|---|---|
| `EXPO_PUBLIC_API_URL` | Endereço da API, sem barra no final (ex.: `http://192.168.0.10:3000`) |

No Expo Go, `localhost` aponta para o próprio celular. Use o **IP da sua máquina na rede**. O `.env.example` mostra o formato; o `.env` real não vai para o Git. O app valida a variável ao ler o ambiente (`getEnv` em `src/services/env.ts`) e falha com mensagem clara se ela faltar.

## Login e sessão

- O Vendedor entra com e-mail ou matrícula e senha (`POST /v1/auth/login`, validado com `loginBodySchema` de `@axis/contracts`). Outros perfis veem a mensagem de que o app é do Vendedor e não entram.
- O token (JWT de 8 h, sem refresh) fica no **armazenamento seguro do aparelho** (`expo-secure-store`: Keychain no iOS, Keystore no Android). Rotas autenticadas usam `Stack.Protected` do Expo Router: sem sessão só existe o login.
- A sessão acaba ao **Sair**, em qualquer **401** de chamada autenticada (um 401 tardio de um token antigo não derruba uma sessão nova) e quando as 8 h vencem (com o app aberto ou depois de voltar do segundo plano).
- O login espera até **90 s** pela resposta inteira (a API no Render Free dorme) e, passados 4 s sem resposta, mostra "Acordando o servidor…".
- **Trocar a URL da API:** toque longo no logo AXIS da tela de login. A URL fica guardada no aparelho; "Usar a do app" volta para `EXPO_PUBLIC_API_URL`. Endereço `http://` mostra um aviso (a senha viaja sem criptografia): serve só para a rede local de desenvolvimento. Sem URL guardada nem de ambiente, o login manda o Vendedor para esse toque longo.

## Contas do seed

Com a API semeada por `db:seed --profile=demo` (veja [Seed e reset](../api/README.md#seed-e-reset)), estas são as contas. **O app só aceita Vendedores**; as demais entram no painel web. Entre com o e-mail ou a matrícula. A senha não está aqui nem no repositório: vem de `SEED_PASSWORD_SELLER` (todas as contas de Vendedor têm a mesma), e em `production` fica no gerenciador de senhas do grupo.

| Vendedor | E-mail | Matrícula | Equipe | Rota de hoje e de amanhã |
|---|---|---|---|---|
| Bruno Exemplo (showcase) | `vendedor@axis.example` | `2001` | A | hoje em andamento (2 Concluídas, 1 Em andamento, o resto Pendente) |
| Ana Exemplo | `vendedor.a2@axis.example` | `2002` | A | 100 % Pendentes |
| Caio Exemplo | `vendedor.a3@axis.example` | `2003` | A | 100 % Pendentes |
| Lia Modelo | `vendedor.b1@axis.example` | `2004` | B | 100 % Pendentes |
| Davi Modelo | `vendedor.b2@axis.example` | `2005` | B | 100 % Pendentes |
| Rita Modelo | `vendedor.b3@axis.example` | `2006` | B | 100 % Pendentes |
| Otávio Exemplo | `vendedor.desativado@axis.example` | `2099` | A | conta desativada: não entra |

Nas rotas de teste, a primeira Visita é o Cliente de demonstração da Equipe, no local da apresentação (para um Check-in No Local de verdade é preciso estar no ponto, com o APK num Android real: a RN01 recusa localização simulada). As contas de gestão (Coordenadores, Diretor e Administrador) estão na [tabela da API](../api/README.md#seed-e-reset), e o passo a passo de cada cenário está no [roteiro de demonstração](../../docs/09-roteiro-demonstracao/README.md).

## Rota do dia

- A tela inicial lê o **snapshot** (`GET /v1/sync/snapshot`) por `RouteRepository` + `SnapshotRepository` (`src/repositories`); nenhuma tela chama `fetch`. A rota de hoje é a do snapshot cuja data é hoje em São Paulo; sem rota, estado vazio.
- Cada leitura bem-sucedida **guarda o snapshot no aparelho** (arquivo, por Vendedor): rota de hoje e de amanhã, Clientes, **Comodatos ativos, Produtos** e raio do check-in. **Sem rede** (ou com a API fora do prazo de 90 s) a rota vem do último snapshot guardado, com a hora dele em "Rota atualizada às", e o app segue trabalhando.
- Cada Visita mostra o Cliente, o endereço, o estado (Pendente, Em andamento, Concluída, Não realizada) e, se já houve trabalho nela, o chip **Sincronizada / Aguardando envio / Erro no envio**. Tocar abre a Visita.
- **Rota atualizada às HH:mm:** hora da última leitura do servidor, lida por extenso no TalkBack. A rota é lida ao abrir a tela, ao voltar ao foreground **com rede** e no botão **Atualizar**. **Não há leitura em intervalo.**
- A atualização não troca uma Visita em andamento (`reconcileRoute`), e o que o Vendedor já fez no aparelho vale mais que o snapshot (`visitWithWork`).
- Nos testes, `createFakeAppData(auth, routes, { connectivity, now, sendQueue })` aceita repositório de rota, rede, relógio e fila falsos, e `test/route-fixtures.ts` monta rotas nos quatro estados.

## Executar a Visita (check-in → auditoria → Pedido → check-out)

Tela `/visita/[id]` (`src/screens/visit-screen.tsx`):

1. **Check-in** com o GPS (`expo-location`). O app calcula a distância ao Cliente e compara com o raio do snapshot: **No Local** segue direto; **Fora do Raio** pede justificativa (a Flag aparece para o Coordenador). Posição `mocked` (app de localização falsa, só Android) é recusada (RN01).
2. **Auditoria de PDV:** estado de cada Comodato ativo (Íntegro, Avariado, Ausente, Manutenção). Ausente exige justificativa; Avariado e Manutenção exigem **Foto do item** (câmera, `expo-image-picker`, reduzida a 1280 px JPEG); a Visita auditada exige ao menos uma Foto (RN03). A Foto só é liberada depois de salvar a auditoria.
3. **Pedido de reposição** com o catálogo do snapshot (preço congelado pelo servidor na emissão).
4. **Check-out** com o Desfecho (Venda realizada exige Pedido; Apenas auditoria exige itens auditados; Cliente fechado e Não realizada exigem justificativa).

### Fila de envio (offline simples)

Cada passo é gravado no aparelho (`VisitWorkRepository`, `src/repositories/visit-work.ts`) e enviado pelo `Outbox` (`src/repositories/outbox.ts`) **em ordem por Visita**: check-in → auditoria → Fotos → Pedido → check-out. A API é idempotente por id (gerado no aparelho), então reenviar nunca duplica.

- **Sem rede:** tudo fica gravado e "Aguardando envio"; a fila tenta de novo ao voltar ao foreground, a cada 15 s e no botão **Enviar agora**. É o modo avião da demonstração.
- **Recusa do servidor** (por exemplo, Cliente inativado: `CLIENTE_NAO_ATIVO`): o passo vira **Erro** com o motivo, **trava os passos seguintes dessa Visita** (as outras seguem) e o Vendedor escolhe **Tentar de novo** ou **Descartar** (leva junto o que depende dele). É o cenário "o servidor vence".
- Quando a fila esvazia com sucesso, o Score é relido (`useSellerScore`, #72).
- Não usa SQLite (ADR 0002 previa; trocado por arquivos JSON, mais simples): o contrato `SendQueue` e as telas não mudam se um dia ele entrar.

## Gerar o APK (Android)

O check-in "No Local" só vale em aparelho real (RN01 recusa GPS simulado), então a banca usa o APK. O perfil `preview` de `eas.json` gera APK; o `app.json` já libera `http://` (a API da banca roda no notebook, sem HTTPS) e as permissões de localização e câmera.

```bash
cd apps/mobile
npx eas-cli login                       # conta Expo do grupo
npx eas-cli build -p android --profile preview
```

Instale o APK pelo link que o EAS devolver (ou `adb install app.apk`). No login, **toque longo no logo AXIS** e informe `http://<IP do notebook>:3000`. Sem conta Expo, dá para rodar no Expo Go (`pnpm start`), sabendo que ele não prova a RN01.

## Minhas prospecções

- A tela da rota do dia tem o botão **Minhas prospecções**, que abre a lista das Prospecções que o Vendedor cadastrou, com o estado em texto e ícone (Pendente de aprovação, Aprovada, Rejeitada) e o **motivo** quando Rejeitada. O desfecho aparece na atualização seguinte: a lista é lida ao abrir a tela.
- `ProspectRepository` (`src/repositories/prospect-repository.ts`) lê `GET /v1/sync/snapshot` e fica com as Prospecções; na onda do offline (#27) o app lê do banco local, que o snapshot alimenta, sem mudar a tela. Prospecção não entra em rota nem recebe Pedido (RN04), por isso a lista é própria.
- Nos testes, `createFakeAppData(auth, routes, { prospects })` aceita um repositório de Prospecções falso e `test/prospect-fixtures.ts` monta Prospecções nos estados.

## Score do mês (RF25)

- `ScoreRepository` (`src/repositories/score-repository.ts`) lê `GET /v1/goals`: o servidor calcula o realizado e o Score na leitura (RN02) e o app só mostra. O repositório guarda a última leitura bem-sucedida em cache, **por Vendedor** (o Score de um não aparece para outro no mesmo aparelho).
- `useSellerScore` (`src/hooks/use-seller-score.ts`) é o que a Tela de Metas vai usar (a tela ainda não existe). Os gatilhos só valem com a tela montada; ao montar, o hook sempre relê, então o Score nunca chega velho. Relê o Score em três momentos e **nunca em intervalo**: ao abrir a tela (o cache aparece na hora, enquanto a leitura nova não chega), ao voltar ao foreground **com rede** e **quando a fila de envio esvazia com sucesso**. Com a fila pendente ou em erro não relê. Uma leitura que falha não apaga o valor da tela: avisa e mantém a hora da última que deu certo.
- A fila esvaziando durante uma leitura em andamento descarta a leitura antiga (ela pode ter saído antes de o servidor receber o Pedido) e começa outra.
- **Fila de envio (`src/services/send-queue.ts`):** a outbox ainda não existe, então o app usa uma fila em memória que fica sempre `idle`. Quando a outbox (#27) vier, ela publica o estado por `SendQueue` (`idle`, `pending`, `error`), passando por `pending` enquanto houver operação e só voltando a `idle` quando a última for aceita pelo servidor (`wasDrained`: só `pending → idle` conta). Passar o `sendQueue` real em `createAppData` basta; o hook não muda.
- Nos testes, `createFakeAppData(auth, routes, { scores, sendQueue })` aceita um repositório de Score falso e uma fila controlada por `createSendQueue().setStatus(...)`; `test/score-fixtures.ts` monta o Score.

## Scripts

Dentro de `apps/mobile` (ou na raiz, com `pnpm --filter @axis/mobile <script>`):

| Comando | O que faz |
|---|---|
| `pnpm start` | Servidor do Expo (QR code para o Expo Go) |
| `pnpm android` / `pnpm ios` | Abre no emulador Android / simulador iOS |
| `pnpm typecheck` | Só a checagem de tipos |
| `pnpm test` | Testes automatizados (Jest) |

Lint e formatação rodam na raiz: `pnpm lint` verifica e `pnpm lint:fix` corrige.

## Estrutura

```
app/            rotas do Expo Router (arquivos finos que só exportam uma tela)
src/
  screens/      composição das telas, sem regra de negócio
  components/   componentes base (NativeWind), sem acesso a dados
  hooks/        ligam o React a repositories e services (sessão, login, URL da API, rota do dia)
  repositories/ acesso a dados (API; depois SQLite com outbox)
  services/     regras e integrações (ambiente, cliente HTTP, GPS, câmera)
  theme/        tokens de cor e verificação de contraste
```

A dependência aponta num sentido só: `screens → hooks → repositories/services`. `src/layers.test.ts` falha se uma camada importar de onde não deve.

Textos da interface e caminhos de `app/` ficam em português; o código (nomes, tipos, funções) fica em inglês (ADR 0001). O alias `@/` aponta para `src/`.

## Acessibilidade (RNF03)

- Use `Button`, `TextField`, `ListItem` e `Checkbox` de `src/components`. Telas não usam `Pressable` solto.
- Os quatro exigem `accessibilityLabel` e `accessibilityRole` no TypeScript: esquecer um dos dois não compila.
- Todo alvo de toque tem no mínimo 48 dp (`MIN_TOUCH_TARGET`).
- As cores vêm de `src/theme/colors.ts`, que alimenta o Tailwind (`bg-primary`, `text-textMuted`...). Todo par de texto e fundo tem contraste de pelo menos 4,5:1; `contrast.test.ts` confere. Ao criar uma cor de texto, acrescente o par em `textPairs`.
- Status nunca é só cor: acompanhe de texto (e ícone).
- O Biome não tem regras de acessibilidade para React Native. Antes do beta e das sessões de teste, faça o passe manual com o TalkBack num aparelho Android.

## Testes

Os testes ficam ao lado do arquivo testado (`*.test.ts`, `*.test.tsx`). Apoio só de teste (repositórios falsos, armazenamento em memória) fica em `test/` e é importado por `@test/`; nada disso entra em `src/`. Para rodar um arquivo só: `pnpm test src/components`.

# 5. Testes do mobile: o que foi testado, que bugs apareceram e como foram corrigidos

## Resumo

| Item | Valor (02/12/2026) |
|---|---|
| Ferramentas | Jest (`jest-expo`) + React Native Testing Library; lint e formatação com Biome |
| Suítes / testes | **35 suítes, 288 testes, todos passando** |
| Como rodar | `pnpm --filter @axis/mobile test` (ou `pnpm test` na raiz); `pnpm lint`; `pnpm typecheck` |
| CI | Job único com Postgres; roda lint, tipos, testes e build em todo PR para a `main`; o `CONTRIBUTING.md` pede 1 aprovação, mas a regra da `main` no GitHub **não exige aprovação nem CI verde** (conferido em 03/12) |
| Meta de cobertura | Nenhuma (decisão da #30); PR que mexe em RN, sync ou contrato **exige teste** |
| Testes manuais | GPS, câmera e TalkBack em checklist manual (#30); ver [02](02-apk-e-dispositivo-fisico.md) |

A estratégia vem da [#30](https://github.com/doneres/projeto-integrador-2026.2/issues/30): teste automatizado onde o resultado é determinístico e checklist manual onde depende de hardware.

## O que foi testado

| Camada | Testes | O que cobre |
|---|---:|---|
| `components/` | 51 | componentes base acessíveis (rótulo e papel obrigatórios), linha de Visita e de Prospecção com estado em texto e ícone, indicador de frescor da rota, mapa da Visita |
| `hooks/` | 80 | sessão, login (prazo e mensagens), rota do dia e releitura ao voltar ao app, Prospecções, Score (relê quando a fila esvazia) |
| `repositories/` | 55 | login e sessão no armazenamento seguro, rota, **reconciliação** (não troca Visita em andamento), ações da Visita, Score, Prospecções e a **fila de envio** (`outbox`): passos na ordem do servidor; sem rede fica pendente; falha de rede retoma do passo; recusa do servidor vira erro e trava só o check-out daquela Visita; 5xx e 401 não são recusa; o que o Vendedor altera durante o envio não se perde; rodadas simultâneas viram uma; cada Vendedor tem o seu trabalho |
| `screens/` | 38 | telas de login, rota do dia, Prospecções e **Visita** (check-in No Local e Fora do Raio, `mocked`, auditoria com foto, RN03 no check-out, mapa) |
| `services/` | 38 | cliente HTTP (prazo de 90 s, 401), URL da API, conectividade, validação do ambiente, UUID v7, fila de envio |
| `theme/` | 13 | **contraste de 4,5:1** de todos os pares de cor (RNF03) |
| `layers`, `navigation`, `contracts` | 13 | arquitetura em camadas (screens → hooks → repositories → services) verificada por teste (7); rotas autenticadas (5): sem sessão abre o login, com sessão abre a rota, um **401 volta ao login e apaga o token**, Sair; importação do contrato `@axis/contracts` (1) |

**Regras de negócio cobertas por teste no app:** RN01 (raio, fora do raio com justificativa, `mocked` recusado), RN03 (foto por item Avariado/Manutenção e ao menos uma por Visita, cobrada no check-out) e a **ordem da fila** de envio (check-in → auditoria → fotos → pedido → check-out). Os ids da Visita são UUID v7 gerados no aparelho (2 testes em `ids.test.ts`); a **idempotência** em si é garantida pela API (README do app); os testes da API não foram revisados aqui.

**Não coberto por teste automatizado:** o app rodando contra a API real (feito à mão, no emulador, em 02/12), GPS e câmera reais, TalkBack, e o mapa renderizado (no Jest o `react-native-maps` é um stub; o mapa real só se vê no emulador/aparelho).

## Bugs encontrados e como foram corrigidos

### Achados na revisão dos PRs (antes do merge)

| Quando | PR / commit | Bug | Correção |
|---|---|---|---|
| 30/10 | #55 · `97cdc59` | Classes de borda conflitantes no checkbox; item de lista sem largura mínima; o teste de camadas não pegava import de efeito colateral nem pasta nova em `src/` | Classes ajustadas, largura mínima, teste de camadas reforçado |
| 02/11 | #59 · `e566b1a` | Falha ao ler ou apagar o armazenamento seguro **travava o app na splash e impedia o Sair**; erro e carregamento não eram anunciados no VoiceOver; painel da URL da API ficava atrás do teclado | Falha de armazenamento não trava mais; `announceForAccessibility`; `KeyboardAvoidingView` e rolagem até o painel |
| 02/11 | #59 · `b080968` | **Um 401 tardio de um token antigo derrubava a sessão nova**; o prazo de 90 s não valia para a leitura do corpo da resposta; botão desabilitado esmaecia e perdia o contraste de 4,5:1; mensagem "acordando o servidor" prometia um minuto fixo; sem aviso para URL `http` | O cliente HTTP informa o token recusado e a sessão compara com o atual; prazo vale para a resposta inteira; botão troca de cor em vez de esmaecer; mensagem sem prazo; aviso de `http` |
| 05/11 | #60 · `dbed0bf` | Check-in repetido nas fixtures; código de erro da API sem documentar | Extraído para a fixture; documentado |
| 25/11 | #72 · `9a93350` | **`useSellerScore` mostraria o Score do Vendedor anterior** quando a sessão mudasse com a tela montada (o estado vinha só do primeiro render) | O estado reinicia quando o Vendedor da sessão muda |

### Achados pelo CI e pelos testes

| Quando | Commit | Bug | Correção |
|---|---|---|---|
| 05/11 | `b909c90` | Teste com **expiração de sessão fixa em 2026** (falharia quando a data passasse) | Expiração relativa ao relógio |
| 12/11 | `5041e98` | Fixture de sessão e mapeador de usuário sem o campo obrigatório `active` | Campo incluído |
| 26/11 | `f29a963` | **Teste instável no CI**: a importação a frio (NativeWind, expo-router, lucide) passava dos 5 s padrão com workers em paralelo | `testTimeout` de 20 s |

### Achados ao gerar o APK e capturar os prints (02/12, PR #102)

| Commit | Bug | Como apareceu | Correção |
|---|---|---|---|
| `20b215c` | **O bundle de release falhava no Gradle**: o Gradle chama o Expo CLI direto e o Babel não achava `babel-preset-expo` nem `@babel/plugin-transform-react-jsx` (pnpm isola dependências) | O primeiro build do EAS terminou em `EAS_BUILD_UNKNOWN_GRADLE_ERROR`; reproduzido localmente | `NODE_PATH` no perfil `preview` do `eas.json` e `babel-preset-expo` como dependência direta |
| `cb61456` | **O app fechava ao abrir** no APK de release: o R8 (minificação ligada por padrão no template) removia uma classe do WorkManager (`Failed to create an instance of class androidx.work.impl.WorkDatabase`) | Só no APK de release no emulador; **os 287 testes e o Expo Go passavam** | `enableMinifyInReleaseBuilds: false` no `expo-build-properties` |
| `9743f5b` | O **marcador do check-in** só aparecia depois da releitura da rota, porque `visitWithWork` não copia a posição gravada no aparelho | Ao capturar os prints: o marcador não aparecia logo após o check-in | A tela usa a posição de `work.checkIn.data` e cai na do snapshot; teste novo |

**Lição para a banca:** os dois bugs de release (`20b215c`, `cb61456`) **nenhum teste unitário pegaria**; só o APK rodando em emulador ou celular. É o argumento para o teste em **celular físico** do item 1 da N2.

### Problemas de ambiente (não são bugs do app)

| Problema | O que fizemos |
|---|---|
| Primeiro build enfileirado a partir da **raiz do repositório** (sem o app) | Refeito de dentro de `apps/mobile`; `app.json` e `eas.json` da raiz removidos; `projectId` movido para o app |
| Pacote do app divergia do keystore (`br.edu.pucgoias.axis` × `com.jvfsccp.axis`) | Pacote padronizado em `com.jvfsccp.axis` |
| CMake do Windows falha (`build.ninja still dirty`) ao compilar localmente | Build feito no **WSL** (Ubuntu) |
| Mapa em branco logo após ligar o emulador (`Error requesting API token … UNAVAILABLE`) | É o Play Services ainda subindo; reabrir a Visita resolve |
| Fila gratuita do EAS levou mais de 1 h | Build local como reserva |

## Como reproduzir os testes na banca

```bash
pnpm install
pnpm --filter @axis/mobile test      # 35 suítes, 288 testes
pnpm lint && pnpm typecheck
```

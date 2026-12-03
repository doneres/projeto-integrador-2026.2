# 2. APK e teste em dispositivo físico (item 1 da N2)

O roteiro do pitch da N1 prometeu para a N2 a "validação de APK em dispositivo físico real" (`docs/07-apresentacao-n1/roteiro-pitch.md`). Situação em 02/12/2026:

| Pergunta | Resposta |
|---|---|
| Existe APK? | **Sim.** |
| Existe AAB? | **Não.** O perfil `preview` gera APK; AAB só serve para loja, e a banca não pede. |
| Foi testado em emulador? | **Sim**, Pixel_10a (Android 37, com Google Play). |
| Foi testado em **celular físico**? | **Não.** Nenhum teste em aparelho real foi feito até agora. `PREENCHER` se o grupo já testou por conta própria. |

## O APK

| Item | Valor |
|---|---|
| Pacote | `com.jvfsccp.axis` |
| Tamanho | ~65 MB (arquiteturas `arm64-v8a` e `x86_64`) |
| Compilado de | commit `9743f5b` da branch `feature/mobile-mapa-visita` (PR #102) |
| Assinatura | keystore de **debug** do Expo (serve para a banca; não serve para loja) |
| SHA-1 do certificado | `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` (cadastrado na restrição da chave do Google Maps) |
| Chave do Google Maps | restrita a *Maps SDK for Android* + pacote + SHA-1; **fica no EAS/ambiente, nunca no repositório** |
| Onde está | `PREENCHER`: link de download para a banca (Release do GitHub ou Drive do grupo) |
| Build no EAS | `e7555447…` **concluído** em 02/12, perfil `preview`, assinado com o keystore do EAS. Compilado do commit `cb61456`: **não tem** a correção do marcador do check-in (`9743f5b`) e **não foi testado** |

### Como foi gerado

1. **EAS Build** (`eas build -p android --profile preview`): o primeiro build falhou (ver [05](05-testes-mobile.md#achados-ao-gerar-o-apk-e-capturar-os-prints-0212-pr-102)) e a fila gratuita demorou horas.
2. **Build local no WSL (Ubuntu)**: o CMake do Windows falha em `react-native-screens` e `worklets` (`build.ninja still dirty`). No Linux compilou em ~9 min. Passos: `expo prebuild -p android`, `gradlew assembleRelease`.

## O que foi verificado no APK (emulador)

- Instala, abre, faz login com a API local e mostra a rota do dia.
- O mapa carrega com a chave própria (tiles, círculo de 100 m, marcador do Cliente e do check-in).
- **Navegar até o Cliente** abre o Google Maps com a rota.
- Check-in No Local e Fora do Raio (com justificativa).
- Auditoria, Pedido e check-out aparecem; o envio fica "Sincronizado".

## O que o emulador **não** prova (fazer no celular)

| Verificação | Por que só o celular prova |
|---|---|
| **GPS real** e a RN01 contra `mocked` | No emulador a posição é injetada; o GPS real tem erro e atraso. Com `accuracy > 50` m o app pede uma nova leitura (#25). |
| **Câmera** da auditoria (RN03) | O emulador não tem câmera real. Conferir foto de item Avariado e Manutenção, e o tamanho/qualidade (1280 px, q0,7). |
| **TalkBack** (RNF03) | O README do app pede um passe manual com TalkBack antes da banca. `PREENCHER` se foi feito. |
| **Modo avião** e retorno da rede | A fila de envio precisa ser vista rodando no aparelho. |
| **Desempenho** e rolagem em aparelho modesto | Mapa em `liteMode` foi escolhido por isso; confirmar. |
| **Mapa na primeira abertura** | Logo após ligar o aparelho o mapa pode demorar alguns segundos (Play Services). Reabrir a Visita resolve. |

## Checklist para o teste no celular físico

Registre o aparelho (marca, modelo, versão do Android) e marque cada item.

- [ ] Habilitar "instalar apps desconhecidos" e instalar: `adb install -r axis-release.apk` (ou abrir o arquivo no aparelho).
- [ ] Celular e notebook na mesma rede; API no notebook (`pnpm db:up`, seed `demo`, `pnpm --filter @axis/api dev`).
- [ ] No login, **toque longo no logo AXIS** e informar `http://<IP do notebook>:3000` (aparece o aviso de `http`, esperado).
- [ ] Entrar com uma conta de Vendedor de teste (matrículas `2002` a `2006`; senha no gerenciador do grupo).
- [ ] Rota do dia carrega; **Atualizar** funciona.
- [ ] Abrir uma Visita: o **mapa aparece** (se ficar em branco, ver a seção 9 de [google-maps-chave.md](../09-roteiro-demonstracao/google-maps-chave.md)).
- [ ] **Check-in No Local** no ponto do Cliente (ajustar com `SEED_DEMO_LATITUDE/LONGITUDE`).
- [ ] **Check-in Fora do Raio** longe do Cliente, com justificativa.
- [ ] **Foto** de item Avariado na auditoria.
- [ ] Pedido e check-out; chip fica **Sincronizada**.
- [ ] **Modo avião** durante a Visita, depois religar: o envio acontece.
- [ ] Passe de **TalkBack** na rota, na Visita e no check-in.

| Resultado | Aparelho | Data | Quem testou | Observações |
|---|---|---|---|---|
| `PREENCHER` | | | | |

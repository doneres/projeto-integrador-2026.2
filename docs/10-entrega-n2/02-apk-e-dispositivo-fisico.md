# 2. APK e teste em dispositivo físico (item 1 da N2)

O roteiro do pitch da N1 prometeu para a N2 a "validação de APK em dispositivo físico real" (`docs/07-apresentacao-n1/roteiro-pitch.md`). Situação em 03/12/2026:

| Pergunta | Resposta |
|---|---|
| Existe APK? | **Sim** (`axis-release.apk`). |
| Existe AAB? | **Não.** O perfil `preview` gera APK; AAB só serve para loja, e a banca não pede. |
| Foi testado em emulador? | **Sim**, Pixel_10a (Android 37, com Google Play), em 02/12. |
| Foi testado em **celular físico**? | **Sim**, **Xiaomi 11T (Android 14)**, em **03/12/2026**, contra a API e o Postgres reais via Wi-Fi local. |

## O APK

| Item | Valor |
|---|---|
| Pacote | `com.jvfsccp.axis` |
| Arquivo / tamanho | `axis-release.apk` · `67.728.300` bytes (~64,6 MB, arquiteturas `arm64-v8a` e `x86_64`) |
| SHA-256 do APK | `32A2AAF7351C185567A8664FE8DF949FA080B766B3BBAEB278030545959C6868` |
| Compilado de | commit `9743f5b` da branch `feature/mobile-mapa-visita` (PR #102) |
| Assinatura | keystore de **debug** do Expo (serve para instalar e para a banca; não serve para loja) |
| SHA-1 do certificado | `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` (cadastrado na restrição da chave do Google Maps) |
| Chave do Google Maps | restrita a *Maps SDK for Android* + pacote + SHA-1; **fica no EAS/ambiente, nunca no repositório** |
| Onde está | Com a equipe (distribuído em 03/12 para instalação e submissão da N2) |
| Build no EAS | `e7555447…` **concluído** em 02/12, perfil `preview`, assinado com o keystore do EAS. Compilado do commit `cb61456`: **não tem** a correção do marcador do check-in (`9743f5b`) e **não foi usado** |

### Como foi gerado

1. **EAS Build** (`eas build -p android --profile preview`): o primeiro build falhou (ver [05](05-testes-mobile.md#achados-ao-gerar-o-apk-e-capturar-os-prints-0212-pr-102)) e a fila gratuita demorou horas.
2. **Build local no WSL (Ubuntu)**: o CMake do Windows falha em `react-native-screens` e `worklets` (`build.ninja still dirty`). No Linux compilou em ~9 min. Passos: `expo prebuild -p android`, `gradlew assembleRelease`.

## O que foi verificado no emulador (02/12)

- Instala, abre, faz login com a API local e mostra a rota do dia.
- O mapa carrega com a chave própria (tiles, círculo de 100 m, marcador do Cliente e do check-in).
- **Navegar até o Cliente** abre o Google Maps com a rota.
- Check-in No Local e Fora do Raio (com justificativa).
- Auditoria, Pedido e check-out aparecem; o envio fica "Sincronizado".

## Execução no celular físico — Xiaomi 11T, Android 14 (03/12)

![Visita concluída e sincronizada no Xiaomi 11T](prints/09-celular-fisico-xiaomi-11t.jpg)

Checklist executado no aparelho físico contra a API real (`http://192.168.3.16:3000`, Postgres local com seed `demo`):

- [x] Habilitar "instalar apps desconhecidos" e instalar `axis-release.apk` via rede local.
- [x] Celular e notebook na mesma rede Wi-Fi; API no notebook (`pnpm db:up`, seed `demo`, `pnpm dev:api`).
- [x] No login, **toque longo no logo AXIS** e informar `http://192.168.3.16:3000` (aviso de `http` exibido como esperado).
- [x] Tentativa de login com conta de Coordenador (`1001`) **recusada** pelo app (RF02); login com Vendedora de teste (`2002` — Ana Exemplo) aprovado.
- [x] Rota do dia carregada (`Rota atualizada às 14:37`) e tela **Minhas prospecções** conferida (prospecção rejeitada com motivo e pendente).
- [x] Abertura da Visita 1 (`Cliente de Demonstração Exemplo`): **mapa Google Maps carregou no APK** com tiles reais, marcador do Cliente e círculo azul do raio de 100 m.
- [x] **Check-in Fora do Raio** com GPS real do aparelho (`14:41`, distância real calculada em `9.287 m` até o ponto do Setor Central) e justificativa obrigatória (`"Teste em aparelho físico"`).
- [x] **Foto** real tirada pela câmera nativa na auditoria de PDV, comprimida a 1280 px JPEG (`216.515` bytes / ~211 KB) e gravada pela API em `apps/api/.storage/photos/visits/`.
- [x] **Modo avião** durante Auditoria, Pedido (2× Barra de Cereal 25 g + 1× Achocolatado em Pó 400 g = R$ 14,97 com preço congelado) e Check-out (*Venda realizada* às `14:42`), mantendo os passos *Aguardando envio* sem rede e passando a **Concluída · Sincronizada** (`14:43`) ao religar o Wi-Fi. No painel web, a rota da Ana passou a `1 de 5 concluídas` com a Flag `9287 m às 14:41` e o Score da RN02 subiu de `86,5 %` para `91,9 %`.
- [ ] **Check-in No Local** no ponto físico do Cliente: validado no emulador; no aparelho físico será demonstrado na banca movendo `SEED_DEMO_LATITUDE`/`SEED_DEMO_LONGITUDE` para a sala da apresentação.
- [ ] Passe manual completo com **TalkBack** ligado: não realizado nesta sessão.

| Resultado | Aparelho | Data | Quem testou | Observações |
|---|---|---|---|---|
| **Aprovado** | **Xiaomi 11T · Android 14** | 03/12/2026 | Guilherme Breder | APK `axis-release.apk` instalou e sincronizou ponta a ponta (mapa Google Maps, GPS real a 9.287 m com justificativa, câmera real gerando JPEG de 211 KB, pedido e fila offline em modo avião). |

# Entrega N2: relatório final e material de apoio

- **Relatório Técnico Final (PDF):** [`PI2026-2_AXIS_N2.pdf`](./PI2026-2_AXIS_N2.pdf)
- **Release oficial (PDF + APK instalável):** [AXIS v1.0.0-n2](https://github.com/doneres/projeto-integrador-2026.2/releases/tag/v1.0.0-n2)

Material de base e evidências levantadas para a documentação final (04/12) e a banca (07–11/12).

| # | Item pedido | Arquivo | Situação |
|---|---|---|---|
| 1 | Prints das telas e descrição dos fluxos | [01-telas-e-fluxos.md](01-telas-e-fluxos.md) | **Pronto.** 8 prints do emulador (02/12) + print do APK no Xiaomi 11T (03/12). |
| 2 | APK/AAB e teste em celular físico (item 1 da N2) | [02-apk-e-dispositivo-fisico.md](02-apk-e-dispositivo-fisico.md) | **Pronto.** APK `axis-release.apk` testado no emulador (02/12) e em celular físico **Xiaomi 11T, Android 14** (03/12). |
| 3 | Sessões de usabilidade (09 a 13/11) | [03-sessoes-de-usabilidade.md](03-sessoes-de-usabilidade.md) | **Pronto.** Registra que não houve sessões externas (R11 parcial), lista as garantias da RNF03 e o roteiro proposto. |
| 4 | Cortes de escopo da #18 até o congelamento | [04-cortes-de-escopo.md](04-cortes-de-escopo.md) | **Pronto**, a partir da #18 e dos tickets que ela indexa. |
| 5 | Testes do mobile, bugs e correções | [05-testes-mobile.md](05-testes-mobile.md) | **Pronto** (inventário e bugs vêm do código e do `git log`). |
| 6 | Uso de IA (declaração da seção 9.1) | [06-uso-de-ia.md](06-uso-de-ia.md) | **João e Guilherme preenchidos**; linha do Douglas levantada pelo git (`A CONFIRMAR`) e texto-base da 9.1 fechado. |
| 7 | Decisões técnicas por frente para a arguição | [07-decisoes-tecnicas.md](07-decisoes-tecnicas.md) | **Mobile e web completos e conferidos no código.** Backend levantado dos tickets (`A CONFIRMAR` pelo Douglas). |

## O que depende do grupo (por ordem de prazo)

1. **Douglas confirmar ou ajustar** o próprio uso de IA (arquivo 06) e a seção de backend (arquivo 07).
2. **No dia da banca:** ajustar `SEED_DEMO_LATITUDE`/`SEED_DEMO_LONGITUDE` para a sala da apresentação para demonstrar o Check-in No Local no celular físico.

## Pontos de atenção que apareceram ao levantar este material

- No app mobile, a **Tela de Metas (RF25)** e o **formulário de cadastro de Prospecção (RF08)** não existem na UI (há o hook `useSellerScore` e a tela de consulta `Minhas prospecções`; a API e o seed cobrem as Prospecções para aprovação no painel). No painel web, **Parâmetros do sistema** ficam no banco/seed e a **exibição das Fotos** da auditoria segue pendente. Convém declarar isso com transparência na banca (ver [04](04-cortes-de-escopo.md)).
- A stack decidida nas issues iniciais diverge em pontos pontuais do código final no mobile e no web; tudo está mapeado em [07](07-decisoes-tecnicas.md).
- O Norteador **não exige deploy**; a banca roda no notebook com o APK (decisão registrada em `docs/09-roteiro-demonstracao/README.md`).

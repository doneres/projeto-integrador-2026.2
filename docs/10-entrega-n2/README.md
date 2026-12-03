# Entrega N2: material para a documentação

Rascunhos para a documentação final (04/12) e a banca (07–11/12). Cada arquivo diz **o que veio de evidência do repositório** e **o que só o grupo sabe e precisa preencher**. Nada aqui foi inventado: onde não há registro, o campo está marcado como `PREENCHER`.

| # | Item pedido | Arquivo | Situação |
|---|---|---|---|
| 1 | Prints das telas e descrição dos fluxos | [01-telas-e-fluxos.md](01-telas-e-fluxos.md) | **Pronto.** 8 prints reais do APK de release, capturados em 02/12. |
| 2 | APK/AAB e teste em celular físico (item 1 da N2) | [02-apk-e-dispositivo-fisico.md](02-apk-e-dispositivo-fisico.md) | APK **gerado e testado no emulador**. **Celular físico: não testado.** Há checklist. |
| 3 | Sessões de usabilidade (09 a 13/11) | [03-sessoes-de-usabilidade.md](03-sessoes-de-usabilidade.md) | **Sem registro no repositório nem no GitHub.** Modelo para preencher. |
| 4 | Cortes de escopo da #18 até o congelamento | [04-cortes-de-escopo.md](04-cortes-de-escopo.md) | **Pronto**, a partir da #18 e dos tickets que ela indexa. |
| 5 | Testes do mobile, bugs e correções | [05-testes-mobile.md](05-testes-mobile.md) | **Pronto** (inventário e bugs vêm do código e do `git log`). |
| 6 | Uso de IA (declaração da seção 9.1) | [06-uso-de-ia.md](06-uso-de-ia.md) | **João e Guilherme preenchidos**; linha do Douglas levantada pelo git (`A CONFIRMAR`) e texto-base da 9.1 fechado. |
| 7 | Decisões técnicas por frente para a arguição | [07-decisoes-tecnicas.md](07-decisoes-tecnicas.md) | **Mobile e web completos e conferidos no código.** Backend levantado dos tickets (`A CONFIRMAR` pelo Douglas). |

## O que depende do grupo (por ordem de prazo)

1. **Testar o APK em um celular Android** e registrar o resultado (arquivo 02). É a pendência mais visível do item 1 da N2.
2. **Registrar as sessões de usabilidade** (arquivo 03): quem testou, o que acharam, o que mudou (ou declarar honestamente se não ocorreram).
3. **Douglas confirmar ou ajustar** o próprio uso de IA (arquivo 06) e a seção de backend (arquivo 07).

## Pontos de atenção que apareceram ao levantar este material

- No app mobile, a **Tela de Metas (RF25)** e o **formulário de cadastro de Prospecção (RF08)** não existem na UI (há o hook `useSellerScore` e a tela de consulta `Minhas prospecções`; a API e o seed cobrem as Prospecções para aprovação no painel). No painel web, **Parâmetros do sistema** ficam no banco/seed e a **exibição das Fotos** da auditoria segue pendente. Convém declarar isso com transparência na banca (ver [04](04-cortes-de-escopo.md)).
- A stack decidida nas issues iniciais diverge em pontos pontuais do código final no mobile e no web; tudo está mapeado em [07](07-decisoes-tecnicas.md).
- O Norteador **não exige deploy**; a banca roda no notebook com o APK (decisão registrada em `docs/09-roteiro-demonstracao/README.md`).

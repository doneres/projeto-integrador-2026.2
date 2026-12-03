# Entrega N2: material para a documentação

Rascunhos para a documentação final (04/12) e a banca (07–11/12). Cada arquivo diz **o que veio de evidência do repositório** e **o que só o grupo sabe e precisa preencher**. Nada aqui foi inventado: onde não há registro, o campo está marcado como `PREENCHER`.

| # | Item pedido | Arquivo | Situação |
|---|---|---|---|
| 1 | Prints das telas e descrição dos fluxos | [01-telas-e-fluxos.md](01-telas-e-fluxos.md) | **Pronto.** 8 prints reais do APK de release, capturados em 02/12. |
| 2 | APK/AAB e teste em celular físico (item 1 da N2) | [02-apk-e-dispositivo-fisico.md](02-apk-e-dispositivo-fisico.md) | APK **gerado e testado no emulador**. **Celular físico: não testado.** Há checklist. |
| 3 | Sessões de usabilidade (09 a 13/11) | [03-sessoes-de-usabilidade.md](03-sessoes-de-usabilidade.md) | **Sem registro no repositório nem no GitHub.** Modelo para preencher. |
| 4 | Cortes de escopo da #18 até o congelamento | [04-cortes-de-escopo.md](04-cortes-de-escopo.md) | **Pronto**, a partir da #18 e dos tickets que ela indexa. |
| 5 | Testes do mobile, bugs e correções | [05-testes-mobile.md](05-testes-mobile.md) | **Pronto** (inventário e bugs vêm do código e do `git log`). |
| 6 | Uso de IA (declaração da seção 9.1) | [06-uso-de-ia.md](06-uso-de-ia.md) | Evidências do git + **modelo por integrante** (as finalidades são de cada um). |
| 7 | Decisões técnicas por frente para a arguição | [07-decisoes-tecnicas.md](07-decisoes-tecnicas.md) | Mobile completo. Backend e web **a partir dos tickets**: Douglas e Guilherme precisam confirmar. |

## O que depende do grupo (por ordem de prazo)

1. **Testar o APK em um celular Android** e registrar o resultado (arquivo 02). É a pendência mais visível do item 1 da N2.
2. **Registrar as sessões de usabilidade** (arquivo 03): quem testou, o que acharam, o que mudou.
3. **Cada integrante preencher o próprio uso de IA** (arquivo 06) com as finalidades reais.
4. **Douglas e Guilherme revisarem a parte deles** no arquivo 07.

## Pontos de atenção que apareceram ao levantar este material

- A **Tela de Metas do app não existe** (o hook `useSellerScore` existe, a tela não). Está declarado no README do app; convém dizer isso na banca em vez de deixar a banca descobrir (RF25).
- A stack decidida na #29/#27 **diverge do que foi implementado** em três pontos (SQLite → arquivos JSON; sem TanStack Query; sem react-hook-form). Está explicado em [07](07-decisoes-tecnicas.md#decidido-versus-implementado-no-mobile).
- O Norteador **não exige deploy**; a banca roda no notebook com o APK (decisão registrada em `docs/09-roteiro-demonstracao/README.md`).

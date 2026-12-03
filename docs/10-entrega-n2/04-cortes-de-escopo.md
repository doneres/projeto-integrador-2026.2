# 4. Cortes de escopo: da #18 ao congelamento (27/11)

Fonte: a issue [#18 (mapa AXIS até o spec da N2)](https://github.com/doneres/projeto-integrador-2026.2/issues/18), que indexa cada decisão, e os tickets que ela cita. **Quem decidiu:** João Victor, pelas três frentes (mobile: João, backend: Douglas, web: Guilherme), conforme a própria #18.

## Linha do tempo

| Data | Marco |
|---|---|
| 06/11 | Checkpoint 2 (**beta**) |
| 09–13/11 | Testes com usuários |
| **27/11** | **Congelamento de escopo** |
| 04/12 | Documentação final |
| 07–11/12 | N2 (banca) |

## Como o escopo foi fatiado

O escopo foi cortado para caber até o congelamento e fatiado em **beta** (Checkpoint 2) e **pós-beta** (até 27/11). As decisões:

| Frente | Beta (06/11) | Pós-beta (até 27/11) | Ticket |
|---|---|---|---|
| **Web** | login, layout, clientes, CEP, rotas com ordenação manual, dashboard simples | aprovação de Prospecções, materiais de PDV, metas/score (RN02), catálogo e usuários | #19 |
| **Mobile + backend** | fatia vertical no celular contra a API real: login, rota do dia, check-in com GPS (RN01), check-out; backend só para o mobile | em ondas: **offline (RF14)** primeiro, depois auditoria de PDV, pedido, prospecção + aprovação, metas/score | #48 |

Ficou decidido que o web usaria **API simulada (MSW)** até a API real ficar pronta (#19).

## O que ficou de fora de propósito

| Item cortado | Motivo / o que entrou no lugar | Ticket |
|---|---|---|
| Rota otimizada (algoritmo ou API de roteirização) | Nenhum R1–R14 exige; a N2 fica com **ordenação manual** pelo Coordenador | #48 |
| Chat vendedor↔cliente | O cliente não é usuário do sistema | #48 |
| Compartilhamento externo de fotos | A foto fica só na auditoria de PDV (RF19) | #17 (fechada), #48 |
| Notificações push | O Vendedor vê rotas novas ao abrir o app | #48 |
| ERP, nota fiscal, pagamento/cobrança in-app | Já fora do escopo na Visão | Visão |
| SSO | Fora da N2; contas criadas só pelo Administrador, sem autocadastro | #20 |
| CEP no app mobile | O CEP não dá coordenadas úteis; coordenadas são obrigatórias no Cliente | #24, #29 |
| Rota desenhada no mapa | **Pós-beta**: no beta só a prévia no check-in | #29 |
| Staging | Só `dev` (Docker Compose) e `production` | #28 |
| Diagramas UML e DER como artefato acadêmico | Fora do spec; **foram produzidos depois** (commit `3880812`: casos de uso, classes e sequência) | #18 |

## Simplificações de regra de negócio

| Regra | Simplificação decidida | Ticket |
|---|---|---|
| RN04 | Prospecção sem rota, check-in nem pedido **até ser aprovada** (versão simplificada) | #48, #25 |
| RN01 | Raio padrão de 100 m (parâmetro do Administrador); fora do raio só com justificativa + Flag; `mocked` e permissão aproximada bloqueiam | #25 |
| RN02 | Só mensal; pesos 50/30/20 parametrizáveis; pedido emitido já conta | #25 |
| RN03 | Foto por item Avariado/Manutenção + ao menos uma por Visita; vale offline | #25 |
| Perfis | 4 perfis: Vendedor (mobile); Coordenador, Diretor e Administrador (web) | #20 |
| Exclusão | Exclusão real em Rota e Material de PDV fica para o R3 | #48 |

## O que mudou *depois* das decisões (cortes de fato, não previstos)

Comparando a #18 com o código em 02/12:

| Previsto | O que existe hoje | Observação |
|---|---|---|
| Offline com **expo-sqlite + Drizzle** (#27) | Fila **própria** gravada em **arquivos JSON** | O README do app diz "mais simples"; o contrato `SendQueue` e as telas não mudam se o SQLite entrar (ADR 0002 previa SQLite) |
| Fotos no **Cloudinary** (#28) | A API guarda as Fotos em `.storage/` | `docs/09`: o painel **ainda não mostra as Fotos** |
| Deploy **Render + Neon** (#28) | **Sem deploy**: banca no notebook + APK | O Norteador não exige deploy (`docs/09`) |
| **Tela de Metas** no app (RF25) | **Não existe**; existe o hook `useSellerScore` | Declarado no README do app |
| **Formulário de cadastro de Prospecção** no app (RF08) | O app tem a tela **Minhas prospecções** (leitura de status/motivo via snapshot) e a API aceita `POST /v1/customers`, mas **não há formulário de criação no app** | No roteiro da banca (#99), as Prospecções Pendentes já vêm semeadas no `demo` para aprovação ao vivo no painel |
| **Tela de Parâmetros do sistema** no painel (`UC19`) | Os parâmetros (raio de 100 m e pesos 50/30/20) existem em `system_settings` com `CHECK` no Postgres e seed, **sem tela de edição** | O Administrador gerencia Usuários, Produtos e Materiais/Comodatos no painel |
| TanStack Query e react-hook-form no mobile (#29) | **Não adotados** | Ver [07](07-decisoes-tecnicas.md#decidido-versus-implementado-no-mobile) |
| Testing Library em todo o web (#30) e `react-hook-form` em todas as telas (#18) | Testes em Node (`Vitest + MSW + Zod`) e formulários pós-beta com `useState` + validadores puros | Ver [07](07-decisoes-tecnicas.md#decidido-versus-implementado-no-web) |
| `eas.json` só com `production` (#29) | Perfil `preview` (APK) | Mudou para gerar APK para a banca |

> Se o grupo preferir apresentar isso como "decisão registrada", crie um ADR curto (por exemplo, `0003`) para cada item da tabela acima que o grupo quiser defender.

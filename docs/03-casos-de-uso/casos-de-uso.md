# Casos de Uso — AXIS

Atores e casos de uso do sistema, organizados por ator (issue #7). Os perfis e as permissões vêm da issue #20 (RF02); os números RF e RN são os da [especificação de requisitos](../02-requisitos/funcionais.md); os nomes do domínio são os do [glossário](../../CONTEXT.md) e do [modelo de dados](../05-modelo-dados/README.md).

## Atores

| Ator | Onde usa | Escopo |
|---|---|---|
| **Vendedor** | App mobile | Só as próprias Rotas, os Clientes delas e as Prospecções que ele cadastrou |
| **Coordenador** | Painel web | A sua Equipe: os Vendedores dele e os Clientes dela |
| **Diretor** | Painel web | Todas as Equipes; define as Metas |
| **Administrador** | Painel web | Contas, catálogos (Produtos e Materiais de PDV), Comodatos e Parâmetros do sistema |
| ViaCEP / BrasilAPI | Serviço externo | Preenche o endereço pelo CEP (RF07) |
| Serviço de mapas | Serviço externo | Mostra a rota no mapa (RF15) |

Não há autocadastro: toda conta é criada pelo Administrador.

## Diagrama

O Mermaid não tem diagrama de casos de uso nativo; os diagramas abaixo seguem a notação: atores fora da fronteira do sistema, casos de uso (elipses) dentro dela e `«include»` nas dependências obrigatórias. Para não cruzar linhas, há um diagrama por frente; o UC01 (Entrar no sistema) vale para os quatro perfis.

### App do Vendedor

```mermaid
flowchart LR
  vendedor["🧍 Vendedor"]
  subgraph APP["Sistema AXIS: app do Vendedor"]
    direction TB
    UC01([UC01 Entrar no sistema])
    UC02([UC02 Ver a Rota do dia])
    UC03([UC03 Fazer Check-in])
    UC04([UC04 Auditar PDV com Fotos])
    UC05([UC05 Emitir Pedido])
    UC06([UC06 Fazer Check-out])
    UC07([UC07 Cadastrar Prospecção])
    UC09([UC09 Acompanhar o próprio Score])
    UC08([UC08 Sincronizar a fila de envio])
  end
  vendedor --- UC01 & UC02 & UC03 & UC04 & UC05 & UC06 & UC07 & UC09
  UC06 -. «include» .-> UC04
  UC03 & UC04 & UC05 & UC06 & UC07 -. «include» .-> UC08
```

### Painel web

```mermaid
flowchart LR
  coordenador["🧍 Coordenador"]
  diretor["🧍 Diretor"]
  admin["🧍 Administrador"]
  cep["🖥️ ViaCEP / BrasilAPI"]
  subgraph WEB["Sistema AXIS: painel web"]
    direction TB
    UC01([UC01 Entrar no sistema])
    subgraph GESTAO["Gestão comercial"]
      UC10([UC10 Manter Clientes da Equipe])
      UCCEP([Consultar CEP])
      UC11([UC11 Aprovar ou rejeitar Prospecção])
      UC12([UC12 Montar Rota])
      UC13([UC13 Acompanhar o Painel])
      UC14([UC14 Definir Metas])
    end
    subgraph ADM["Administração"]
      UC15([UC15 Manter Usuários])
      UC16([UC16 Manter Produtos])
      UC17([UC17 Manter Materiais de PDV])
      UC18([UC18 Registrar e encerrar Comodato])
      UC19([UC19 Ajustar Parâmetros do sistema])
    end
  end
  coordenador --- UC01 & UC10 & UC11 & UC12 & UC13
  diretor --- UC01 & UC13 & UC14
  admin --- UC01 & UC15 & UC16 & UC17 & UC18 & UC19
  UC10 -. «include» .-> UCCEP
  UCCEP --- cep
```

## Descrição dos casos de uso

### Vendedor (app mobile)

| UC | Nome | Fluxo principal | Regras | RF |
|---|---|---|---|---|
| UC01 | Entrar no sistema | Informa e-mail ou matrícula e senha; recebe um token de 8 h. O app só aceita Vendedores; o painel só aceita a gestão. | Conta inativa perde o acesso na hora. | RF01, RF02, RF04 |
| UC02 | Ver a Rota do dia | Abre o app e vê as Visitas de hoje na ordem definida pelo Coordenador, com o estado de cada uma e "atualizada às HH:mm". Funciona sem sinal, com o snapshot de hoje e amanhã. | Estado derivado: Pendente, Em andamento, Concluída, Não realizada. | RF11, RF14 |
| UC03 | Fazer Check-in | No Cliente, toca em Check-in; o app lê o GPS. Dentro do raio, a Visita fica No Local; fora dele, o app pede justificativa e a Visita leva a Flag de auditoria. | RN01: o raio vem dos Parâmetros (padrão 100 m); a distância nunca bloqueia; posição simulada é recusada. | RF12 |
| UC04 | Auditar PDV com Fotos | Para cada Comodato ativo do Cliente, marca o estado (Íntegro, Avariado, Ausente, Necessita manutenção) e tira as Fotos. | RN03: ao menos 1 Foto por Visita com Comodato; Foto obrigatória em Avariado e Necessita manutenção; justificativa em Ausente. | RF18, RF19 |
| UC05 | Emitir Pedido | Escolhe Produtos e quantidades; o preço é o do catálogo naquele momento e fica congelado no Pedido. | Só com a Visita em andamento e o Cliente ativo (RN04). | RF20, RF21 |
| UC06 | Fazer Check-out | Informa o Desfecho (Venda realizada, Apenas auditoria, Cliente fechado, Não realizada), a justificativa quando exigida e o resumo. | Check-out exige check-in e a Auditoria completa (RN03), inclusive offline. | RF13 |
| UC07 | Cadastrar Prospecção | Em campo, cadastra um novo Cliente com as coordenadas do aparelho; ele nasce "Aguardando aprovação". | RN04: não recebe Pedido até ser aprovado. **Ainda não implementado** no app nem na API: as Prospecções da demonstração vêm do seed. | RF08 |
| UC08 | Sincronizar a fila de envio | Tudo o que é feito na Visita vai para a fila local e é enviado na ordem quando há rede. Recusa do servidor aparece no app, com opção de reenviar ou descartar. | RN05; ADR 0002 (local-first com outbox). | RF14 |
| UC09 | Acompanhar o próprio Score | Vê o Score do mês, relido quando a fila esvazia. | Score calculado na leitura (RN02). A tela de Metas do app ainda não existe. | RF25 |

### Coordenador (painel web)

| UC | Nome | Fluxo principal | Regras | RF |
|---|---|---|---|---|
| UC10 | Manter Clientes da Equipe | Cadastra, busca, filtra, edita e inativa Clientes de carteira; o endereço é preenchido pelo CEP. | CPF/CNPJ único entre Clientes não rejeitados; só inativa, nunca exclui. | RF05, RF06, RF07 |
| UC11 | Aprovar ou rejeitar Prospecção | Revisa as Prospecções da Equipe e aprova (vira Cliente ativo) ou rejeita com motivo. | A aprovação conta como "novo cliente" no mês da Meta do Vendedor. | RF09 |
| UC12 | Montar Rota | Escolhe o Vendedor e o dia, seleciona Clientes ativos da Equipe e define a ordem manualmente. | Uma Rota por Vendedor e dia; as Visitas nascem Pendentes. | RF10 |
| UC13 | Acompanhar o Painel | Vê visitas planejadas × realizadas do dia, faturamento do mês e visitas por Vendedor, atualizados a cada 30 s. | Coordenador vê a Equipe; Diretor vê todas. "Tempo real" = até 30 s depois de o servidor receber o dado (spec #52). | RF24 |

### Diretor (painel web)

| UC | Nome | Fluxo principal | Regras | RF |
|---|---|---|---|---|
| UC13 | Acompanhar o Painel | Igual ao do Coordenador, com todas as Equipes. | | RF24 |
| UC14 | Definir Metas | Define, por Vendedor e mês, as metas de faturamento, visitas e novos clientes (cada uma opcional) e acompanha o realizado e o Score. | RN02: pesos dos Parâmetros (50/30/20), teto de 100 % por indicador. | RF23 |

### Administrador (painel web)

| UC | Nome | Fluxo principal | Regras | RF |
|---|---|---|---|---|
| UC15 | Manter Usuários | Cadastra contas com perfil e senha inicial, edita, ativa ou desativa e redefine a senha. | Vendedor exige Coordenador ativo; e-mail e matrícula únicos; o Administrador não desativa a si mesmo; Coordenador com Vendedores não muda de perfil. | RF02, RF03 |
| UC16 | Manter Produtos | Cadastra e edita Produtos (SKU único, preço, estoque de referência) e inativa os que saem do catálogo. | Mudar o preço não altera Pedidos já emitidos. | RF20 |
| UC17 | Manter Materiais de PDV | Cadastra, edita e inativa os tipos de material (geladeira, freezer, banner...). | Exclusão real só de Material que nunca teve Comodato. | RF16 |
| UC18 | Registrar e encerrar Comodato | Vincula um Material a um Cliente ativo, com patrimônio e data de instalação; encerra informando a data. | Patrimônio não pode estar em outro Comodato ativo; o encerramento preserva o histórico das Auditorias. | RF17 |
| UC19 | Ajustar Parâmetros do sistema | Altera o raio do check-in e os pesos do Score. | Pesos somam 100. A tela ainda não existe; os valores vêm do seed. | RF12, RF23 |

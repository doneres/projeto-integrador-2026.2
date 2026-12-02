# Diagramas de Sequência — AXIS

Fluxos-chave do sistema (issue #9): o check-in da Visita, o cadastro e a aprovação da Prospecção e, por completar o ciclo do "tempo real", a Visita chegando ao painel. Os casos de uso citados estão em [casos-de-uso.md](./casos-de-uso.md); as rotas, na documentação da API (`/docs` da API rodando).

## 1. Check-in de Visita (UC03, RF12, RN01)

O app é local-first ([ADR 0002](../adr/0002-app-local-first-com-outbox.md)): o check-in é gravado no aparelho na hora e enviado pela fila quando há rede. A API recalcula a distância com o raio dos Parâmetros; o que o app mostra antes do envio é uma prévia.

```mermaid
sequenceDiagram
  autonumber
  actor V as Vendedor
  participant App as App mobile
  participant GPS as GPS do aparelho
  participant DB as Banco local (SQLite)
  participant Fila as Fila de envio (outbox)
  participant API as API AXIS
  participant PG as PostgreSQL

  V->>App: Toca em "Check-in" na Visita
  App->>GPS: Lê a posição atual
  GPS-->>App: latitude, longitude, precisão, mocked
  alt posição simulada (mocked)
    App-->>V: Recusa: localização falsa (RN01)
  else posição real
    App->>App: Distância até o Cliente (prévia)
    opt fora do raio
      App->>V: Pede a justificativa
      V-->>App: Justificativa
    end
    App->>DB: Grava o check-in com occurredAt (relógio do aparelho)
    App-->>V: Visita Em andamento
    App->>Fila: Enfileira o passo "check-in"
  end

  Note over Fila,API: Quando há rede (na hora, ao abrir o app ou ao voltar o sinal)
  Fila->>API: POST /v1/visits/{id}/check-in
  API->>API: Autentica o token e confere que a Visita é do Vendedor
  API->>PG: Lê o raio em system_settings e o Cliente
  API->>API: distância ≤ raio ? on_site : out_of_radius
  alt fora do raio sem justificativa
    API-->>Fila: 422 (justificativa obrigatória)
    Fila-->>App: Passo recusado: reenviar ou descartar
  else já tem check-in com o mesmo occurredAt (reenvio)
    API-->>Fila: 200 com a Visita, sem alterar
  else válido
    API->>PG: UPDATE visit (checkedInAt, distância, checkInStatus)
    API-->>Fila: 200 com a Visita
    Fila->>DB: Marca o passo como enviado
  end
```

## 2. Cadastro e aprovação de Prospecção (UC07, UC11, RF08, RF09, RN04)

A aprovação (passos 9 em diante) está implementada no painel e na API. O cadastro pelo app (passos 1 a 8) é o fluxo **previsto**: ainda não existe a tela no app nem a rota da API para o Vendedor criar o Cliente (`POST /v1/customers` hoje aceita só o Coordenador). Na demonstração, as Prospecções pendentes vêm do seed.

```mermaid
sequenceDiagram
  autonumber
  actor V as Vendedor
  participant App as App mobile
  participant GPS as GPS do aparelho
  participant API as API AXIS
  participant PG as PostgreSQL
  participant Web as Painel web
  actor C as Coordenador

  rect rgb(245, 245, 245)
    Note over V,PG: Previsto (RF08), ainda não implementado
    V->>App: Abre "Nova prospecção" e preenche os dados
    App->>GPS: Lê a posição atual
    GPS-->>App: latitude, longitude
    App->>App: Grava localmente e enfileira
    App->>API: POST da Prospecção (pela fila, quando há rede)
    API->>API: CPF/CNPJ único entre Clientes não rejeitados
    API->>PG: INSERT customer (origin = prospect, status = pending_approval, coordinatorId = Coordenador do Vendedor)
    API-->>App: 201
  end

  C->>Web: Abre "Prospecções"
  Web->>API: GET /v1/customers?origin=prospect
  API->>PG: Clientes da Equipe do Coordenador
  API-->>Web: Página de Prospecções
  alt aprova
    C->>Web: Aprovar
    Web->>API: POST /v1/customers/{id}/approval
    API->>PG: status = active, approvedById, approvedAt
    API-->>Web: 200
    Note over API,PG: approvedAt conta como "novo cliente" na Meta do Vendedor (RN02)
  else rejeita
    C->>Web: Rejeitar, com o motivo
    Web->>API: POST /v1/customers/{id}/rejection
    API->>PG: status = rejected, rejectionReason
    API-->>Web: 200
  end
  Note over V,App: O Vendedor vê o resultado no snapshot (GET /v1/sync/snapshot)
```

## 3. Da Visita ao painel: o "tempo real" (UC08, UC13, RF24, spec #52)

"Tempo real" no AXIS é **até 30 s depois de o servidor receber o dado**: o painel consulta a API a cada 30 s com a aba visível e na volta do foco. Uma Visita feita sem sinal só aparece quando a fila do Vendedor é enviada.

```mermaid
sequenceDiagram
  autonumber
  actor V as Vendedor
  participant Fila as Fila de envio (app)
  participant API as API AXIS
  participant PG as PostgreSQL
  participant Web as Painel web
  actor C as Coordenador

  V->>Fila: Check-in, Auditoria, Fotos, Pedido e Check-out (offline)
  Note over Fila: Os passos ficam pendentes até haver rede
  Fila->>API: Envia os passos na ordem
  API->>PG: Grava Visita, itens de Auditoria, Fotos e Pedido
  loop a cada 30 s, com a aba visível
    Web->>API: GET /v1/dashboard
    API->>PG: Visitas do dia e Pedidos do mês do escopo
    API-->>Web: Planejadas × realizadas, faturamento, visitas por Vendedor
    Web-->>C: Números e "Atualizado às HH:mm:ss"
  end
  alt API fora do ar ou sem rede
    Web-->>C: Mantém o último dado e avisa "sem atualizar desde HH:mm"
  end
```

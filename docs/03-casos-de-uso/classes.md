# Diagrama de Classes — AXIS

Entidades do domínio e seus relacionamentos (issue #8). Os nomes estão em inglês, como no código e na API ([ADR 0001](../adr/0001-codigo-e-api-em-ingles.md)); o [modelo de dados](../05-modelo-dados/README.md) traz cada coluna e o [glossário](../../CONTEXT.md) liga cada nome ao termo do negócio. As classes da issue original foram renomeadas pelo modelo da issue #26: Vendedor → `User` (perfil `seller`), MaterialPDV → `PosMaterial`, InventarioVisita → `AuditItem`, VendaReposicao → `SalesOrder`, Meta e IndicadorMeta → `Goal` (um indicador por coluna).

## Diagrama

Convenções: `+` atributo gravado; `/` atributo derivado, calculado na leitura (sem coluna); todo `id` é UUID v7 e toda classe tem `createdAt` e `updatedAt` (omitidos).

```mermaid
classDiagram
  direction LR

  class User {
    +name: string
    +email: string
    +registration: string
    +passwordHash: string
    +role: Role
    +active: boolean
  }
  class Role {
    <<enumeration>>
    seller
    coordinator
    director
    administrator
  }

  class Customer {
    +legalName: string
    +tradeName: string
    +document: string
    +address: zipCode, street, number, district, city, state
    +latitude: number
    +longitude: number
    +origin: portfolio | prospect
    +status: CustomerStatus
    +approvedAt: Date
    +rejectionReason: string
  }
  class CustomerStatus {
    <<enumeration>>
    pending_approval
    active
    rejected
    inactive
  }

  class Route {
    +date: CalendarDate
  }

  class Visit {
    +position: int
    +checkedInAt: Date
    +checkInDistanceMeters: number
    +checkInStatus: on_site | out_of_radius
    +checkInJustification: string
    +checkedOutAt: Date
    +outcome: Outcome
    +outcomeJustification: string
    +summary: string
    /status: pending | in_progress | completed | not_performed
    /auditFlag: boolean
  }
  class Outcome {
    <<enumeration>>
    sale_made
    audit_only
    customer_closed
    not_performed
  }

  class PosMaterial {
    +name: string
    +category: string
    +active: boolean
  }
  class Loan {
    +serialNumber: string
    +installedAt: CalendarDate
    +endedAt: CalendarDate
  }
  class AuditItem {
    +condition: intact | damaged | missing | needs_maintenance
    +justification: string
    +occurredAt: Date
  }
  class Photo {
    +storageKey: string
    +takenAt: Date
  }

  class Product {
    +sku: string
    +name: string
    +category: string
    +unitPriceCents: int
    +referenceStock: int
    +imageUrl: string
    +active: boolean
  }
  class SalesOrder {
    +occurredAt: Date
    /totalCents: int
  }
  class OrderItem {
    +quantity: int
    +unitPriceCents: int
  }

  class Goal {
    +month: CalendarDate
    +revenueTargetCents: int
    +visitsTarget: int
    +newCustomersTarget: int
    /realized: Realized
    /score: number
  }
  class SystemSettings {
    +checkinRadiusMeters: int
    +scoreWeightRevenue: int
    +scoreWeightVisits: int
    +scoreWeightNewCustomers: int
  }

  User --> Role
  User "0..*" --> "0..1" User : coordinator (só seller)
  User "1" --> "0..*" Customer : coordena (Equipe)
  User "1" --> "0..*" Customer : cadastrou
  User "1" --> "0..*" Route : seller
  User "1" --> "0..*" Goal : seller
  Customer --> CustomerStatus
  Route "1" *-- "1..*" Visit : visitas na ordem
  Customer "1" --> "0..*" Visit : recebe
  Visit --> Outcome
  PosMaterial "1" --> "0..*" Loan : instância de
  Customer "1" --> "0..*" Loan : em comodato
  Visit "1" *-- "0..*" AuditItem : auditoria
  Loan "1" --> "0..*" AuditItem : auditado em
  Visit "1" *-- "0..*" Photo : fotos
  AuditItem "0..1" --> "0..*" Photo : evidência
  Visit "1" --> "0..*" SalesOrder : origina
  SalesOrder "1" *-- "1..*" OrderItem : itens
  Product "1" --> "0..*" OrderItem : vendido como
  SystemSettings ..> Visit : raio do check-in (RN01)
  SystemSettings ..> Goal : pesos do Score (RN02)
```

## Regras que o diagrama não mostra

| Classe | Regra |
|---|---|
| `User` | `coordinator` só existe quando `role = seller` e aponta para um Coordenador; um Coordenador com Vendedores não muda de perfil (o banco garante). Nunca é excluído, só desativado. |
| `Customer` | Carteira nasce `active`; Prospecção nasce `pending_approval` e vai a `active` ou `rejected` (com motivo). Só `active` entra em Rota e recebe Pedido. CPF/CNPJ único entre os não rejeitados. |
| `Route` | Uma por Vendedor e dia; Vendedor e Clientes da mesma Equipe do Coordenador que monta. |
| `Visit` | O estado é derivado de `checkedInAt`, `checkedOutAt` e `outcome`; a Flag de auditoria é `checkInStatus = out_of_radius`. Check-out exige check-in e a Auditoria completa (RN03). |
| `Loan` | Ativo enquanto `endedAt` é nulo; encerrar preserva o histórico. Só o Administrador cria e encerra. |
| `PosMaterial` | Exclusão real só se nunca teve Comodato; com histórico, inativa. |
| `SalesOrder` | O preço do item é copiado do `Product` na emissão; o total é a soma dos itens. |
| `Goal` | Cada indicador é opcional; o realizado e o Score são calculados na leitura, a partir dos Pedidos, das Visitas Concluídas e das Prospecções aprovadas no mês. |
| `SystemSettings` | Linha única; pesos somam 100. |

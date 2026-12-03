# Código, banco e API em inglês; português só na interface

Tabelas, colunas, entidades, schemas Zod, JSON e rotas da API ficam em inglês (`customer`, `/v1/customers`, `sellerId`). Só o texto da interface e os caminhos de página do web ficam em português. O glossário do domínio (`CONTEXT.md`) continua em português, e o mapeamento termo ↔ nome no código está em `docs/05-modelo-dados/README.md`.

Isso substitui a convenção de nomes do #21 ("termos do domínio em português: `cliente`, `rota`, `visita`"); o resto do #21 (monorepo, Zod como contrato, `/v1`, erros, paginação, datas, dinheiro) continua valendo. `packages/contracts` e o web já implementados precisam ser renomeados. A API devolve JSON em inglês, então os rótulos mostrados ao usuário são responsabilidade da interface.

## Nota de implementação (N2)

Na implementação final, a fronteira compartilhada (`@axis/contracts`, banco, rotas `/v1/...` e JSON) segue integralmente em inglês nas três frentes. Nos módulos internos de cada aplicação, `apps/api` e `apps/mobile` usam inglês (com rotas de arquivo em português em `apps/mobile/app/`), enquanto `apps/web` mantém em português os componentes, hooks de tela e caminhos de página (`/clientes`, `/rotas`, `Botao`, `IndicadorDeFrescor`), preservando em inglês todos os tipos e campos vindos do contrato.

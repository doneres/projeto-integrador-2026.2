# Documentação do Projeto — AXIS (Account eXecution & Inventory Sales system)

## Sobre

Este projeto é um sistema de gestão de força de vendas externa voltado para empresas de pequeno/médio porte. Ele resolve a falta de visibilidade que coordenadores e supervisores têm sobre o trabalho do vendedor em campo — permitindo acompanhar rotas otimizadas, confirmar visitas por check-in via geolocalização, controlar o inventário de materiais de ponto de venda (PDV) e monitorar o cumprimento de metas em tempo real.

O sistema é dividido em duas frentes: um **painel web**, usado pela gestão para cadastrar clientes, montar rotas e acompanhar indicadores; e um **aplicativo mobile**, usado pelo vendedor para executar a rota do dia, fazer check-in nas visitas, atualizar o inventário, registrar prospecções e realizar vendas de reposição.

## Contexto Acadêmico

- **Instituição:** PUC Goiás
- **Período:** 2026.2
- **Disciplina(s):** 
  - FERRAMENTAS VISUAIS DE DESENVOLVIMENTO DE SOFTWARE;
  - DESENVOLVIMENTO DE APLICATIVOS P/ DISPOSITIVOS MOVÉIS;
  - PROGRAMAÇÃO ORIENTADA A OBJETOS COM BANCO DE DADOS; 
  - GERÊNCIA DE PROJETOS DE SISTEMAS; 
  - GOVERNANÇA EM TECNOLOGIA DA INFORMAÇÃO
- **Equipe:** 
  - [Douglas Cavalcanti - 20242012000180](https://github.com/doneres)
  - [Guilherme Breder   - 20251012000341](https://github.com/gbreder)
  - [João Victor Castro - 20251012000180](https://github.com/jvfsccp)

## Stack Tecnológica

- **Backend:** Node.js + TypeScript
- **Frontend Web:** React + TypeScript
- **Mobile:** React Native

## Sumário da Documentação

| Documento | Descrição | Status |
|---|---|---|
| [Visão e Escopo](./01-visao-escopo/README.md) | Objetivo, problema resolvido, escopo do MVP | Em andamento |
| [Requisitos](./02-requisitos/README.md) | Requisitos funcionais, não funcionais, regras de negócio e R1–R14 | ✅ Pronto |
| [Casos de Uso](./03-casos-de-uso/casos-de-uso.md) | Atores, diagrama e descrição dos casos de uso por ator (#7) | ✅ Pronto |
| [Diagrama de Classes](./03-casos-de-uso/classes.md) | Entidades do domínio e relacionamentos (#8) | ✅ Pronto |
| [Diagramas de Sequência](./03-casos-de-uso/sequencia.md) | Check-in, Prospecção e a Visita chegando ao painel (#9) | ✅ Pronto |
| [Modelo de Dados](./05-modelo-dados/README.md) | Entidades, atributos, estados e relacionamentos (decisão da issue #26) | ✅ Pronto |
| [Fluxo de Trabalho](./06-fluxo-de-trabalho/README.md) | Como criar branch, commitar e abrir PR | ✅ Pronto |
| [Protótipo Navegável](./08-prototipo/README.md) | Protótipo do app mobile no Figma e fluxo de navegação | ✅ Pronto |
| [Roteiro de Demonstração](./09-roteiro-demonstracao/README.md) | Cenários da banca ligados aos dados do seed, reset + seed, plano B e regra de "tempo real" (spec #52) | ✅ Pronto (ensaiado em Android real Xiaomi 11T) |
| [Relatório Técnico Final — N2 (PDF)](./10-entrega-n2/PI2026-2_AXIS_N2.pdf) | Documento oficial consolidado da entrega N2 (`PI2026-2_AXIS_N2.pdf`) | ✅ Pronto |
| [Material da Entrega N2](./10-entrega-n2/README.md) | Prints, APK em celular físico, cortes de escopo, testes, uso de IA e decisões técnicas por frente | ✅ Pronto |

## Como Contribuir com a Documentação

Toda mudança de doc passa por Pull Request
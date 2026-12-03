# 1. Telas do app e fluxos principais

Prints reais do **APK de release** (`com.jvfsccp.axis`), rodando no emulador Pixel_10a (Android 37), com a API local e o seed `demo`. Conta: Vendedor Bruno Exemplo (matrícula `2001`). Capturados em 02/12/2026. Os arquivos estão em [`prints/`](prints/).

> O horário nos prints (21:37, 09:3x) e o "Rota atualizada às 20:58" são do relógio do emulador; não indicam defeito.

## Fluxo 1: entrar no app

![Login](prints/01-login.png)

O Vendedor entra com **e-mail ou matrícula** e senha (`POST /v1/auth/login`). Só o perfil Vendedor entra; Coordenador, Diretor e Administrador usam o painel web. O token (JWT de 8 h) fica no armazenamento seguro do aparelho e a sessão acaba ao sair, em qualquer 401 ou quando as 8 h vencem. O login espera até 90 s (a API gratuita dorme) e mostra "Acordando o servidor…". O endereço da API é trocado com **toque longo no logo**, plano B para a demonstração no notebook.

## Fluxo 2: rota do dia

![Rota do dia](prints/02-rota-do-dia.png)

Lista as Visitas do dia na ordem definida pelo Coordenador, com o estado de cada uma em **texto e ícone** (Pendente, Em andamento, Concluída, Não realizada). A hora da última leitura aparece em "Rota atualizada às…". A rota vem de um snapshot guardado no aparelho: **sem rede o app continua mostrando a última rota**.

## Fluxo 3: executar a Visita

### 3.1 Conferir o local no mapa

![Visita pendente com mapa](prints/03-visita-pendente-mapa.png)

Antes do check-in, a seção **Localização** mostra o Cliente no mapa (Google Maps), o **círculo do raio de 100 m** do check-in e o botão **Navegar até o Cliente**, que abre a rota no Google Maps. O mapa é só conferência visual: o check-in usa o GPS e funciona mesmo que o mapa não carregue.

### 3.2 Check-in por geolocalização (RN01)

![Check-in No Local](prints/04-checkin-no-local.png)

O check-in compara a posição do GPS com a do Cliente. Dentro do raio, a Visita vai a **Em andamento** ("Check-in às 21:37 — No local") e o marcador azul mostra onde o Vendedor estava. O chip **Sincronizada** indica que o envio à API já aconteceu.

![Check-in fora do raio](prints/08-checkin-fora-do-raio.png)

Fora do raio (aqui, a 10 699 m), o app **não registra direto**: exige uma **justificativa** e o Coordenador passa a ver uma Flag de auditoria. Posição vinda de app de localização falsa (`mocked`) é recusada.

### 3.3 Auditoria de PDV e Pedido (RN03)

![Auditoria de PDV e Pedido](prints/05-auditoria-pdv.png)

Depois do check-in, cada **Comodato** ativo do Cliente é auditado: Íntegro, Avariado, Ausente ou Manutenção. Avariado e Manutenção exigem **foto do item**, Ausente exige justificativa, e a Visita precisa de ao menos uma foto (RN03). Abaixo, o **Pedido de reposição** com o catálogo e o total; o preço é congelado pelo servidor na emissão.

### 3.4 Check-out

![Check-out e envio](prints/06-checkout.png)

O check-out pede o **Desfecho** (Venda realizada, Apenas auditoria, Cliente fechado, Não realizada) e observações. Venda exige Pedido; Apenas auditoria exige itens auditados; Cliente fechado e Não realizada exigem justificativa. O painel **Envio ao servidor** mostra o estado de cada passo.

## Fluxo 4: Prospecções

![Minhas prospecções](prints/07-minhas-prospeccoes.png)

Lista as Prospecções do Vendedor com o estado em texto e ícone (Pendente de aprovação, Aprovada, Rejeitada, com o motivo quando rejeitada). O Coordenador aprova ou recusa no painel web; o resultado aparece na leitura seguinte. Uma Prospecção não entra em rota nem recebe Pedido até ser aprovada (RN04).

## Funcionamento sem rede (fila de envio)

Cada passo da Visita é gravado no aparelho e enviado por uma **fila em ordem** (check-in → auditoria → fotos → pedido → check-out). Sem rede tudo fica "Aguardando envio" e é reenviado ao voltar a conexão. Se o servidor recusar um passo (por exemplo, Cliente inativado), a fila trava só aquela Visita e o Vendedor escolhe **Tentar de novo** ou **Descartar**: o servidor vence nos dados mestres. Este fluxo **não tem print aqui**; para a banca, ensaie o cenário de modo avião do [roteiro de demonstração](../09-roteiro-demonstracao/README.md).

## O que não aparece nos prints (e por quê)

| Item | Situação |
|---|---|
| Tela de Metas / Score | **Não existe no app** (existe só o hook `useSellerScore`). Declarar na banca. |
| Foto da auditoria e modo avião em aparelho real | Verificados em **03/12** no **Xiaomi 11T (Android 14)**: foto capturada pela câmera (~211 KB JPEG em `.storage/photos/visits/`), Pedido e check-out em modo avião com sincronização ao religar o Wi-Fi (print em [02-apk-e-dispositivo-fisico.md](02-apk-e-dispositivo-fisico.md)). |
| Rota desenhada no mapa | Decidida como pós-beta (#29); hoje há só a prévia do Cliente e o botão Navegar. |

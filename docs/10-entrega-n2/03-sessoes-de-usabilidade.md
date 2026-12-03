# 3. Sessões de usabilidade e garantias de acessibilidade

## Situação na N2

**Não houve sessões de usabilidade com participantes externos à equipe.** O Documento Norteador previa no mínimo 5 participantes do perfil do aplicativo (seção 6.3), com janela planejada no cronograma entre 09 e 13/11 (o seed `demo` chegou a reservar as contas de Vendedor `2002` a `2006` com rotas 100 % Pendentes para essa finalidade), mas as sessões não foram realizadas. Por esse motivo, o requisito **R11** consta como **parcial** no relatório técnico final.

## Garantias de usabilidade e acessibilidade implementadas (RNF03)

No lugar de achados empíricos com usuários externos, o projeto assegura usabilidade e acessibilidade por construção e por testes automatizados:

| Garantia | Onde / como é verificada |
|---|---|
| Rótulo e papel de acessibilidade obrigatórios em todo componente interativo do app | Tipagem estrita em `apps/mobile/src/components/` (`accessibility.ts`): esquecer `accessibilityLabel` ou `accessibilityRole` quebra a compilação |
| Contraste mínimo WCAG AA de **4,5:1** em todos os pares de texto e fundo do app | Suíte automatizada `apps/mobile/src/theme/contrast.test.ts` (13 pares verificados) |
| Alvo de toque mínimo de **48 dp** e botão desabilitado sem perda de contraste | `MIN_TOUCH_TARGET` nos componentes base e troca explícita de token em vez de opacidade reduzida (PR #59) |
| Estados nunca comunicados apenas por cor | Componentes de estado da Rota, da Visita, das Prospecções e do chip de sincronização exibem **texto e ícone** |
| Anúncio explícito para leitores de tela (TalkBack / VoiceOver) | `AccessibilityInfo.announceForAccessibility` nos estados de carregamento, vazio e erro (`prospects-screen.tsx`, `login-screen.tsx`, PR #59) |
| Responsividade e ausência de estouro visual no painel web | Conferido em navegador contra a API real em `957×903` e `1440×900` (03/12); o estouro da barra de filtros em `/usuarios` foi corrigido no PR #104 |

O **passe manual com o TalkBack** no Android físico integra o checklist de verificação do APK em [02-apk-e-dispositivo-fisico.md](02-apk-e-dispositivo-fisico.md).

## Roteiro de tarefas proposto para rodada futura com usuários externos

Como proposição de evolução para a primeira rodada externa com **5 vendedores de campo** usando o APK e as contas `2002` a `2006` do seed `demo`:

| # | Tarefa dada ao participante | Critério de observação |
|---|---|---|
| T1 | Entrar no app com matrícula e localizar a rota do dia | Clareza do feedback de login ("Acordando o servidor…") e leitura dos estados das Visitas |
| T2 | Abrir uma Visita, conferir o mapa/raio e realizar o check-in (No Local e Fora do Raio) | Compreensão do círculo de 100 m e do fluxo obrigatório de justificativa fora do raio (RN01) |
| T3 | Auditar os Comodatos do PDV registrando foto de item Avariado | Descoberta da exigência de foto por item e da trava de check-out sem auditoria completa (RN03) |
| T4 | Emitir um Pedido de reposição e concluir o check-out em modo avião, reconectando em seguida | Percepção dos chips *Aguardando envio* → *Sincronizada* sem perda de dados (RN05) |
| T5 | *(Coordenador no painel)* Aprovar/rejeitar uma Prospecção e localizar uma Flag de auditoria na rota | Tempo para identificar o check-in fora do raio e validar a exigência de motivo na recusa (RN04) |

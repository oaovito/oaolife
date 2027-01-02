# Handoff — 31/12/2026

## Concluído
- Séries integrais do plano, exceto 55% nas semanas 4 e 8 (`setPolicy='full-deload'`), com seletor em Plano
  (full / full-deload / periodized). Migração ajusta sessões abertas de hoje em diante.
- Plano alimentar de 21/11/2026 com nutrientes completos (TBCA/TACO); divergência
  plano × meta exibida; meta padrão 2.525 → 2.000 kcal (só quando era o padrão antigo).
- Cardio rígido: seg, ter, qui, sex, dom × 60 min = 300 min/semana (quarta e sábado sem); velocidade mínima só na esteira.
  Semana de exceção 01–06/12/2026: começa na terça (seg 30/11 fora); treino A1 ter … C2 dom (`TRAINING_EXCEPTIONS`),
  cardio ter, qua, sex, sáb × 75 min (`CARDIO_EXCEPTIONS`, `reconcileCardioPlan`); hormonal e rotinas um dia depois
  (`PROGRAM_WEEKDAY_EXCEPTIONS` em `src/domain/exceptionWeek.ts`; Barba seg 07/12).
- Contagem de dias (ordem de 31/12): Dia 1 = 01/01/2027, atividades seguem o dia da semana; ciclo novo na semana 1, volume completo e RIR 1–2 sempre, cargas mantidas, hormonal sem histórico anterior na tela. Dias cumpridos mostra só o total.
  Em Hoje o número do dia fica grande no centro da tela a partir do Dia 1 (`.day-hero`, `RankBadge.tsx`; #31).
- Estudar (ordens de 31/12 e 01/01): de segunda a sábado, 2 h por dia do Dia 1 ao Dia 10, um toque; faixas em `STUDY_PLAN` (`src/domain/study.ts`). Ritmo até 8 h a decidir pelo proprietário; até lá vale a última faixa.
- Semana 1 em 06/12/2026 (ordem de 05/12): novo ciclo de 12 semanas a partir do domingo 06/12 (`TRAINING_ANCHOR_DEC`);
  recuperação 27/12–02/01 e 24–30/01; término 27/02/2027. Contador de dias cumpridos e patentes não mudam (desde 26/11).
- Peito (30/11/2026): Supino haltere inclinado 4 séries abre A1 e A2 no lugar do articulado (peito 22/semana).
- Plano alimentar de 26/11/2026 (sem azeite/legumes; aveia 30 g nas líquidas): 2.355 kcal / 230 g P.
- Rotina de 06/12/2026 (ordem de 05/12; acorda 06:00, dorme 21:00): refeições 06:30, 11:30, 15:00, 19:00; água 06:00,
  08:30, 09:30, 11:00, 13:00, 14:30, 16:30, 18:00. Refeição 4 (última) com o maior arroz: arroz das sólidas trocado
  (200 g almoço / 250 g jantar), totais iguais. Dias até 05/12 mantêm rotina e plano de 26/11 (`SCHEDULE_2611`, `FOUR_MEAL_PLAN_2611`).
- Relatório semanal (Evolução → Relatórios), visão Situação, pesagem de domingo em Hoje.
- Registro hormonal seg/qui pré-preenchido, exceções em Ajustes; Hoje oculta blocos fora do programa.
- Alongamento para hipercifose diário (todos os dias); tutorial de instalação no iPhone removido de Ajustes.
- Regra suprema no topo do CLAUDE.md: planejamento militar, regras rígidas.
- Ícone laranja com três divisas pretas (31/12/2026) em `public/icon.svg` e PNGs; o iPhone só troca o ícone ao readicionar à Tela de Início.
- Migração 9 (`src/domain/migrations.ts`), Dexie v9 com tabela `snapshots`, cópia
  `pre-v9` antes de migrar e `restoreSnapshot` para rollback.
- Redesign Military Command System (`src/command.css`, fontes locais) e novo Hoje.
- Documentação: CLAUDE.md, docs/*.
- Testes (31/12/2026): 230 unitários e Playwright (iPhone + desktop Chromium; WebKit na CI) passando.

## Decisões tomadas
- A "falha das 2 séries" era o fator de volume semanal, não um dado corrompido.
  Padrão escolhido pelo proprietário (26/11/2026): integrais, exceto recuperação; RIR periodizado. Pergunta respondida pelo
  proprietário com as três opções; a escolha pode ser trocada em Plano sem perda de dados.
- Alerta de divergência calórica fica na página de Alimentação (permanente), não em Hoje.
- Hoje mantém o requisito anterior de caber sem rolagem no iPhone 16; em telas menores rola.

## Pendente / próxima ação obrigatória
1. Validar em iPhone físico (Safari e PWA instalada): arraste lateral, áreas seguras, fontes.
2. Acompanhar a CI (WebKit) e o deploy Vercel após cada merge.

## Arquivos principais alterados
`src/domain/{training,migrations,cardio,daily,model,nutrition}.ts`,
`src/domain/nutritionReferences.json`, `src/storage/{db,backup}.ts`,
`src/ui/{Home,FourMeals,Water,DailyBlocks,Plan,MobilityTimer,shared,CompletionFeedback}.tsx`,
`src/App.tsx`, `src/command.css`, `src/main.tsx`, `e2e/*`, `src/test/v9-regression.test.ts`.

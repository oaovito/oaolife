# CLAUDE.md — diretrizes permanentes do oaolife

> **REGRA SUPREMA (proprietário, 26/11/2026):** o oaolife é um planejamento
> militar envolto em disciplina e regras rígidas. Prescrições têm dia, duração e
> quantidade fixos; cada dia se cumpre no próprio dia, sem compensação nem
> "como eu quiser". Toda decisão de produto, texto ou UX segue esta regra.

Claude Code tem a direção técnica, funcional e visual integral deste projeto
(CTO, engenharia, design, QA, segurança, publicação). Execute e valide; não
entregue apenas planos. Escreva para o proprietário em português, de forma
educada e concisa, sem listas longas de sugestões.

## Produto

Sistema pessoal de comando da rotina diária: musculação, alimentação,
hidratação, cardio, postura (hipercifose), registro hormonal e evolução
corporal. Deve transmitir disciplina, precisão e controle. Não é um app
genérico de academia, contador de calorias ou planilha.
Especificação: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md).

## Fontes canônicas (uma por assunto)

| Assunto | Fonte |
|---|---|
| Produto, objetivos, metas vigentes | docs/PRODUCT_SPEC.md |
| Identidade visual e componentes | docs/DESIGN_SYSTEM.md · `src/command.css` |
| Auditoria técnica e problemas | docs/TECHNICAL_AUDIT.md |
| Estado de cada módulo | docs/PROJECT_STATUS.md |
| Retomada da sessão atual | docs/HANDOFF_CURRENT.md |
| Plano de treino (exercícios, séries) | `src/domain/plan.ts` + TRAINING_PLAN.md |
| Plano alimentar e referências | `src/domain/nutrition.ts`, `nutritionReferences.json` + NUTRITION.md |
| Modelo de dados e migrações | `src/domain/model.ts`, `src/domain/migrations.ts` + DATA_MODEL.md |
| Publicação | DEPLOYMENT.md |
| Testes | TESTING.md |

`context.md` é histórico (não reabrir decisões dele sem checar as fontes acima).

## Arquitetura

React 19 + TypeScript + Vite 7 + Tailwind 4 (legado) + Dexie/IndexedDB + Zod.
Domínio puro em `src/domain/*` (sem React). UI em `src/ui/*`. Persistência em
`src/storage/db.ts` (transações com auditoria e outbox local). PWA via
vite-plugin-pwa. Sem backend: dados ficam no dispositivo; backup AES-GCM.
CSS: `styles.css` (legado) → `design-system.css` (tokens) → `command.css`
(camada visual canônica, carregada por último).

## Decisões vigentes (não regredir)

- **Plano alimentar de 26/11/2026**: 4 refeições (2 líquidas, 2 sólidas),
  quantidades fixas em `FOUR_MEAL_PLAN` (`nutrition.ts`). Líquidas: iogurte grego
  200 g, leite desnatado 300 ml, leite em pó 40 g, **aveia 30 g**. Sólidas só
  carne + arroz (**sem azeite e sem legumes**). Sem whey, feijão, banana, morango.
  **Desde 06/12/2026** a Refeição 4 (última antes de dormir) tem o maior arroz: frango 200 g + arroz 200 g;
  patinho 180 g + arroz 250 g (`FOUR_MEAL_PLAN`; dias até 05/12 em `FOUR_MEAL_PLAN_2611`).
  Totais TACO/TBCA: **2.355 kcal / 230 g proteína**. Meta solicitada ~2.000 kcal.
  Plano de 21/11 (2.637 kcal) permanece nos dias em que valeu (`FOUR_MEAL_PLAN_2111`).
  A divergência é exibida; **nunca** alterar quantidades para "fechar" a meta.
- **Séries (até 31/12/2026; depois, volume e RIR fixos, ver Contagem de dias)**: cada exercício exibe exatamente as séries do `ORIGINAL_PLAN`
  nas semanas comuns e 55% nas semanas 4 e 8 de recuperação
  (`settings.setPolicy='full-deload'`, padrão escolhido pelo proprietário em
  26/11/2026). Periodização define o RIR. Alternativas (`full`, `periodized`)
  só por escolha explícita em Plano.
  A causa do antigo "2 séries" era o fator de volume da semana 1 (75%).
- **Tríceps (26/11/2026)**: A1 e A2 com polia 3 + francês polia 3 + seated dips 3 (18/semana).
  **Toda mudança no treino vale "no coração"**: altera `ORIGINAL_PLAN` e `TRAINING_PLAN_VERSION`
  (`plan.ts`); `reconcileOpenSessions` aplica às sessões abertas de hoje em diante sem remover
  séries com dados; volume, recuperação, relatórios, docs e testes seguem no mesmo PR.
- **Peito (30/11/2026)**: A1 e A2 abrem com Supino haltere inclinado 4 séries (no lugar do supino articulado máquina) = **22 séries/semana**.
- **Abdominal máquina (26/11/2026)**: 3 séries no fim de B1, C1, B2 e C2 = **12 séries/semana** (grupo `Abdômen`).
- **Carga sugerida (26/11/2026)**: baseada nas cargas das últimas 5 semanas; sugere aumentar
  quando a carga vem subindo nas últimas sessões (`loadSuggestion`, TRAINING_PLAN.md).
- **Contagem de dias (31/12/2026)**: **Dia 1 = 01/01/2027**, contínua (`programDay`, `src/domain/programDay.ts`). Em Hoje é o
  **maior destaque: número grande no centro da tela** (`.day-hero`), com patente e dias cumpridos aos lados; também no seletor de data e no Plano. É só numeração: treino, cardio, rotinas e registro hormonal seguem o dia da
  semana como antes (Dia 1 = sexta, Dia 2 = sábado…). **Dia 1 é um projeto novo**: ciclo de 12 semanas na semana 1
  (`TRAINING_MARKER_DAY_ONE`; término 25/03/2027), **volume completo e RIR 1–2 em todas as sessões, sem
  recuperação nem periodização** (`trainingWeek`, `isFixedVolume` em `plan.ts`), cargas mantidas como referência e
  registro hormonal sem o histórico anterior na tela (`visibleHormonalLogs`; nada é apagado). Não confundir com o contador de dias cumpridos.
  **Dia 1 sem musculação e sem cardio** (academia fechada; os dois são feitos lá): `TRAINING_EXCEPTIONS` e `CARDIO_EXCEPTIONS` em 01/01/2027; só essa data, sem compensação (cardio da semana: 240 min); demais blocos normais.
- **Cardio (rígido)**: segunda, terça, quinta, sexta e domingo, **60 min** cada
  (5 × 60 = **300 min/semana**); quarta e sábado sem cardio. Cada sessão só
  conclui com a meta do próprio dia; minutos extras não compensam outro dia.
  Velocidade mínima 5,0 km/h só na esteira (`src/domain/cardio.ts`).
  **Exceções pontuais** só por ordem do proprietário, em `CARDIO_EXCEPTIONS` (minutos fixos por data;
  `reconcileCardioPlan` ajusta dias já criados).
- **Ciclo até 31/12/2026 (05/12/2026)**: semana 1 começa em **06/12/2026** (`TRAINING_ANCHOR_DEC`, `training.ts`); semanas de 7 dias
  a partir desse domingo; recuperação nas semanas 4 (27/12–02/01) e 8 (24–30/01); término 27/02/2027. O contador de dias
  cumpridos não reinicia.
- **Semana de exceção 01–06/12/2026 (30/11/2026)**: a semana começa na terça e termina no domingo; segunda 30/11
  fica fora (sem musculação e sem cardio). Treino A1 ter … C2 dom (`TRAINING_EXCEPTIONS`, `training.ts`); cardio
  ter, qua, sex, sáb × 75 min = 300 (`CARDIO_EXCEPTIONS`). Registro hormonal e rotinas andam um dia (escolha de 01/12):
  hormonal ter/sex, Roupa ter/qui/sáb, Aspirador qua/sex, Barba seg 07/12 (`PROGRAM_WEEKDAY_EXCEPTIONS`,
  `src/domain/exceptionWeek.ts`). 07/12 volta o calendário fixo.
  **Sem cronômetro (26/11/2026)**: registro por check da meta do dia (`toggleCardioTarget`; na esteira o
  check confirma 5,0 km/h) ou por minutos informados (`recordCardioMinutes`, substitui o total do dia).
  Cronômetros antigos em andamento são encerrados preservando o tempo (`stopCardioTimer`).
- **Despertar 06:00 (desde 27/11/2026)**: item diário do bloco `despertar` (`routines.ts`); em Hoje tem bloco
  próprio acima da grade enquanto pendente (um toque confirma). Conta no dia cumprido.
- **Progresso do dia (01/01/2027)**: só uma barra, **sem texto**, no topo da tela de Hoje (`dayProgress`, `daily.ts`; cada módulo
  programado vale o mesmo, com a parte já feita). O bloco de status ("1/7" + botão da próxima ação) foi removido a pedido: **não recriar**.
  A próxima ação é marcada no próprio módulo ("Próxima").
- **Hidratação**: meta configurável (padrão 4.000 ml; garrafa 500 ml = 8).
- **Rotina do dia (desde 06/12/2026; ordem de 05/12)**: acorda 06:00, dorme 21:00. Alimentação e hidratação com
  horários fixos (`src/domain/dailySchedule.ts`, tela `/rotina`): 4 refeições (06:30 líquida, 11:30 sólida,
  15:00 líquida, **19:00 sólida = última, maior arroz**) e 8 × 500 ml de água (06:00, 08:30, 09:30, 11:00, 13:00,
  14:30, 16:30, 18:00). Dias até 05/12 mantêm a rotina de 26/11 (`SCHEDULE_2611`: 07:00, 11:30, 14:00, 18:30; água
  12:15 etc.; `SCHEDULE_SINCE`, `scheduleForDate`). `activateDailySchedule` troca uma vez a rotina padrão antiga
  pela nova (marcador `rotina-2026-12-06`); rotina personalizada não é sobrescrita.
  Status vem dos registros do dia (água em `hydration.entries` com id `rotina:<item>`,
  refeição em `meals`); a meia-noite recomeça sem apagar histórico. Editável em `settings.dailySchedule`
  (horário, volume, tipo; sempre 4 refeições; vale de 06/12 em diante). **Sem notificações** (decisão do proprietário).
  **Treino às 08:00** (`TRAINING_TIME`) nos dias com musculação. **Cardio** domingo 09:00, demais dias 10:00
  (`cardioTime`).
- **Postura**: hipercifose 4 × 60 s, 60 s de descanso, **todos os dias** (inclusive
  domingo; sem configuração de dias). **Sem cronômetro** (26/11/2026): o usuário marca cada série
  (`toggleMobilitySet`); cronômetros antigos em andamento são encerrados preservando o tempo.
- **ManCare e Cuidado Casa (26/11/2026)**: blocos de rotina em Hoje, itens marcados com um toque
  (`src/domain/routines.ts`, campo `routines` do dia). ManCare: Barba aos domingos. Cuidado Casa:
  Louça e Lixo todos os dias; Aspirador ter/qui; Roupa 1 e Roupa 2 seg/qua/sex (duas caixas, um toque cada; desde 27/11/2026, substitui a máquina em etapas). Contam no dia cumprido, nas patentes e nos relatórios. Item novo entra
  em `ROUTINE_BLOCKS` com a data `since`; dias anteriores não mudam.
- **Ícone (31/12/2026)**: fundo laranja de alta visibilidade com três divisas pretas, para se destacar na tela do iPhone
  (`public/icon.svg` e PNGs). Não voltar a fundo escuro.
- **Estudar (31/12/2026)**: **de segunda a sábado** (domingo sem estudo, ordem de 01/01/2027), bloco em Hoje desde o Dia 1 (01/01/2027), **2 h por dia** nos primeiros 10 dias; um toque
  confirma a duração do dia. Sobe por faixas de 10 dias até 8 h, no ritmo que o proprietário decidir: cada faixa é uma linha em
  `STUDY_PLAN` (`src/domain/study.ts`); **nunca** inventar as próximas. Sem faixa nova, vale a última. Conta no dia cumprido.
- **Ajustes** não exibe tutorial de instalação no iPhone (removido a pedido).
- **Hoje** mostra só os blocos do programa do dia (blocos "Não programado" ficam ocultos).
- **Registro hormonal**: só segunda e quinta, com o plano informado pré-preenchido
  (`INFORMED_HORMONAL_PLAN` em `src/domain/hormonal.ts`). Um toque registra o dia;
  doses editáveis só em exceção. Exceções em outras datas: Ajustes → "Registro
  hormonal fora do dia". O app só registra o informado; nunca sugere doses.
- **Domingo**: bloco de pesagem em Hoje (`recordWeight`). O relatório semanal
  (`src/domain/weeklyReport.ts`) é liberado após o cardio de domingo (ou ao fim da
  semana) e fica em Evolução → Relatórios, comparando com a semana anterior e com
  o histórico. Evolução → Situação mostra o estado atual de cada módulo.
- **Registros duráveis (26/11/2026, permanente)**: tudo é salvo automaticamente fora do
  aparelho, cifrado, no ramo `dados` (`api/sync.ts`, `src/storage/sync.ts`, SYNC.md). Retenção
  ilimitada, sem expiração nem poda; envios só acrescentam/atualizam. Sem lembretes de backup manual.
  **A chave não depende do aparelho (01/01/2027)**: fica em uma passkey nas Senhas do iCloud (Face ID). Instalação nova
  abre na tela de recuperação (`KeyGate`) e recuperar **soma** registros, nunca substitui (`mergeRecords.ts`).
- **Contador de dias cumpridos**: em Hoje, ao lado do Dia N. Exibe só o total de dias perfeitos, nunca a sequência (31/12/2026). Conta dias com todo o
  programa do dia concluído desde 26/11/2026, sem limite e independente do plano atual; patente
  nova a cada 10 dias (`src/domain/rank.ts`, `perfectDays` em `weeklyReport.ts`). 101 patentes até o
  dia 1000: Exército (0–169), Marechal I–III (170–199), 8 ordens × graus I–X (200–999; ordem nova a
  cada 100 dias), Mil Dias (1000+). Cerimônia de promoção animada por classe (uma vez por patente);
  galeria em Evolução → Patentes (toque na insígnia de Hoje).
- **Dados pessoais** no repositório público estão marcados (`// DADO PESSOAL:`) e listados em
  docs/PERSONAL_DATA_INVENTORY.md para migração futura a um repositório privado.
- **Refeições concluídas** saem da lista principal e ficam corrigíveis no histórico.
- **Fuso**: data civil do dispositivo (referência America/Sao_Paulo). Reset
  diário renova tarefas; nunca apaga histórico.
- **Hoje** cabe acima do menu no iPhone 16 (393×852, com áreas seguras).

## Regras de dados (absolutas)

1. Nunca apagar ou limpar armazenamento como solução.
2. Mudança de estrutura = nova versão de schema + migração idempotente em
   `src/domain/migrations.ts`, marcada em `adjustments`, testada.
3. Antes de migrar, `initialize` guarda cópia local em `db.snapshots`
   (ex.: `pre-v9`); `restoreSnapshot` faz rollback auditado.
4. Backups antigos continuam importáveis (formatos 2–9).
5. Não enviar dados pessoais/saúde a terceiros em texto aberto; sem telemetria. A cópia na nuvem
   (autorizada pelo proprietário) só recebe dados cifrados no aparelho.

## Direção visual

Military Command System: carbono, grafite, oliva, musgo, bege desértico,
branco osso; âmbar = atenção/em andamento; vermelho = erro/destrutivo; verde
sinal = progresso/concluído. Fundo com textura (granulação SVG + ripstop + trama).
Títulos Barlow Condensed; rótulos IBM Plex Mono; corpo fonte do sistema.
Números são protagonistas (tabulares). Ver docs/DESIGN_SYSTEM.md.

## Fluxo de desenvolvimento

1. Branch → commits → PR (corpo com atribuição do projeto) → CI → merge em
   `main` → Vercel publica produção automaticamente.
2. Validação obrigatória antes do merge:
   ```
   npm ci
   npm run check          # tsc + vitest
   npm run build
   npm audit --omit=dev --audit-level=moderate
   npm run test:e2e       # Playwright (Chromium iPhone/desktop + WebKit na CI)
   ```
   Em ambiente sem o Chromium do Playwright: `PW_CHROMIUM=/caminho/chrome npm run test:e2e`.
3. Inspeção visual real (Playwright, 393×852 e 1440×1000), inclusive tema claro.
4. Rollback: reverter o merge em `main` (Vercel republica) ou promover o
   deploy anterior na Vercel. Dados locais permanecem compatíveis (schema 9 lê 2–9).

## Qualidade

Sem regressões; teste de regressão para todo bug corrigido; contraste WCAG AA
(axe sem violações); alvos de toque ≥ 44 px; sem rolagem horizontal (320–430 px);
sem inventar métricas fisiológicas; estimativas rotuladas como tais.
Ao se aproximar do limite de contexto, atualize docs/HANDOFF_CURRENT.md.

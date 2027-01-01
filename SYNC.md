# Atualização e sincronização

## Cópia automática na nuvem (desde 26/11/2026)

Requisito permanente: a partir de 26/11/2026 todos os registros ficam salvos de forma durável e
automática, para acompanhamento de anos. Retenção ilimitada; nada expira nem é podado.

- **Onde**: ramo órfão `dados` do próprio repositório (`GITHUB_DATA_REPO`/`GITHUB_DATA_BRANCH`
  podem apontar para um repositório privado no futuro). A Vercel não publica a partir desse ramo
  (`vercel.json → git.deploymentEnabled`) e a CI só roda em `main`/PRs.
- **Como**: `src/storage/sync.ts` divide o estado em partes (`syncPartition.ts`): `core`, uma por
  data civil (dia, treino, medidas, registros hormonais, progressões, auditoria) e uma por foto.
  Só as partes alteradas são enviadas. Cada envio é um commit em `api/sync.ts` (função Vercel);
  arquivos só são acrescentados ou atualizados, nunca apagados, e o histórico git guarda todas as
  versões anteriores.
- **Quando**: alguns segundos após cada gravação, ao abrir o app, ao voltar a conexão e ao sair
  do app (visibilidade oculta). Sem rede, os registros continuam no aparelho e são enviados depois.
- **Criptografia**: código de recuperação de 160 bits (32 caracteres) gerado no aparelho. Dele saem,
  por SHA-256, o identificador enviado ao servidor, a chave AES-256-GCM e o sal dos nomes de
  arquivo. Conteúdo: gzip + AES-GCM. O servidor e o GitHub só veem dados cifrados e nomes opacos.
- **Chave fora do app (01/01/2027)**: o código é guardado em uma passkey nas Senhas do iCloud
  (`src/storage/passkey.ts`), no campo `user.id`, devolvido só após Face ID. Sobrevive à remoção do app
  e acompanha o proprietário em outro iPhone. Ativação em dois toques: criar e ler de volta; só então a
  chave conta como protegida (`keySecured`). A passkey vale para o domínio do app: **mudar de domínio
  exige criar outra** (o código continua valendo). A extensão PRF não é usada de propósito: há relatos
  de resultados diferentes entre aparelhos Apple com a mesma passkey.
- **Abertura de instalação nova** (`KeyGate`): oferece a recuperação antes de qualquer registro, e nada é
  enviado até a escolha, para não criar uma cópia vazia à parte. Instalação em uso com a chave só no
  aparelho recebe o pedido de ativação na abertura e o aviso em Hoje até ativar.
- **Recuperação**: Face ID ou código. Antes, os dados locais vão para `db.snapshots` (`pre-cloud-…`).
  Os registros são **somados** (`mergeRecords.ts`), nunca substituídos: dias ausentes entram; no mesmo dia
  vale, em cada bloco, o lado mais adiantado; configurações vêm do lado com mais dias. Código de outra
  cópia digitado com a chave já protegida traz os registros para a cópia atual, sem trocar a chave.
- **Um aparelho por vez**: o app envia, mas não baixa sozinho. Dois aparelhos abertos com a mesma chave
  gravam por cima um do outro na mesma data (as versões anteriores seguem no histórico git).
- **Limites**: até ~3,5 MB por envio. Foto maior é dividida em blocos (`splitChunks`) e remontada na
  recuperação, que baixa em lotes por tamanho. Falhas aparecem como alerta em Hoje e em Ajustes.
- **Configuração (Vercel)**: `GITHUB_DATA_TOKEN` = token fine-grained com permissão *Contents:
  read and write* só neste repositório. Sem ele a função responde 503 e o app avisa.

## Atualização do aplicativo

São processos distintos. O aplicativo recebe arquivos novos por Service Worker/Workbox; dados pessoais ficam no IndexedDB.

Cada operação local grava snapshot, auditoria e outbox na mesma transação. Outbox usa `local-only`; o tipo suporta estados futuros, mas não há transporte remoto configurado. Estar online não significa que dados pessoais têm cópia fora do aparelho. A retomada da rede apenas atualiza o indicador e solicita verificação de recursos novos quando o aplicativo está ativo.

O Service Worker precacheia HTML, JS, CSS e ícones produzidos pelo build. Não cacheia registros pessoais. Versões antigas de recursos são limpas após ativação; IndexedDB não é removido. Atualização fica em espera e só pode ser ativada explicitamente sem sessões/cronômetros ativos e sem gravação em andamento. Não exige reinstalação. O primeiro carregamento conectado é necessário.

O iOS pode suspender totalmente uma PWA fechada. Não se promete sincronização, download ou execução em segundo plano. Foco, conexão e retorno visível revalidam atualizações. Sem rede, atividades e cronômetros continuam baseados no estado persistido.

Concorrência local usa a transação serializável do IndexedDB. Importação compara a revisão atual à revisada e falha se houver novas alterações. Backup substitui o conjunto somente após confirmação, sem merge silencioso. A cópia na nuvem é descrita no início deste documento.


## Publicação Vercel e segurança da interface

Deploy nativo GitHub–Vercel validado: merge c3fd4a4 em main gerou produção Ready no domínio https://oaolife.vercel.app. Publicação não sincroniza registros pessoais. HTML e SW precisam revalidar no servidor; assets com hash podem ser imutáveis. Uma nova origem tem seu próprio IndexedDB e exige exportação/importação; nenhum redirect transporta dados.

Ativação também é bloqueada por formulários não salvos. Uma submissão só limpa o estado pendente após commit bem-sucedido da mesma revisão; erros ou novas edições mantêm a proteção. O usuário pode continuar usando a versão armazenada offline. O iOS não é considerado um executor confiável de tarefas com a PWA fechada.

A ativação de uma nova versão de SW e a proteção durante sessão/formulário foram validadas em build local real (não simulação da API). Na hospedagem, registro, precache, offline e verificação de atualização foram conferidos. O deploy de documentação conserva os mesmos recursos e não simula uma nova versão de código apenas para forçar recarga.

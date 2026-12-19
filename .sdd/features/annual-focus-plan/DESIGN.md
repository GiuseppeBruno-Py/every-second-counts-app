# Design
Plano opcional v1 no estado, com objeto `focusPlan` (id, title, lanes, maxActive, enabled), e metadados opcionais `focusPlanItem` nos registros reading/study/goal. Não altera contrato global v3 nem identidades existentes. Importação usa cópia, valida datas e IDs, aborta ambiguidades e preserva métricas, notas e histórico. Registros não incluídos ficam pausados quando ativos; desativar o foco torna todos visíveis, não reabre itens automaticamente. Alterações de status recebem updatedAt. O limite considera apenas active e conta registros por lane; reconciliação defensiva aplica a mesma regra em caminhos de progresso/sync. UI por hooks e botões nativos, sem CSS injetado. O arquivo pessoal é fornecido separadamente.
## Manifesto de arquivos
- focus-plan-model.js, focus-plan-feature.js
- app-manifest.js, index.html, today-feature.js, weekly-plan-feature.js
- sessions-feature.js, deep-work-feature.js, goal-links-feature.js, item-notebook-feature.js (guardas para caminhos implícitos de ativação identificados na revisão)
- tests/focus-plan-model.test.js
- artefatos SDD e relatório de validação
## Riscos
Amostra do código remoto sem checkout Git completo; nenhuma publicação autorizada. Acesso de histórico continua possível. Testes de navegador e PWA físico dependem do ambiente. Backups anteriores seguem compatíveis; testar importação idempotente, conflito, WIP, ausência de plano, preservação de dados, restore/sync.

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

## Revisão 2 · 2026-12-28 · Ready for Build

A rota overview hoje redireciona a Hoje, deixando o seletor do plano invisível. Instalar o painel no hub Frentes. Usar seção com resumo de vagas e detalhes nativos das trilhas, e um diálogo nativo para revisar o arquivo. Os cartões exibem metadados e anotações do plano em conteúdo recolhível. Usar a gravação exclusiva de CompassoStorage.replace para publicar um candidato validado e normalizado, preservando o checkpoint em caso de falha. Conferir sessões ativas e preparar o candidato a partir do estado vigente ao confirmar.

- Modelo: incluir leituras anteriores nas listas de leitura e manter seu status e execução fora do WIP do plano. A seleção de Hoje e do plano semanal continua restrita às atividades do plano. Estudos e metas antigos permanecem no Histórico. A troca mantém IDs, notas, sessões e progresso.
- Layout: trilhas em grid com colunas adaptáveis e cartões com trilhas internas que podem encolher. Permitir quebra de progresso, datas e rótulos. Ajustar as três áreas da navegação em largura móvel.
- Persistência: manter o formato de backup e o schema. Avançar o cache pelo manifesto. Reversão pelo mecanismo de desativação do foco e pelo backup JSON existente. Nenhuma migração de descarte automático.
- Manifesto adicional em ordem de execução: focus-plan-model.js, index.html, sessions-feature.js, deep-work-feature.js, focus-plan-feature.js, design-system.css, app-manifest.js, tests/focus-plan-model.test.js, tests/browser/focus-plan-flows.spec.js, .sdd/features/annual-focus-plan/DEFINE.md, .sdd/features/annual-focus-plan/DESIGN.md e .sdd/reports/annual-focus-plan/BUILD_REPORT.md.
- Evidência: AC1 e AC3 no modelo e em Playwright. AC2 com arquivo pessoal selecionado em teste local, fora dos fixtures rastreados. AC4 em Playwright e inspeção visual. AC5 em build de composição e testes de ciclo da PWA.

## Revisão 3 · 2026-12-28 · Ready for Build

A investigação mostrou que a busca e os filtros chamam renderGrid diretamente. A consolidação das ações estava em afterRender e só rodava na renderização completa. Colocar a consolidação no hook afterGrid, depois das features que adicionam ações e antes do design system. Manter o modo da interface em afterRender. As ações secundárias permanecem no menu existente, sem duplicar controles.

- Guardar a quebra da linha de ações antes do aprimoramento e ajustar a posição do menu em telas estreitas. Conferir a largura e altura dos controles e abrir pelo menos uma ação secundária após filtros.
- Manifesto adicional: ux-consolidation-feature.js. Atualizar também design-system.css, app-manifest.js, tests/browser/focus-plan-flows.spec.js e os três artefatos SDD já listados na revisão 2.
- Verificação: reproduzir com um plano genérico por busca e filtros antes do ajuste. Usar teste Playwright para validar layout por cartão, tema escuro e ação secundária alcançável após renderização parcial. Navegação e cache continuam com os contratos existentes.

/* Compasso · Manifesto declarativo da aplicação */
(function(root){
  const modules = [
    ['state-foundation.js','/* Compasso · Fundação central de estado'],
    ['feature-runtime.js','/* Compasso · Runtime central de features e eventos'],
    ['app-services.js','/* Compasso · Serviços de domínio'],
    ['design-system-model.js','/* Compasso · Contrato declarativo do design system'],
    ['item-notebook-model.js','CompassoItemNotebookModel'],
    ['active-review-model.js','CompassoActiveReviewModel'],
    ['calm-rituals-model.js','CompassoCalmRitualsModel'],
    ['habits-energy-model.js','CompassoHabitsEnergyModel'],
    ['learning-outcome-model.js','CompassoLearningOutcomeModel'],
    ['capability-context-model.js','CompassoCapabilityContextModel'],
    ['behavioral-experiment-model.js','CompassoBehavioralExperimentModel'],
    ['focus-plan-model.js','CompassoFocusPlanModel'],
    ['focus-plan-feature.js','/* Compasso · Plano de foco e limite WIP'],
    ['today-feature.js','/* Compasso · Hoje e próximas ações'],
    ['session-timer-model.js','CompassoSessionTimerModel'],
    ['history-evidence-model.js','CompassoHistoryEvidenceModel'],
    ['session-kind-model.js','CompassoSessionKindModel'],
    ['contingency-model.js','CompassoContingencyModel'],
    ['ritual-model.js','CompassoRitualModel'],
    ['deep-work-model.js','CompassoDeepWorkModel'],
    ['execution-session-model.js','CompassoExecutionSessionModel'],
    ['execution-session-feature.js','/* Compasso · Adaptadores do domínio canônico de execução'],
    ['sessions-feature.js','/* Compasso · Sessões de leitura e estudo'],
    ['goal-links-feature.js','/* Compasso · Metas conectadas a leituras e estudos'],
    ['contingency-feature.js','/* Compasso · Contingências Se X então Y e versão mínima'],
    ['deep-work-feature.js','/* Compasso · Modo Deep Work para sessões focadas'],
    ['session-companion-feature.js','/* Compasso · Companheiro compacto de sessão e Deep Work'],
    ['ritual-feature.js','/* Compasso · Rituais e arquitetura de ação reutilizáveis'],
    ['energy-model.js','CompassoEnergyModel'],
    ['energy-feature.js','/* Compasso · Energia percebida e mapa pessoal por horario'],
    ['flow-model.js','CompassoFlowModel'],
    ['flow-feature.js','/* Compasso · Flow Matching deterministico'],
    ['evidence-feature.js','/* Compasso · Evidências de sessão'],
    ['recall-feature.js','/* Compasso · Active Recall a partir de evidências e notas'],
    ['weakness-feature.js','/* Compasso · Assuntos fracos e caderno de erros'],
    ['outcomes-feature.js','/* Compasso · Planejado vs. realizado e síntese orientada de livros'],
    ['item-notebook-feature.js','/* Compasso · Caderno Unificado do Item'],
    ['active-review-feature.js','/* Compasso · Revisão Leve'],
    ['calm-rituals-feature.js','/* Compasso · Rituais Calmos'],
    ['habits-energy-feature.js','/* Compasso · Hábitos mínimos e Correlação Energia × Foco'],
    ['drive-sync-feature.js','/* Compasso · OAuth Google Drive e base de sincronização'],
    ['drive-reconcile-feature.js','/* Compasso · Conciliacao visual do Google Drive'],
    ['weekly-friction-model.js','CompassoWeeklyFrictionModel'],
    ['weekly-review-feature.js','/* Compasso · Revisão semanal guiada por evidências'],
    ['weekly-plan-model.js','CompassoWeeklyPlanModel'],
    ['weekly-plan-feature.js','/* Compasso · Planejamento semanal guiado por resultados'],
    ['analytics-feature.js','/* Compasso · Métricas de consistência e histórico global de sessões'],
    ['history-edit-feature.js','/* Compasso · Edição segura de histórico e evidências'],
    ['dictionary-relations-feature.js','/* Compasso · Dicionário visual de relações'],
    ['knowledge-graph-feature.js','/* Compasso · Grafo interativo de conhecimento'],
    ['knowledge-graph-lifecycle.js','/* Compasso · Ciclo de vida do grafo interativo'],
    ['markdown-vault-feature.js','/* Compasso · Importação e exportação do vault em Markdown'],
    ['markdown-vault-hardening.js','/* Compasso · Compatibilidade do vault Markdown'],
    ['anki-obsidian-feature.js','/* Compasso · Exportacao Anki e refinamento Obsidian'],
    ['context-rag-feature.js','/* Compasso · RAG local sobre dados do usuario'],
    ['context-learning-feature.js','/* Compasso · Perguntas contextuais e avaliacao de explicacoes'],
    ['capture-model.js','/* Compasso · Modelo puro da caixa de entrada de capturas */'],
    ['capture-feature.js','/* Compasso · Capturas, caixa de entrada e destilacao de notas'],
    ['journal-model.js','/* Compasso · Modelo puro de Journaling */'],
    ['journal-feature.js','/* Compasso · Journaling integrado'],
    ['learning-outcome-feature.js','/* Compasso · Capacidades e próximas tentativas'],
    ['behavioral-experiment-feature.js','/* Compasso · Experimentos comportamentais na área de Capacidades'],
    ['ux-consolidation-model.js','CompassoUxModel'],
    ['ux-consolidation-feature.js','/* Compasso · Consolidação da experiência e hierarquia visual'],
    ['information-architecture-model.js','CompassoInformationArchitectureModel'],
    ['information-architecture-feature.js','/* Compasso · Navegação central por áreas'],
    ['command-palette-feature.js','/* Compasso · Paleta de comando global'],
    ['design-system-feature.js','/* Compasso · Comportamento acessível do design system']
  ];
  const browserJourneyModules=new Set([
    'state-foundation.js','feature-runtime.js','app-services.js','design-system-model.js','item-notebook-model.js','active-review-model.js','calm-rituals-model.js','habits-energy-model.js','learning-outcome-model.js','capability-context-model.js','focus-plan-model.js','focus-plan-feature.js','today-feature.js','session-timer-model.js','history-evidence-model.js','session-kind-model.js',
    'contingency-model.js','deep-work-model.js','ritual-model.js','execution-session-model.js','execution-session-feature.js','sessions-feature.js','goal-links-feature.js',
    'contingency-feature.js','deep-work-feature.js','session-companion-feature.js','ritual-feature.js','evidence-feature.js','recall-feature.js','weakness-feature.js','outcomes-feature.js','item-notebook-feature.js','active-review-feature.js','calm-rituals-feature.js','habits-energy-feature.js',
    'weekly-friction-model.js','weekly-review-feature.js','weekly-plan-model.js','weekly-plan-feature.js','analytics-feature.js','history-edit-feature.js','capture-model.js','capture-feature.js','journal-model.js','journal-feature.js','learning-outcome-feature.js','behavioral-experiment-model.js','behavioral-experiment-feature.js',
    'ux-consolidation-model.js','ux-consolidation-feature.js','information-architecture-model.js','information-architecture-feature.js','command-palette-feature.js','design-system-feature.js'
  ]);
  const moduleEntries = modules.map(([file,marker],order)=>({file,marker,order,required:order<3,browserJourney:browserJourneyModules.has(file)}));
  const cachePrefix='compasso-pages-v';
  const isOwnedCacheName=name=>new RegExp(`^${cachePrefix}\\d+$`).test(String(name||''));
  const composition=Object.freeze({
    generationSlot:'<!-- COMPASSO:COMPOSITION:SLOT -->',
    moduleSlot:'/* COMPASSO:MODULES:SLOT */',
    supportPrerequisites:Object.freeze([
      Object.freeze({id:'appearance',token:'src="./theme.js"'}),
      Object.freeze({id:'app-ui',token:'href="./app-ui.css"'}),
      Object.freeze({id:'design-system',token:'href="./design-system.css"'}),
      Object.freeze({id:'manifest',token:'src="./app-manifest.js"'}),
      Object.freeze({id:'bootstrap',token:'src="./bootstrap-diagnostics.js"'}),
      Object.freeze({id:'storage',token:'src="./storage.js"'})
    ])
  });

  const arrayCollections = [
    'reading','study','goal','focus','folders','notes','captures','sessions','deepWorkSessions','executionSessions','dailyPlans',
    'energyCheckins','flowEvents','evidence','reviewItems','weeklyReviews','weeklyPlans',
    'bookSyntheses','errorEntries','errorNotebook','ritualTemplates','explanationEvaluations',
    'journalEntries','journalCollections','journalFutureItems','journalMonthlyPlans','journalConflicts','learningOutcomes','learningSignals','behavioralExperiments'
  ];
  const collections = [
    ...arrayCollections.map(name=>({name,type:'array',identity:'id',merge:'record-timestamp',sync:true})),
    {name:'dailyJournals',type:'keyed-map',identity:'date',merge:'entry-timestamp',sync:true}
  ];
  const assets = [
    './','./index.html','./app-manifest.js','./app-composition.js','./bootstrap-diagnostics.js','./app-ui.css','./design-system.css','./theme.js','./compasso-pattern.svg','./service-worker.js','./storage.js',
    ...moduleEntries.map(item=>`./${item.file}`),
    './manifest.webmanifest','./compasso-icon.svg','./compasso.ico','./compasso-icon-192.png','./compasso-icon-512.png'
  ];
  const api = Object.freeze({
    version:1,
    cacheName:'compasso-pages-v109',
    cachePrefix,
    isOwnedCacheName,
    composition,
    bootstrapScript:'bootstrap-diagnostics.js',
    modules:Object.freeze(moduleEntries),
    collections:Object.freeze(collections),
    assets:Object.freeze([...new Set(assets)]),
    contracts:Object.freeze({routes:'compasso.route.v1',events:'compasso.event.v1',commands:'compasso.command.v1',services:'compasso.service.v1',state:'compasso.state.v3'})
  });
  root.CompassoAppManifest=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof self!=='undefined'?self:globalThis);

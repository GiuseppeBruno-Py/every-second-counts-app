/* Compasso · Hoje e próximas ações
 * Planejamento diário com sugestões inteligentes e ações manuais.
 * Injetado pelo service worker dentro do módulo principal.
 */

const TODAY_FEATURE_VERSION = 2;
state.data.dailyPlans = Array.isArray(state.data.dailyPlans) ? state.data.dailyPlans : [];
let todayRestorePrimaryFocusAfterRender = false;
let todayStartSmallBusy = false;
let todayDismissedAttemptReturn = null;
const todayRehearsalRuntime = { outcomeId:null, attemptId:null, refKey:null, trigger:null, starting:false, abandoned:false };
const todayRehearsalFieldIds = ['todayRehearsalResult','todayRehearsalFirstAction','todayRehearsalDifficulty','todayRehearsalResponse'];
labels.today = { title: 'Hoje', kicker: 'Próximas ações' };

function todayDateKey(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function todayEvidenceAge(value, now = new Date()) {
  const created = new Date(value);
  if (Number.isNaN(created.getTime())) return '';
  const day = date => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((day(now) - day(created)) / 86400000);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  if (days >= 2 && days <= 30) return `${days} dias atrás`;
  return new Intl.DateTimeFormat('pt-BR', { day:'2-digit', month:'short', year:'numeric' }).format(created);
}

function todayPlan() {
  const date = todayDateKey();
  const plans = state.data.dailyPlans = Array.isArray(state.data.dailyPlans) ? state.data.dailyPlans : [];
  let plan = plans.find(candidate => candidate.date === date);
  if (!plan) {
    plan = { id: `day-${date}`, schemaVersion: TODAY_FEATURE_VERSION, date, items: [], updatedAt: new Date().toISOString() };
    plans.unshift(plan);
  }
  plan.items = Array.isArray(plan.items) ? plan.items : [];
  return plan;
}

function todayItem(ref) {
  if (ref?.type === 'capability-attempt') return capabilityContextModel.resolveCapabilityRef(ref.capabilityRef,state.data.learningOutcomes || []).outcome;
  return ref?.domain && ref?.itemId ? state.data[ref.domain]?.find(item => item.id === ref.itemId) || null : null;
}

function todayRefInFocus(ref){
  const model=globalThis.CompassoFocusPlanModel;
  return !model?.plan(state.data)||ref?.type==='custom'||ref?.type==='capability-attempt'||Boolean(ref?.completedAt)||model.candidate(state.data,todayItem(ref)||{});
}

function todayRefKey(ref) {
  if (ref?.type === 'capability-attempt') return `capability:${capabilityContextModel.refKey(ref.capabilityRef)}`;
  return ref.type === 'custom' ? `custom:${ref.id}` : `${ref.domain}:${ref.itemId}`;
}

function todayAllCandidates() {
  const focus = new Set(state.data.focus || []);
  return ['reading', 'study', 'goal']
    .flatMap(domain => state.data[domain].map(item => ({ item, domain })))
    .filter(entry => globalThis.CompassoFocusPlanModel?.candidate(state.data,entry.item) ?? ['active', 'planned'].includes(entry.item.status))
    .sort((a, b) => (globalThis.CompassoFocusPlanModel?.plan(state.data) ? (a.item.focusPlanItem?.priority??99)-(b.item.focusPlanItem?.priority??99) : 0) || Number(focus.has(b.item.title)) - Number(focus.has(a.item.title)) || b.item.progress - a.item.progress);
}

function todayJournal() {
  return state.data.dailyJournals?.[todayDateKey()] || null;
}

function todayWeeklyDirections() {
  const plans = Array.isArray(state.data.weeklyPlans) ? state.data.weeklyPlans : [];
  const currentWeek = globalThis.CompassoWeeklyPlanModel?.weekStartKey?.(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  const plan = plans.find(item => item.weekStart === currentWeek && item.status === 'confirmed');
  const outcomes = (plan?.outcomes || []).map(item => item.description).filter(Boolean).slice(0, 3);
  if (outcomes.length) return outcomes;
  if(globalThis.CompassoFocusPlanModel?.plan(state.data))return todayAllCandidates().slice(0,3).map(entry=>entry.item.title);
  return [...new Set((state.data.focus || []).filter(Boolean))].slice(0, 3);
}

function todayActiveExecution() {
  const deep = typeof deepActive === 'function' ? deepActive() : null;
  if (deep) return { type: 'deep', session: deep, item: state.data[deep.domain]?.find(item => item.id === deep.actionId) || null };
  const normal = typeof sessionActive === 'function' ? sessionActive() : null;
  return normal ? { type: 'normal', session: normal, item: sessionItem(normal) } : null;
}

function todayPrimaryState(plan = todayPlan()) {
  const active = todayActiveExecution();
  if (active) return { kind:'execution', active, focusSelector:'[data-today-resume]' };
  for (const ref of plan.items) {
    if (ref?.completedAt || ref?.type !== 'capability-attempt') continue;
    const normalized = capabilityContextModel.normalizeTodayItem(ref);
    if (!normalized) continue;
    const resolved = capabilityContextModel.resolveCapabilityRef(normalized.capabilityRef,state.data.learningOutcomes || []);
    if (resolved.active && resolved.current) return { kind:'capability', ref:normalized, refKey:todayRefKey(normalized), resolved, focusSelector:'[data-today-primary-start]' };
  }
  for (const ref of plan.items) {
    if (ref?.completedAt || ref?.type === 'capability-attempt' || !todayRefInFocus(ref)) continue;
    const item = todayItem(ref);
    if (ref?.type === 'custom' || item) return { kind:'action', ref, refKey:todayRefKey(ref), item, focusSelector:'[data-today-primary-action]' };
  }
  return { kind:'planning', focusSelector:'[data-today-custom]' };
}

function todayCapabilitySessionOptions(outcome) {
  const learningContext = learningOutcomeModel.createExecutionContext(outcome);
  if (!learningContext) return null;
  return { learningContext, resources:learningOutcomeModel.resolveRefs(outcome,{study:state.data.study||[],reading:state.data.reading||[]}) };
}

function todayFocusPrimary(primary = todayPrimaryState(), preferred = {}) {
  const outcomeSelector = preferred.outcomeId ? `[data-today-capability="${CSS.escape(preferred.outcomeId)}"]` : '';
  const preferredTarget = outcomeSelector ? document.querySelector(outcomeSelector) : null;
  const target = preferredTarget?.querySelector?.('button:not([disabled])') || preferredTarget || document.querySelector(`#todayPrimaryAction ${primary.focusSelector}`) || document.getElementById('todayPrimaryAction') || document.querySelector('[data-today-custom]') || document.querySelector('#todayView h2');
  target?.scrollIntoView?.({block:'nearest'});
  target?.focus?.();
  return target || null;
}

function todayOpenPrimary(preferred = {}) {
  switchView('today');
  renderToday();
  requestAnimationFrame(() => todayFocusPrimary(todayPrimaryState(),preferred || {}));
}

function todayExecutePrimary({ trigger = null } = {}) {
  const primary = todayPrimaryState();
  if (primary.kind === 'execution') {
    const command = primary.active.type === 'deep' ? 'deep-work.resume' : 'session.resume';
    return CompassoFeatures.execute(command,{sessionId:primary.active.session.id,trigger});
  }
  if (primary.kind === 'capability') {
    const options = todayCapabilitySessionOptions(primary.resolved.outcome);
    if (!options) return todayOpenPrimary();
    return CompassoFeatures.execute('session.startDefault',{domain:'learningOutcome',itemId:primary.resolved.outcome.id,options,trigger});
  }
  if (primary.kind === 'empty') {
    todayOpenPrimary();
    if (typeof showToast === 'function') showToast('Planeje uma ação em Hoje para iniciar o foco.');
    return null;
  }
  return todayOpenPrimary();
}

function todayPendingDecisions() {
  const decisions = [];
  const review = Array.isArray(state.data.weeklyReviews) && typeof weeklyRange === 'function' ? state.data.weeklyReviews.find(item => item.weekStart === weeklyRange(0).key) : null;
  if (!review) decisions.push({ type: 'weekly', label: 'Revisão semanal pendente' });
  const openErrors = Array.isArray(state.data.errorNotebook) ? state.data.errorNotebook.filter(item => item && item.status !== 'resolved').length : 0;
  if (openErrors) decisions.push({ type: 'weakness', label: `${openErrors} ${openErrors === 1 ? 'erro aberto para corrigir' : 'erros abertos para corrigir'}` });
  return decisions;
}

function todayInstallUi() {
  if (!document.querySelector('[data-view="today"]')) {
    const overviewNav = document.querySelector('[data-view="overview"]');
    overviewNav?.insertAdjacentHTML('beforebegin', `<button class="nav-item" data-view="today">${icon('calendar')}<span>Hoje</span><span class="nav-badge" id="todayBadge"></span></button>`);
  }
  if (!document.getElementById('todayView')) {
    document.querySelector('.content')?.insertAdjacentHTML('afterbegin', `
      <section class="view" id="todayView"><div class="today-shell"><header class="today-heading"><div><div class="eyebrow" id="todayDateHeading"></div><h2>Hoje</h2></div><div class="today-score"><strong id="todayScore">0/0</strong><span>ações concluídas hoje</span></div></header><section class="today-hero"><div><div class="eyebrow">Direção de hoje</div><h3>Sua intenção</h3><p class="today-intention" id="todayIntention"></p><form class="today-intention-form" id="todayIntentionInlineForm" hidden><input id="todayIntentionInput" maxlength="240" placeholder="Qual é a direção principal de hoje?"><div class="today-intention-actions"><button type="submit" class="primary-btn">Salvar</button><button type="button" class="quiet-btn" data-today-intention-cancel>Cancelar</button></div></form></div><button type="button" class="quiet-btn" data-today-intention-edit>Editar intenção</button></section><section class="today-primary" id="todayPrimaryAction" tabindex="-1" aria-live="polite"><div class="today-primary-card today-session" id="todayActiveSession" hidden></div><div class="today-primary-card" id="todayPrimaryContent"></div></section><section class="today-panel" id="todayRemainingPlan"><div class="today-panel-head"><div><div class="eyebrow">Plano do dia</div><h3>Próximas ações</h3><p>A ação principal aparece acima; o restante do plano mantém sua ordem.</p></div><button class="primary-btn" type="button" data-today-custom>${icon('plus')}Nova ação</button></div><div class="today-list" id="todayList"></div></section><div id="todaySecondaryContext"><div class="today-grid"><section class="today-panel"><div class="today-panel-head"><div><div class="eyebrow">Direção</div><h3>Foco da semana</h3><p>Resultados que orientam as escolhas de hoje.</p></div></div><div class="today-direction-list" id="todayDirections"></div></section></div><div class="today-grid"><section class="today-panel"><div class="today-panel-head"><div><div class="eyebrow">Fila inteligente</div><h3>Sugestões para hoje</h3><p>Prioriza o foco semanal e as frentes ativas.</p></div></div><div class="today-candidates" id="todayCandidates"></div></section><section class="today-panel"><div class="today-panel-head"><div><div class="eyebrow">Decisões</div><h3>O que exige atenção</h3><p>Somente pendências que pedem uma escolha.</p></div></div><div class="today-decision-list" id="todayDecisions"></div><details class="today-progress"><summary>Progresso essencial das frentes</summary><div class="today-progress-grid" id="todayProgress"></div></details></section></div></div></div></section>
    `);
  }
  const hero = document.querySelector('#todayView .today-hero');
  const intention = document.getElementById('todayIntention');
  if (hero) hero.id = 'journalTodayPanel';
  if (intention) intention.id = 'journalTodayIntention';
  if (!document.getElementById('todayDialog')) {
    document.body.insertAdjacentHTML('beforeend', `
      <dialog class="today-dialog" id="todayDialog"><form id="todayForm" method="dialog"><div class="today-dialog-head"><div><div class="eyebrow">Próximas ações</div><h2>Nova ação</h2></div><button class="close-btn" type="button" data-today-close>${icon('x')}</button></div><div class="today-dialog-body"><div class="field"><label for="todayActionTitle">O que precisa ser feito?</label><input id="todayActionTitle" maxlength="180" required placeholder="Ex.: revisar os testes unitários por 30 minutos"></div><div class="field"><label for="todayActionLink">Vincular a uma frente (opcional)</label><select id="todayActionLink"></select></div><p>O vínculo permite abrir o item e iniciar uma sessão quando a frente for uma leitura ou estudo.</p></div><div class="today-dialog-foot"><button class="quiet-btn" type="button" data-today-close>Cancelar</button><button class="primary-btn" type="submit">${icon('check')}Adicionar ao dia</button></div></form></dialog>
    `);
  }
  if (!document.getElementById('todayRehearsalDialog')) {
    document.body.insertAdjacentHTML('beforeend', `
      <dialog class="session-dialog" id="todayRehearsalDialog" aria-describedby="todayRehearsalContext">
        <form id="todayRehearsalForm" method="dialog">
          <div class="session-dialog-head"><div><div class="eyebrow">Preparação breve</div><h2 id="todayRehearsalTitle">Ensaiar tentativa</h2></div><button class="close-btn" type="button" aria-label="Fechar ensaio" data-today-rehearsal-cancel data-today-rehearsal-action>${icon('x')}</button></div>
          <div class="session-dialog-body"><p class="session-summary attempt-rehearsal-context" id="todayRehearsalContext"></p><div class="attempt-rehearsal-grid"><div class="field"><label for="todayRehearsalResult">Qual resultado você quer produzir nesta tentativa?</label><textarea id="todayRehearsalResult" maxlength="280" rows="2"></textarea></div><div class="field"><label for="todayRehearsalFirstAction">Qual é a primeira ação concreta?</label><textarea id="todayRehearsalFirstAction" maxlength="280" rows="2"></textarea></div><div class="field"><label for="todayRehearsalDifficulty">Qual dificuldade provavelmente aparecerá?</label><textarea id="todayRehearsalDifficulty" maxlength="280" rows="2"></textarea></div><div class="field"><label for="todayRehearsalResponse">Como você pretende responder quando ela aparecer?</label><textarea id="todayRehearsalResponse" maxlength="280" rows="2"></textarea></div></div><p class="session-error" id="todayRehearsalError" role="alert" tabindex="-1" hidden></p></div>
          <div class="session-dialog-foot attempt-rehearsal-actions"><button type="button" class="quiet-btn" data-today-rehearsal-cancel data-today-rehearsal-action>Cancelar</button><button type="button" class="quiet-btn" data-today-rehearsal-skip data-today-rehearsal-action>Pular ensaio e começar</button><button type="submit" class="primary-btn" id="todayRehearsalSubmit" data-today-rehearsal-action>Começar sessão</button></div>
        </form>
      </dialog>
    `);
  }
}

function renderTodayPrimary(primary) {
  const activeCard = document.getElementById('todayActiveSession');
  const content = document.getElementById('todayPrimaryContent');
  if (!activeCard || !content) return;
  const previousReturn=content.querySelector('.today-attempt-return');
  const previousFocus=previousReturn?.contains(document.activeElement)?document.activeElement:null;
  const previousAction=previousFocus?.dataset?.todayAttemptAdjust;
  const returnContext=primary.kind==='capability'?capabilityContextModel.selectAttemptReturnContext(primary.resolved.outcome.id,state.data,{today:todayDateKey()}):null;
  const showReturn=returnContext&&returnContext.signature!==todayDismissedAttemptReturn;
  const sameReturn=showReturn&&previousReturn?.dataset.signature===returnContext.signature;
  const restoreReturnFocus=()=>{
    if(!previousFocus)return;
    queueMicrotask(()=>{
      const panel=content.querySelector('.today-attempt-return');
      const target=sameReturn?previousAction?panel?.querySelector(`[data-today-attempt-adjust="${previousAction}"]`):panel?.querySelector('summary'):null;
      if(target)target.focus();else todayFocusPrimary(primary);
    });
  };
  activeCard.hidden = primary.kind !== 'execution';
  content.hidden = primary.kind === 'execution';
  if (primary.kind === 'execution') {
    delete content.dataset.todayCapability;
    const active = primary.active;
    const finishing = active.session.state === 'finishing' || active.session.status === 'finishing';
    const small=active.type==='normal'&&sessionTimerModel.normalizeStartSmall(active.session.startSmall);
    activeCard.innerHTML = `<div class="today-session-copy"><span>${active.type === 'deep' ? 'Deep Work' : small ? 'Sessão normal · começo de 5 min' : 'Sessão normal'} ${finishing ? 'em encerramento' : 'em andamento'}</span><h3 id="todayPrimaryHeading">${escapeHtml(active.item?.title || 'Item removido')}</h3><small>${finishing ? 'Continue o encerramento antes de escolher outra ação.' : small&&sessionTimerModel.startSmallDue(active.session) ? 'Cinco minutos concluídos. Escolha como seguir no companheiro.' : active.session.state === 'paused' || active.session.status === 'paused' ? 'Pausada e pronta para retomar.' : 'Retome de onde parou.'}</small></div><button type="button" data-today-resume="${active.type}">${finishing ? 'Continuar encerramento' : 'Retomar sessão'}</button>`;
    restoreReturnFocus();return;
  }
  if (primary.kind === 'capability') {
    content.dataset.todayCapability = primary.resolved.outcome.id;
    const futureUse=learningOutcomeModel.futureUsePresentation(primary.resolved.outcome.nextAttempt?.futureUse);
    const recall=capabilityContextModel.selectRecentEvidence(primary.resolved.outcome.id,state.data);
    const recallHtml=recall?`<aside class="today-evidence-recall" aria-label="Uma evidência relacionada"><div><span>Uma evidência relacionada</span><small>${escapeHtml(todayEvidenceAge(recall.createdAt))}</small></div><blockquote>${escapeHtml(recall.summary)}</blockquote><button class="quiet-btn" type="button" data-today-open-evidence="${escapeHtml(recall.evidenceId)}" data-today-evidence-outcome="${escapeHtml(recall.outcomeId)}">Ver evidência</button></aside>`:'';
    const returnHtml=showReturn?`<details class="today-attempt-return" data-signature="${escapeHtml(returnContext.signature)}"${sameReturn&&previousReturn.open?' open':''}><summary>Ajustar esta tentativa?</summary><p>Esta tentativa voltou ao plano em dias diferentes e continua sem conclusão marcada. Quer ajustá-la antes de tentar novamente?</p><div class="today-attempt-return-actions">${[['smaller','Tornar menor'],['firstStep','Esclarecer primeiro passo'],['context','Mudar contexto'],['environment','Preparar ambiente'],['benefit','Rever por que importa'],['keep','Manter como está']].map(([action,label])=>`<button class="quiet-btn" type="button" data-today-attempt-adjust="${action}">${label}</button>`).join('')}</div></details>`:'';
    content.innerHTML = `<div class="today-primary-copy"><div class="eyebrow">Próxima tentativa</div><h3 id="todayPrimaryHeading">${escapeHtml(primary.resolved.attemptText)}</h3><p>${escapeHtml(primary.resolved.outcome.capability)} · atual no seu plano</p>${futureUse?`<p class="today-future-use">Uso pretendido: ${escapeHtml(futureUse.label)}</p>`:''}${primary.resolved.outcome.benefit?`<p class="capability-benefit">Isso ajuda a: ${escapeHtml(primary.resolved.outcome.benefit)}</p>`:''}</div><div class="today-primary-actions"><button class="primary-btn" type="button" data-today-primary-start="${escapeHtml(primary.resolved.outcome.id)}">Iniciar agora</button><button class="secondary-btn" type="button" data-today-primary-small="${escapeHtml(primary.resolved.outcome.id)}" data-today-small-attempt="${escapeHtml(primary.resolved.outcome.nextAttempt.id)}">Começar por 5 min</button><button class="secondary-btn" type="button" data-today-primary-rehearse="${escapeHtml(primary.resolved.outcome.id)}">Ensaiar tentativa</button><button class="quiet-btn" type="button" data-today-primary-configure="${escapeHtml(primary.resolved.outcome.id)}">Ajustar sessão</button><button class="quiet-btn" type="button" data-today-open-capability="${escapeHtml(primary.resolved.outcome.id)}">Abrir capacidade</button><button class="quiet-btn" type="button" data-today-toggle="${escapeHtml(primary.refKey)}">Concluir no plano</button><button class="quiet-btn remove" type="button" data-today-remove="${escapeHtml(primary.refKey)}">Remover do plano</button></div><p class="session-error" id="todayStartSmallError" role="alert" tabindex="-1" hidden></p>${recallHtml}`;
    content.insertAdjacentHTML('beforeend',returnHtml);
    restoreReturnFocus();return;
  }
  delete content.dataset.todayCapability;
  if (primary.kind === 'action') {
    const ref = primary.ref, item = primary.item, custom = ref.type === 'custom';
    const title = custom ? ref.title : item?.note?.trim() || `Avançar em ${item?.title || 'ação planejada'}`;
    const detail = item ? `${item.title} · ${domainLabels[ref.domain] || 'Plano'}` : 'Ação manual independente';
    const primaryAction = item ? `<button class="primary-btn" type="button" data-today-primary-action data-today-open="${ref.domain}:${ref.itemId}">Abrir ação</button>` : `<button class="primary-btn" type="button" data-today-primary-action data-today-toggle="${escapeHtml(primary.refKey)}">Concluir ação</button>`;
    content.innerHTML = `<div class="today-primary-copy"><div class="eyebrow">Próxima ação do plano</div><h3 id="todayPrimaryHeading">${escapeHtml(title)}</h3><p>${escapeHtml(detail)} · o Executar global apenas traz você até aqui.</p></div><div class="today-primary-actions">${primaryAction}${item ? `<button class="secondary-btn" type="button" data-today-toggle="${escapeHtml(primary.refKey)}">Concluir no plano</button>` : ''}</div>`;
    restoreReturnFocus();return;
  }
  content.innerHTML = `<div class="today-primary-copy"><div class="eyebrow">Comece pelo plano</div><h3 id="todayPrimaryHeading">Escolha a próxima ação</h3><p>Nenhuma ação executável está planejada. Nada será escolhido automaticamente.</p></div><div class="today-primary-actions"><button class="primary-btn" type="button" data-today-custom data-today-primary-action>${icon('plus')}Nova ação</button></div>`;
  restoreReturnFocus();
}

function todayAdjustReturnedAttempt(trigger){
  const primary=todayPrimaryState(),panel=trigger.closest('.today-attempt-return');
  const context=primary.kind==='capability'?capabilityContextModel.selectAttemptReturnContext(primary.resolved.outcome.id,state.data,{today:todayDateKey()}):null;
  if(!context||context.signature!==panel?.dataset.signature){renderToday();todayFocusPrimary(todayPrimaryState());showToast('A tentativa ou os registros do plano mudaram.');return}
  const target=trigger.dataset.todayAttemptAdjust;
  if(target==='keep'){todayDismissedAttemptReturn=context.signature;renderToday();todayFocusPrimary(primary);return}
  if(target==='environment'){
    todayStartCapability(context.capabilityRef.outcomeId,{trigger,expanded:true});
    requestAnimationFrame(()=>{if(document.getElementById('sessionStartDialog')?.open)document.getElementById('ritualQuickSelect')?.focus()});
    todayRestoreAdjustmentFocus(document.getElementById('sessionStartDialog'),context,target);
    return;
  }
  if(CompassoFeatures.execute('capability.openAdjustment',{capabilityRef:context.capabilityRef,target,trigger})===true)todayRestoreAdjustmentFocus(document.getElementById('learningOutcomeDialog'),context,target);
  else showToast('Não foi possível abrir o ajuste desta tentativa.');
}

function todayRestoreAdjustmentFocus(dialog,context,target){
  if(!dialog?.open)return;
  dialog.addEventListener('close',()=>requestAnimationFrame(()=>{
    if(state.view!=='today')return;
    const current=capabilityContextModel.selectAttemptReturnContext(context.capabilityRef.outcomeId,state.data,{today:todayDateKey()});
    const panel=document.querySelector('.today-attempt-return');
    if(current?.signature!==context.signature||panel?.dataset.signature!==context.signature)return;
    // Escape also closes background disclosures; restore the still-valid opener.
    panel.open=true;panel.querySelector(`[data-today-attempt-adjust="${target}"]`)?.focus();
  }),{once:true});
}

function renderToday() {
  const storedPlan = todayPlan();
  const plan = globalThis.CompassoFocusPlanModel?.plan(state.data) ? {...storedPlan,items:storedPlan.items.filter(todayRefInFocus)} : storedPlan;
  const renderedPrimary = todayPrimaryState(plan);
  const activeElement = document.activeElement;
  if (
    activeElement?.closest?.('#todayPrimaryAction') &&
    renderedPrimary.focusSelector &&
    activeElement.matches?.(renderedPrimary.focusSelector)
  ) {
    todayRestorePrimaryFocusAfterRender = true;
  }
  plan.items = plan.items.filter(ref => ref.type === 'custom' || ref.type === 'capability-attempt' || todayItem(ref));
  const completed = plan.items.filter(ref => ref.completedAt).length;
  const journal = todayJournal();
  const dateLabel = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }).format(new Date());
  document.getElementById('todayDateHeading').textContent = `${dateLabel}${journal?.closedAt ? ' · Dia encerrado' : ''}`;
  document.getElementById('todayScore').textContent = `${completed}/${plan.items.length}`;
  document.getElementById('todayBadge').textContent = Math.max(0, plan.items.length - completed) || '';
  const intention = document.getElementById('journalTodayIntention');
  intention.textContent = journal?.intention || 'Defina uma intenção curta para orientar suas escolhas de hoje.';
  intention.classList.toggle('is-empty', !journal?.intention);

  const primary = todayPrimaryState(plan);
  renderTodayPrimary(primary);

  const directions = todayWeeklyDirections();
  document.getElementById('todayDirections').innerHTML = directions.length ? directions.map((label, index) => `<div class="today-direction"><b>${index + 1}</b><span>${escapeHtml(label)}</span></div>`).join('') : '<div class="today-empty">Nenhum foco semanal definido.</div>';

  const decisions = todayPendingDecisions();
  document.getElementById('todayDecisions').innerHTML = decisions.length ? decisions.map(item => `<div class="today-decision"><span>${escapeHtml(item.label)}</span><button type="button" data-today-decision="${item.type}">Resolver</button></div>`).join('') : '<div class="today-empty">Nenhuma decisão pendente agora.</div>';
  document.getElementById('todayProgress').innerHTML = ['reading', 'study', 'goal'].map(domain => { const activeItems = state.data[domain].filter(item => globalThis.CompassoFocusPlanModel?.candidate(state.data,item) ?? ['active', 'planned'].includes(item.status)); const average = activeItems.length ? Math.round(activeItems.reduce((sum, item) => sum + positiveNumber(item.progress), 0) / activeItems.length) : 0; return `<div><strong>${average}%</strong><span>${escapeHtml(domainLabels[domain])} · ${activeItems.length} ativas</span></div>`; }).join('');

  const planAddBtn = document.querySelector('#todayRemainingPlan .today-panel-head [data-today-custom]');
  if (planAddBtn) planAddBtn.hidden = plan.items.length === 0;
  const secondaryItems = plan.items.filter(ref => !primary.refKey || todayRefKey(ref) !== primary.refKey);
  document.getElementById('todayList').innerHTML = secondaryItems.length ? secondaryItems.map(ref => {
    if (ref.type === 'capability-attempt') {
      const normalized = capabilityContextModel.normalizeTodayItem(ref);
      if (!normalized) return '';
      const resolved = capabilityContextModel.resolveCapabilityRef(normalized.capabilityRef,state.data.learningOutcomes || []);
      const key = todayRefKey(normalized), unavailable=!resolved.available, archived=resolved.available&&!resolved.active, stale=resolved.available&&!resolved.current;
      const status=normalized.completedAt?'Concluída no plano':unavailable?'Capacidade indisponível':archived?'Capacidade arquivada':stale?'Tentativa histórica':'Próxima tentativa atual';
      const canStart=resolved.active&&resolved.current&&!normalized.completedAt;
      const futureUse=resolved.current?learningOutcomeModel.futureUsePresentation(resolved.outcome?.nextAttempt?.futureUse):null;
      return `<article class="today-row capability-attempt${normalized.completedAt?' done':''}${unavailable||archived||stale?' unavailable':''}" data-today-capability="${escapeHtml(normalized.capabilityRef.outcomeId)}" tabindex="-1"><button class="today-check" data-today-toggle="${escapeHtml(key)}" aria-label="${normalized.completedAt?'Reabrir':'Concluir'} referência da capacidade">${normalized.completedAt?icon('check'):''}</button><div class="today-row-main"><strong>${escapeHtml(resolved.attemptText)}</strong><span>${escapeHtml(status)}${resolved.outcome?` · ${escapeHtml(resolved.outcome.capability)}`:''}</span>${futureUse?`<span class="today-future-use">Uso pretendido: ${escapeHtml(futureUse.label)}</span>`:''}</div><div class="today-actions">${canStart?`<button class="primary" data-today-start-capability="${escapeHtml(normalized.capabilityRef.outcomeId)}">Configurar sessão</button>`:''}${resolved.available?`<button data-today-open-capability="${escapeHtml(normalized.capabilityRef.outcomeId)}">Abrir capacidade</button>`:`<button disabled aria-disabled="true">Capacidade indisponível</button>`}<button class="remove" data-today-remove="${escapeHtml(key)}">Remover</button></div></article>`;
    }
    const item = todayItem(ref);
    const custom = ref.type === 'custom';
    const action = custom ? ref.title : item.note?.trim() || `Avançar em ${item.title}`;
    const detail = custom ? (item ? `Ação manual · ${item.title} · ${domainLabels[ref.domain]}` : 'Ação manual independente') : `${item.title} · ${domainLabels[ref.domain]} · ${clamp(item.progress)}%`;
    const canStart = item && ['reading', 'study'].includes(ref.domain) && !ref.completedAt;
    const key = todayRefKey(ref);
    return `<article class="today-row ${ref.completedAt ? 'done' : ''} ${custom ? 'custom' : ''}"><button class="today-check" data-today-toggle="${escapeHtml(key)}" aria-label="${ref.completedAt ? 'Reabrir' : 'Concluir'} ação">${ref.completedAt ? icon('check') : ''}</button><div class="today-row-main"><strong>${escapeHtml(action)}</strong><span>${escapeHtml(detail)}</span></div><div class="today-actions">${canStart ? `<button class="primary" data-start-session="${ref.domain}:${ref.itemId}">Iniciar sessão</button>` : ''}${item ? `<button data-today-open="${ref.domain}:${ref.itemId}">Abrir</button>` : ''}<button class="remove" data-today-remove="${escapeHtml(key)}">Remover</button></div></article>`;
  }).join('') : `<div class="today-empty">${primary.kind === 'planning' ? '<strong>Nenhuma ação planejada.</strong><br>Crie uma ação livre ou escolha uma sugestão da fila.' : 'A ação prioritária está destacada acima.'}</div>`;

  const selected = new Set(plan.items.filter(ref => ref.type !== 'custom').map(ref => `${ref.domain}:${ref.itemId}`));
  const candidates = todayAllCandidates().filter(entry => !selected.has(`${entry.domain}:${entry.item.id}`)).slice(0, 6);
  document.getElementById('todayCandidates').innerHTML = candidates.length ? candidates.map(({ item, domain }) => `<article class="today-candidate"><div><strong>${escapeHtml(item.note || item.title)}</strong><span>${escapeHtml(item.title)} · ${escapeHtml(domainLabels[domain])}</span></div><button data-today-add="${domain}:${item.id}">Adicionar</button></article>`).join('') : '<div class="today-empty">Todas as frentes disponíveis já estão no plano.</div>';
}

async function todaySaveCapabilityChange(key,mutation,message){
  const previous=state.data,candidate=typeof structuredClone==='function'?structuredClone(state.data):JSON.parse(JSON.stringify(state.data));
  const date=todayDateKey(),plan=(candidate.dailyPlans||[]).find(item=>item.date===date),ref=plan?.items?.find(item=>todayRefKey(item)===key);
  if(!plan||!ref)return false;
  mutation(plan,ref);plan.updatedAt=new Date().toISOString();state.data=candidate;
  if(await saveData(message))return true;
  state.data=previous;try{await window.CompassoStorage.save(STORAGE_KEY,previous)}catch{}renderAll();showToast('Não foi possível salvar o plano de Hoje.');return false;
}

function todayOpenCapability(outcomeId){
  const outcome=(state.data.learningOutcomes||[]).find(item=>item.id===outcomeId);if(!outcome)return;
  learningOutcomeRuntime.mode=outcome.status==='archived'?'archived':'active';switchView('capabilities');outcomeRender();requestAnimationFrame(()=>document.querySelector(`[data-outcome-card="${CSS.escape(outcomeId)}"]`)?.focus?.());
}
function todayStartCapability(outcomeId,{immediate=false,trigger=null,expanded=false}={}){
  const outcome=(state.data.learningOutcomes||[]).find(item=>item.id===outcomeId),ref=learningOutcomeModel.createExecutionContext(outcome);
  if(!ref){showToast('A capacidade ou tentativa atual não está disponível');return}
  const payload={domain:'learningOutcome',itemId:outcome.id,options:{learningContext:ref,resources:learningOutcomeModel.resolveRefs(outcome,{study:state.data.study||[],reading:state.data.reading||[]})},trigger};
  return CompassoFeatures.execute(immediate?'session.startDefault':'session.openConfiguration',{...payload,expanded});
}

async function todayStartSmall(outcomeId,attemptId,trigger){
  if(todayStartSmallBusy)return false;
  const primary=todayPrimaryState();
  if(primary.kind!=='capability'||primary.resolved.outcome.id!==outcomeId||primary.resolved.outcome.nextAttempt.id!==attemptId){renderToday();showToast('A tentativa mudou ou não está mais disponível.');return false}
  const options=todayCapabilitySessionOptions(primary.resolved.outcome);
  if(!options)return false;
  const error=document.getElementById('todayStartSmallError');if(error){error.hidden=true;error.textContent=''}
  todayStartSmallBusy=true;if(trigger)trigger.disabled=true;
  const persisted=await Promise.resolve(CompassoFeatures.execute('session.startSmallConfirmed',{domain:'learningOutcome',itemId:outcomeId,options,trigger}));
  todayStartSmallBusy=false;if(trigger?.isConnected)trigger.disabled=false;
  if(persisted===true)return true;
  if(state.view==='today'){
    const target=document.getElementById('todayStartSmallError');if(target){target.textContent='Não foi possível iniciar os cinco minutos. Tente novamente.';target.hidden=false;target.focus()}
  }
  return false;
}

function todaySetRehearsalError(message=''){
  const target=document.getElementById('todayRehearsalError');if(!target)return;
  target.textContent=message;target.hidden=!message;
}
function todayClearRehearsalFields(){
  for(const id of todayRehearsalFieldIds){const field=document.getElementById(id);if(field)field.value=''}
}
function todaySetRehearsalBusy(busy){
  todayRehearsalRuntime.starting=Boolean(busy);
  document.querySelectorAll('#todayRehearsalDialog [data-today-rehearsal-action]').forEach(control=>{control.disabled=Boolean(busy)});
}
function todayDiscardRehearsal({close=true,preservePending=false}={}){
  const dialog=document.getElementById('todayRehearsalDialog');
  const pending=preservePending&&todayRehearsalRuntime.starting;
  todaySetRehearsalBusy(pending);todayClearRehearsalFields();todaySetRehearsalError('');
  Object.assign(todayRehearsalRuntime,{outcomeId:null,attemptId:null,refKey:null,trigger:null,starting:pending,abandoned:pending});
  if(close&&dialog?.open)dialog.close();
}
function todayOpenRehearsal(outcomeId,trigger=null){
  if(todayRehearsalRuntime.starting)return false;
  const primary=todayPrimaryState();
  if(primary.kind!=='capability'||primary.resolved.outcome.id!==outcomeId){showToast('A capacidade ou tentativa atual não está disponível');return false}
  const context=learningOutcomeModel.createExecutionContext(primary.resolved.outcome);
  if(!context)return false;
  todayDiscardRehearsal({close:false});
  Object.assign(todayRehearsalRuntime,{outcomeId,attemptId:context.attemptId,refKey:primary.refKey,trigger:trigger||document.activeElement,starting:false});
  const summary=document.getElementById('todayRehearsalContext');if(summary)summary.textContent=`${primary.resolved.outcome.capability} · ${primary.resolved.attemptText}`;
  const dialog=document.getElementById('todayRehearsalDialog');dialog._dsOpener=todayRehearsalRuntime.trigger;
  if(!dialog.open)dialog.showModal();
  requestAnimationFrame(()=>document.getElementById('todayRehearsalResult')?.focus());
  return true;
}
function todayCurrentRehearsalPayload(){
  const current=todayRehearsalRuntime,primary=todayPrimaryState();
  if(state.view!=='today'||!current.outcomeId||primary.kind!=='capability'||primary.resolved.outcome.id!==current.outcomeId||primary.resolved.outcome.nextAttempt?.id!==current.attemptId||primary.refKey!==current.refKey)return null;
  const options=todayCapabilitySessionOptions(primary.resolved.outcome);
  return options?{domain:'learningOutcome',itemId:primary.resolved.outcome.id,options,trigger:document.getElementById('todayRehearsalSubmit')||current.trigger}:null;
}
async function todayStartFromRehearsal({skip=false}={}){
  if(todayRehearsalRuntime.starting)return false;
  const payload=todayCurrentRehearsalPayload();
  if(!payload){todayDiscardRehearsal();renderToday();requestAnimationFrame(()=>todayFocusPrimary(todayPrimaryState()));showToast('A tentativa mudou ou não está mais disponível.');return false}
  if(skip)todayClearRehearsalFields();
  todaySetRehearsalError('');todaySetRehearsalBusy(true);
  const persisted=await Promise.resolve(CompassoFeatures.execute('session.startDefaultConfirmed',payload));
  if(todayRehearsalRuntime.abandoned){todayDiscardRehearsal({close:false});return persisted===true}
  if(persisted===true){todayDiscardRehearsal();return true}
  todaySetRehearsalBusy(false);todaySetRehearsalError('Não foi possível iniciar a sessão. Tente novamente ou cancele o ensaio.');
  requestAnimationFrame(()=>{if(state.view==='today'&&document.getElementById('todayRehearsalDialog')?.open)document.getElementById('todayRehearsalError')?.focus()});
  return false;
}

function openTodayDialog() {
  const options = todayAllCandidates().map(({ item, domain }) => `<option value="${domain}:${item.id}">${escapeHtml(domainLabels[domain])} · ${escapeHtml(item.title)}</option>`).join('');
  document.getElementById('todayActionLink').innerHTML = `<option value="">Sem vínculo</option>${options}`;
  document.getElementById('todayActionTitle').value = '';
  document.getElementById('todayDialog').showModal();
  document.getElementById('todayActionTitle').focus();
}

function saveTodayCustomAction() {
  const title = document.getElementById('todayActionTitle').value.trim();
  if (!title) return;
  const link = document.getElementById('todayActionLink').value;
  const [domain, itemId] = link ? link.split(':') : [null, null];
  todayPlan().items.push({ id: `a${Date.now()}${Math.random().toString(36).slice(2, 6)}`, type: 'custom', title, domain, itemId, completedAt: null, createdAt: new Date().toISOString() });
  document.getElementById('todayDialog').close();
  todaySave('Ação adicionada ao dia');
}

function todaySave(message) {
  todayPlan().updatedAt = new Date().toISOString();
  saveData(message);
}

todayInstallUi();
CompassoFeatures.selector('today.primaryState',todayPrimaryState);
CompassoFeatures.command('today.executePrimary',todayExecutePrimary);
CompassoFeatures.command('today.openPrimary',todayOpenPrimary);
CompassoFeatures.register('today',{order:10,afterRender:renderToday});
CompassoFeatures.on('view:changed',({view})=>{
  if(view==='today'){renderToday();return}
  todayDismissedAttemptReturn=null;
  const dialog=document.getElementById('todayRehearsalDialog');
  // The abandoned opener is hidden; the route owns focus, not this preflight.
  if(dialog)delete dialog._dsOpener;
  todayDiscardRehearsal({preservePending:true});
});
CompassoFeatures.on('render:after',()=>{
  if (!todayRestorePrimaryFocusAfterRender) return;
  todayRestorePrimaryFocusAfterRender = false;
  if (state.view !== 'today') return;
  todayFocusPrimary(todayPrimaryState());
});

document.getElementById('todayForm').addEventListener('submit', event => { event.preventDefault(); saveTodayCustomAction(); });
document.getElementById('todayRehearsalForm').addEventListener('submit',event=>{event.preventDefault();void todayStartFromRehearsal()});
document.getElementById('todayRehearsalDialog').addEventListener('cancel',event=>{event.preventDefault();if(!todayRehearsalRuntime.starting)todayDiscardRehearsal()});
document.getElementById('todayRehearsalDialog').addEventListener('close',()=>todayDiscardRehearsal({close:false,preservePending:true}));
document.addEventListener('click', event => {
  const attemptAdjustment=event.target.closest('[data-today-attempt-adjust]');if(attemptAdjustment)todayAdjustReturnedAttempt(attemptAdjustment);
  if (event.target.closest('[data-today-custom]')) openTodayDialog();
  if (event.target.closest('[data-today-close]')) document.getElementById('todayDialog').close();
  const add = event.target.closest('[data-today-add]');
  if (add) {
    const [domain, itemId] = add.dataset.todayAdd.split(':');
    const plan = todayPlan();
    if (!plan.items.some(ref => ref.type !== 'custom' && ref.domain === domain && ref.itemId === itemId)) plan.items.push({ domain, itemId, completedAt: null });
    todaySave('Ação adicionada ao dia');
  }
  const toggle = event.target.closest('[data-today-toggle]');
  if (toggle) {
    const ref = todayPlan().items.find(candidate => todayRefKey(candidate) === toggle.dataset.todayToggle);
    if(ref?.type==='capability-attempt')todaySaveCapabilityChange(toggle.dataset.todayToggle,(_plan,item)=>{item.completedAt=item.completedAt?null:new Date().toISOString()},ref.completedAt?'Referência reaberta':'Referência concluída');
    else{if (ref) ref.completedAt = ref.completedAt ? null : new Date().toISOString();todaySave(ref?.completedAt ? 'Ação concluída' : 'Ação reaberta');}
  }
  const remove = event.target.closest('[data-today-remove]');
  if (remove) {
    const plan = todayPlan();
    const ref=plan.items.find(item=>todayRefKey(item)===remove.dataset.todayRemove);
    if(ref?.type==='capability-attempt')todaySaveCapabilityChange(remove.dataset.todayRemove,(candidate)=>{candidate.items=candidate.items.filter(item=>todayRefKey(item)!==remove.dataset.todayRemove)},'Referência removida de Hoje');
    else{plan.items = plan.items.filter(ref => todayRefKey(ref) !== remove.dataset.todayRemove);todaySave('Ação removida do dia');}
  }
  const openCapability=event.target.closest('[data-today-open-capability]');if(openCapability)todayOpenCapability(openCapability.dataset.todayOpenCapability);
  const openEvidence=event.target.closest('[data-today-open-evidence]');
  if(openEvidence){
    const primary=todayPrimaryState(),outcomeId=openEvidence.dataset.todayEvidenceOutcome,evidenceId=openEvidence.dataset.todayOpenEvidence;
    const current=primary.kind==='capability'&&primary.resolved.outcome.id===outcomeId?capabilityContextModel.selectRecentEvidence(outcomeId,state.data):null;
    if(!current||current.evidenceId!==evidenceId){renderToday();todayFocusPrimary(todayPrimaryState());showToast('Esta evidência relacionada não está mais disponível.');}
    else if(CompassoFeatures.execute('capability.openEvidence',{outcomeId,evidenceId,trigger:openEvidence})!==true){todayOpenPrimary({outcomeId});showToast('Não foi possível abrir esta evidência.');}
  }
  const startCapability=event.target.closest('[data-today-start-capability]');if(startCapability)todayStartCapability(startCapability.dataset.todayStartCapability,{trigger:startCapability});
  const primaryStart=event.target.closest('[data-today-primary-start]');if(primaryStart)todayStartCapability(primaryStart.dataset.todayPrimaryStart,{immediate:true,trigger:primaryStart});
  const primarySmall=event.target.closest('[data-today-primary-small]');if(primarySmall)void todayStartSmall(primarySmall.dataset.todayPrimarySmall,primarySmall.dataset.todaySmallAttempt,primarySmall);
  const primaryRehearse=event.target.closest('[data-today-primary-rehearse]');if(primaryRehearse)todayOpenRehearsal(primaryRehearse.dataset.todayPrimaryRehearse,primaryRehearse);
  const primaryConfigure=event.target.closest('[data-today-primary-configure]');if(primaryConfigure)todayStartCapability(primaryConfigure.dataset.todayPrimaryConfigure,{trigger:primaryConfigure,expanded:true});
  const rehearsalCancel=event.target.closest('[data-today-rehearsal-cancel]');if(rehearsalCancel&&!todayRehearsalRuntime.starting)todayDiscardRehearsal();
  const rehearsalSkip=event.target.closest('[data-today-rehearsal-skip]');if(rehearsalSkip)void todayStartFromRehearsal({skip:true});
  const open = event.target.closest('[data-today-open]');
  if (open) {
    const [domain, itemId] = open.dataset.todayOpen.split(':');
    switchView(domain);
    setTimeout(() => document.querySelector(`[data-edit="${domain}:${itemId}"]`)?.closest('.item-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  }
  const resume = event.target.closest('[data-today-resume]');
  if (resume?.dataset.todayResume === 'deep') CompassoFeatures.execute('deep-work.resume',{trigger:resume});
  else if (resume) CompassoFeatures.execute('session.resume',{trigger:resume});
  const decision = event.target.closest('[data-today-decision]');
  if (decision?.dataset.todayDecision === 'weekly') CompassoFeatures.execute('weekly.openDecision',{trigger:decision});
  if (decision?.dataset.todayDecision === 'weakness') {
    if (globalThis.CompassoInformationArchitecture?.open) globalThis.CompassoInformationArchitecture.open('weakness');
    else switchView('weakness');
  }
  if (event.target.closest('[data-today-intention-edit]')) {
    const form = document.getElementById('todayIntentionInlineForm');
    const input = document.getElementById('todayIntentionInput');
    if (form && input) {
      form.hidden = false;
      input.value = todayJournal()?.intention || '';
      input.focus();
    }
  }
  if (event.target.closest('[data-today-intention-cancel]')) {
    const form = document.getElementById('todayIntentionInlineForm');
    if (form) form.hidden = true;
  }
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'todayIntentionInlineForm') return;
  event.preventDefault();
  const input = document.getElementById('todayIntentionInput');
  const value = input?.value.trim().slice(0, 240) || '';
  state.data.dailyJournals = state.data.dailyJournals && typeof state.data.dailyJournals === 'object' ? state.data.dailyJournals : {};
  const key = todayDateKey();
  const existing = state.data.dailyJournals[key] || { date: key, intention: '', entryIds: [] };
  state.data.dailyJournals[key] = { ...existing, intention: value, updatedAt: new Date().toISOString() };
  event.target.hidden = true;
  saveData(value ? 'Intenção de hoje salva' : 'Intenção de hoje limpa');
});

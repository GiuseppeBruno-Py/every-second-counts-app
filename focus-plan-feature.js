/* Compasso · Plano de foco e limite WIP */
(function(){
  const model = globalThis.CompassoFocusPlanModel;
  const field = (value) => escapeHtml(value || '');
  const dateLabel = (value) => typeof value === 'string' ? value.split('-').reverse().join('/') : '';
  const sessionActive = () => typeof executionActive === 'function' && executionActive();
  let renderedMarkup;

  function laneMarkup(lane, records){
    const items = records.filter(item => item.focusPlanItem.lane === lane.id);
    const active = items.filter(item => item.status === 'active');
    const next = items.filter(item => ['planned', 'paused'].includes(item.status))
      .sort((a, b) => String(a.focusPlanItem.startDate || '').localeCompare(b.focusPlanItem.startDate || ''))[0];
    const activeItems = active.map(item => `<li>${field(item.title)} <small>· ${field(dateLabel(item.focusPlanItem.dueDate))}</small></li>`).join('');
    return `
      <li class="focus-plan-lane">
        <header><h3>${field(lane.label)}</h3><span aria-label="${active.length} de ${lane.limit} vagas ocupadas">${active.length}/${lane.limit}</span></header>
        ${activeItems ? `<ul>${activeItems}</ul>` : ''}
        ${!active.length && !next ? '<p>Sem atividades pendentes</p>' : ''}
        ${next ? `<p>A seguir · <strong>${field(next.title)}</strong> · ${field(dateLabel(next.focusPlanItem.startDate))}</p>` : ''}
      </li>`;
  }

  function render(){
    const host = document.getElementById('focusPlanPanel');
    if (!host) return;
    const frontGrid = document.querySelector('#frontsView [data-ia-grid="fronts"]');
    if (frontGrid && host.parentElement !== frontGrid.parentElement) frontGrid.before(host);
    const plan = model.plan(state.data);
    const open = host.querySelector('details')?.open;
    const records = plan ? model.rows(state.data).map(({item}) => item).filter(item => model.belongs(state.data, item)) : [];
    const markup = `
      <header class="focus-plan-head">
        <div>
          <h2 id="focusPlanTitle">${plan ? field(plan.title) : 'Plano de foco'}</h2>
          <p>${plan ? `${model.activeCount(state.data)} de ${plan.maxActive} vagas ocupadas` : 'Importe um plano com trilhas, prazos e limites de atividades em andamento.'}</p>
        </div>
        <div class="focus-plan-actions">
          <button class="secondary-btn" type="button" data-focus-import>${plan ? 'Atualizar plano' : 'Importar plano JSON'}</button>
          ${plan ? '<button class="quiet-btn" type="button" data-focus-off>Desativar foco</button>' : ''}
        </div>
      </header>
      ${plan ? `<details class="focus-plan-lanes">
        <summary>Ver trilhas (${plan.lanes.length})</summary>
        <ul class="focus-plan-grid">${plan.lanes.map(lane => laneMarkup(lane, records)).join('')}</ul>
      </details>` : ''}`;
    if (renderedMarkup === markup) return;
    renderedMarkup = markup;
    host.innerHTML = markup;
    if (open && plan) host.querySelector('details').open = true;
  }

  function afterGrid(domain){
    const grid = document.getElementById(domain + 'Grid');
    if (!grid) return;
    const plan = model.plan(state.data);
    let bar = grid.parentElement.querySelector('[data-focus-history-section="' + domain + '"]');
    const showHistory = Boolean(state.focusPlanShowHistory?.[domain]);
    const hasHistory = plan && domain !== 'reading' && state.data[domain].some(item => !model.belongs(state.data, item));
    if (hasHistory) {
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'focus-plan-history';
        bar.dataset.focusHistorySection = domain;
        grid.before(bar);
      }
      bar.innerHTML = `<button type="button" class="secondary-btn" data-focus-history="${domain}" aria-pressed="${showHistory}">Incluir histórico</button>`;
    } else {
      bar?.remove();
    }
    if (!plan) return;
    const byId = new Map(state.data[domain].map(item => [String(item.id), item]));
    for (const card of grid.querySelectorAll('[data-item-id]')) {
      const item = byId.get(card.dataset.itemId);
      if (!item || !model.belongs(state.data, item)) continue;
      const meta = item.focusPlanItem;
      const dates = [
        ['Início sugerido', dateLabel(meta.startDate)],
        [meta.exam ? 'Prova' : 'Prazo', dateLabel(meta.dueDate)],
        ['Acesso até', dateLabel(meta.expiresOn)],
        ['Carga planejada', meta.targetHours > 0 ? formatNumber(meta.targetHours) + ' h' : '']
      ];
      card.querySelector('.item-head-editorial')?.insertAdjacentHTML('afterend', `
        <div class="focus-plan-item">
          <ul>${dates.filter(([, value]) => value).map(([label, value]) => `<li>${label} <strong>${field(value)}</strong></li>`).join('')}</ul>
          ${meta.note ? `<details><summary>Orientações do plano</summary><p>${field(meta.note)}</p></details>` : ''}
        </div>`);
      if (meta.note && item.note === meta.note) card.querySelector('.item-note')?.remove();
      if (['planned', 'paused', 'active'].includes(item.status)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.focusTransition = domain + ':' + item.id;
        button.textContent = item.status === 'active' ? 'Pausar atividade' : 'Ativar no plano';
        card.querySelector('.card-actions')?.appendChild(button);
      }
    }
  }

  async function persist(data){
    const previous = state.data;
    normalizeData(data);
    return window.CompassoStorage.replace(STORAGE_KEY, data, (candidate) => {
      state.data = candidate;
      try {
        renderAll();
      } catch (error) {
        state.data = previous;
        renderAll();
        throw error;
      }
    });
  }

  function install(){
    const host = document.createElement('section');
    host.id = 'focusPlanPanel';
    host.className = 'panel';
    host.setAttribute('aria-labelledby', 'focusPlanTitle');
    document.getElementById('overviewView')?.prepend(host);

    const input = document.createElement('input');
    input.id = 'focusPlanInput';
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    document.body.appendChild(input);

    const dialog = document.createElement('dialog');
    dialog.id = 'focusPlanImportDialog';
    dialog.setAttribute('aria-labelledby', 'focusPlanImportTitle');
    dialog.innerHTML = `
      <form>
        <header class="modal-head"><h2 id="focusPlanImportTitle">Revisar plano de foco</h2></header>
        <div class="modal-body">
          <strong data-focus-preview-title></strong>
          <p data-focus-preview-counts></p>
          <p>Suas leituras continuam na biblioteca. Estudos e metas fora do plano ficam disponíveis no histórico.</p>
          <p data-focus-import-status role="status" tabindex="-1"></p>
        </div>
        <footer class="modal-foot focus-plan-actions">
          <button type="button" class="secondary-btn" data-focus-cancel autofocus>Cancelar</button>
          <button type="submit" class="primary-btn">Aplicar plano</button>
        </footer>
      </form>`;
    document.body.appendChild(dialog);

    const cancel = dialog.querySelector('[data-focus-cancel]');
    const apply = dialog.querySelector('button[type="submit"]');
    const status = dialog.querySelector('[data-focus-import-status]');
    let spec = null;
    let busy = false;
    let readingFile = false;
    const restoreFocus = () => document.querySelector('#focusPlanPanel [data-focus-import]')?.focus({preventScroll:true});
    const setPreview = ({changes}) => {
      dialog.querySelector('[data-focus-preview-counts]').textContent =
        `${spec.items.length} itens em ${spec.lanes.length} trilhas · ${changes.created} novos · ${changes.matched} vinculados · ${changes.paused} pausados`;
    };

    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file || readingFile || dialog.open) return;
      if (file.size > 1024 * 1024) return showToast('Arquivo muito grande para um plano.');
      readingFile = true;
      try {
        const imported = model.validate(JSON.parse(await file.text()));
        if (sessionActive()) return showToast('Encerre a sessão em andamento antes de importar.');
        const preview = model.importPlan(state.data, imported);
        spec = imported;
        dialog.querySelector('[data-focus-preview-title]').textContent = spec.title;
        setPreview(preview);
        status.textContent = '';
        dialog.showModal();
      } catch (error) {
        showToast('Plano não importado: ' + error.message);
        restoreFocus();
      } finally {
        readingFile = false;
      }
    });

    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    dialog.addEventListener('close', () => {
      spec = null;
      restoreFocus();
    });
    cancel.addEventListener('click', () => dialog.close());
    dialog.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      if (!spec || busy) return;
      if (sessionActive()) {
        status.textContent = 'Encerre a sessão em andamento antes de importar.';
        return;
      }
      busy = apply.disabled = cancel.disabled = true;
      status.textContent = 'Salvando plano…';
      const history = state.focusPlanShowHistory;
      try {
        const next = model.importPlan(state.data, spec);
        setPreview(next);
        state.focusPlanShowHistory = {};
        if (!await persist(next.data)) {
          state.focusPlanShowHistory = history;
          status.textContent = 'Não foi possível salvar. Seus dados atuais foram preservados.';
          return;
        }
        dialog.close();
        showToast('Plano de foco importado');
      } catch (error) {
        state.focusPlanShowHistory = history;
        status.textContent = error.code === 'storage-rollback-failed'
          ? 'A recuperação local não pôde ser confirmada. Mantenha esta tela aberta.'
          : 'Plano não importado: ' + error.message;
      } finally {
        busy = apply.disabled = cancel.disabled = false;
        if (dialog.open) status.focus({preventScroll:true});
      }
    });

    CompassoFeatures.action('[data-focus-import]', () => input.click());
    CompassoFeatures.action('[data-focus-history]', ({target}) => {
      const domain = target.dataset.focusHistory;
      state.focusPlanShowHistory ||= {};
      state.focusPlanShowHistory[domain] = !state.focusPlanShowHistory[domain];
      renderAll();
      document.querySelector(`[data-focus-history="${domain}"]`)?.focus({preventScroll:true});
    });
    CompassoFeatures.action('[data-focus-off]', async () => {
      if (!model.plan(state.data) || !confirm('Desativar foco e voltar a mostrar todos os estudos e metas?')) return;
      const next = structuredClone(state.data);
      next.focusPlan.enabled = false;
      next.focusPlan.updatedAt = new Date().toISOString();
      try {
        showToast(await persist(next) ? 'Modo de foco desativado' : 'Não foi possível desativar o foco.');
      } catch {
        showToast('Não foi possível confirmar a desativação do foco.');
      }
      restoreFocus();
    });
    CompassoFeatures.action('[data-focus-transition]', async ({target}) => {
      const [domain,id] = target.dataset.focusTransition.split(':');
      const item = state.data[domain]?.find(i => i.id === id);
      if (!item) return;
      if (item.status === 'active') {
        if (sessionActive()) return showToast('Encerre a sessão atual antes de pausar.');
        item.status = 'paused';
      } else {
        const check = model.canActivate(state.data, item, domain);
        if (!check.ok) return showToast(check.reason);
        item.status = 'active';
      }
      item.updatedAt = new Date().toISOString();
      await saveData('Status atualizado');
    });
    model.reconcile(state.data);
  }

  CompassoFeatures.register('focus-plan', {order:15,install,afterRender:render,afterGrid});
})();

/* Compasso · Rituais Calmos (Orçamento diário em Hoje e Revisão semanal em 3 passos) */
(function(root) {
  const model = root.CompassoCalmRitualsModel;
  const runtime = root.CompassoFeatures;
  if (!model || !runtime) return;

  const CAPACITY_KEY = 'compasso.dailyCapacity.v1';
  const ritualState = { weeklyStep: 1 };
  const esc = v => typeof escapeHtml === 'function'
    ? escapeHtml(String(v ?? ''))
    : String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const iconSvg = name => `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;

  function readCapacity() {
    try {
      const saved = Number(localStorage.getItem(CAPACITY_KEY));
      if ([120, 180, 240, 360, 480].includes(saved)) return saved;
    } catch {}
    return model.DEFAULT_CAPACITY_MINUTES;
  }

  function writeCapacity(minutes) {
    try { localStorage.setItem(CAPACITY_KEY, String(minutes)); } catch {}
  }

  function renderTodayWorkloadBar() {
    const planPanel = document.getElementById('todayRemainingPlan');
    const list = document.getElementById('todayList');
    if (!planPanel || !list || typeof todayPlan !== 'function') return;

    let bar = document.getElementById('todayWorkloadBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'todayWorkloadBar';
      bar.className = 'today-workload';
      list.before(bar);
    }

    const plan = todayPlan();
    const capacity = readCapacity();
    const wl = model.computeDailyWorkload(plan.items, state.data, capacity);

    bar.dataset.tone = wl.tone;
    bar.innerHTML = `
      <div class="today-workload-top">
        <div class="today-workload-copy">
          <strong>Carga do dia · ${esc(wl.summary)}</strong>
          <span>${esc(wl.guidance)}</span>
        </div>
        <label class="today-workload-cap">
          <span>Capacidade</span>
          <select id="todayCapacitySelect" aria-label="Capacidade diária de foco">
            ${[120, 180, 240, 360, 480].map(m => `<option value="${m}" ${m === capacity ? 'selected' : ''}>${model.formatMinutes(m)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="today-workload-track" aria-hidden="true"><span style="width:${wl.percent}%"></span></div>
    `;
  }

  function priorityOptionsHtml(selectedValue = '') {
    const active = ['reading', 'study', 'goal'].flatMap(domain =>
      (state.data[domain] || [])
        .filter(item => item.status !== 'done')
        .map(item => ({ title: item.title, label: `${domainLabels[domain]} · ${item.title}` }))
    );
    return `<option value="">Escolher prioridade…</option>${active.map(opt => `<option value="${esc(opt.title)}" ${opt.title === selectedValue ? 'selected' : ''}>${esc(opt.label)}</option>`).join('')}`;
  }

  function renderCalmWeekly() {
    const weeklyShell = document.querySelector('#weeklyView .weekly-shell');
    const hero = weeklyShell?.querySelector('.weekly-hero');
    if (!weeklyShell || !hero || typeof weeklyRange !== 'function') return;

    let card = document.getElementById('calmWeeklyRitual');
    if (!card) {
      card = document.createElement('section');
      card.id = 'calmWeeklyRitual';
      card.className = 'calm-weekly';
      hero.after(card);
    }

    const offset = typeof weeklyRuntime === 'object' ? (weeklyRuntime.offset || 0) : 0;
    const range = weeklyRange(offset);
    if (typeof executionSyncAll === 'function') executionSyncAll();
    const snap = model.buildCalmWeeklySnapshot(state.data, range);
    const existingReview = (state.data.weeklyReviews || []).find(r => r.weekStart === range.key) || null;
    const focusList = Array.isArray(existingReview?.priorities) && existingReview.priorities.length
      ? existingReview.priorities
      : (state.data.focus || []);

    let stepBody = '';
    if (ritualState.weeklyStep === 1) {
      stepBody = `
        <div class="cw-kpis">
          <div class="cw-kpi"><span>Tempo focado</span><strong>${esc(snap.focusedLabel)}</strong><small>${snap.sessionsCount} ${snap.sessionsCount === 1 ? 'sessão' : 'sessões'}</small></div>
          <div class="cw-kpi"><span>Plano diário</span><strong>${snap.completedActions}/${snap.plannedActions}</strong><small>${snap.completionRate}% concluídas</small></div>
          <div class="cw-kpi"><span>Leitura ativa</span><strong>${snap.weeklyHighlights}</strong><small>grifos${snap.weeklyMangaVolumes ? ` · ${snap.weeklyMangaVolumes} vol(s) mangá` : ''}</small></div>
          <div class="cw-kpi"><span>Erros abertos</span><strong>${snap.openErrorsCount}</strong><small>no Caderno de erros</small></div>
        </div>
        <div class="cw-step-foot">
          <span class="cw-hint">Observe os fatos sem culpa antes de decidir o próximo ciclo.</span>
          <button type="button" class="primary-btn" data-cw-step="2">Próximo: Decidir pendências →</button>
        </div>
      `;
    } else if (ritualState.weeklyStep === 2) {
      stepBody = `
        ${snap.unfinished.length ? `
          <div class="cw-unfinished-list">
            ${snap.unfinished.map(item => `
              <article class="cw-unfinished-row">
                <div><strong>${esc(item.title)}</strong><span>Planejada em ${esc(item.date)}</span></div>
                <button type="button" class="secondary-btn" data-cw-carry="${esc(item.type)}:${esc(item.domain || '')}:${esc(item.itemId || '')}:${esc(item.title)}">→ Levar para Hoje</button>
              </article>
            `).join('')}
          </div>
        ` : '<div class="cw-empty">Nenhuma pendência inacabada nesta semana. Caminho limpo!</div>'}
        <div class="cw-step-foot">
          <button type="button" class="quiet-btn" data-cw-step="1">← Voltar</button>
          <button type="button" class="primary-btn" data-cw-step="3">Próximo: Escolher prioridades →</button>
        </div>
      `;
    } else {
      stepBody = `
        <form class="cw-close-form" id="cwQuickCloseForm">
          <label>Principal aprendizado ou ajuste para a próxima semana
            <textarea id="cwDecisionInput" rows="2" maxlength="600" placeholder="O que funcionou bem e o que vale ajustar na semana que vem?">${esc(existingReview?.decision || existingReview?.wins || '')}</textarea>
          </label>
          <div class="cw-priorities">
            <label>Prioridade 1<select id="cwPrio1">${priorityOptionsHtml(focusList[0] || '')}</select></label>
            <label>Prioridade 2<select id="cwPrio2">${priorityOptionsHtml(focusList[1] || '')}</select></label>
            <label>Prioridade 3<select id="cwPrio3">${priorityOptionsHtml(focusList[2] || '')}</select></label>
          </div>
          <div class="cw-step-foot">
            <button type="button" class="quiet-btn" data-cw-step="2">← Voltar</button>
            <button type="submit" class="primary-btn">${iconSvg('check')}${existingReview ? 'Atualizar revisão da semana' : 'Concluir revisão calma'}</button>
          </div>
        </form>
      `;
    }

    card.innerHTML = `
      <div class="cw-head">
        <div>
          <div class="eyebrow">Ritual semanal calmo · 3 passos</div>
          <h3>Feche a semana em 2 minutos</h3>
        </div>
        <div class="cw-stepper" role="tablist" aria-label="Etapas da revisão calma">
          <button type="button" class="cw-step-btn${ritualState.weeklyStep === 1 ? ' active' : ''}" data-cw-step="1" aria-selected="${ritualState.weeklyStep === 1}">1. Olhar para trás</button>
          <button type="button" class="cw-step-btn${ritualState.weeklyStep === 2 ? ' active' : ''}" data-cw-step="2" aria-selected="${ritualState.weeklyStep === 2}">2. Pendências (${snap.unfinished.length})</button>
          <button type="button" class="cw-step-btn${ritualState.weeklyStep === 3 ? ' active' : ''}" data-cw-step="3" aria-selected="${ritualState.weeklyStep === 3}">3. Prioridades</button>
        </div>
      </div>
      <div class="cw-body">${stepBody}</div>
    `;
  }

  function install() {
    document.addEventListener('change', event => {
      if (event.target.id === 'todayCapacitySelect') {
        writeCapacity(Number(event.target.value));
        renderTodayWorkloadBar();
      }
    });

    document.addEventListener('click', event => {
      const stepBtn = event.target.closest('[data-cw-step]');
      if (stepBtn) {
        ritualState.weeklyStep = Number(stepBtn.dataset.cwStep) || 1;
        renderCalmWeekly();
        return;
      }

      const carryBtn = event.target.closest('[data-cw-carry]');
      if (carryBtn && typeof todayPlan === 'function') {
        const parts = carryBtn.dataset.cwCarry.split(':');
        const [type, domain, itemId, ...titleParts] = parts;
        const title = titleParts.join(':');
        const plan = todayPlan();
        if (type === 'custom') {
          if (!plan.items.some(x => x.type === 'custom' && x.title === title)) {
            plan.items.push({ id: `act${Date.now()}`, type: 'custom', title, domain: domain || null, itemId: itemId || null, completedAt: null });
            saveData('Pendência levada para Hoje');
          } else showToast('Esta ação já está no plano de Hoje.');
        } else if (domain && itemId) {
          if (!plan.items.some(x => x.type !== 'custom' && x.domain === domain && x.itemId === itemId)) {
            plan.items.push({ domain, itemId, completedAt: null });
            saveData('Frente levada para Hoje');
          } else showToast('Esta frente já está no plano de Hoje.');
        }
      }
    });

    document.addEventListener('submit', event => {
      if (event.target.id !== 'cwQuickCloseForm') return;
      event.preventDefault();
      if (typeof weeklyRange !== 'function') return;
      const offset = typeof weeklyRuntime === 'object' ? (weeklyRuntime.offset || 0) : 0;
      const range = weeklyRange(offset);
      const decision = document.getElementById('cwDecisionInput')?.value.trim() || '';
      const priorities = [
        document.getElementById('cwPrio1')?.value || '',
        document.getElementById('cwPrio2')?.value || '',
        document.getElementById('cwPrio3')?.value || ''
      ].filter(Boolean);
      const uniquePrios = [...new Set(priorities)];

      state.data.weeklyReviews = Array.isArray(state.data.weeklyReviews) ? state.data.weeklyReviews : [];
      const existing = state.data.weeklyReviews.find(r => r.weekStart === range.key);
      const now = new Date().toISOString();
      if (existing) {
        if (decision) existing.decision = decision;
        if (uniquePrios.length) existing.priorities = uniquePrios;
        existing.updatedAt = now;
      } else {
        state.data.weeklyReviews.unshift({
          id: `wr${Date.now()}`,
          schemaVersion: 2,
          weekStart: range.key,
          wins: decision,
          lessons: '',
          blockers: '',
          decision,
          priorities: uniquePrios,
          quality: null,
          createdAt: now,
          updatedAt: now
        });
      }
      if (uniquePrios.length) state.data.focus = uniquePrios;
      saveData('Revisão semanal salva e Foco da semana atualizado');
      renderCalmWeekly();
    });
  }

  install();
  runtime.register('calm-rituals', {
    order: 920,
    afterRender() {
      renderTodayWorkloadBar();
      renderCalmWeekly();
    }
  });
  root.CompassoCalmRituals = Object.freeze({ renderTodayWorkloadBar, renderCalmWeekly });
})(globalThis);

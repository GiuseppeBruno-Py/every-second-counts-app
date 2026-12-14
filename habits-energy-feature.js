/* Compasso · Hábitos mínimos e Correlação Energia × Foco (Hoje, Journal e Ritmo & Histórico) */
(function(root) {
  const model = root.CompassoHabitsEnergyModel;
  const runtime = root.CompassoFeatures;
  if (!model || !runtime) return;

  const esc = v => typeof escapeHtml === 'function'
    ? escapeHtml(String(v ?? ''))
    : String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function getHabits() {
    state.data.habits = model.normalizeHabits(state.data.habits);
    return state.data.habits;
  }

  function formatMinutes(mins) {
    const m = Math.max(0, Math.round(Number(mins) || 0));
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60), rem = m % 60;
    return rem ? `${h}h ${String(rem).padStart(2, '0')}m` : `${h}h`;
  }

  function renderEnergyCorrelationHtml(compact = false) {
    const corr = model.computeEnergyFocusCorrelation(state.data);
    const maxMins = Math.max(1, ...corr.rows.map(r => r.totalMinutes));
    return `
      <div class="he-corr${compact ? ' is-compact' : ''}">
        <div class="he-head">
          <div>
            <div class="eyebrow">Correlação Energia × Foco</div>
            <h3>Em qual energia você rende melhor</h3>
          </div>
          <span class="he-badge">${corr.totalLinkedSessions} ${corr.totalLinkedSessions === 1 ? 'sessão correlacionada' : 'sessões correlacionadas'}</span>
        </div>
        <p class="he-insight">${esc(corr.insight)}</p>
        <div class="he-corr-grid">
          ${corr.rows.map(r => `
            <article class="he-corr-card" data-energy-level="${r.level}">
              <div class="he-corr-top">
                <span>${esc(r.label)}</span>
                <strong>${formatMinutes(r.totalMinutes)}</strong>
              </div>
              <div class="he-corr-bar"><span style="width:${r.totalMinutes ? Math.max(8, Math.round((r.totalMinutes / maxMins) * 100)) : 0}%"></span></div>
              <small>${r.sessionsCount} sessões · média ${r.avgSessionMinutes} min${r.planCompletionRate !== null ? ` · ${r.planCompletionRate}% do plano` : ''}</small>
            </article>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderTodayHabits() {
    const directionsCard = document.getElementById('todayDirections')?.closest('.today-panel');
    if (!directionsCard) return;
    let host = document.getElementById('todayHabitsPanel');
    if (!host) {
      host = document.createElement('section');
      host.id = 'todayHabitsPanel';
      host.className = 'today-panel today-habits-panel';
      directionsCard.after(host);
    }

    const today = model.dateKey();
    const active = getHabits().filter(h => !h.archived);
    const doneCount = active.filter(h => Boolean(h.logs[today])).length;

    host.innerHTML = `
      <div class="today-panel-head">
        <div>
          <div class="eyebrow">Ritmo mínimo</div>
          <h3>Hábitos de hoje</h3>
        </div>
        <span class="he-badge">${doneCount}/${active.length}</span>
      </div>
      ${active.length ? `
        <div class="he-today-list">
          ${active.map(h => {
            const st = model.habitStats(h, today);
            return `
              <button type="button" class="he-habit-pill${st.doneToday ? ' is-done' : ''}" data-habit-toggle="${esc(h.id)}:${today}" aria-pressed="${st.doneToday}">
                <span class="he-check" aria-hidden="true">${st.doneToday ? '✓' : ''}</span>
                <span class="he-habit-name">${esc(h.title)}</span>
                <small class="he-habit-streak">${st.streak ? `${st.streak}d` : `${st.weekDone}/7`}</small>
              </button>
            `;
          }).join('')}
        </div>
      ` : '<p class="he-empty-inline">Adicione 2 ou 3 hábitos mínimos (ex.: Anki diário, 1h listening, Ler 20 min).</p>'}
      <form class="he-quick-add" id="todayHabitQuickForm">
        <input id="todayHabitQuickInput" type="text" maxlength="120" placeholder="Adicionar hábito…" aria-label="Novo hábito mínimo" />
        <button type="submit" class="quiet-btn">+ Salvar</button>
      </form>
    `;

    renderTodayDueTopics(host);
  }

  function renderTodayDueTopics(anchorPanel) {
    const nbModel = root.CompassoItemNotebookModel;
    if (!anchorPanel || !nbModel?.dueStudyTopics) return;
    const due = nbModel.dueStudyTopics(state.data.study || []);
    let panel = document.getElementById('todayDueTopicsPanel');
    if (!due.length) {
      if (panel) panel.remove();
      return;
    }
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'todayDueTopicsPanel';
      panel.className = 'today-panel today-due-topics-panel';
      anchorPanel.after(panel);
    }
    panel.innerHTML = `
      <div class="today-panel-head">
        <div>
          <div class="eyebrow">Revisão espaçada · Edital</div>
          <h3>Tópicos para revisitar</h3>
        </div>
        <span class="he-badge">${due.length}</span>
      </div>
      <div class="he-due-list">
        ${due.slice(0, 6).map(entry => `
          <article class="he-due-row">
            <div class="he-due-copy">
              <strong>${esc(entry.topic.title)}</strong>
              <span>${esc(entry.studyTitle)} · <em class="nb-rev-chip is-due">${esc(entry.badge.label)}</em></span>
            </div>
            <div class="he-due-actions">
              <button type="button" class="quiet-btn" data-due-topic-today="${esc(entry.studyId)}:${esc(entry.topic.id)}">→ Hoje</button>
              <button type="button" class="secondary-btn" data-due-topic-done="${esc(entry.studyId)}:${esc(entry.topic.id)}">✓ Revisado</button>
            </div>
          </article>
        `).join('')}
      </div>
    `;
  }

  function renderHabitsMatrixHtml() {
    const today = model.dateKey();
    const active = getHabits().filter(h => !h.archived);
    const days = model.lastNDays(7, today);
    return `
      <div class="he-head">
        <div>
          <div class="eyebrow">Hábitos mínimos · 7 dias</div>
          <h3>Constância leve, sem punição</h3>
        </div>
        <span class="he-badge">${active.filter(h => h.logs[today]).length}/${active.length} hoje</span>
      </div>

      <form class="he-add-form" id="journalHabitAddForm">
        <input id="journalHabitInput" type="text" maxlength="120" required placeholder="Ex.: Revisar Anki · 1h listening · Ler 20 min" />
        <button type="submit" class="primary-btn">Adicionar hábito</button>
      </form>

      ${active.length ? `
        <div class="he-matrix">
          <div class="he-matrix-head">
            <span>Hábito</span>
            <div class="he-days-cols">
              ${days.map(d => `<span class="${d.key === today ? 'is-today' : ''}">${d.weekday}<small>${d.dayNum}</small></span>`).join('')}
            </div>
            <span>Semana</span>
          </div>
          ${active.map(h => {
            const st = model.habitStats(h, today);
            return `
              <article class="he-matrix-row">
                <div class="he-matrix-title">
                  <strong>${esc(h.title)}</strong>
                  <button type="button" class="he-del-btn" data-habit-delete="${esc(h.id)}" aria-label="Remover ${esc(h.title)}" title="Remover hábito">×</button>
                </div>
                <div class="he-days-cols">
                  ${st.days.map(d => `<button type="button" class="he-day-dot${d.done ? ' is-done' : ''}${d.key === today ? ' is-today' : ''}" data-habit-toggle="${esc(h.id)}:${d.key}" aria-label="${esc(h.title)} em ${d.key}" aria-pressed="${d.done}">${d.done ? '✓' : ''}</button>`).join('')}
                </div>
                <span class="he-matrix-stat">${st.weekDone}/7${st.streak ? ` · ${st.streak}d` : ''}</span>
              </article>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="he-empty-box">
          <strong>Nenhum hábito mínimo cadastrado.</strong>
          <span>Crie poucos hábitos leves que sustentam suas leituras e estudos (ex.: Anki, listening, leitura diária).</span>
        </div>
      `}
    `;
  }

  function renderJournalTab(surface) {
    if (!surface) return;
    surface.innerHTML = `
      <div class="he-journal-shell">
        <section class="journal-panel">${renderHabitsMatrixHtml()}</section>
        <section class="journal-panel">${renderEnergyCorrelationHtml(false)}</section>
      </div>
    `;
  }

  function renderAnalyticsEnergy() {
    const habitsSlot = document.getElementById('analyticsHabitsSection');
    if (habitsSlot) habitsSlot.innerHTML = renderHabitsMatrixHtml();
    const slot = document.getElementById('analyticsEnergySection');
    if (slot) slot.innerHTML = renderEnergyCorrelationHtml(true);
  }

  function addHabit(title) {
    const clean = String(title || '').trim().slice(0, 120);
    if (!clean) return;
    const list = getHabits();
    if (list.some(h => !h.archived && h.title.toLowerCase() === clean.toLowerCase())) {
      showToast('Este hábito já existe.');
      return;
    }
    list.push({ id: `hab${Date.now()}`, title: clean, archived: false, logs: {}, createdAt: new Date().toISOString() });
    state.data.habits = list;
    saveData(`Hábito adicionado: ${clean}`);
  }

  function install() {
    document.addEventListener('click', event => {
      const toggleBtn = event.target.closest('[data-habit-toggle]');
      if (toggleBtn) {
        const [habitId, day] = toggleBtn.dataset.habitToggle.split(':');
        state.data.habits = model.toggleHabitLog(getHabits(), habitId, day);
        saveData('Hábito atualizado');
        return;
      }

      const delBtn = event.target.closest('[data-habit-delete]');
      if (delBtn) {
        const habitId = delBtn.dataset.habitDelete;
        state.data.habits = getHabits().filter(h => h.id !== habitId);
        saveData('Hábito removido');
        return;
      }

      const dueTodayBtn = event.target.closest('[data-due-topic-today]');
      if (dueTodayBtn && typeof todayPlan === 'function') {
        const [studyId, topicId] = dueTodayBtn.dataset.dueTopicToday.split(':');
        const study = (state.data.study || []).find(s => s.id === studyId);
        const topic = (study?.studyTopics || []).find(t => t.id === topicId);
        if (study && topic) {
          const plan = todayPlan();
          const title = `Revisar: ${topic.title}`;
          if (!plan.items.some(x => x.type === 'custom' && x.title === title)) {
            plan.items.push({ id: `act${Date.now()}`, type: 'custom', title, domain: 'study', itemId: study.id, completedAt: null });
            saveData('Tópico enviado para o plano de Hoje');
          } else showToast('Esta revisão já está no plano de Hoje.');
        }
        return;
      }

      const dueDoneBtn = event.target.closest('[data-due-topic-done]');
      if (dueDoneBtn && root.CompassoItemNotebookModel?.scheduleTopicReview) {
        const [studyId, topicId] = dueDoneBtn.dataset.dueTopicDone.split(':');
        const study = (state.data.study || []).find(s => s.id === studyId);
        if (study && Array.isArray(study.studyTopics)) {
          const idx = study.studyTopics.findIndex(t => t.id === topicId);
          if (idx >= 0) {
            const updated = root.CompassoItemNotebookModel.scheduleTopicReview(study.studyTopics[idx]);
            study.studyTopics[idx] = updated;
            study.updatedAt = new Date().toISOString();
            saveData(`Revisado · próxima em ${updated.intervalDays}d (${updated.nextReviewAt})`);
          }
        }
      }
    });

    document.addEventListener('submit', event => {
      if (event.target.id === 'todayHabitQuickForm') {
        event.preventDefault();
        const input = document.getElementById('todayHabitQuickInput');
        if (!input?.value.trim()) return;
        addHabit(input.value);
        input.value = '';
        return;
      }

      if (event.target.id === 'journalHabitAddForm') {
        event.preventDefault();
        const input = document.getElementById('journalHabitInput');
        if (!input?.value.trim()) return;
        addHabit(input.value);
        input.value = '';
      }
    });
  }

  install();
  runtime.register('habits-energy', {
    order: 930,
    afterRender() {
      renderTodayHabits();
      renderAnalyticsEnergy();
      const surface = document.getElementById('journalSurface');
      if (typeof journalRuntime === 'object' && journalRuntime.mode === 'habits' && surface) {
        renderJournalTab(surface);
      }
    }
  });
  root.CompassoHabitsEnergy = Object.freeze({ renderTodayHabits, renderJournalTab, renderAnalyticsEnergy });
})(globalThis);

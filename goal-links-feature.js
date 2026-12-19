/* Compasso · Metas conectadas a leituras e estudos
 * Uma meta com vínculos calcula seu avanço pela média do progresso dos itens ligados.
 * Metas sem vínculos preservam a medição manual original (dias planejados/executados).
 */

function goalLinksKey(link) { return `${link.domain}:${link.itemId}`; }
function goalLinksSources() {
  return ['reading','study'].flatMap(domain => (state.data[domain] || []).map(item => ({ domain, item })));
}
function normalizeGoalLinks(goal) {
  const valid = new Set(goalLinksSources().map(({domain,item}) => `${domain}:${item.id}`));
  const seen = new Set();
  goal.linkedItems = Array.isArray(goal.linkedItems) ? goal.linkedItems
    .filter(link => link && ['reading','study'].includes(link.domain) && typeof link.itemId === 'string')
    .filter(link => valid.has(goalLinksKey(link)) && !seen.has(goalLinksKey(link)) && Boolean(seen.add(goalLinksKey(link))))
    .map(link => ({ domain:link.domain, itemId:link.itemId })) : [];
  return goal.linkedItems;
}
function syncLinkedGoalProgress() {
  (state.data.goal || []).forEach(goal => {
    const links = normalizeGoalLinks(goal);
    if (!links.length) return;
    const progress = links.reduce((sum, link) => {
      const item = state.data[link.domain].find(candidate => candidate.id === link.itemId);
      return sum + clamp(item?.progress);
    }, 0) / links.length;
    goal.progress = clamp(Math.round(progress));
    if (goal.progress >= 100) goal.status = 'done';
    else if (goal.status === 'done') goal.status = (globalThis.CompassoFocusPlanModel?.canActivate(state.data,goal).ok ?? true) ? 'active' : 'paused';
  });
}

const goalLinksSaveData = saveData;
saveData = function goalLinksSave(message = 'Progresso salvo') {
  syncLinkedGoalProgress();
  return goalLinksSaveData(message);
};

function goalLinksInstallUi() {
  if (document.getElementById('goalLinksField')) return;
  const metricField = document.getElementById('metricHeading')?.closest('.field');
  if (!metricField) return;
  metricField.insertAdjacentHTML('beforebegin', `<div class="field goal-links-field" id="goalLinksField"><div class="goal-links-head"><label for="goalLinksSearch">Vincular progresso a estudos e leituras</label><span class="goal-links-count" id="goalLinksCount">0 vinculados</span></div><p class="field-hint">O progresso da meta acompanha automaticamente a média dos itens marcados. Sem vínculos, a meta usa dias manuais.</p><input type="search" id="goalLinksSearch" class="goal-links-search" placeholder="Filtrar leituras e estudos…" aria-label="Filtrar itens vinculáveis"><div class="goal-links-list" id="goalLinksList"></div></div>`);
  const style = document.createElement('style');
  style.id = 'goalLinksStyles';
  style.textContent = `.goal-links-field{display:none;gap:8px}.goal-links-field.show{display:grid}.goal-links-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.goal-links-count{font-size:12px;font-weight:700;color:var(--violet);background:var(--violet-soft);padding:2px 9px;border-radius:999px;white-space:nowrap;flex-shrink:0}.goal-links-search{width:100%;min-height:38px;padding:0 11px;border:1px solid var(--line);border-radius:9px;background:var(--surface-strong);color:var(--ink);font-size:13px}.goal-links-list{display:grid;gap:6px;max-height:220px;overflow:auto;padding:2px}.goal-link-option{display:flex;align-items:center;gap:10px;border:1px solid var(--border-subtle,var(--line));border-radius:10px;padding:9px 11px;background:var(--canvas);color:var(--ink);cursor:pointer;transition:border-color .15s ease,background .15s ease}.goal-link-option:hover{border-color:var(--line);background:var(--surface-inset)}.goal-link-option:has(input:checked){border-color:var(--violet);background:var(--violet-soft)}.goal-link-option input{width:17px;height:17px;min-width:17px;margin:0;accent-color:var(--violet);flex:0 0 auto}.goal-link-option>span{min-width:0;display:grid;gap:2px}.goal-link-option strong{font-size:13px;font-weight:600;color:var(--ink);text-transform:none;letter-spacing:normal;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.goal-link-option small{font-size:12px;color:var(--muted);text-transform:none;letter-spacing:normal}.goal-link-domain{display:inline;color:var(--violet);font-weight:700}.goal-link-empty{padding:14px;border:1px dashed var(--line);border-radius:10px;color:var(--muted);font-size:12px;text-align:center}.goal-linked-summary{margin:4px 0 0;padding:8px 10px;border-radius:9px;background:var(--surface-inset);border:1px solid var(--border-subtle,var(--line));color:var(--muted);font-size:12px;line-height:1.45}.goal-linked-summary strong{color:var(--ink)}`;
  document.head.appendChild(style);
  document.getElementById('goalLinksSearch')?.addEventListener('input', event => {
    const q = event.target.value.trim().toLowerCase();
    document.querySelectorAll('#goalLinksList .goal-link-option').forEach(opt => {
      const text = (opt.textContent || '').toLowerCase();
      opt.hidden = Boolean(q) && !text.includes(q);
    });
  });
  document.getElementById('goalLinksList')?.addEventListener('change', () => updateGoalLinksCount());
}
function updateGoalLinksCount() {
  const badge = document.getElementById('goalLinksCount');
  if (!badge) return;
  const count = document.querySelectorAll('[data-goal-link]:checked').length;
  badge.textContent = count === 1 ? '1 vinculado' : `${count} vinculados`;
}
function renderGoalLinksEditor(goal) {
  goalLinksInstallUi();
  const field = document.getElementById('goalLinksField');
  const list = document.getElementById('goalLinksList');
  const search = document.getElementById('goalLinksSearch');
  if (!field || !list) return;
  const isGoal = document.getElementById('domainField').value === 'goal';
  field.classList.toggle('show', isGoal);
  if (search) search.value = '';
  if (!isGoal) { list.innerHTML = ''; return; }
  const selected = new Set((goal?.linkedItems || []).map(goalLinksKey));
  const sources = goalLinksSources();
  list.innerHTML = sources.length ? sources.map(({domain,item}) => {
    const key = `${domain}:${item.id}`, label = domain === 'reading' ? (item.readingFormat === 'manga' ? 'Mangá' : 'Leitura') : 'Estudo';
    return `<label class="goal-link-option"><input type="checkbox" data-goal-link="${key}" ${selected.has(key) ? 'checked' : ''}><span><strong>${escapeHtml(item.title)}</strong><small><span class="goal-link-domain">${label}</span> · ${clamp(item.progress)}% concluído</small></span></label>`;
  }).join('') : '<div class="goal-link-empty">Adicione uma leitura ou estudo antes de vinculá-lo a uma meta.</div>';
  updateGoalLinksCount();
}
function selectedGoalLinks() {
  return Array.from(document.querySelectorAll('[data-goal-link]:checked')).map(input => {
    const [domain,itemId] = input.dataset.goalLink.split(':');
    return { domain, itemId };
  });
}
function enhanceGoalCards(domain) {
  if (domain !== 'goal') return;
  document.querySelectorAll('#goalGrid .item-card').forEach(card => {
    const edit = card.querySelector('[data-edit]');
    const itemId = edit?.dataset.edit?.split(':')[1];
    const goal = state.data.goal.find(item => item.id === itemId);
    const links = goal ? normalizeGoalLinks(goal) : [];
    card.querySelector('.goal-linked-summary')?.remove();
    if (!links.length) return;
    const names = links.map(link => state.data[link.domain].find(item => item.id === link.itemId)?.title).filter(Boolean);
    card.querySelector('.item-metric')?.insertAdjacentHTML('afterend', `<p class="goal-linked-summary"><strong>Progresso automático</strong><br>${names.map(escapeHtml).join(' · ')}</p>`);
  });
}

const goalLinksOpenDialog = openDialog;
openDialog = function goalLinksOpenDialogWrapper(domain = 'reading', itemId = null) {
  goalLinksOpenDialog(domain, itemId);
  renderGoalLinksEditor(itemId ? state.data[domain].find(item => item.id === itemId) : null);
};

document.getElementById('domainField').addEventListener('change', () => renderGoalLinksEditor(null));
document.getElementById('itemForm').addEventListener('submit', event => {
  const domain = document.getElementById('domainField').value;
  if (domain !== 'goal') return;
  const links = selectedGoalLinks();
  const editedId = state.editingId?.split(':')[1] || null;
  const editedGoal = editedId ? state.data.goal.find(item => item.id === editedId) : null;
  const existingIds = new Set(state.data.goal.map(item => item.id));
  const title = document.getElementById('titleField').value.trim();

  // O listener principal do formulário fecha o modal e limpa state.editingId.
  // Preserve a referência antes disso para que qualquer meta editada receba os vínculos.
  if (editedGoal) {
    editedGoal.linkedItems = links;
    return;
  }

  queueMicrotask(() => {
    const goal = state.data.goal.find(item => !existingIds.has(item.id) && item.title === title);
    if (!goal) return;
    goal.linkedItems = links;
    saveData(links.length ? 'Meta vinculada e progresso atualizado' : 'Vínculos da meta atualizados');
  });
}, { capture:true });

CompassoFeatures.register('goal-links',{order:22,afterGrid:enhanceGoalCards});
syncLinkedGoalProgress();

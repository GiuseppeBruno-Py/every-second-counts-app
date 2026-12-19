/* Compasso · Caderno Unificado do Item (Livros, Mangás por volume, Grifos, Kindle, Síntese e Recall) */
(function(root) {
  const model = root.CompassoItemNotebookModel;
  const runtime = root.CompassoFeatures;
  if (!model || !runtime) return;

  const nbState = { domain: null, itemId: null, tab: 'overview', editingVolume: null };
  const esc = v => typeof escapeHtml === 'function'
    ? escapeHtml(String(v ?? ''))
    : String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const iconSvg = name => `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;

  function getItem() {
    if (!nbState.domain || !nbState.itemId) return null;
    return state.data[nbState.domain]?.find(x => x.id === nbState.itemId) || null;
  }

  function isManga(item, domain = nbState.domain) {
    return domain === 'reading' && item?.readingFormat === 'manga';
  }

  function formatLabel(item, domain) {
    if (domain === 'reading') {
      if (item.readingFormat === 'manga') return 'Mangá';
      if (item.readingFormat === 'kindle') return 'Kindle / digital';
      return 'Livro físico';
    }
    if (domain === 'study') return item.studyUnit === 'days' ? 'Estudo (dias)' : 'Estudo (horas)';
    return 'Meta';
  }

  function formatDurationShort(ms) {
    const mins = Math.round((Number(ms) || 0) / 60000);
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60), m = mins % 60;
    return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`;
  }

  function syncMangaProgress(item) {
    item.volumes = model.normalizeVolumes(item.volumes);
    const summary = model.summarizeManga(item.volumes, item.totalVolumes);
    item.currentVolumes = summary.readCount;
    const total = positiveNumber(item.totalVolumes);
    if (total > 0) {
      item.progress = clamp(Math.round((Math.min(item.currentVolumes, total) / total) * 100));
    }
    if (item.status === 'planned' && (summary.readCount > 0 || summary.readingCount > 0) && (globalThis.CompassoFocusPlanModel?.canActivate(state.data,item).ok ?? true)) {
      item.status = 'active';
    }
    item.updatedAt = new Date().toISOString();
  }

  function starButtonsHtml(volumeNumber, currentRating) {
    const rating = model.normalizeRating(currentRating);
    return `<div class="nb-stars" role="group" aria-label="Avaliar volume ${volumeNumber}">${[1, 2, 3, 4, 5].map(n => {
      const filled = rating >= n;
      const half = !filled && rating >= n - 0.5;
      return `<button type="button" class="nb-star${filled ? ' is-filled' : half ? ' is-half' : ''}" data-nb-vol-rate="${volumeNumber}:${n}" aria-label="${n} estrelas" title="${n} estrelas">${filled ? '★' : half ? '⯪' : '☆'}</button>`;
    }).join('')}<select class="nb-rate-select" data-nb-vol-rate-select="${volumeNumber}" aria-label="Nota detalhada do volume ${volumeNumber}"><option value="0" ${rating === 0 ? 'selected' : ''}>Sem nota</option>${[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(val => `<option value="${val}" ${rating === val ? 'selected' : ''}>★ ${val.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(val) ? 0 : 1 })}</option>`).join('')}</select></div>`;
  }

  function syncStudyTopicsProgress(item) {
    item.studyTopics = model.normalizeStudyTopics(item.studyTopics);
    const summary = model.summarizeStudyTopics(item.studyTopics, item.examDate);
    const metric = metricInfo(item, 'study');
    if (summary.total > 0 && !metric.hasTarget) {
      item.progress = summary.percent;
    }
    if (item.status === 'planned' && (summary.done > 0 || summary.studyingCount > 0) && (globalThis.CompassoFocusPlanModel?.canActivate(state.data,item).ok ?? true)) {
      item.status = 'active';
    }
    item.updatedAt = new Date().toISOString();
  }

  function renderStudyTopicsTab(item) {
    const topics = model.normalizeStudyTopics(item.studyTopics);
    const summary = model.summarizeStudyTopics(topics, item.examDate);
    const statusLabelsMap = { pending: 'Pendente', studying: 'Estudando', review: 'Revisar', done: 'Dominado' };
    const itemErrors = (state.data.errorNotebook || []).filter(e => e.itemId === item.id && e.status !== 'resolved');

    return `
      <div class="nb-section">
        <div class="nb-manga-kpis">
          <div class="nb-kpi"><span>Edital / Tópicos</span><strong>${summary.done}/${summary.total}</strong><small>${summary.total ? `${summary.percent}% dominados` : 'Adicione os módulos do curso ou edital'}</small></div>
          <div class="nb-kpi"><span>Atenção & Revisão</span><strong>${summary.reviewCount}</strong><small>${itemErrors.length} erro${itemErrors.length === 1 ? '' : 's'} aberto${itemErrors.length === 1 ? '' : 's'} nesta frente</small></div>
          <div class="nb-kpi"><span>Data da prova / prazo</span><strong>${summary.examLabel ? esc(summary.examLabel) : 'Sem prazo'}</strong><small><input type="date" id="nbExamDateInput" class="nb-exam-date-input" value="${esc(item.examDate || '')}" aria-label="Data da prova ou certificação" /></small></div>
        </div>

        <form class="nb-topic-form" id="nbAddTopicForm">
          <input id="nbTopicTitle" type="text" maxlength="180" required placeholder="Novo tópico ou módulo (ex.: A1 · Engenharia de Prompts, Lakehouse…)" />
          <input id="nbTopicModule" type="text" maxlength="80" placeholder="Bloco / seção (opcional)" />
          <button type="submit" class="primary-btn">${iconSvg('plus')}Adicionar</button>
        </form>

        <details class="nb-kindle-box">
          <summary>Colar edital ou roadmap completo (1 tópico por linha)</summary>
          <form class="nb-kindle-form" id="nbBulkTopicsForm">
            <p>Cole módulos ou itens de edital — linhas iniciadas com <code># Módulo</code> agrupam os tópicos seguintes automaticamente.</p>
            <textarea id="nbBulkTopicsInput" rows="4" placeholder="# Módulo 1&#10;- Fundamentos e arquitetura&#10;- Pipeline de ingestão&#10;# Módulo 2&#10;- Governança e testes"></textarea>
            <div class="nb-toolbar-actions">
              <button type="submit" class="secondary-btn">Importar tópicos</button>
            </div>
          </form>
        </details>

        ${topics.length ? `
          <div class="nb-topics-list">
            ${topics.map(t => {
              const rev = model.topicReviewBadge ? model.topicReviewBadge(t) : { label: '', due: false };
              return `
              <article class="nb-topic-row is-${t.status}" data-nb-topic="${esc(t.id)}">
                <button type="button" class="nb-topic-status is-${t.status}" data-nb-topic-cycle="${esc(t.id)}" title="Clique para alternar status">${statusLabelsMap[t.status]}</button>
                <div class="nb-topic-copy">
                  <strong>${esc(t.title)}</strong>
                  <span class="nb-topic-sub">${t.module ? esc(t.module) : ''}${t.module && rev.label ? ' · ' : ''}${rev.label ? `<em class="nb-rev-chip${rev.due ? ' is-due' : ''}">${esc(rev.label)}</em>` : ''}</span>
                </div>
                <div class="nb-topic-actions">
                  ${(t.status === 'done' || t.status === 'review' || rev.due) ? `<button type="button" class="quiet-btn" data-nb-topic-reviewed="${esc(t.id)}" title="Registrar revisão e agendar próximo intervalo (D+1/7/15/30)">✓ Revisado</button>` : ''}
                  <button type="button" class="quiet-btn" data-nb-topic-today="${esc(t.id)}" title="Enviar tópico para Hoje">→ Hoje</button>
                  <button type="button" class="nb-icon-quiet" data-nb-topic-delete="${esc(t.id)}" aria-label="Remover tópico">${iconSvg('x')}</button>
                </div>
              </article>
            `;
            }).join('')}
          </div>
        ` : `
          <div class="nb-empty">
            <strong>Nenhum tópico no edital ainda</strong>
            <p>Adicione tópicos acima ou cole o roadmap inteiro (ex.: A0–A11, módulos da DP-750) para acompanhar o avanço e marcar o que precisa revisar.</p>
          </div>
        `}
      </div>
    `;
  }

  function renderVolumesTab(item) {
    const volumes = model.normalizeVolumes(item.volumes);
    const summary = model.summarizeManga(volumes, item.totalVolumes);
    const total = positiveNumber(item.totalVolumes);
    const statusLabelsMap = { unread: 'Na fila', reading: 'Lendo', read: 'Lido' };
    const nextNumber = volumes.length ? Math.floor(volumes[volumes.length - 1].number) + 1 : 1;

    return `
      <div class="nb-section">
        <div class="nb-manga-kpis">
          <div class="nb-kpi"><span>Nota média</span><strong>${summary.averageRating ? `★ ${model.formatStars(summary.averageRating)}` : '—'}</strong><small>${summary.ratedCount} volume${summary.ratedCount === 1 ? '' : 's'} avaliado${summary.ratedCount === 1 ? '' : 's'}</small></div>
          <div class="nb-kpi"><span>Volumes lidos</span><strong>${summary.readCount}${total > 0 ? ` / ${total}` : ''}</strong><small>${summary.readingCount ? `${summary.readingCount} em leitura` : 'Acompanhe volume a volume'}</small></div>
          <div class="nb-kpi"><span>Registrados</span><strong>${summary.totalTracked}</strong><small>${total > 0 ? `${clamp(item.progress)}% concluído` : 'Série em andamento'}</small></div>
        </div>

        <div class="nb-toolbar">
          <form class="nb-inline-add" id="nbAddVolumeForm">
            <input id="nbNewVolumeNum" type="number" min="1" step="1" value="${nextNumber}" aria-label="Número do volume" placeholder="Vol." />
            <button type="submit" class="primary-btn">${iconSvg('plus')}Adicionar volume</button>
          </form>
          <div class="nb-toolbar-actions">
            ${total > 0 ? `<button type="button" class="secondary-btn" data-nb-generate-volumes>Gerar grade 1–${total}</button>` : ''}
            <button type="button" class="quiet-btn" data-nb-export-manga-note>${iconSvg('export')}Baixar resenha (.md)</button>
          </div>
        </div>

        ${volumes.length ? `
          <div class="nb-volumes-grid">
            ${volumes.map(v => `
              <article class="nb-vol-card is-${v.status}" data-nb-vol="${v.number}">
                <div class="nb-vol-head">
                  <strong>Vol. ${esc(v.number)}</strong>
                  <div class="nb-vol-head-right">
                    <button type="button" class="nb-vol-status is-${v.status}" data-nb-vol-status="${v.number}" title="Clique para alternar status">${statusLabelsMap[v.status]}</button>
                    <button type="button" class="nb-icon-quiet" data-nb-vol-delete="${v.number}" aria-label="Remover volume ${v.number}" title="Remover volume">${iconSvg('x')}</button>
                  </div>
                </div>
                ${starButtonsHtml(v.number, v.rating)}
                <textarea class="nb-vol-note" data-nb-vol-note="${v.number}" rows="2" maxlength="1000" placeholder="Impressões, arco, arte ou cena marcante do vol. ${v.number}…">${esc(v.note)}</textarea>
                ${v.readAt ? `<span class="nb-vol-date">Lido em ${esc(v.readAt)}</span>` : ''}
              </article>
            `).join('')}
          </div>
        ` : `
          <div class="nb-empty">
            <strong>Nenhum volume cadastrado ainda</strong>
            <p>Adicione o Volume 1 acima${total > 0 ? ` ou clique em "Gerar grade 1–${total}"` : ''} para marcar leituras e avaliar cada volume com estrelas e comentários.</p>
          </div>
        `}
      </div>
    `;
  }

  function renderHighlightsTab(item) {
    const highlights = model.normalizeHighlights(item.highlights);
    const linkedNote = (state.data.notes || []).find(n => n.linkedItemId === item.id);
    const locPlaceholder = isManga(item) ? 'Ex.: Vol. 4 · Cap. 32' : item.readingFormat === 'kindle' ? 'Ex.: Pos. 1420 · 38%' : 'Ex.: Pág. 142 · Cap. 5';
    return `
      <div class="nb-section">
        <div class="nb-toolbar">
          <div class="nb-section-copy">
            <strong>Grifos, citações e notas</strong>
            <span>Capture trechos com página ou volume e exporte direto para o Anki (.tsv).</span>
          </div>
          <div class="nb-toolbar-actions">
            ${highlights.length ? `<button type="button" class="secondary-btn" data-nb-export-hl-anki>${iconSvg('export')}Exportar p/ Anki (.tsv)</button>` : ''}
          </div>
        </div>

        <form class="nb-hl-form" id="nbHighlightForm">
          <textarea id="nbHlText" rows="3" maxlength="2500" required placeholder="Cole ou escreva um trecho marcante, ideia-chave ou citação…"></textarea>
          <div class="nb-hl-form-row">
            <input id="nbHlLocation" type="text" maxlength="80" placeholder="${locPlaceholder}" aria-label="Página, volume ou posição" />
            <input id="nbHlNote" type="text" maxlength="1200" placeholder="Seu comentário (opcional)" aria-label="Comentário sobre o grifo" />
            <button type="submit" class="primary-btn">${iconSvg('plus')}Salvar grifo</button>
          </div>
        </form>

        ${nbState.domain === 'reading' ? `
          <details class="nb-kindle-box">
            <summary>Importar grifos do Kindle (My Clippings.txt)</summary>
            <div class="nb-kindle-body">
              <p>Selecione o arquivo <code>My Clippings.txt</code> do seu Kindle ou cole os trechos abaixo. Tudo é processado localmente no navegador e duplicados são ignorados.</p>
              <div class="nb-kindle-row">
                <input id="nbKindleFile" type="file" accept=".txt,text/plain" />
                <label class="nb-kindle-filter"><input id="nbKindleFilterTitle" type="checkbox" checked /> Filtrar pelo título "${esc(item.title)}"</label>
              </div>
              <textarea id="nbKindlePaste" rows="4" placeholder="Ou cole aqui o conteúdo de My Clippings.txt…"></textarea>
              <div class="nb-kindle-actions">
                <button type="button" class="primary-btn" data-nb-import-kindle>Importar grifos</button>
              </div>
            </div>
          </details>
        ` : ''}

        ${highlights.length ? `
          <div class="nb-hl-list">
            ${highlights.map(hl => `
              <article class="nb-hl-card">
                <blockquote>${esc(hl.text)}</blockquote>
                ${hl.note ? `<p class="nb-hl-note">${esc(hl.note)}</p>` : ''}
                <div class="nb-hl-foot">
                  <div class="nb-hl-meta">
                    ${hl.location ? `<span class="nb-chip">${esc(hl.location)}</span>` : ''}
                    ${hl.source === 'kindle' ? '<span class="nb-chip">Kindle</span>' : ''}
                  </div>
                  <div class="nb-hl-actions">
                    <button type="button" class="quiet-btn" data-nb-hl-anki="${esc(hl.id)}">→ Anki</button>
                    <button type="button" class="nb-icon-quiet" data-nb-hl-delete="${esc(hl.id)}" aria-label="Excluir grifo">${iconSvg('x')}</button>
                  </div>
                </div>
              </article>
            `).join('')}
          </div>
        ` : '<div class="nb-empty"><strong>Nenhum grifo registrado</strong><p>Guarde frases, conceitos ou cenas marcantes acima para revisitar depois.</p></div>'}
      </div>
    `;
  }

  function renderOverviewTab(item) {
    const metric = metricInfo(item, nbState.domain);
    const sessions = (typeof completedExecutionSessions === 'function' ? completedExecutionSessions() : [])
      .filter(s => s.itemId === item.id)
      .sort((a, b) => new Date(b.endedAt || b.startedAt) - new Date(a.endedAt || a.startedAt));
    const totalMs = sessions.reduce((sum, s) => sum + (Number(s.durationMs) || 0), 0);
    const evidences = (state.data.evidence || []).filter(e => e.itemId === item.id).slice(0, 8);
    const qp = quickProgressConfig(item, nbState.domain);

    return `
      <div class="nb-section">
        <div class="nb-manga-kpis">
          <div class="nb-kpi"><span>Progresso</span><strong>${metric.progress}%</strong><small>${esc(metricDescription(item, nbState.domain))}</small></div>
          <div class="nb-kpi"><span>Tempo focado</span><strong>${formatDurationShort(totalMs)}</strong><small>${sessions.length} ${sessions.length === 1 ? 'sessão concluída' : 'sessões concluídas'}</small></div>
          <div class="nb-kpi"><span>Evidências</span><strong>${evidences.length}</strong><small>${item.note ? esc(item.note) : 'Defina a próxima evidência ao editar'}</small></div>
        </div>

        ${qp ? `
          <form class="nb-progress-box" id="nbQuickProgressForm">
            <div>
              <strong>Atualizar progresso</strong>
              <span>${esc(metric.config.currentLabel)}${metric.total > 0 ? ` (de ${formatNumber(metric.total)} ${metric.config.unit})` : ''}</span>
            </div>
            <div class="nb-progress-controls">
              <button type="button" class="secondary-btn" data-nb-step="${qp.delta}">${qp.label}</button>
              <input id="nbProgressInput" type="number" min="0" step="${qp.step}" ${metric.total > 0 ? `max="${metric.total}"` : ''} value="${metric.current}" aria-label="${esc(metric.config.currentLabel)}" />
              <button type="submit" class="primary-btn">Salvar</button>
            </div>
          </form>
        ` : ''}

        <div class="nb-sublist">
          <h4>Sessões e evidências recentes</h4>
          ${sessions.length ? sessions.slice(0, 8).map(s => `
            <article class="nb-session-row">
              <div>
                <strong>${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(s.endedAt || s.startedAt))}</strong>
                <span>${s.source === 'deep-work' ? 'Deep Work' : 'Sessão rápida'} · ${formatDurationShort(s.durationMs)}${s.endValue != null ? ` · até ${formatNumber(s.endValue)}` : ''}</span>
                ${s.reflection ? `<p>${esc(s.reflection)}</p>` : ''}
              </div>
            </article>
          `).join('') : '<div class="nb-empty"><p>Nenhuma sessão registrada ainda. Clique em <strong>Iniciar foco</strong> no topo para começar.</p></div>'}
        </div>
      </div>
    `;
  }

  function renderSynthesisTab(item) {
    const syntheses = Array.isArray(state.data.bookSyntheses) ? state.data.bookSyntheses : [];
    const syn = syntheses.find(s => s.bookId === item.id) || {};
    return `
      <div class="nb-section">
        <div class="nb-toolbar">
          <div class="nb-section-copy">
            <strong>Síntese estruturada</strong>
            <span>Separe o que a obra propõe, sua estrutura e sua avaliação crítica.</span>
          </div>
          <span class="nb-chip">${syn.status === 'completed' ? 'Concluída' : 'Rascunho'}</span>
        </div>
        <form class="nb-syn-form" id="nbSynthesisForm">
          <div class="nb-syn-grid">
            <label>Problema ou premissa central<textarea id="nbSynProblem" rows="3" placeholder="Qual pergunta, tema ou conflito sustenta esta obra?">${esc(syn.centralProblem || '')}</textarea></label>
            <label>Tese ou ideia principal<textarea id="nbSynThesis" rows="3" placeholder="O que o autor afirma ou constrói?">${esc(syn.thesis || '')}</textarea></label>
            <label>Conceitos-chave / temas<textarea id="nbSynConcepts" rows="3" placeholder="Ideias, modelos ou temas recorrentes.">${esc(syn.keyConcepts || '')}</textarea></label>
            <label>Estrutura e ritmo<textarea id="nbSynArgument" rows="3" placeholder="Como o argumento ou narrativa se desenvolve?">${esc(syn.argument || '')}</textarea></label>
            <label>Avaliação crítica<textarea id="nbSynEvaluation" rows="3" placeholder="Pontos fortes, limites e o que realmente funcionou.">${esc(syn.evaluation || '')}</textarea></label>
            <label>Aplicações práticas<textarea id="nbSynApplications" rows="3" placeholder="Como aplicar ou conectar ao seu repertório?">${esc(syn.applications || '')}</textarea></label>
            <label class="nb-syn-wide">Perguntas abertas<textarea id="nbSynQuestions" rows="2" placeholder="O que ficou em aberto para investigar?">${esc(syn.openQuestions || '')}</textarea></label>
          </div>
          <div class="nb-syn-actions">
            <button type="button" class="quiet-btn" data-nb-syn-note>${iconSvg('export')}Baixar síntese (.md)</button>
            <button type="submit" class="secondary-btn">Salvar rascunho</button>
            <button type="button" class="primary-btn" data-nb-syn-complete>${iconSvg('check')}Concluir síntese</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderErrorsFeynmanTab(item) {
    const errors = (state.data.errorNotebook || []).filter(e => e.itemId === item.id || e.linkedItemId === item.id);
    const evalState = nbState.feynmanResult && nbState.feynmanItemId === item.id ? nbState.feynmanResult : null;
    return `
      <div class="nb-section nb-two-col">
        <div class="nb-col-panel">
          <div class="nb-col-head">
            <h4>Caderno de erros (${errors.length})</h4>
            <button type="button" class="quiet-btn" data-nb-goto="weakness">Ver todos →</button>
          </div>
          <form class="nb-mini-form" id="nbQuickErrorForm">
            <input id="nbErrorSummary" type="text" required maxlength="300" placeholder="O que errei ou travei neste assunto?" />
            <input id="nbErrorCorrection" type="text" maxlength="600" placeholder="Correção ou próximo passo…" />
            <button type="submit" class="primary-btn">${iconSvg('plus')}Registrar erro</button>
          </form>
          ${errors.length ? `<div class="nb-mini-list">${errors.map(e => `<article class="nb-mini-card"><strong>${esc(e.title || e.summary || '')}</strong><span>${esc(e.correction || e.cause || '')}</span><div class="nb-hl-actions"><button type="button" class="quiet-btn" data-ar-plan-error="${esc(e.id)}">→ Hoje</button></div></article>`).join('')}</div>` : '<p class="nb-muted-note">Nenhum erro registrado para este item.</p>'}
        </div>

        <div class="nb-col-panel">
          <div class="nb-col-head">
            <h4>Explicação ativa (Feynman)</h4>
            <button type="button" class="quiet-btn" data-nb-goto="dailyreview">Revisão diária →</button>
          </div>
          <form class="nb-mini-form" id="nbFeynmanForm">
            <textarea id="nbFeynmanInput" rows="4" maxlength="2500" required placeholder="Explique em 3 linhas, com suas próprias palavras, o que aprendeu nesta obra ou trilha…">${esc(evalState?.explanation || '')}</textarea>
            <button type="submit" class="secondary-btn">${iconSvg('check')}Avaliar explicação</button>
          </form>
          ${evalState ? `
            <div class="nb-mini-card">
              <strong>${evalState.result.coverage}% de cobertura · ${evalState.result.wordCount} palavras</strong>
              <span>${esc(evalState.result.verdict)}</span>
              ${evalState.result.missing.length ? `<span><b>Pontos ausentes:</b> ${esc(evalState.result.missing.slice(0, 6).join(', '))}</span>` : ''}
            </div>
          ` : '<p class="nb-muted-note">Compara sua explicação com os grifos, síntese e nota deste item.</p>'}
        </div>
      </div>
    `;
  }

  function renderNotebook() {
    const dialog = document.getElementById('itemNotebookDialog');
    const item = getItem();
    if (!dialog || !item) return;

    const metric = metricInfo(item, nbState.domain);
    const manga = isManga(item);
    const summary = manga ? model.summarizeManga(item.volumes, item.totalVolumes) : null;
    const studyTopicsSummary = nbState.domain === 'study' ? model.summarizeStudyTopics(item.studyTopics, item.examDate) : null;
    const tabs = [
      ...(manga ? [{ id: 'volumes', label: `Volumes (${summary.readCount}${item.totalVolumes ? `/${item.totalVolumes}` : ''})` }] : []),
      ...(nbState.domain === 'study' ? [{ id: 'topics', label: `Edital & Tópicos (${studyTopicsSummary.done}/${studyTopicsSummary.total})` }] : []),
      { id: 'overview', label: 'Visão & Progresso' },
      { id: 'highlights', label: `Grifos & Notas (${model.normalizeHighlights(item.highlights).length})` },
      ...(nbState.domain === 'reading' ? [{ id: 'synthesis', label: 'Síntese' }] : []),
      { id: 'recall', label: 'Erros & Feynman' }
    ];
    if (!tabs.some(t => t.id === nbState.tab)) nbState.tab = tabs[0].id;

    let bodyHtml = '';
    if (nbState.tab === 'volumes' && manga) bodyHtml = renderVolumesTab(item);
    else if (nbState.tab === 'topics' && nbState.domain === 'study') bodyHtml = renderStudyTopicsTab(item);
    else if (nbState.tab === 'highlights') bodyHtml = renderHighlightsTab(item);
    else if (nbState.tab === 'synthesis' && nbState.domain === 'reading') bodyHtml = renderSynthesisTab(item);
    else if (nbState.tab === 'recall') bodyHtml = renderErrorsFeynmanTab(item);
    else bodyHtml = renderOverviewTab(item);

    dialog.innerHTML = `
      <div class="nb-shell">
        <header class="nb-head">
          <div class="nb-head-main">
            ${nbState.domain === 'reading' && item.coverImage
              ? `<img class="nb-cover" src="${item.coverImage}" alt="Capa de ${esc(item.title)}" />`
              : `<div class="nb-icon">${iconSvg(item.icon || domainIcons[nbState.domain] || 'book')}</div>`}
            <div class="nb-head-copy">
              <div class="nb-badges">
                <span class="nb-chip">${esc(formatLabel(item, nbState.domain))}</span>
                <span class="nb-chip">${esc(statusLabels[item.status] || item.status)}</span>
                ${manga && summary?.averageRating ? `<span class="nb-chip is-accent">★ ${model.formatStars(summary.averageRating)}</span>` : ''}
              </div>
              <h2 id="itemNotebookTitle">${esc(item.title)}</h2>
              <p>${esc(item.meta || 'Sem autor ou contexto definido')} · ${metric.progress}%</p>
            </div>
          </div>
          <div class="nb-head-actions">
            ${['reading', 'study'].includes(nbState.domain) ? `<button type="button" class="primary-btn" data-nb-focus>${iconSvg('play')}Focar</button>` : ''}
            <button type="button" class="secondary-btn" data-nb-edit>${iconSvg('compasso-journal')}Editar</button>
            <button type="button" class="close-btn" data-nb-close aria-label="Fechar caderno">${iconSvg('x')}</button>
          </div>
        </header>

        <nav class="nb-tabs" role="tablist" aria-label="Seções do caderno">
          ${tabs.map(t => `<button type="button" role="tab" class="nb-tab${nbState.tab === t.id ? ' active' : ''}" aria-selected="${nbState.tab === t.id}" data-nb-tab="${t.id}">${esc(t.label)}</button>`).join('')}
        </nav>

        <div class="nb-body">${bodyHtml}</div>
      </div>
    `;
  }

  function openNotebook(domain, itemId, initialTab = null) {
    const item = state.data[domain]?.find(x => x.id === itemId);
    if (!item) return;
    nbState.domain = domain;
    nbState.itemId = itemId;
    nbState.tab = initialTab || (isManga(item, domain) ? 'volumes' : domain === 'study' ? 'topics' : 'overview');
    renderNotebook();
    const dialog = document.getElementById('itemNotebookDialog');
    if (dialog && !dialog.open) dialog.showModal();
  }

  function saveNotebookSynthesis(item, complete) {
    state.data.bookSyntheses = Array.isArray(state.data.bookSyntheses) ? state.data.bookSyntheses : [];
    const existing = state.data.bookSyntheses.find(s => s.bookId === item.id);
    const payload = {
      centralProblem: document.getElementById('nbSynProblem')?.value.trim() || '',
      thesis: document.getElementById('nbSynThesis')?.value.trim() || '',
      keyConcepts: document.getElementById('nbSynConcepts')?.value.trim() || '',
      argument: document.getElementById('nbSynArgument')?.value.trim() || '',
      evaluation: document.getElementById('nbSynEvaluation')?.value.trim() || '',
      applications: document.getElementById('nbSynApplications')?.value.trim() || '',
      openQuestions: document.getElementById('nbSynQuestions')?.value.trim() || '',
      status: complete ? 'completed' : (existing?.status || 'draft'),
      updatedAt: new Date().toISOString()
    };
    if (complete && (!payload.centralProblem || !payload.thesis || !payload.argument || !payload.evaluation)) {
      showToast('Preencha problema, tese, estrutura e avaliação para concluir.');
      return null;
    }
    if (existing) Object.assign(existing, payload);
    else state.data.bookSyntheses.unshift({ id: `syn${Date.now()}`, schemaVersion: 1, bookId: item.id, noteId: null, createdAt: new Date().toISOString(), ...payload });
    saveData(complete ? 'Síntese concluída' : 'Síntese salva');
    renderNotebook();
    return state.data.bookSyntheses.find(s => s.bookId === item.id);
  }

  function downloadMarkdownFile(filename, content) {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportSynthesisNote(item) {
    const syn = saveNotebookSynthesis(item, false);
    if (!syn) return;
    const md = typeof outcomesMarkdown === 'function'
      ? outcomesMarkdown(item, syn)
      : `# Síntese — ${item.title}\n\n## Problema central\n${syn.centralProblem}\n\n## Tese\n${syn.thesis}\n\n## Avaliação\n${syn.evaluation}\n`;
    const slug = String(item.title || 'sintese').toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
    downloadMarkdownFile(`sintese-${slug || 'livro'}.md`, md);
    showToast('Síntese baixada em Markdown (.md)');
  }

  function install() {
    if (!document.getElementById('itemNotebookDialog')) {
      document.body.insertAdjacentHTML('beforeend', `<dialog id="itemNotebookDialog" class="notebook-dialog" aria-labelledby="itemNotebookTitle"></dialog>`);
    }

    document.addEventListener('click', event => {
      const openTrigger = event.target.closest('[data-open-notebook]');
      if (openTrigger) {
        const [d, id] = openTrigger.dataset.openNotebook.split(':');
        openNotebook(d, id);
        return;
      }

      const dialog = document.getElementById('itemNotebookDialog');
      if (!dialog?.open) return;
      if (event.target === dialog || event.target.closest('[data-nb-close]')) {
        dialog.close();
        return;
      }

      const item = getItem();
      if (!item) return;

      const tabBtn = event.target.closest('[data-nb-tab]');
      if (tabBtn) {
        nbState.tab = tabBtn.dataset.nbTab;
        renderNotebook();
        return;
      }

      if (event.target.closest('[data-nb-focus]')) {
        dialog.close();
        if (typeof uxOpenExecution === 'function') uxOpenExecution(nbState.domain, item.id);
        else if (typeof openSessionStart === 'function') openSessionStart(nbState.domain, item.id);
        return;
      }

      if (event.target.closest('[data-nb-edit]')) {
        dialog.close();
        openDialog(nbState.domain, item.id);
        return;
      }

      const topicCycleBtn = event.target.closest('[data-nb-topic-cycle]');
      if (topicCycleBtn) {
        const topicId = topicCycleBtn.dataset.nbTopicCycle;
        const topics = model.normalizeStudyTopics(item.studyTopics);
        const target = topics.find(t => t.id === topicId);
        if (target) {
          const order = model.STUDY_TOPIC_STATUSES;
          target.status = order[(order.indexOf(target.status) + 1) % order.length];
          const todayKey = new Date().toISOString().slice(0, 10);
          if (target.status === 'done' && !target.nextReviewAt && model.scheduleTopicReview) {
            Object.assign(target, model.scheduleTopicReview(target, todayKey));
          } else if (target.status === 'review') {
            target.nextReviewAt = todayKey;
          }
          target.updatedAt = new Date().toISOString();
          item.studyTopics = topics;
          syncStudyTopicsProgress(item);
          saveData(`Tópico atualizado: ${target.title}`);
          renderNotebook();
        }
        return;
      }

      const topicReviewedBtn = event.target.closest('[data-nb-topic-reviewed]');
      if (topicReviewedBtn && model.scheduleTopicReview) {
        const topicId = topicReviewedBtn.dataset.nbTopicReviewed;
        const topics = model.normalizeStudyTopics(item.studyTopics);
        const idx = topics.findIndex(t => t.id === topicId);
        if (idx >= 0) {
          const updated = model.scheduleTopicReview(topics[idx]);
          topics[idx] = updated;
          item.studyTopics = topics;
          syncStudyTopicsProgress(item);
          saveData(`Revisão registrada · próxima em ${updated.intervalDays}d (${updated.nextReviewAt})`);
          renderNotebook();
        }
        return;
      }

      const topicTodayBtn = event.target.closest('[data-nb-topic-today]');
      if (topicTodayBtn && typeof todayPlan === 'function') {
        const topicId = topicTodayBtn.dataset.nbTopicToday;
        const topics = model.normalizeStudyTopics(item.studyTopics);
        const target = topics.find(t => t.id === topicId);
        if (target) {
          const plan = todayPlan();
          const label = `Estudar: ${target.title}`;
          if (!plan.items.some(x => x.type === 'custom' && x.title === label)) {
            plan.items.push({ id: `act${Date.now()}`, type: 'custom', title: label, domain: 'study', itemId: item.id, completedAt: null });
            saveData('Tópico enviado para o plano de Hoje');
          } else {
            showToast('Este tópico já está no plano de Hoje.');
          }
        }
        return;
      }

      const topicDelBtn = event.target.closest('[data-nb-topic-delete]');
      if (topicDelBtn) {
        const topicId = topicDelBtn.dataset.nbTopicDelete;
        item.studyTopics = model.normalizeStudyTopics(item.studyTopics).filter(t => t.id !== topicId);
        syncStudyTopicsProgress(item);
        saveData('Tópico removido');
        renderNotebook();
        return;
      }

      if (event.target.closest('[data-nb-generate-volumes]')) {
        item.volumes = model.generateVolumeRange(item.volumes, item.totalVolumes, item.currentVolumes);
        syncMangaProgress(item);
        saveData(`Grade de ${item.totalVolumes} volumes pronta`);
        renderNotebook();
        return;
      }

      const volStatusBtn = event.target.closest('[data-nb-vol-status]');
      if (volStatusBtn) {
        const num = Number(volStatusBtn.dataset.nbVolStatus);
        const vols = model.normalizeVolumes(item.volumes);
        const target = vols.find(v => v.number === num);
        if (target) {
          const order = ['unread', 'reading', 'read'];
          const next = order[(order.indexOf(target.status) + 1) % order.length];
          target.status = next;
          target.readAt = next === 'read' ? new Date().toISOString().slice(0, 10) : null;
          item.volumes = vols;
          syncMangaProgress(item);
          saveData(`Vol. ${num}: ${next === 'read' ? 'Lido' : next === 'reading' ? 'Lendo' : 'Na fila'}`);
          renderNotebook();
        }
        return;
      }

      const volRateBtn = event.target.closest('[data-nb-vol-rate]');
      if (volRateBtn) {
        const [numStr, rateStr] = volRateBtn.dataset.nbVolRate.split(':');
        const num = Number(numStr), clicked = Number(rateStr);
        const vols = model.normalizeVolumes(item.volumes);
        const target = vols.find(v => v.number === num);
        if (target) {
          target.rating = target.rating === clicked ? 0 : clicked;
          if (target.rating > 0 && target.status === 'unread') {
            target.status = 'read';
            target.readAt = new Date().toISOString().slice(0, 10);
          }
          item.volumes = vols;
          syncMangaProgress(item);
          saveData(target.rating ? `Vol. ${num} avaliado: ★ ${model.formatStars(target.rating)}` : `Nota removida do Vol. ${num}`);
          renderNotebook();
        }
        return;
      }

      const volDelBtn = event.target.closest('[data-nb-vol-delete]');
      if (volDelBtn) {
        const num = Number(volDelBtn.dataset.nbVolDelete);
        item.volumes = model.normalizeVolumes(item.volumes).filter(v => v.number !== num);
        syncMangaProgress(item);
        saveData(`Volume ${num} removido`);
        renderNotebook();
        return;
      }

      if (event.target.closest('[data-nb-export-manga-note]')) {
        const md = model.mangaReviewMarkdown(item);
        const slug = String(item.title || 'manga').toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
        downloadMarkdownFile(`resenha-${slug || 'manga'}.md`, md);
        showToast('Resenha dos volumes baixada (.md)');
        return;
      }

      if (event.target.closest('[data-nb-open-atlas-note]')) {
        const note = ensureLinkedNote(nbState.domain, item.id);
        dialog.close();
        openNote(note.id);
        return;
      }

      if (event.target.closest('[data-nb-import-kindle]')) {
        const paste = document.getElementById('nbKindlePaste')?.value || '';
        const filterByTitle = document.getElementById('nbKindleFilterTitle')?.checked;
        if (!paste.trim()) { showToast('Selecione um arquivo .txt ou cole os recortes do Kindle.'); return; }
        const parsed = model.parseKindleClippings(paste, filterByTitle ? item.title : '');
        if (!parsed.length) { showToast('Nenhum grifo compatível encontrado. Desmarque o filtro por título para importar tudo.'); return; }
        const merged = model.mergeHighlights(item.highlights, parsed);
        item.highlights = merged.highlights;
        item.updatedAt = new Date().toISOString();
        saveData(`${merged.addedCount} grifo(s) importado(s)${merged.skippedCount ? ` · ${merged.skippedCount} duplicado(s) ignorado(s)` : ''}`);
        renderNotebook();
        return;
      }

      if (event.target.closest('[data-nb-export-hl-anki]')) {
        const arModel = root.CompassoActiveReviewModel;
        const arFeature = root.CompassoActiveReview;
        if (arModel && arFeature) {
          const cards = arModel.highlightsToAnkiCards(item);
          arFeature.downloadTsv(`anki-${item.title.replace(/[\\/:*?"<>|]/g, '-')}.tsv`, cards, 'Nenhum grifo para exportar.');
        }
        return;
      }

      const hlAnkiBtn = event.target.closest('[data-nb-hl-anki]');
      if (hlAnkiBtn) {
        const arModel = root.CompassoActiveReviewModel;
        const arFeature = root.CompassoActiveReview;
        if (arModel && arFeature) {
          const cards = arModel.highlightsToAnkiCards(item, [hlAnkiBtn.dataset.nbHlAnki]);
          arFeature.downloadTsv(`anki-grifo-${item.title.replace(/[\\/:*?"<>|]/g, '-')}.tsv`, cards);
        }
        return;
      }

      const hlAppendBtn = event.target.closest('[data-nb-hl-append]');
      if (hlAppendBtn) {
        const hl = model.normalizeHighlights(item.highlights).find(h => h.id === hlAppendBtn.dataset.nbHlAppend);
        if (hl) {
          const note = ensureLinkedNote(nbState.domain, item.id);
          const block = `\n> ${hl.text.replace(/\n/g, '\n> ')}${hl.location ? `\n> — *${hl.location}*` : ''}${hl.note ? `\n\n${hl.note}` : ''}\n`;
          note.content = `${note.content || ''}\n${block}`;
          note.updated = new Date().toISOString().slice(0, 10);
          saveData('Grifo adicionado à nota no Atlas');
        }
        return;
      }

      const hlDelBtn = event.target.closest('[data-nb-hl-delete]');
      if (hlDelBtn) {
        item.highlights = model.normalizeHighlights(item.highlights).filter(h => h.id !== hlDelBtn.dataset.nbHlDelete);
        item.updatedAt = new Date().toISOString();
        saveData('Grifo removido');
        renderNotebook();
        return;
      }

      const stepBtn = event.target.closest('[data-nb-step]');
      if (stepBtn) {
        const metric = metricInfo(item, nbState.domain);
        quickUpdateItemProgress(nbState.domain, item.id, metric.current + Number(stepBtn.dataset.nbStep));
        renderNotebook();
        return;
      }

      if (event.target.closest('[data-nb-syn-complete]')) {
        saveNotebookSynthesis(item, true);
        return;
      }
      if (event.target.closest('[data-nb-syn-note]')) {
        exportSynthesisNote(item);
        return;
      }

      const gotoBtn = event.target.closest('[data-nb-goto]');
      if (gotoBtn) {
        dialog.close();
        if (root.CompassoInformationArchitecture?.open) root.CompassoInformationArchitecture.open(gotoBtn.dataset.nbGoto);
        else switchView(gotoBtn.dataset.nbGoto);
        return;
      }
    });

    document.addEventListener('change', async event => {
      const dialog = document.getElementById('itemNotebookDialog');
      if (!dialog?.open) return;
      const item = getItem();
      if (!item) return;

      const rateSelect = event.target.closest('[data-nb-vol-rate-select]');
      if (rateSelect) {
        const num = Number(rateSelect.dataset.nbVolRateSelect);
        const val = model.normalizeRating(rateSelect.value);
        const vols = model.normalizeVolumes(item.volumes);
        const target = vols.find(v => v.number === num);
        if (target) {
          target.rating = val;
          if (val > 0 && target.status === 'unread') {
            target.status = 'read';
            target.readAt = new Date().toISOString().slice(0, 10);
          }
          item.volumes = vols;
          syncMangaProgress(item);
          saveData(val ? `Vol. ${num}: ★ ${model.formatStars(val)}` : `Nota removida do Vol. ${num}`);
          renderNotebook();
        }
        return;
      }

      if (event.target.id === 'nbExamDateInput') {
        item.examDate = event.target.value || '';
        item.updatedAt = new Date().toISOString();
        saveData(item.examDate ? `Data da prova salva: ${item.examDate}` : 'Data da prova removida');
        renderNotebook();
        return;
      }

      if (event.target.id === 'nbKindleFile') {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const paste = document.getElementById('nbKindlePaste');
          if (paste) paste.value = text;
          showToast('Arquivo carregado. Clique em "Importar grifos".');
        } catch {
          showToast('Não foi possível ler o arquivo.');
        }
        return;
      }

      const noteArea = event.target.closest('[data-nb-vol-note]');
      if (noteArea) {
        const num = Number(noteArea.dataset.nbVolNote);
        const vols = model.normalizeVolumes(item.volumes);
        const target = vols.find(v => v.number === num);
        if (target) {
          target.note = noteArea.value.trim().slice(0, 1000);
          item.volumes = vols;
          item.updatedAt = new Date().toISOString();
          saveData(`Comentário do Vol. ${num} salvo`);
        }
      }
    });

    document.addEventListener('submit', event => {
      const dialog = document.getElementById('itemNotebookDialog');
      if (!dialog?.open) return;
      const item = getItem();
      if (!item) return;

      if (event.target.id === 'nbAddTopicForm') {
        event.preventDefault();
        const title = document.getElementById('nbTopicTitle')?.value.trim() || '';
        const mod = document.getElementById('nbTopicModule')?.value.trim() || '';
        if (!title) return;
        const current = model.normalizeStudyTopics(item.studyTopics);
        current.push({ id: `top${Date.now()}`, title, module: mod, status: 'pending', nextReviewAt: null, notes: '', updatedAt: new Date().toISOString() });
        item.studyTopics = current;
        syncStudyTopicsProgress(item);
        saveData('Tópico adicionado ao edital');
        renderNotebook();
        return;
      }

      if (event.target.id === 'nbBulkTopicsForm') {
        event.preventDefault();
        const raw = document.getElementById('nbBulkTopicsInput')?.value || '';
        const parsed = model.parseTopicsBulk(raw);
        if (!parsed.length) {
          showToast('Cole pelo menos um tópico (1 por linha).');
          return;
        }
        const current = model.normalizeStudyTopics(item.studyTopics);
        const existingTitles = new Set(current.map(t => t.title.toLowerCase()));
        const uniqueNew = parsed.filter(t => !existingTitles.has(t.title.toLowerCase()));
        item.studyTopics = [...current, ...uniqueNew];
        syncStudyTopicsProgress(item);
        saveData(`${uniqueNew.length} tópico(s) importado(s)`);
        renderNotebook();
        return;
      }

      if (event.target.id === 'nbAddVolumeForm') {
        event.preventDefault();
        const num = Number(document.getElementById('nbNewVolumeNum')?.value || 1);
        if (!Number.isFinite(num) || num <= 0) return;
        item.volumes = model.upsertVolume(item.volumes, { number: num, status: 'reading', rating: 0, note: '' });
        if (positiveNumber(item.totalVolumes) > 0 && num > positiveNumber(item.totalVolumes)) {
          item.totalVolumes = num;
        }
        syncMangaProgress(item);
        saveData(`Volume ${num} adicionado`);
        renderNotebook();
        return;
      }

      if (event.target.id === 'nbHighlightForm') {
        event.preventDefault();
        const text = document.getElementById('nbHlText')?.value.trim();
        if (!text) return;
        const loc = document.getElementById('nbHlLocation')?.value.trim() || '';
        const note = document.getElementById('nbHlNote')?.value.trim() || '';
        const merged = model.mergeHighlights(item.highlights, [{ text, location: loc, note, source: 'manual' }]);
        item.highlights = merged.highlights;
        item.updatedAt = new Date().toISOString();
        saveData(merged.addedCount ? 'Grifo salvo no caderno' : 'Este grifo já está salvo');
        renderNotebook();
        return;
      }

      if (event.target.id === 'nbQuickProgressForm') {
        event.preventDefault();
        const val = document.getElementById('nbProgressInput')?.value;
        quickUpdateItemProgress(nbState.domain, item.id, val);
        renderNotebook();
        return;
      }

      if (event.target.id === 'nbSynthesisForm') {
        event.preventDefault();
        saveNotebookSynthesis(item, false);
        return;
      }

      if (event.target.id === 'nbFeynmanForm') {
        event.preventDefault();
        const explanation = document.getElementById('nbFeynmanInput')?.value.trim() || '';
        const arModel = root.CompassoActiveReviewModel;
        if (!explanation || !arModel) return;
        const syn = (state.data.bookSyntheses || []).find(s => s.bookId === item.id);
        const linkedNote = (state.data.notes || []).find(n => n.linkedItemId === item.id);
        const refText = [
          item.title,
          item.meta,
          item.note,
          (item.highlights || []).map(h => `${h.text} ${h.note || ''}`).join(' '),
          (item.volumes || []).map(v => v.note || '').join(' '),
          syn ? [syn.centralProblem, syn.thesis, syn.keyConcepts, syn.argument, syn.evaluation].join(' ') : '',
          linkedNote?.content || ''
        ].filter(Boolean).join('\n');
        nbState.feynmanItemId = item.id;
        nbState.feynmanResult = { explanation, result: arModel.evaluateFeynmanExplanation(explanation, refText) };
        renderNotebook();
        return;
      }

      if (event.target.id === 'nbQuickErrorForm') {
        event.preventDefault();
        const summaryText = document.getElementById('nbErrorSummary')?.value.trim();
        const correctionText = document.getElementById('nbErrorCorrection')?.value.trim() || '';
        if (!summaryText) return;
        state.data.errorNotebook = Array.isArray(state.data.errorNotebook) ? state.data.errorNotebook : [];
        const now = new Date().toISOString();
        state.data.errorNotebook.unshift({
          id: `err${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
          schemaVersion: 2,
          title: summaryText,
          summary: summaryText,
          context: '',
          correction: correctionText || 'Revisar este ponto com exemplo próprio.',
          nextAction: correctionText || 'Revisar este ponto na próxima sessão',
          domain: nbState.domain,
          itemId: item.id,
          status: 'open',
          createdAt: now,
          updatedAt: now
        });
        saveData('Erro registrado no Caderno de erros');
        renderNotebook();
      }
    });

    runtime.command('itemNotebook.open', payload => {
      if (payload?.domain && payload?.itemId) openNotebook(payload.domain, payload.itemId, payload.tab || null);
    });
  }

  install();
  runtime.register('item-notebook', { order: 760 });
  root.CompassoItemNotebook = Object.freeze({ open: openNotebook });
})(globalThis);

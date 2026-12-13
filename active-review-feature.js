/* Compasso · Revisão Leve (Grifos do dia, Erros abertos, Método Feynman e Ponte Anki) */
(function(root) {
  const model = root.CompassoActiveReviewModel;
  const runtime = root.CompassoFeatures;
  if (!model || !runtime) return;

  const arState = { salt: 0, selectedSourceKey: '', lastEval: null };
  const esc = v => typeof escapeHtml === 'function'
    ? escapeHtml(String(v ?? ''))
    : String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const iconSvg = name => `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;

  function downloadTsv(filename, cards, emptyMessage) {
    if (!cards.length) {
      showToast(emptyMessage || 'Nenhum item disponível para exportar para o Anki.');
      return false;
    }
    const tsv = model.formatAnkiTsv(cards);
    const blob = new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast(`${cards.length} card(s) exportado(s) para o Anki (.tsv)`);
    return true;
  }

  function feynmanSources() {
    const sources = [];
    for (const domain of ['reading', 'study', 'goal']) {
      for (const item of (state.data[domain] || [])) {
        const syn = (state.data.bookSyntheses || []).find(s => s.bookId === item.id);
        const linkedNote = (state.data.notes || []).find(n => n.linkedItemId === item.id);
        const hlText = (item.highlights || []).map(h => `${h.text} ${h.note || ''}`).join(' ');
        const volText = (item.volumes || []).map(v => v.note || '').join(' ');
        const synText = syn ? [syn.centralProblem, syn.thesis, syn.keyConcepts, syn.argument, syn.evaluation].join(' ') : '';
        const refText = [item.title, item.meta, item.note, item.expectedOutcome, hlText, volText, synText, linkedNote?.content || ''].filter(Boolean).join('\n');
        sources.push({
          key: `${domain}:${item.id}`,
          domain,
          id: item.id,
          label: `${domainLabels[domain]} · ${item.title}`,
          title: item.title,
          referenceText: refText
        });
      }
    }
    for (const note of (state.data.notes || [])) {
      if (note.linkedItemId) continue;
      sources.push({
        key: `note:${note.id}`,
        domain: 'note',
        id: note.id,
        label: `Nota · ${note.title}`,
        title: note.title,
        referenceText: `${note.title}\n${note.content || ''}`
      });
    }
    return sources;
  }

  function openErrorsList() {
    return (state.data.errorNotebook || []).filter(e => e && e.status !== 'resolved');
  }

  function renderDailyReview() {
    const container = document.getElementById('dailyreviewShell');
    if (!container) return;
    const todayKey = new Date().toISOString().slice(0, 10);
    const dailyHls = model.selectDailyHighlights(state.data, todayKey, 3, arState.salt);
    const openErrors = openErrorsList();
    const sources = feynmanSources();
    if (!arState.selectedSourceKey || !sources.some(s => s.key === arState.selectedSourceKey)) {
      arState.selectedSourceKey = sources[0]?.key || '';
    }

    container.innerHTML = `
      <div class="ar-layout">
        <!-- Coluna 1: Grifos do dia + Erros abertos -->
        <div class="ar-col">
          <section class="ar-panel">
            <div class="ar-panel-head">
              <div>
                <div class="eyebrow">Revisão leve · Readwise</div>
                <h3>Grifos para revisitar hoje</h3>
                <p>Rotação diária dos seus trechos favoritos em livros, mangás e estudos.</p>
              </div>
              <div class="ar-head-actions">
                <button type="button" class="quiet-btn" data-ar-shuffle>${iconSvg('reset')}Trocar</button>
                <button type="button" class="secondary-btn" data-ar-export-all-hl>${iconSvg('export')}Exportar p/ Anki</button>
              </div>
            </div>

            ${dailyHls.length ? `
              <div class="ar-hl-list">
                ${dailyHls.map(entry => `
                  <article class="ar-hl-card">
                    <blockquote>${esc(entry.highlight.text)}</blockquote>
                    ${entry.highlight.note ? `<p class="ar-hl-note">${esc(entry.highlight.note)}</p>` : ''}
                    <div class="ar-hl-foot">
                      <span class="ar-source">${esc(entry.itemTitle)}${entry.highlight.location ? ` · ${esc(entry.highlight.location)}` : ''}</span>
                      <div class="ar-item-actions">
                        <button type="button" class="quiet-btn" data-open-notebook="${esc(entry.domain)}:${esc(entry.itemId)}">Abrir caderno</button>
                        <button type="button" class="quiet-btn" data-ar-export-hl="${esc(entry.domain)}:${esc(entry.itemId)}:${esc(entry.highlight.id)}">→ Anki</button>
                      </div>
                    </div>
                  </article>
                `).join('')}
              </div>
            ` : `
              <div class="ar-empty">
                <strong>Nenhum grifo salvo ainda</strong>
                <p>Abra o <strong>Caderno</strong> de qualquer livro, mangá ou estudo e salve trechos (ou importe <code>My Clippings.txt</code> do Kindle) para revisitar 3 por dia aqui.</p>
              </div>
            `}
          </section>

          <section class="ar-panel">
            <div class="ar-panel-head">
              <div>
                <div class="eyebrow">Edital & Prática · Erros abertos</div>
                <h3>O que corrigir (${openErrors.length})</h3>
                <p>Envie para o plano de Hoje ou exporte direto para o seu deck no Anki.</p>
              </div>
              <div class="ar-head-actions">
                <button type="button" class="quiet-btn" data-ar-export-errors>${iconSvg('export')}Erros → Anki</button>
                <button type="button" class="secondary-btn" data-ar-open-weakness>Caderno completo</button>
              </div>
            </div>

            ${openErrors.length ? `
              <div class="ar-err-list">
                ${openErrors.slice(0, 6).map(err => `
                  <article class="ar-err-card">
                    <div class="ar-err-copy">
                      <strong>${esc(err.title || err.summary)}</strong>
                      ${err.correction ? `<p><b>Correção:</b> ${esc(err.correction)}</p>` : ''}
                      ${err.nextAction ? `<span><b>Próximo passo:</b> ${esc(err.nextAction)}</span>` : ''}
                    </div>
                    <div class="ar-item-actions">
                      <button type="button" class="secondary-btn" data-ar-plan-error="${esc(err.id)}">→ Hoje</button>
                      <button type="button" class="quiet-btn" data-ar-resolve-error="${esc(err.id)}">Resolver</button>
                    </div>
                  </article>
                `).join('')}
              </div>
            ` : `
              <div class="ar-empty">
                <strong>Nenhum erro aberto</strong>
                <p>Quando travar em um conceito ou exercício, registre no Caderno de erros para acompanhar a correção aqui.</p>
              </div>
            `}
          </section>
        </div>

        <!-- Coluna 2: Prática Feynman (StudyFlow) -->
        <div class="ar-col">
          <section class="ar-panel">
            <div class="ar-panel-head">
              <div>
                <div class="eyebrow">Compreensão ativa · Método Feynman</div>
                <h3>Explique com suas próprias palavras</h3>
                <p>Escreva sem consultar. O Compasso compara com suas notas, grifos e sínteses locais e aponta o que faltou.</p>
              </div>
            </div>

            ${sources.length ? `
              <form class="ar-feynman-form" id="arFeynmanForm">
                <label>Assunto ou obra de referência
                  <select id="arFeynmanSource">
                    ${sources.map(s => `<option value="${esc(s.key)}" ${s.key === arState.selectedSourceKey ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                  </select>
                </label>
                <label>Sua explicação (3 a 6 linhas, sem consultar)
                  <textarea id="arFeynmanText" rows="6" maxlength="3000" required placeholder="Como você explicaria a ideia central e um exemplo prático para alguém?">${esc(arState.lastEval?.explanation || '')}</textarea>
                </label>
                <div class="ar-feynman-actions">
                  <button type="submit" class="primary-btn">${iconSvg('check')}Avaliar compreensão</button>
                </div>
              </form>

              ${arState.lastEval ? `
                <div class="ar-eval-box">
                  <div class="ar-eval-head">
                    <strong>${arState.lastEval.result.coverage}% de cobertura</strong>
                    <span>${arState.lastEval.result.wordCount} palavras · ${arState.lastEval.result.hasReasoning ? 'Boa estrutura causal/exemplos' : 'Dica: inclua um exemplo ou "porque"'}</span>
                  </div>
                  <p>${esc(arState.lastEval.result.verdict)}</p>
                  ${arState.lastEval.result.covered.length ? `<div class="ar-terms"><span>Cobertos:</span>${arState.lastEval.result.covered.map(t => `<em class="is-ok">${esc(t)}</em>`).join('')}</div>` : ''}
                  ${arState.lastEval.result.missing.length ? `<div class="ar-terms"><span>Pontos ausentes:</span>${arState.lastEval.result.missing.map(t => `<em class="is-gap">${esc(t)}</em>`).join('')}</div>` : ''}
                  <div class="ar-item-actions">
                    ${arState.lastEval.result.missing.length ? `<button type="button" class="secondary-btn" data-ar-log-gap>Registrar lacuna no Caderno de erros</button>` : ''}
                    <button type="button" class="quiet-btn" data-ar-export-feynman>${iconSvg('export')}Exportar p/ Anki (.tsv)</button>
                  </div>
                </div>
              ` : ''}
            ` : `
              <div class="ar-empty">
                <strong>Adicione uma leitura, estudo ou nota primeiro</strong>
                <p>Assim o Compasso terá referência local para comparar sua explicação.</p>
              </div>
            `}
          </section>

          <section class="ar-panel ar-anki-panel">
            <div class="ar-panel-head">
              <div>
                <div class="eyebrow">Integração local · Anki</div>
                <h3>Seus flashcards ficam no Anki</h3>
                <p>No Compasso você lê, grifa, sintetiza e registra erros. Quando quiser memorizar, exporte em 1 clique no formato <code>.tsv</code> pronto para o Anki.</p>
              </div>
            </div>
            <div class="ar-anki-tips">
              <span>• Em qualquer <strong>Nota do Atlas</strong>, escreva <code>Pergunta >> Resposta</code> ou <code>{{termo oculto}}</code> e clique em <em>Exportar cards → Anki</em>.</span>
              <span>• Em qualquer <strong>Livro, Mangá ou Estudo</strong>, exporte grifos selecionados ou todos de uma vez.</span>
              <span>• No <strong>Caderno de erros</strong>, exporte erros abertos como cards de revisão.</span>
            </div>
          </section>
        </div>
      </div>
    `;
  }

  function addErrorToToday(errorId) {
    const err = (state.data.errorNotebook || []).find(e => e.id === errorId);
    if (!err) return;
    if (typeof todayPlan !== 'function') return;
    const plan = todayPlan();
    const title = err.nextAction || `Corrigir: ${err.title || err.summary}`;
    if (plan.items.some(item => item.type === 'custom' && item.title === title)) {
      showToast('Esta correção já está no plano de Hoje.');
      return;
    }
    plan.items.push({
      id: `act${Date.now()}${Math.random().toString(36).slice(2, 5)}`,
      type: 'custom',
      title,
      domain: err.domain || null,
      itemId: err.itemId || null,
      completedAt: null
    });
    saveData('Correção adicionada ao plano de Hoje');
  }

  function install() {
    labels.dailyreview = { title: 'Grifos & Feynman', kicker: 'Revisão leve e compreensão ativa' };
    if (!document.getElementById('dailyreviewView')) {
      document.querySelector('.content')?.insertAdjacentHTML(
        'beforeend',
        `<section class="view" id="dailyreviewView"><div id="dailyreviewShell"></div></section>`
      );
    }

    document.addEventListener('click', event => {
      if (event.target.closest('[data-ar-shuffle]')) {
        arState.salt += 1;
        renderDailyReview();
        return;
      }

      if (event.target.closest('[data-ar-export-all-hl]')) {
        const allCards = ['reading', 'study', 'goal'].flatMap(d =>
          (state.data[d] || []).flatMap(item => model.highlightsToAnkiCards(item))
        );
        downloadTsv(`compasso-grifos-anki-${new Date().toISOString().slice(0, 10)}.tsv`, allCards, 'Nenhum grifo para exportar ainda.');
        return;
      }

      const expHl = event.target.closest('[data-ar-export-hl]');
      if (expHl) {
        const [domain, itemId, hlId] = expHl.dataset.arExportHl.split(':');
        const item = state.data[domain]?.find(x => x.id === itemId);
        if (item) {
          const cards = model.highlightsToAnkiCards(item, [hlId]);
          downloadTsv(`compasso-grifo-anki.tsv`, cards);
        }
        return;
      }

      if (event.target.closest('[data-ar-export-errors]')) {
        const open = openErrorsList();
        const cards = model.errorsToAnkiCards(open, err => {
          if (err.domain && err.itemId) return state.data[err.domain]?.find(x => x.id === err.itemId)?.title || '';
          return '';
        });
        downloadTsv(`compasso-erros-anki-${new Date().toISOString().slice(0, 10)}.tsv`, cards, 'Nenhum erro aberto para exportar.');
        return;
      }

      if (event.target.closest('[data-ar-open-weakness]')) {
        if (root.CompassoInformationArchitecture?.open) root.CompassoInformationArchitecture.open('weakness');
        else switchView('weakness');
        return;
      }

      const planErr = event.target.closest('[data-ar-plan-error]');
      if (planErr) {
        addErrorToToday(planErr.dataset.arPlanError);
        return;
      }

      const resErr = event.target.closest('[data-ar-resolve-error]');
      if (resErr) {
        const err = (state.data.errorNotebook || []).find(e => e.id === resErr.dataset.arResolveError);
        if (err) {
          err.status = 'resolved';
          err.resolvedAt = new Date().toISOString();
          err.updatedAt = err.resolvedAt;
          saveData('Erro marcado como resolvido');
        }
        return;
      }

      if (event.target.closest('[data-ar-log-gap]') && arState.lastEval) {
        const { source, result } = arState.lastEval;
        const missingText = result.missing.slice(0, 5).join(', ');
        state.data.errorNotebook = Array.isArray(state.data.errorNotebook) ? state.data.errorNotebook : [];
        const now = new Date().toISOString();
        state.data.errorNotebook.unshift({
          id: `err${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
          schemaVersion: 2,
          title: `Lacuna ao explicar: ${source.title}`,
          context: `Cobertura ${result.coverage}% na explicação ativa.`,
          correction: `Revisitar os conceitos ausentes: ${missingText}.`,
          nextAction: `Reler a síntese/grifos de ${source.title} e explicar novamente em 3 linhas.`,
          domain: ['reading', 'study', 'goal'].includes(source.domain) ? source.domain : null,
          itemId: ['reading', 'study', 'goal'].includes(source.domain) ? source.id : null,
          status: 'open',
          createdAt: now,
          updatedAt: now
        });
        saveData('Lacuna registrada no Caderno de erros');
        return;
      }

      if (event.target.closest('[data-ar-export-feynman]') && arState.lastEval) {
        const { source, explanation, result } = arState.lastEval;
        const cards = [{
          front: `Explique com suas palavras: ${source.title}`,
          back: `${explanation}${result.missing.length ? `\nPontos para lembrar: ${result.missing.join(', ')}` : ''}`,
          tags: ['compasso', 'feynman', source.title]
        }];
        downloadTsv(`compasso-feynman-anki.tsv`, cards);
        return;
      }

      const exportNoteCards = event.target.closest('[data-export-note-anki]');
      if (exportNoteCards) {
        const note = (state.data.notes || []).find(n => n.id === exportNoteCards.dataset.exportNoteAnki);
        if (note) {
          const cards = model.extractAnkiCardsFromMarkdown(note.content, note.title, note.tags || []);
          downloadTsv(`anki-${note.title.replace(/[\\/:*?"<>|]/g, '-')}.tsv`, cards, 'Nenhum card encontrado nesta nota. Use "Pergunta >> Resposta" ou "{{termo oculto}}".');
        }
      }
    });

    document.addEventListener('change', event => {
      if (event.target.id === 'arFeynmanSource') {
        arState.selectedSourceKey = event.target.value;
        arState.lastEval = null;
      }
    });

    document.addEventListener('submit', event => {
      if (event.target.id !== 'arFeynmanForm') return;
      event.preventDefault();
      const sourceKey = document.getElementById('arFeynmanSource')?.value;
      const explanation = document.getElementById('arFeynmanText')?.value.trim() || '';
      const source = feynmanSources().find(s => s.key === sourceKey);
      if (!source || !explanation) return;
      arState.selectedSourceKey = sourceKey;
      arState.lastEval = {
        source,
        explanation,
        result: model.evaluateFeynmanExplanation(explanation, source.referenceText)
      };
      renderDailyReview();
    });
  }

  install();
  runtime.register('active-review', { order: 780, afterRender: renderDailyReview });
  root.CompassoActiveReview = Object.freeze({
    render: renderDailyReview,
    downloadTsv,
    addErrorToToday
  });
})(globalThis);

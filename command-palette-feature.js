/* Compasso · Paleta de comando global (Ctrl+K / Cmd+K) */
(function(root){
  const runtime = root.CompassoFeatures;
  if (!runtime) return;

  const paletteState = { open: false, activeIndex: 0, items: [], returnFocus: null, justClosedAt: 0 };

  const iconSvg = name => `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const esc = value => typeof escapeHtml === 'function'
    ? escapeHtml(String(value ?? ''))
    : String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function openRoute(route) {
    if (root.CompassoInformationArchitecture?.open) root.CompassoInformationArchitecture.open(route);
    else if (typeof switchView === 'function') switchView(route);
  }

  function buildCatalog() {
    const entries = [];
    const push = item => entries.push({ ...item, _haystack: normalizeText(`${item.title} ${item.subtitle || ''} ${item.group || ''} ${item.keywords || ''}`) });

    // Ações rápidas
    push({ id: 'act:focus', group: 'Ações rápidas', title: 'Iniciar foco', subtitle: 'Executar a próxima ação planejada em Hoje', icon: 'play', keywords: 'executar sessao timer deep work', run: () => runtime.execute('today.executePrimary', {}) });
    push({ id: 'act:today-action', group: 'Ações rápidas', title: 'Nova ação em Hoje', subtitle: 'Adicionar tarefa ao plano do dia', icon: 'plus', keywords: 'tarefa plano hoje', run: () => { openRoute('today'); queueMicrotask(() => document.querySelector('[data-today-custom]')?.click()); } });
    push({ id: 'act:new-reading', group: 'Ações rápidas', title: 'Nova leitura', subtitle: 'Cadastrar livro físico ou Kindle', icon: 'book', keywords: 'livro kindle adicionar', run: () => typeof openDialog === 'function' && openDialog('reading') });
    push({ id: 'act:new-manga', group: 'Ações rápidas', title: 'Novo mangá (por volumes)', subtitle: 'Cadastrar série para avaliar volume por volume', icon: 'book', keywords: 'manga quadrinho volume anime', run: () => { if (typeof openDialog === 'function') { openDialog('reading'); const sel = document.getElementById('readingFormat'); if (sel) { sel.value = 'manga'; sel.dispatchEvent(new Event('change')); } } } });
    push({ id: 'act:new-study', group: 'Ações rápidas', title: 'Novo estudo', subtitle: 'Cadastrar curso, trilha ou edital', icon: 'study', keywords: 'curso trilha edital adicionar', run: () => typeof openDialog === 'function' && openDialog('study') });
    push({ id: 'act:new-goal', group: 'Ações rápidas', title: 'Nova meta', subtitle: 'Cadastrar objetivo conectado à execução', icon: 'target', keywords: 'objetivo adicionar', run: () => typeof openDialog === 'function' && openDialog('goal') });
    push({ id: 'act:export-errors-anki', group: 'Ações rápidas', title: 'Exportar erros abertos → Anki (.tsv)', subtitle: 'Gerar arquivo TSV pronto para importar no Anki', icon: 'export', keywords: 'anki tsv erros flashcards exportar', run: () => document.querySelector('[data-ar-export-errors]')?.click() || openRoute('dailyreview') });
    push({ id: 'act:energy', group: 'Ações rápidas', title: 'Mapa de energia', subtitle: 'Consultar padrões de energia por horário', icon: 'pulse', keywords: 'check-in energia mapa', run: () => document.getElementById('energyMapBtn')?.click() });
    push({ id: 'act:theme', group: 'Ações rápidas', title: 'Alternar tema claro / escuro', subtitle: 'Trocar aparência imediatamente', icon: 'compasso-today', keywords: 'dark light modo escuro claro', run: () => document.getElementById('themeToggle')?.click() });

    // Navegação (3 áreas + subvisões)
    const navRoutes = [
      ['today', 'Hoje', 'Plano diário, hábitos, energia e foco principal', 'compasso-today', 'inicio dia habitos'],
      ['fronts', 'Frentes', 'Leituras & Mangás, Estudos e Metas', 'compasso-fronts', 'biblioteca'],
      ['reading', 'Leituras & Mangás', 'Livros físicos, Kindle e mangás por volume', 'book', 'livros kindle manga biblioteca'],
      ['study', 'Estudos', 'Cursos, certificações, edital por tópicos e carga horária', 'study', 'cursos materias edital prova'],
      ['goal', 'Metas', 'Objetivos e progresso conectado', 'target', 'objetivos'],
      ['review', 'Revisão', 'Revisão semanal, grifos, erros e ritmo', 'compasso-review', 'revisar'],
      ['weekly', 'Revisão semanal', 'Fechar a semana em 3 passos com evidências e prioridades', 'calendar', 'semana planejamento'],
      ['dailyreview', 'Grifos & Feynman', 'Revisão diária de grifos, explicação ativa e ponte Anki', 'book', 'grifos feynman anki revisao'],
      ['weakness', 'Caderno de erros', 'Assuntos fracos e correções acionáveis', 'target', 'erros falhas'],
      ['analytics', 'Ritmo & Histórico', 'Hábitos de 7 dias, Energia × Foco e histórico de sessões', 'spark', 'estatisticas historico habitos energia']
    ];
    navRoutes.forEach(([route, title, subtitle, iconName, keywords]) => {
      push({ id: `nav:${route}`, group: 'Ir para', title, subtitle, icon: iconName, keywords, run: () => openRoute(route) });
    });

    // Itens reais do usuário
    const data = typeof state === 'object' && state?.data ? state.data : null;
    if (data) {
      const domainMeta = {
        reading: { group: 'Leituras', icon: 'book' },
        study: { group: 'Estudos', icon: 'study' },
        goal: { group: 'Metas', icon: 'target' }
      };
      ['reading', 'study', 'goal'].forEach(domain => {
        (data[domain] || []).slice(0, 40).forEach(item => {
          push({
            id: `item:${domain}:${item.id}`,
            group: domainMeta[domain].group,
            title: item.title || 'Sem título',
            subtitle: `${item.progress ?? 0}% · ${item.readingFormat === 'manga' ? 'Mangá · Abrir volumes & notas' : (item.meta || 'Abrir caderno')}`,
            icon: domainMeta[domain].icon,
            keywords: `${item.meta || ''} ${item.note || ''} ${item.readingFormat || ''}`,
            run: () => {
              openRoute(domain);
              if (root.CompassoItemNotebook?.open) root.CompassoItemNotebook.open(domain, item.id);
            }
          });
        });
      });
    }

    return entries;
  }

  function filterCatalog(query) {
    const tokens = normalizeText(query).trim().split(/\s+/).filter(Boolean);
    const catalog = buildCatalog();
    if (!tokens.length) return catalog.slice(0, 14);
    return catalog
      .map(entry => {
        const titleNorm = normalizeText(entry.title);
        const matchesAll = tokens.every(tok => entry._haystack.includes(tok));
        if (!matchesAll) return null;
        let score = 0;
        for (const tok of tokens) {
          if (titleNorm.startsWith(tok)) score += 30;
          else if (titleNorm.includes(tok)) score += 15;
          else score += 5;
        }
        return { entry, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 16)
      .map(x => x.entry);
  }

  function renderResults(query = '') {
    const list = document.getElementById('cmdPaletteList');
    if (!list) return;
    paletteState.items = filterCatalog(query);
    if (paletteState.activeIndex >= paletteState.items.length) paletteState.activeIndex = 0;
    if (!paletteState.items.length) {
      list.innerHTML = '<div class="cmd-empty">Nenhum resultado encontrado. Tente outro termo.</div>';
      return;
    }
    let lastGroup = '';
    list.innerHTML = paletteState.items.map((item, idx) => {
      const groupHeading = item.group !== lastGroup
        ? `<div class="cmd-group">${esc(item.group)}</div>`
        : '';
      lastGroup = item.group;
      const active = idx === paletteState.activeIndex;
      return `${groupHeading}<button type="button" class="cmd-item${active ? ' active' : ''}" role="option" aria-selected="${active}" data-cmd-index="${idx}"><span class="cmd-item-icon">${iconSvg(item.icon)}</span><span class="cmd-item-text"><strong>${esc(item.title)}</strong><small>${esc(item.subtitle || '')}</small></span></button>`;
    }).join('');
  }

  function closePalette({ restoreFocus = true } = {}) {
    const dialog = document.getElementById('compassoCommandPalette');
    const input = document.getElementById('cmdPaletteInput');
    paletteState.justClosedAt = Date.now();
    input?.blur?.();
    if (dialog) {
      if (!restoreFocus) delete dialog._dsOpener;
      if (dialog.open) dialog.close();
    }
    paletteState.open = false;
    const target = restoreFocus ? paletteState.returnFocus : null;
    paletteState.returnFocus = null;
    if (target) requestAnimationFrame(() => target?.focus?.({ preventScroll: true }));
  }

  function openPalette(trigger = null) {
    if (Date.now() - paletteState.justClosedAt < 250) return;
    const dialog = document.getElementById('compassoCommandPalette');
    const input = document.getElementById('cmdPaletteInput');
    if (!dialog || !input) return;
    paletteState.returnFocus = trigger || document.activeElement;
    paletteState.activeIndex = 0;
    paletteState.open = true;
    input.value = '';
    renderResults('');
    if (!dialog.open) dialog.showModal();
    requestAnimationFrame(() => input.focus());
  }

  function executeItem(index) {
    const item = paletteState.items[index];
    if (!item) return;
    closePalette({ restoreFocus: false });
    setTimeout(() => {
      try { item.run(); } catch (err) { console.error(err); }
    }, 0);
  }

  function install() {
    if (!document.getElementById('cmdPaletteTrigger')) {
      const nav = document.querySelector('.sidebar .nav');
      nav?.insertAdjacentHTML('afterend', `<button type="button" class="cmd-trigger" id="cmdPaletteTrigger" aria-label="Abrir busca rápida e comandos (Ctrl+K)">${iconSvg('search')}<span>Busca rápida</span><kbd>Ctrl K</kbd></button>`);
    }
    if (!document.getElementById('compassoCommandPalette')) {
      document.body.insertAdjacentHTML('beforeend', `
        <dialog id="compassoCommandPalette" class="cmd-palette" aria-label="Paleta de comandos e busca rápida">
          <div class="cmd-palette-head">
            ${iconSvg('search')}
            <input id="cmdPaletteInput" type="search" autocomplete="off" placeholder="Ir para uma tela, abrir livro, nota ou ação…" aria-label="Buscar comandos, telas, leituras e notas" />
            <button type="button" class="close-btn" id="cmdPaletteClose" aria-label="Fechar">${iconSvg('x')}</button>
          </div>
          <div class="cmd-palette-list" id="cmdPaletteList" role="listbox" aria-label="Resultados"></div>
          <div class="cmd-palette-foot"><span>↑↓ navegar</span><span>Enter abrir</span><span>Esc fechar</span></div>
        </dialog>
      `);
    }

    document.getElementById('cmdPaletteTrigger')?.addEventListener('click', event => openPalette(event.currentTarget));
    document.getElementById('cmdPaletteClose')?.addEventListener('click', closePalette);
    const dialog = document.getElementById('compassoCommandPalette');
    dialog?.addEventListener('click', event => {
      if (event.target === dialog) closePalette();
      const btn = event.target.closest('[data-cmd-index]');
      if (btn) executeItem(Number(btn.dataset.cmdIndex));
    });
    dialog?.addEventListener('cancel', () => { paletteState.open = false; });

    const input = document.getElementById('cmdPaletteInput');
    input?.addEventListener('input', () => {
      paletteState.activeIndex = 0;
      renderResults(input.value);
    });
    input?.addEventListener('keydown', event => {
      if (!paletteState.items.length) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        paletteState.activeIndex = (paletteState.activeIndex + 1) % paletteState.items.length;
        renderResults(input.value);
        document.querySelector('.cmd-item.active')?.scrollIntoView({ block: 'nearest' });
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        paletteState.activeIndex = (paletteState.activeIndex - 1 + paletteState.items.length) % paletteState.items.length;
        renderResults(input.value);
        document.querySelector('.cmd-item.active')?.scrollIntoView({ block: 'nearest' });
      } else if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        executeItem(paletteState.activeIndex);
      }
    });

    document.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const dlg = document.getElementById('compassoCommandPalette');
        if (dlg?.open) closePalette();
        else openPalette(document.activeElement);
      }
    });

    runtime.command('commandPalette.open', () => openPalette());
  }

  install();
  runtime.register('command-palette', { order: 1250 });
  root.CompassoCommandPalette = Object.freeze({ open: openPalette, close: closePalette });
})(globalThis);

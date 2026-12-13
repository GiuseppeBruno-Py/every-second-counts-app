/* Compasso · Modelo puro de Rituais Calmos (Orçamento diário e Revisão semanal em 3 passos) */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CompassoCalmRitualsModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  const DEFAULT_ACTION_MINUTES = 30;
  const DEFAULT_CAPACITY_MINUTES = 180;

  function formatMinutes(totalMinutes) {
    const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (!h) return `${m} min`;
    return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`;
  }

  function estimateRefMinutes(ref, stateData) {
    if (!ref || typeof ref !== 'object') return DEFAULT_ACTION_MINUTES;
    if (Number.isFinite(Number(ref.estimatedMinutes)) && Number(ref.estimatedMinutes) > 0) {
      return Math.min(480, Math.round(Number(ref.estimatedMinutes)));
    }
    if (ref.domain && ref.itemId && Array.isArray(stateData?.[ref.domain])) {
      const item = stateData[ref.domain].find(x => x.id === ref.itemId);
      if (item && Number.isFinite(Number(item.estimatedMinutes)) && Number(item.estimatedMinutes) > 0) {
        return Math.min(480, Math.round(Number(item.estimatedMinutes)));
      }
    }
    return DEFAULT_ACTION_MINUTES;
  }

  function computeDailyWorkload(planItems, stateData, capacityMinutes = DEFAULT_CAPACITY_MINUTES) {
    const list = Array.isArray(planItems) ? planItems : [];
    const cap = Math.max(30, Math.min(720, Math.round(Number(capacityMinutes) || DEFAULT_CAPACITY_MINUTES)));
    let plannedMinutes = 0;
    let completedMinutes = 0;

    for (const ref of list) {
      const mins = estimateRefMinutes(ref, stateData);
      plannedMinutes += mins;
      if (ref.completedAt) completedMinutes += mins;
    }

    const remainingMinutes = Math.max(0, plannedMinutes - completedMinutes);
    const ratio = cap > 0 ? Math.round((plannedMinutes / cap) * 100) : 0;
    const overloaded = plannedMinutes > cap;
    const tone = !list.length
      ? 'empty'
      : overloaded
        ? 'overloaded'
        : ratio >= 80
          ? 'heavy'
          : 'balanced';

    const guidance = !list.length
      ? 'Escolha 2 a 4 ações realistas para hoje.'
      : overloaded
        ? `Dia ${formatMinutes(plannedMinutes - cap)} acima da capacidade — considere adiar 1 ação.`
        : ratio >= 80
          ? 'Dia bem preenchido. Proteja suas pausas.'
          : 'Carga realista e sustentável para hoje.';

    return {
      itemCount: list.length,
      plannedMinutes,
      completedMinutes,
      remainingMinutes,
      capacityMinutes: cap,
      percent: Math.min(100, ratio),
      rawPercent: ratio,
      overloaded,
      tone,
      summary: `${formatMinutes(plannedMinutes)} de ${formatMinutes(cap)}`,
      guidance
    };
  }

  function inRange(isoString, start, end) {
    if (!isoString) return false;
    const t = new Date(isoString).getTime();
    return Number.isFinite(t) && t >= start.getTime() && t < end.getTime();
  }

  function buildCalmWeeklySnapshot(data, range) {
    const start = range?.start instanceof Date ? range.start : new Date(Date.now() - 7 * 86400000);
    const end = range?.end instanceof Date ? range.end : new Date();

    const plans = (data?.dailyPlans || []).filter(p => p?.date && inRange(`${p.date}T12:00:00`, start, end));
    const sessions = (data?.executionSessions || []).filter(s => s?.status === 'completed' && inRange(s.endedAt || s.startedAt, start, end));
    const focusedMinutes = Math.round(sessions.reduce((sum, s) => sum + (Number(s.durationMs) || 0), 0) / 60000);

    let plannedActions = 0;
    let completedActions = 0;
    const unfinished = [];
    const seenUnfinished = new Set();

    for (const plan of plans) {
      for (const ref of (plan.items || [])) {
        plannedActions += 1;
        if (ref.completedAt) {
          completedActions += 1;
        } else {
          const key = ref.type === 'custom' ? `custom:${ref.title}` : ref.type === 'capability-attempt' ? `cap:${ref.capabilityRef?.outcomeId}` : `${ref.domain}:${ref.itemId}`;
          if (!seenUnfinished.has(key)) {
            seenUnfinished.add(key);
            const linked = ref.domain && ref.itemId ? data?.[ref.domain]?.find(x => x.id === ref.itemId) : null;
            unfinished.push({
              key,
              date: plan.date,
              title: ref.type === 'custom' ? ref.title : ref.type === 'capability-attempt' ? (ref.capabilityRef?.attemptText || 'Tentativa') : (linked?.title || 'Ação'),
              domain: ref.domain || null,
              itemId: ref.itemId || null,
              type: ref.type || 'item'
            });
          }
        }
      }
    }

    let weeklyHighlights = 0;
    let weeklyMangaVolumes = 0;
    for (const domain of ['reading', 'study', 'goal']) {
      for (const item of (data?.[domain] || [])) {
        weeklyHighlights += (item?.highlights || []).filter(h => inRange(h.createdAt, start, end)).length;
        if (domain === 'reading' && item.readingFormat === 'manga') {
          weeklyMangaVolumes += (item?.volumes || []).filter(v => v.status === 'read' && v.readAt && inRange(`${v.readAt}T12:00:00`, start, end)).length;
        }
      }
    }

    const openErrors = (data?.errorNotebook || []).filter(e => e && e.status !== 'resolved');

    return {
      sessionsCount: sessions.length,
      focusedMinutes,
      focusedLabel: formatMinutes(focusedMinutes),
      plannedActions,
      completedActions,
      completionRate: plannedActions ? Math.round((completedActions / plannedActions) * 100) : 0,
      weeklyHighlights,
      weeklyMangaVolumes,
      openErrorsCount: openErrors.length,
      unfinished: unfinished.slice(0, 8)
    };
  }

  return Object.freeze({
    DEFAULT_ACTION_MINUTES,
    DEFAULT_CAPACITY_MINUTES,
    formatMinutes,
    estimateRefMinutes,
    computeDailyWorkload,
    buildCalmWeeklySnapshot
  });
});

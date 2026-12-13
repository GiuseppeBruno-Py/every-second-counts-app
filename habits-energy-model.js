/* Compasso · Modelo puro de Hábitos Mínimos e Correlação Energia × Foco (estilo Lunatask) */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CompassoHabitsEnergyModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  const ENERGY_META = Object.freeze([
    { level: 'high', label: 'Energia alta' },
    { level: 'medium', label: 'Energia média' },
    { level: 'low', label: 'Energia baixa' }
  ]);
  const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  function dateKey(input = new Date()) {
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input)) return input.slice(0, 10);
    const d = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function lastNDays(count = 7, todayStr = dateKey()) {
    const base = new Date(`${dateKey(todayStr)}T12:00:00`);
    const days = [];
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const key = dateKey(d);
      days.push({ key, weekday: WEEKDAYS[d.getDay()], dayNum: d.getDate() });
    }
    return days;
  }

  function normalizeHabit(entry, fallbackIndex = 1) {
    if (!entry || typeof entry !== 'object') return null;
    const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, 120) : '';
    if (!title) return null;
    const logs = {};
    if (entry.logs && typeof entry.logs === 'object') {
      Object.entries(entry.logs).forEach(([k, v]) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v) logs[k] = true;
      });
    }
    return {
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `hab${Date.now()}_${fallbackIndex}`,
      title,
      archived: Boolean(entry.archived),
      logs,
      createdAt: typeof entry.createdAt === 'string' && entry.createdAt ? entry.createdAt : new Date().toISOString()
    };
  }

  function normalizeHabits(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach((entry, idx) => {
      const norm = normalizeHabit(entry, idx + 1);
      if (!norm || seen.has(norm.id)) return;
      seen.add(norm.id);
      out.push(norm);
    });
    return out;
  }

  function toggleHabitLog(habits, habitId, key = dateKey()) {
    const targetDay = dateKey(key);
    return normalizeHabits(habits).map(h => {
      if (h.id !== habitId) return h;
      const nextLogs = { ...h.logs };
      if (nextLogs[targetDay]) delete nextLogs[targetDay];
      else nextLogs[targetDay] = true;
      return { ...h, logs: nextLogs };
    });
  }

  function habitStats(habit, todayStr = dateKey()) {
    const days = lastNDays(7, todayStr);
    const logs = habit?.logs || {};
    const weekDone = days.filter(d => Boolean(logs[d.key])).length;
    const doneToday = Boolean(logs[dateKey(todayStr)]);

    // Gentle streak: counts backwards from today if checked, otherwise from yesterday
    let streak = 0;
    const base = new Date(`${dateKey(todayStr)}T12:00:00`);
    let offset = doneToday ? 0 : 1;
    for (let i = 0; i < 365; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() - (offset + i));
      if (logs[dateKey(d)]) streak++;
      else break;
    }

    return {
      doneToday,
      weekDone,
      weekTotal: days.length,
      streak,
      days: days.map(d => ({ ...d, done: Boolean(logs[d.key]) }))
    };
  }

  function normalizeEnergyLevel(raw) {
    const v = String(raw || '').trim().toLowerCase();
    if (v === 'high' || v === 'alta' || v === '5' || v === '4') return 'high';
    if (v === 'medium' || v === 'media' || v === 'média' || v === '3') return 'medium';
    if (v === 'low' || v === 'baixa' || v === '2' || v === '1') return 'low';
    return '';
  }

  function computeEnergyFocusCorrelation(data) {
    const rawLogs = [
      ...(Array.isArray(data?.energyCheckins) ? data.energyCheckins : []),
      ...(Array.isArray(data?.energyLogs) ? data.energyLogs : [])
    ];
    const sessions = Array.isArray(data?.sessions) ? data.sessions.filter(s => s && s.status === 'completed') : [];
    const planByDate = new Map();
    if (Array.isArray(data?.dailyPlans)) {
      data.dailyPlans.forEach(p => { if (p && p.date) planByDate.set(dateKey(p.date), p); });
    } else if (data?.dailyPlans && typeof data.dailyPlans === 'object') {
      Object.entries(data.dailyPlans).forEach(([k, p]) => { if (p) planByDate.set(dateKey(k), p); });
    }

    const sessionEnergy = new Map();
    const dayEnergy = new Map();
    rawLogs
      .slice()
      .sort((a, b) => String(a.startedAt || a.timestamp || a.createdAt || '').localeCompare(String(b.startedAt || b.timestamp || b.createdAt || '')))
      .forEach(log => {
        const level = normalizeEnergyLevel(log.energyBefore || log.level || log.energy || log.energyAfter);
        const stamp = log.startedAt || log.timestamp || log.createdAt || log.date;
        if (!level) return;
        if (log.sessionId) sessionEnergy.set(log.sessionId, level);
        if (stamp) dayEnergy.set(dateKey(stamp), level);
      });

    const buckets = {
      high: { level: 'high', label: 'Energia alta', days: new Set(), sessionsCount: 0, totalMinutes: 0, plannedActions: 0, completedActions: 0 },
      medium: { level: 'medium', label: 'Energia média', days: new Set(), sessionsCount: 0, totalMinutes: 0, plannedActions: 0, completedActions: 0 },
      low: { level: 'low', label: 'Energia baixa', days: new Set(), sessionsCount: 0, totalMinutes: 0, plannedActions: 0, completedActions: 0 }
    };

    dayEnergy.forEach((level, day) => {
      buckets[level].days.add(day);
      const plan = planByDate.get(day);
      if (plan && Array.isArray(plan.items)) {
        buckets[level].plannedActions += plan.items.length;
        buckets[level].completedActions += plan.items.filter(x => x && x.completedAt).length;
      }
    });

    sessions.forEach(session => {
      const explicitLevel = normalizeEnergyLevel(session.energyLevel || session.energyBefore) || sessionEnergy.get(session.id) || '';
      const sDay = dateKey(session.endedAt || session.startedAt || '');
      const level = explicitLevel || dayEnergy.get(sDay) || '';
      if (!level || !buckets[level]) return;
      buckets[level].days.add(sDay);
      buckets[level].sessionsCount += 1;
      buckets[level].totalMinutes += Math.max(0, Math.round((Number(session.durationMs) || 0) / 60000));
    });

    const rows = ENERGY_META.map(meta => {
      const b = buckets[meta.level];
      const avgSessionMinutes = b.sessionsCount > 0 ? Math.round(b.totalMinutes / b.sessionsCount) : 0;
      const planCompletionRate = b.plannedActions > 0 ? Math.round((b.completedActions / b.plannedActions) * 100) : null;
      return {
        level: b.level,
        label: b.label,
        daysCount: b.days.size,
        sessionsCount: b.sessionsCount,
        totalMinutes: b.totalMinutes,
        avgSessionMinutes,
        planCompletionRate
      };
    });

    const totalLinkedSessions = rows.reduce((sum, r) => sum + r.sessionsCount, 0);
    const totalMinutesAll = rows.reduce((sum, r) => sum + r.totalMinutes, 0);
    const best = rows.slice().sort((a, b) => b.totalMinutes - a.totalMinutes || b.sessionsCount - a.sessionsCount)[0];

    let insight = 'Registre sua energia em Hoje antes de focar para descobrir em qual faixa você rende melhor.';
    if (totalLinkedSessions >= 2 && best && best.totalMinutes > 0) {
      const share = totalMinutesAll > 0 ? Math.round((best.totalMinutes / totalMinutesAll) * 100) : 0;
      insight = `Você concentrou ${share}% do seu tempo focado em ${best.label.toLowerCase()} (${best.sessionsCount} sessões, média de ${best.avgSessionMinutes} min).`;
    } else if (dayEnergy.size > 0 && totalLinkedSessions < 2) {
      insight = 'Continue concluindo sessões nos dias com energia registrada para revelar seu padrão de ritmo.';
    }

    return {
      rows,
      totalDaysWithEnergy: dayEnergy.size,
      totalLinkedSessions,
      totalMinutes: totalMinutesAll,
      insight
    };
  }

  return Object.freeze({
    dateKey,
    lastNDays,
    normalizeHabit,
    normalizeHabits,
    toggleHabitLog,
    habitStats,
    computeEnergyFocusCorrelation
  });
});

/* Compasso · Modelo puro do Caderno do Item (Mangás por volume, grifos e Kindle) */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CompassoItemNotebookModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  const VOLUME_STATUSES = Object.freeze(['unread', 'reading', 'read']);

  function normalizeRating(value) {
    if (value === null || value === undefined || value === '') return 0;
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 0;
    const clamped = Math.min(5, Math.max(0.5, Math.round(num * 2) / 2));
    return clamped;
  }

  function normalizeVolume(entry, fallbackNumber = 1) {
    if (!entry || typeof entry !== 'object') return null;
    const rawNum = Number(entry.number ?? fallbackNumber);
    const number = Number.isFinite(rawNum) && rawNum > 0 ? Math.round(rawNum * 10) / 10 : Math.max(1, Math.round(Number(fallbackNumber) || 1));
    const status = VOLUME_STATUSES.includes(entry.status) ? entry.status : 'unread';
    const rating = normalizeRating(entry.rating);
    const note = typeof entry.note === 'string' ? entry.note.trim().slice(0, 1000) : '';
    const readAt = typeof entry.readAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(entry.readAt)
      ? entry.readAt.slice(0, 10)
      : (status === 'read' ? new Date().toISOString().slice(0, 10) : null);
    return { number, status, rating, note, readAt };
  }

  function normalizeVolumes(list) {
    if (!Array.isArray(list)) return [];
    const byNumber = new Map();
    list.forEach((entry, idx) => {
      const normalized = normalizeVolume(entry, idx + 1);
      if (!normalized) return;
      byNumber.set(normalized.number, normalized);
    });
    return [...byNumber.values()].sort((a, b) => a.number - b.number);
  }

  function generateVolumeRange(existing, totalVolumes, currentVolumes = 0) {
    const count = Math.min(200, Math.max(0, Math.round(Number(totalVolumes) || 0)));
    const readCount = Math.max(0, Math.round(Number(currentVolumes) || 0));
    const map = new Map(normalizeVolumes(existing).map(v => [v.number, v]));
    for (let n = 1; n <= count; n++) {
      if (!map.has(n)) {
        const isRead = n <= readCount;
        map.set(n, {
          number: n,
          status: isRead ? 'read' : 'unread',
          rating: 0,
          note: '',
          readAt: isRead ? new Date().toISOString().slice(0, 10) : null
        });
      }
    }
    return [...map.values()].sort((a, b) => a.number - b.number);
  }

  function upsertVolume(existing, entry) {
    const normalized = normalizeVolume(entry, 1);
    if (!normalized) return normalizeVolumes(existing);
    const map = new Map(normalizeVolumes(existing).map(v => [v.number, v]));
    map.set(normalized.number, normalized);
    return [...map.values()].sort((a, b) => a.number - b.number);
  }

  function summarizeManga(volumes, totalVolumes = 0) {
    const list = normalizeVolumes(volumes);
    const readCount = list.filter(v => v.status === 'read').length;
    const readingCount = list.filter(v => v.status === 'reading').length;
    const rated = list.filter(v => v.rating > 0);
    const averageRating = rated.length
      ? Math.round((rated.reduce((sum, v) => sum + v.rating, 0) / rated.length) * 10) / 10
      : null;
    const total = Math.max(0, Math.round(Number(totalVolumes) || 0));
    const progress = total > 0 ? Math.min(100, Math.round((Math.min(readCount, total) / total) * 100)) : null;
    return {
      totalTracked: list.length,
      readCount,
      readingCount,
      ratedCount: rated.length,
      averageRating,
      progress
    };
  }

  function formatStars(rating) {
    const raw = Number(rating);
    if (!Number.isFinite(raw) || raw <= 0) return 'Sem nota';
    const val = Math.min(5, Math.round(raw * 10) / 10);
    return `${val.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(val) ? 0 : 1, maximumFractionDigits: 1 })}/5`;
  }

  function normalizeHighlight(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const text = typeof entry.text === 'string' ? entry.text.trim().slice(0, 2500) : '';
    if (!text) return null;
    const now = new Date().toISOString();
    return {
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `hl${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
      text,
      location: typeof entry.location === 'string' ? entry.location.trim().slice(0, 80) : '',
      note: typeof entry.note === 'string' ? entry.note.trim().slice(0, 1200) : '',
      source: entry.source === 'kindle' ? 'kindle' : 'manual',
      createdAt: typeof entry.createdAt === 'string' && entry.createdAt ? entry.createdAt : now
    };
  }

  function normalizeHighlights(list) {
    if (!Array.isArray(list)) return [];
    return list.map(normalizeHighlight).filter(Boolean);
  }

  function highlightFingerprint(item) {
    return `${String(item?.text || '').trim().toLowerCase().replace(/\s+/g, ' ')}|${String(item?.location || '').trim().toLowerCase()}`;
  }

  function mergeHighlights(existing, incoming) {
    const current = normalizeHighlights(existing);
    const seen = new Set(current.map(highlightFingerprint));
    const added = [];
    for (const raw of normalizeHighlights(incoming)) {
      const fp = highlightFingerprint(raw);
      if (seen.has(fp)) continue;
      seen.add(fp);
      added.push(raw);
    }
    return { highlights: [...added, ...current], addedCount: added.length, skippedCount: normalizeHighlights(incoming).length - added.length };
  }

  function parseKindleClippings(rawText, filterTitle = '') {
    const cleaned = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    if (!cleaned.trim()) return [];
    const blocks = cleaned.split(/\n?={5,}\n?/).map(b => b.trim()).filter(Boolean);
    const normFilter = String(filterTitle || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const results = [];

    for (const block of blocks) {
      const lines = block.split('\n').map(l => l.trim());
      if (lines.length < 3) continue;
      const headerTitle = lines[0];
      const metaLine = lines[1] || '';
      const bodyLines = lines.slice(2).filter(Boolean);
      const quote = bodyLines.join('\n').trim();
      if (!quote) continue;
      if (/bookmark|marcador/i.test(metaLine) && !/highlight|destaque|note|nota/i.test(metaLine)) continue;

      if (normFilter) {
        const normHeader = headerTitle.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!normHeader.includes(normFilter) && !normFilter.includes(normHeader.replace(/\s*\([^)]*\)\s*$/, '').trim())) continue;
      }

      const pageMatch = metaLine.match(/(?:página|page|p\.)\s*([\d–-]+)/i);
      const locMatch = metaLine.match(/(?:posição|location|loc\.)\s*([\d–-]+)/i);
      const locParts = [];
      if (pageMatch) locParts.push(`pág. ${pageMatch[1]}`);
      if (locMatch) locParts.push(`pos. ${locMatch[1]}`);

      results.push({
        bookTitle: headerTitle,
        text: quote.slice(0, 2500),
        location: locParts.join(' · '),
        note: '',
        source: 'kindle',
        createdAt: new Date().toISOString()
      });
    }
    return results;
  }

  function mangaReviewMarkdown(item) {
    const volumes = normalizeVolumes(item?.volumes);
    const summary = summarizeManga(volumes, item?.totalVolumes);
    const header = [
      `# ${item?.title || 'Mangá'} — Avaliações por Volume`,
      '',
      `- **Contexto / Autor:** ${item?.meta || '—'}`,
      `- **Progresso:** ${summary.readCount}${item?.totalVolumes ? ` de ${item.totalVolumes}` : ''} volumes lidos`,
      `- **Nota média:** ${summary.averageRating ? `★ ${formatStars(summary.averageRating)} (${summary.ratedCount} avaliados)` : 'Sem avaliações ainda'}`,
      ''
    ];
    if (!volumes.length) {
      header.push('_Nenhum volume registrado ainda._');
      return header.join('\n');
    }
    header.push('| Volume | Status | Nota | Comentário |');
    header.push('| --- | --- | --- | --- |');
    const statusMap = { read: 'Lido', reading: 'Lendo', unread: 'Na fila' };
    volumes.forEach(v => {
      const noteEsc = (v.note || '—').replace(/\|/g, '\\|').replace(/\n+/g, ' ');
      header.push(`| Vol. ${v.number} | ${statusMap[v.status] || v.status} | ${v.rating ? `★ ${formatStars(v.rating)}` : '—'} | ${noteEsc} |`);
    });
    return header.join('\n') + '\n';
  }

  const STUDY_TOPIC_STATUSES = Object.freeze(['pending', 'studying', 'review', 'done']);
  const TOPIC_REVIEW_INTERVALS = Object.freeze([1, 7, 15, 30]);

  function addDaysToDateKey(dateKey, days) {
    const base = new Date(`${String(dateKey || new Date().toISOString().slice(0, 10)).slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(base.getTime())) return new Date().toISOString().slice(0, 10);
    base.setUTCDate(base.getUTCDate() + Math.round(Number(days) || 0));
    return base.toISOString().slice(0, 10);
  }

  function normalizeStudyTopic(entry, fallbackIndex = 1) {
    if (!entry || typeof entry !== 'object') return null;
    const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, 180) : '';
    if (!title) return null;
    const status = STUDY_TOPIC_STATUSES.includes(entry.status) ? entry.status : 'pending';
    const module = typeof entry.module === 'string' ? entry.module.trim().slice(0, 80) : '';
    const notes = typeof entry.notes === 'string' ? entry.notes.trim().slice(0, 800) : '';
    const nextReviewAt = typeof entry.nextReviewAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(entry.nextReviewAt)
      ? entry.nextReviewAt.slice(0, 10)
      : null;
    const reviewStage = Math.min(TOPIC_REVIEW_INTERVALS.length, Math.max(0, Math.round(Number(entry.reviewStage) || 0)));
    const now = new Date().toISOString();
    return {
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `top${Date.now()}_${fallbackIndex}`,
      title,
      module,
      status,
      reviewStage,
      nextReviewAt,
      notes,
      updatedAt: typeof entry.updatedAt === 'string' && entry.updatedAt ? entry.updatedAt : now
    };
  }

  function scheduleTopicReview(topic, todayKey = new Date().toISOString().slice(0, 10)) {
    const norm = normalizeStudyTopic(topic, 1);
    if (!norm) return null;
    const idx = Math.min(TOPIC_REVIEW_INTERVALS.length - 1, Math.max(0, norm.reviewStage));
    const intervalDays = TOPIC_REVIEW_INTERVALS[idx];
    const nextStage = Math.min(TOPIC_REVIEW_INTERVALS.length, idx + 1);
    const nextReviewAt = addDaysToDateKey(todayKey, intervalDays);
    return {
      ...norm,
      status: 'done',
      reviewStage: nextStage,
      nextReviewAt,
      intervalDays,
      updatedAt: new Date().toISOString()
    };
  }

  function topicReviewBadge(topic, todayKey = new Date().toISOString().slice(0, 10)) {
    const norm = normalizeStudyTopic(topic, 1);
    if (!norm) return { label: '', due: false, overdueDays: 0 };
    if (norm.status === 'review' && !norm.nextReviewAt) {
      return { label: 'Revisar hoje', due: true, overdueDays: 0 };
    }
    if (!norm.nextReviewAt) return { label: '', due: false, overdueDays: 0 };
    const target = new Date(`${norm.nextReviewAt}T12:00:00Z`);
    const today = new Date(`${String(todayKey).slice(0, 10)}T12:00:00Z`);
    const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
    if (diff < 0) return { label: `Atrasado ${Math.abs(diff)}d`, due: true, overdueDays: Math.abs(diff) };
    if (diff === 0) return { label: 'Revisar hoje', due: true, overdueDays: 0 };
    return { label: `Rev. em ${diff}d`, due: false, overdueDays: 0 };
  }

  function dueStudyTopics(studyItems, todayKey = new Date().toISOString().slice(0, 10)) {
    const out = [];
    for (const item of (Array.isArray(studyItems) ? studyItems : [])) {
      if (!item || item.status === 'done') continue;
      for (const topic of normalizeStudyTopics(item.studyTopics)) {
        const badge = topicReviewBadge(topic, todayKey);
        if (badge.due) {
          out.push({
            studyId: item.id,
            studyTitle: item.title || 'Estudo',
            topic,
            badge
          });
        }
      }
    }
    return out.sort((a, b) => b.badge.overdueDays - a.badge.overdueDays || a.topic.title.localeCompare(b.topic.title));
  }

  function normalizeStudyTopics(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach((entry, idx) => {
      const norm = normalizeStudyTopic(entry, idx + 1);
      if (!norm || seen.has(norm.id)) return;
      seen.add(norm.id);
      out.push(norm);
    });
    return out;
  }

  function parseTopicsBulk(rawText) {
    const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    const stamp = Date.now();
    let currentModule = '';
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      if (/^#{1,3}\s+/.test(trimmed)) {
        currentModule = trimmed.replace(/^#{1,3}\s+/, '').trim().slice(0, 80);
        return;
      }
      const clean = trimmed
        .replace(/^[-*•]\s*/, '')
        .replace(/^\[[ xX]?\]\s*/, '')
        .trim();
      if (!clean) return;
      out.push({
        id: `top${stamp}_${idx}`,
        title: clean.slice(0, 180),
        module: currentModule,
        status: /^\[[xX]\]/.test(trimmed.replace(/^[-*•]\s*/, '')) ? 'done' : 'pending',
        nextReviewAt: null,
        notes: '',
        updatedAt: new Date().toISOString()
      });
    });
    return out;
  }

  function computeExamCountdown(examDate, todayKey = new Date().toISOString().slice(0, 10)) {
    if (typeof examDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(examDate.trim())) {
      return { examDate: '', daysLeft: null, label: '', urgent: false };
    }
    const target = new Date(`${examDate.trim()}T12:00:00Z`);
    const today = new Date(`${String(todayKey).slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(target.getTime()) || Number.isNaN(today.getTime())) {
      return { examDate: '', daysLeft: null, label: '', urgent: false };
    }
    const daysLeft = Math.round((target.getTime() - today.getTime()) / 86400000);
    let label = '';
    if (daysLeft === 0) label = 'Prova hoje';
    else if (daysLeft === 1) label = 'Prova amanhã';
    else if (daysLeft > 1) label = `Prova em ${daysLeft}d`;
    else label = `Prova há ${Math.abs(daysLeft)}d`;
    return {
      examDate: examDate.trim(),
      daysLeft,
      label,
      urgent: daysLeft >= 0 && daysLeft <= 14
    };
  }

  function summarizeStudyTopics(topics, examDate = '', todayKey = new Date().toISOString().slice(0, 10)) {
    const list = normalizeStudyTopics(topics);
    const done = list.filter(t => t.status === 'done').length;
    const reviewCount = list.filter(t => t.status === 'review').length;
    const studyingCount = list.filter(t => t.status === 'studying').length;
    const pendingCount = list.filter(t => t.status === 'pending').length;
    const total = list.length;
    const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
    const countdown = computeExamCountdown(examDate, todayKey);
    return {
      total,
      done,
      reviewCount,
      studyingCount,
      pendingCount,
      percent,
      examDate: countdown.examDate,
      examDaysLeft: countdown.daysLeft,
      examLabel: countdown.label,
      examUrgent: countdown.urgent
    };
  }

  return Object.freeze({
    VOLUME_STATUSES,
    STUDY_TOPIC_STATUSES,
    TOPIC_REVIEW_INTERVALS,
    addDaysToDateKey,
    normalizeRating,
    normalizeVolume,
    normalizeVolumes,
    generateVolumeRange,
    upsertVolume,
    summarizeManga,
    formatStars,
    normalizeHighlight,
    normalizeHighlights,
    mergeHighlights,
    parseKindleClippings,
    mangaReviewMarkdown,
    normalizeStudyTopic,
    normalizeStudyTopics,
    scheduleTopicReview,
    topicReviewBadge,
    dueStudyTopics,
    parseTopicsBulk,
    computeExamCountdown,
    summarizeStudyTopics
  });
});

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

  return Object.freeze({
    VOLUME_STATUSES,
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
    mangaReviewMarkdown
  });
});

/* Compasso · Modelo puro de Revisão Leve (Grifos do dia, Feynman e Ponte Anki TSV) */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CompassoActiveReviewModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  const STOPWORDS = new Set([
    'para', 'como', 'mais', 'pelo', 'pela', 'pelos', 'pelas', 'isso', 'essa', 'esse', 'esta', 'este', 'aqui',
    'onde', 'quando', 'porque', 'sobre', 'entre', 'muito', 'muita', 'tambem', 'ainda', 'depois', 'antes',
    'agora', 'sempre', 'nunca', 'tudo', 'cada', 'outro', 'outra', 'outros', 'outras', 'pode', 'podem',
    'fazer', 'feito', 'forma', 'parte', 'coisa', 'coisas', 'mesmo', 'mesma', 'apenas', 'assim', 'entao',
    'with', 'from', 'that', 'this', 'have', 'will', 'your', 'about', 'there', 'their', 'which', 'would',
    'into', 'than', 'then', 'them', 'they', 'were', 'been', 'being', 'some', 'more', 'most', 'only', 'also'
  ]);

  function normalizeTag(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function cleanTsvCell(value) {
    return String(value || '')
      .replace(/\r\n/g, '\n')
      .replace(/\t/g, ' ')
      .replace(/\n+/g, '<br>')
      .trim();
  }

  function extractAnkiCardsFromMarkdown(markdown, sourceTitle = '', defaultTags = []) {
    const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
    const baseTags = ['compasso', ...defaultTags, sourceTitle].map(normalizeTag).filter(Boolean);
    const uniqueBaseTags = [...new Set(baseTags)];
    const cards = [];

    for (const rawLine of lines) {
      const line = rawLine.trim().replace(/^[-*+]\s+/, '').replace(/^\d+\.\s+/, '');
      if (!line || line.startsWith('#') || line.startsWith('```')) continue;

      const arrowMatch = line.match(/^(.+?)\s*(?:>>|::)\s*(.+)$/);
      if (arrowMatch) {
        const front = arrowMatch[1].trim();
        const back = arrowMatch[2].trim();
        if (front.length >= 2 && back.length >= 2) {
          cards.push({ front, back, tags: uniqueBaseTags, kind: 'basic' });
        }
        continue;
      }

      if (/\{\{[^{}]+\}\}/.test(line)) {
        let index = 0;
        const clozeFront = line.replace(/\{\{([^{}]+)\}\}/g, (_, inner) => {
          index += 1;
          return `{{c${index}::${inner.trim()}}}`;
        });
        const plainBack = sourceTitle ? `Fonte: ${sourceTitle}` : '';
        cards.push({ front: clozeFront, back: plainBack, tags: [...uniqueBaseTags, 'cloze'], kind: 'cloze' });
      }
    }
    return cards;
  }

  function highlightsToAnkiCards(item, onlyIds = null) {
    if (!item) return [];
    const list = Array.isArray(item.highlights) ? item.highlights : [];
    const filtered = onlyIds ? list.filter(h => onlyIds.includes(h.id)) : list;
    const baseTag = normalizeTag(item.title || 'leitura');
    return filtered.map(hl => {
      const loc = hl.location ? ` (${hl.location})` : '';
      const front = hl.note
        ? `${hl.note} — ${item.title}${loc}`
        : `Qual a ideia-chave deste trecho de ${item.title}${loc}?`;
      const back = hl.text;
      const tags = ['compasso', 'grifo', baseTag].filter(Boolean);
      return { front, back, tags: [...new Set(tags)], kind: 'highlight' };
    });
  }

  function errorsToAnkiCards(errors, resolveSource = () => '') {
    if (!Array.isArray(errors)) return [];
    return errors
      .filter(err => err && (err.title || err.summary))
      .map(err => {
        const source = resolveSource(err) || '';
        const frontParts = [err.title || err.summary];
        if (err.context) frontParts.push(`Contexto: ${err.context}`);
        const backParts = [];
        if (err.correction) backParts.push(`Correção: ${err.correction}`);
        if (err.nextAction) backParts.push(`Próxima tentativa: ${err.nextAction}`);
        const tags = ['compasso', 'caderno-de-erros', normalizeTag(source)].filter(Boolean);
        return {
          front: frontParts.join('\n'),
          back: backParts.join('\n') || 'Revisar conceito e refazer exercício.',
          tags: [...new Set(tags)],
          kind: 'error'
        };
      });
  }

  function formatAnkiTsv(cards) {
    const valid = (Array.isArray(cards) ? cards : []).filter(c => c && cleanTsvCell(c.front));
    const header = ['#separator:tab', '#html:true', '#tags column:3'];
    const rows = valid.map(c => {
      const tags = (Array.isArray(c.tags) ? c.tags : []).map(normalizeTag).filter(Boolean).join(' ');
      return `${cleanTsvCell(c.front)}\t${cleanTsvCell(c.back)}\t${tags}`;
    });
    return [...header, ...rows].join('\n') + '\n';
  }

  function hashString(input) {
    let h = 2166136261;
    const str = String(input || '');
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function selectDailyHighlights(data, dateKey = new Date().toISOString().slice(0, 10), count = 3, salt = 0) {
    const pool = [];
    for (const domain of ['reading', 'study', 'goal']) {
      for (const item of (data?.[domain] || [])) {
        for (const hl of (item?.highlights || [])) {
          if (!hl?.text) continue;
          pool.push({
            domain,
            itemId: item.id,
            itemTitle: item.title || 'Sem título',
            readingFormat: item.readingFormat || null,
            highlight: hl
          });
        }
      }
    }
    if (!pool.length) return [];
    const scored = pool.map(entry => ({
      entry,
      rank: hashString(`${dateKey}:${salt}:${entry.itemId}:${entry.highlight.id || entry.highlight.text.slice(0, 40)}`)
    }));
    scored.sort((a, b) => a.rank - b.rank);
    return scored.slice(0, Math.max(1, count)).map(x => x.entry);
  }

  function extractKeyTerms(text, limit = 12) {
    const tokens = String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .match(/[a-z0-9]{4,}/g) || [];
    const counts = new Map();
    for (const tok of tokens) {
      if (STOPWORDS.has(tok) || /^\d+$/.test(tok)) continue;
      counts.set(tok, (counts.get(tok) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limit)
      .map(([word]) => word);
  }

  function evaluateFeynmanExplanation(explanation, referenceText) {
    const cleanExp = String(explanation || '').trim();
    const cleanRef = String(referenceText || '').trim();
    const expWords = cleanExp ? cleanExp.split(/\s+/).length : 0;
    const keyTerms = extractKeyTerms(cleanRef, 10);
    const normExp = cleanExp.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    const covered = keyTerms.filter(term => normExp.includes(term));
    const missing = keyTerms.filter(term => !normExp.includes(term));
    const coverage = keyTerms.length ? Math.round((covered.length / keyTerms.length) * 100) : (expWords >= 15 ? 100 : 0);
    const hasReasoning = /\b(porque|pois|portanto|exemplo|como|significa|funciona|ou seja|because|example)\b/i.test(cleanExp);

    return {
      wordCount: expWords,
      keyTermsCount: keyTerms.length,
      covered,
      missing,
      coverage,
      hasReasoning,
      verdict: !cleanExp
        ? 'Escreva sua explicação sem consultar para avaliar.'
        : coverage >= 70 && hasReasoning
          ? 'Boa clareza conceitual — você explicou com estrutura e cobriu os pontos principais.'
          : coverage >= 40
            ? 'Base presente, mas vale reforçar os conceitos ausentes abaixo.'
            : 'Lacunas importantes detectadas — ótimo candidato para o Caderno de erros ou Anki.'
    };
  }

  return Object.freeze({
    extractAnkiCardsFromMarkdown,
    highlightsToAnkiCards,
    errorsToAnkiCards,
    formatAnkiTsv,
    selectDailyHighlights,
    extractKeyTerms,
    evaluateFeynmanExplanation
  });
});

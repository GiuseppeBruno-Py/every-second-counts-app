const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../item-notebook-model.js');

test('normaliza avaliações de volumes de mangá com meias estrelas e calcula média', () => {
  const vols = model.normalizeVolumes([
    { number: 2, status: 'read', rating: 4.5, note: 'Arco excelente' },
    { number: 1, status: 'read', rating: 5, note: 'Abertura marcante' },
    { number: 3, status: 'reading', rating: 0, note: '' },
    { number: 4, status: 'unread', rating: 9 }
  ]);
  assert.deepEqual(vols.map(v => v.number), [1, 2, 3, 4]);
  assert.equal(vols[3].rating, 5);
  const summary = model.summarizeManga(vols, 10);
  assert.equal(summary.readCount, 2);
  assert.equal(summary.readingCount, 1);
  assert.equal(summary.ratedCount, 3);
  assert.equal(summary.averageRating, 4.8);
  assert.equal(summary.progress, 20);
});

test('gera grade de volumes preservando avaliações existentes', () => {
  const existing = [{ number: 1, status: 'read', rating: 4.5, note: 'Ótimo começo' }];
  const grid = model.generateVolumeRange(existing, 4, 2);
  assert.equal(grid.length, 4);
  assert.equal(grid[0].rating, 4.5);
  assert.equal(grid[0].note, 'Ótimo começo');
  assert.equal(grid[1].status, 'read');
  assert.equal(grid[2].status, 'unread');
});

test('exporta resenha de mangá em Markdown com tabela por volume', () => {
  const md = model.mangaReviewMarkdown({
    title: 'Vagabond',
    meta: 'Takehiko Inoue',
    totalVolumes: 37,
    volumes: [
      { number: 1, status: 'read', rating: 5, note: 'Traço absurdo' },
      { number: 2, status: 'read', rating: 4.5, note: 'Ritmo contemplativo' }
    ]
  });
  assert.match(md, /# Vagabond — Avaliações por Volume/);
  assert.match(md, /★ 4,8\/5/);
  assert.match(md, /\| Vol\. 1 \| Lido \| ★ 5\/5 \| Traço absurdo \|/);
});

test('importa e deduplica grifos do Kindle My Clippings em português e inglês', () => {
  const sample = [
    '\uFEFFDesigning Data-Intensive Applications (Martin Kleppmann)',
    '- Seu destaque na página 142 | Posição 2110-2118 | Adicionado: domingo, 13 de dezembro de 2026',
    '',
    'Replication means keeping a copy of the same data on multiple machines.',
    '==========',
    'Designing Data-Intensive Applications (Martin Kleppmann)',
    '- Your Highlight on page 151 | Location 2240-2245 | Added on Sunday',
    '',
    'All the difficulty in replication lies in handling changes to replicated data.',
    '==========',
    'Outro Livro Qualquer (Outro Autor)',
    '- Seu destaque na página 12 | Posição 90-95',
    '',
    'Este trecho não deve entrar quando filtrado pelo título.',
    '==========',
    'Designing Data-Intensive Applications (Martin Kleppmann)',
    '- Seu marcador na página 200 | Posição 3000',
    '',
    'Ignorar marcador vazio'
  ].join('\n');

  const filtered = model.parseKindleClippings(sample, 'Designing Data-Intensive Applications');
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].location, 'pág. 142 · pos. 2110-2118');
  assert.equal(filtered[1].location, 'pág. 151 · pos. 2240-2245');

  const merged1 = model.mergeHighlights([], filtered);
  assert.equal(merged1.addedCount, 2);
  const merged2 = model.mergeHighlights(merged1.highlights, filtered);
  assert.equal(merged2.addedCount, 0);
  assert.equal(merged2.skippedCount, 2);
});

test('importa edital em lote com módulos e calcula contagem regressiva da prova', () => {
  const bulk = model.parseTopicsBulk([
    '# Módulo 1 · Lakehouse',
    '- [x] Arquitetura Medallion',
    '- Delta Tables e otimização',
    '# Módulo 2 · Segurança',
    '* Row-level security'
  ].join('\n'));
  assert.equal(bulk.length, 3);
  assert.equal(bulk[0].module, 'Módulo 1 · Lakehouse');
  assert.equal(bulk[0].status, 'done');
  assert.equal(bulk[2].module, 'Módulo 2 · Segurança');
  assert.equal(bulk[2].status, 'pending');

  bulk[1].status = 'review';
  const summary = model.summarizeStudyTopics(bulk, '2026-12-23', '2026-12-13');
  assert.equal(summary.total, 3);
  assert.equal(summary.done, 1);
  assert.equal(summary.reviewCount, 1);
  assert.equal(summary.percent, 33);
  assert.equal(summary.examDaysLeft, 10);
  assert.equal(summary.examLabel, 'Prova em 10d');
  assert.equal(summary.examUrgent, true);
});

test('agenda revisão espaçada D+1 -> D+7 -> D+15 -> D+30 para tópicos e lista vencidos', () => {
  const base = { id: 't1', title: 'Delta Lakehouse', status: 'studying', reviewStage: 0 };
  const r1 = model.scheduleTopicReview(base, '2026-12-14');
  assert.equal(r1.intervalDays, 1);
  assert.equal(r1.nextReviewAt, '2026-12-15');
  assert.equal(r1.reviewStage, 1);

  const r2 = model.scheduleTopicReview(r1, '2026-12-15');
  assert.equal(r2.intervalDays, 7);
  assert.equal(r2.nextReviewAt, '2026-12-22');

  const r3 = model.scheduleTopicReview(r2, '2026-12-22');
  assert.equal(r3.intervalDays, 15);
  assert.equal(r3.nextReviewAt, '2027-01-06');

  const due = model.dueStudyTopics([
    { id: 's1', title: 'DP-750', status: 'active', studyTopics: [r1] }
  ], '2026-12-16');
  assert.equal(due.length, 1);
  assert.equal(due[0].badge.due, true);
  assert.equal(due[0].badge.label, 'Atrasado 1d');
});

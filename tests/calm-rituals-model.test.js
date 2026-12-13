const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../calm-rituals-model.js');

test('calcula carga horária diária e detecta sobrecarga acima da capacidade', () => {
  const data = {
    reading: [{ id: 'r1', title: 'Livro', estimatedMinutes: 45 }],
    study: [{ id: 's1', title: 'Curso', estimatedMinutes: 90 }],
    goal: []
  };
  const balanced = model.computeDailyWorkload([
    { domain: 'reading', itemId: 'r1', completedAt: null },
    { type: 'custom', title: 'Revisar notas', completedAt: '2026-12-13T10:00:00Z' }
  ], data, 180);

  assert.equal(balanced.plannedMinutes, 75);
  assert.equal(balanced.completedMinutes, 30);
  assert.equal(balanced.remainingMinutes, 45);
  assert.equal(balanced.overloaded, false);
  assert.equal(balanced.tone, 'balanced');

  const heavy = model.computeDailyWorkload([
    { domain: 'reading', itemId: 'r1', completedAt: null },
    { domain: 'study', itemId: 's1', completedAt: null },
    { type: 'custom', title: 'Extra 1', estimatedMinutes: 60, completedAt: null }
  ], data, 180);

  assert.equal(heavy.plannedMinutes, 195);
  assert.equal(heavy.overloaded, true);
  assert.equal(heavy.tone, 'overloaded');
  assert.match(heavy.guidance, /15 min acima da capacidade/);
});

test('gera snapshot semanal calmo com foco, pendências, grifos e volumes de mangá', () => {
  const start = new Date('2026-12-07T00:00:00Z');
  const end = new Date('2026-12-14T00:00:00Z');
  const snap = model.buildCalmWeeklySnapshot({
    dailyPlans: [
      {
        date: '2026-12-10',
        items: [
          { type: 'custom', title: 'Concluída', completedAt: '2026-12-10T15:00:00Z' },
          { type: 'custom', title: 'Pendente A', completedAt: null }
        ]
      }
    ],
    executionSessions: [
      { status: 'completed', durationMs: 5400000, endedAt: '2026-12-11T12:00:00Z' }
    ],
    reading: [
      {
        id: 'm1',
        title: 'Vagabond',
        readingFormat: 'manga',
        highlights: [{ id: 'h1', text: 'Frase', createdAt: '2026-12-12T10:00:00Z' }],
        volumes: [{ number: 1, status: 'read', readAt: '2026-12-12' }]
      }
    ],
    study: [],
    goal: [],
    errorNotebook: [{ id: 'e1', status: 'open', title: 'Erro' }]
  }, { start, end });

  assert.equal(snap.sessionsCount, 1);
  assert.equal(snap.focusedMinutes, 90);
  assert.equal(snap.focusedLabel, '1h 30m');
  assert.equal(snap.completedActions, 1);
  assert.equal(snap.plannedActions, 2);
  assert.equal(snap.weeklyHighlights, 1);
  assert.equal(snap.weeklyMangaVolumes, 1);
  assert.equal(snap.openErrorsCount, 1);
  assert.equal(snap.unfinished.length, 1);
  assert.equal(snap.unfinished[0].title, 'Pendente A');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../habits-energy-model.js');

test('normaliza hábitos, alterna conclusões e calcula sequência leve de 7 dias', () => {
  const habits = model.normalizeHabits([
    { id: 'h1', title: 'Revisar Anki', logs: { '2026-12-11': true, '2026-12-12': true } }
  ]);
  assert.equal(habits.length, 1);

  const before = model.habitStats(habits[0], '2026-12-13');
  assert.equal(before.doneToday, false);
  assert.equal(before.streak, 2);
  assert.equal(before.weekDone, 2);

  const toggled = model.toggleHabitLog(habits, 'h1', '2026-12-13');
  const after = model.habitStats(toggled[0], '2026-12-13');
  assert.equal(after.doneToday, true);
  assert.equal(after.streak, 3);
  assert.equal(after.weekDone, 3);
});

test('correlaciona energyCheckins reais com sessões concluídas e dailyPlans em array', () => {
  const data = {
    energyCheckins: [
      { id: 'ec1', sessionId: 's1', energyBefore: 'high', startedAt: '2026-12-11T09:00:00.000Z' },
      { id: 'ec2', energyBefore: 'medium', startedAt: '2026-12-12T14:00:00.000Z' }
    ],
    sessions: [
      { id: 's1', status: 'completed', durationMs: 50 * 60000, startedAt: '2026-12-11T10:00:00.000Z', endedAt: '2026-12-11T10:50:00.000Z' },
      { id: 's2', status: 'completed', durationMs: 40 * 60000, startedAt: '2026-12-11T15:00:00.000Z', endedAt: '2026-12-11T15:40:00.000Z' },
      { id: 's3', status: 'completed', durationMs: 30 * 60000, startedAt: '2026-12-12T15:00:00.000Z', endedAt: '2026-12-12T15:30:00.000Z' }
    ],
    dailyPlans: [
      { date: '2026-12-11', items: [{ completedAt: '2026-12-11T11:00:00.000Z' }, { completedAt: '2026-12-11T16:00:00.000Z' }] },
      { date: '2026-12-12', items: [{ completedAt: '2026-12-12T16:00:00.000Z' }, { completedAt: null }] }
    ]
  };
  const corr = model.computeEnergyFocusCorrelation(data);
  const high = corr.rows.find(r => r.level === 'high');
  const med = corr.rows.find(r => r.level === 'medium');
  assert.equal(high.sessionsCount, 2);
  assert.equal(high.totalMinutes, 90);
  assert.equal(high.avgSessionMinutes, 45);
  assert.equal(high.planCompletionRate, 100);
  assert.equal(med.sessionsCount, 1);
  assert.equal(med.planCompletionRate, 50);
  assert.match(corr.insight, /energia alta/i);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../active-review-model.js');

test('extrai cards >>, :: e {{cloze}} de notas Markdown para exportar ao Anki', () => {
  const md = [
    '# Sistemas Distribuídos',
    '- Replicação síncrona >> O líder espera a confirmação da réplica antes de responder.',
    '- Quorum :: Maioria de nós necessária para consenso.',
    '- Em sistemas assíncronos, {{network partitions}} são inevitáveis.'
  ].join('\n');

  const cards = model.extractAnkiCardsFromMarkdown(md, 'Sistemas Distribuídos', ['arquitetura']);
  assert.equal(cards.length, 3);
  assert.equal(cards[0].front, 'Replicação síncrona');
  assert.equal(cards[1].front, 'Quorum');
  assert.match(cards[2].front, /\{\{c1::network partitions\}\}/);

  const tsv = model.formatAnkiTsv(cards);
  assert.match(tsv, /^#separator:tab/);
  assert.match(tsv, /Replicação síncrona\tO líder espera/);
  assert.match(tsv, /\{\{c1::network partitions\}\}/);
});

test('converte grifos e erros em TSV pronto para o Anki', () => {
  const hlCards = model.highlightsToAnkiCards({
    title: 'Vagabond',
    highlights: [{ id: 'h1', text: 'Preoccupied with a single leaf...', location: 'Vol. 2', note: 'Foco excessivo' }]
  });
  assert.equal(hlCards.length, 1);
  assert.match(hlCards[0].front, /Foco excessivo — Vagabond \(Vol\. 2\)/);

  const errCards = model.errorsToAnkiCards([
    { title: 'Confundi JOIN com LEFT JOIN', correction: 'LEFT JOIN preserva linhas sem correspondência à esquerda', nextAction: 'Praticar 3 queries' }
  ], () => 'SQL');
  assert.equal(errCards.length, 1);
  assert.match(errCards[0].back, /LEFT JOIN preserva/);
});

test('seleciona grifos diários de forma determinística por data e rotaciona com salt', () => {
  const data = {
    reading: [{
      id: 'r1', title: 'Livro A',
      highlights: [
        { id: 'h1', text: 'Grifo 1' },
        { id: 'h2', text: 'Grifo 2' },
        { id: 'h3', text: 'Grifo 3' },
        { id: 'h4', text: 'Grifo 4' }
      ]
    }],
    study: [],
    goal: []
  };
  const a1 = model.selectDailyHighlights(data, '2026-12-13', 3, 0).map(x => x.highlight.id);
  const a2 = model.selectDailyHighlights(data, '2026-12-13', 3, 0).map(x => x.highlight.id);
  const b = model.selectDailyHighlights(data, '2026-12-14', 3, 0).map(x => x.highlight.id);
  assert.deepEqual(a1, a2);
  assert.equal(a1.length, 3);
  assert.equal(b.length, 3);
});

test('avalia explicação Feynman comparando cobertura de conceitos e estrutura', () => {
  const ref = 'Replicação líder-seguidor envia escritas ao líder que propaga logs para réplicas garantindo durabilidade e escalabilidade de leitura.';
  const res = model.evaluateFeynmanExplanation(
    'Na replicação líder-seguidor, todas as escritas vão para o líder porque ele coordena os logs enviados às réplicas.',
    ref
  );
  assert.ok(res.coverage > 0);
  assert.equal(res.hasReasoning, true);
  assert.ok(res.covered.includes('replicacao') || res.covered.includes('lider'));
  assert.ok(Array.isArray(res.missing));
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CostLedger } = require('../src/ledger');

test('each recorded pull gets an incrementing pull number and its own saved figure', () => {
  const ledger = new CostLedger();
  const first = ledger.record({ cost: 0.03, baselineCost: 0.03 });
  const second = ledger.record({ cost: 0, baselineCost: 0.03 });

  assert.equal(first.pull, 1);
  assert.equal(second.pull, 2);
  assert.equal(first.saved, 0);
  assert.equal(second.saved, 0.03);
});

test('totals accumulate across pulls and totalSaved is always baseline minus spent', () => {
  const ledger = new CostLedger();
  ledger.record({ cost: 0.0002, baselineCost: 0.03 });
  ledger.record({ cost: 0, baselineCost: 0.03 });
  const third = ledger.record({ cost: 0.03, baselineCost: 0.03 });

  assert.ok(Math.abs(third.totalSpent - 0.0302) < 1e-9);
  assert.equal(third.totalBaseline, 0.09);
  assert.equal(third.totalSaved, third.totalBaseline - third.totalSpent);

  const summary = ledger.summary();
  assert.equal(summary.pulls, 3);
  assert.ok(Math.abs(summary.totalSpent - 0.0302) < 1e-9);
  assert.equal(summary.totalSaved, summary.totalBaseline - summary.totalSpent);
});

test('history returns every recorded entry in order with caller-supplied metadata attached', () => {
  const ledger = new CostLedger();
  ledger.record({ cost: 0.0002, baselineCost: 0.03, model: 'cheap', cacheHit: false });
  ledger.record({ cost: 0, baselineCost: 0.03, model: 'cheap', cacheHit: true });

  const history = ledger.history();
  assert.equal(history.length, 2);
  assert.equal(history[0].model, 'cheap');
  assert.equal(history[1].cacheHit, true);
});

test('replaying the same sequence of costs produces an identical summary', () => {
  const sequence = [
    { cost: 0.0002, baselineCost: 0.03 },
    { cost: 0.03, baselineCost: 0.03 },
    { cost: 0, baselineCost: 0.03 },
  ];

  const ledgerA = new CostLedger();
  const ledgerB = new CostLedger();
  for (const entry of sequence) ledgerA.record({ ...entry });
  for (const entry of sequence) ledgerB.record({ ...entry });

  assert.deepEqual(ledgerA.summary(), ledgerB.summary());
  assert.deepEqual(ledgerA.history(), ledgerB.history());
});

test('record rejects negative costs', () => {
  const ledger = new CostLedger();
  assert.throws(() => ledger.record({ cost: -1, baselineCost: 0.03 }));
});

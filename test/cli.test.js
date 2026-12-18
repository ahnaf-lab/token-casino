'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { Router } = require('../src/router');
const { pull, describePull, runReplayFile, formatReplaySummary } = require('../src/cli');

const FIXTURE = path.join(__dirname, '..', 'fixtures', 'sample-transcript.txt');

test('describePull reports model, cache outcome, and a running jackpot line', () => {
  const text = describePull({
    pull: 2,
    model: 'expensive',
    cacheHit: true,
    cost: 0,
    saved: 0.03,
    totalSpent: 0.0002,
    totalSaved: 0.0598,
    totalBaseline: 0.06,
  });
  assert.match(text, /model=expensive/);
  assert.match(text, /cache=HIT/);
  assert.match(text, /jackpot: \$0\.0598 saved over 2 pull\(s\)/);
});

test('pull() runs a real route through the router and grows the jackpot across repeated calls', async () => {
  const router = new Router();
  const logs = [];
  const log = (s) => logs.push(s);

  const first = await pull(router, 'summarize this long design document in detail', { log });
  const second = await pull(router, 'summarize this long design document in detail', { log });

  assert.equal(logs.length, 2);
  // Same prompt the second time around should be served from the semantic
  // cache: zero marginal cost and the jackpot growing by the full baseline.
  assert.equal(second.cacheHit, true);
  assert.equal(second.cost, 0);
  assert.ok(second.totalSaved > first.totalSaved);
  assert.equal(second.pull, 2);
});

test('formatReplaySummary reports pulls, spend, savings, and a savings percentage', () => {
  const text = formatReplaySummary({ pulls: 3, totalSpent: 0.0002, totalSaved: 0.0898, totalBaseline: 0.09, savingsRate: 0.9978 });
  assert.match(text, /replay complete: 3 pull\(s\)/);
  assert.match(text, /\$0\.0898 saved of \$0\.0900 baseline/);
  assert.match(text, /99\.8% savings/);
});

test('runReplayFile reads a transcript file and prints one block per prompt plus a summary line', () => {
  const logs = [];
  const { results, summary } = runReplayFile(FIXTURE, { log: (s) => logs.push(s) });

  // fixtures/sample-transcript.txt has 5 non-comment, non-blank lines, with
  // one repeated prompt that should be served from the semantic cache.
  assert.equal(results.length, 5);
  assert.equal(summary.pulls, 5);
  assert.equal(results[2].cacheHit, true);
  assert.equal(results[2].cost, 0);

  // Two log lines per pull ("> prompt" + describePull's block) plus one
  // trailing summary line.
  assert.equal(logs.length, 5 * 2 + 1);
  assert.equal(logs[0], '> hi');
  assert.match(logs[logs.length - 1], /^replay complete: 5 pull\(s\)/);
});

test('runReplayFile with json: true emits a single machine-readable object instead of text lines', () => {
  const logs = [];
  const { results, summary } = runReplayFile(FIXTURE, { log: (s) => logs.push(s), json: true });

  assert.equal(logs.length, 1);
  const parsed = JSON.parse(logs[0]);
  assert.equal(parsed.results.length, results.length);
  assert.deepEqual(parsed.summary, summary);
});

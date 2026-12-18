'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { Router } = require('../src/router');
const { pull, describePull } = require('../src/cli');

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

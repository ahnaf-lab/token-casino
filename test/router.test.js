'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Router } = require('../src/router');

test('a simple prompt routes to the cheap fixture model', () => {
  const router = new Router();
  const result = router.route('hi');
  assert.equal(result.model, 'cheap');
  assert.equal(result.cacheHit, false);
  assert.ok(result.cost > 0);
});

test('a long, reasoning-heavy prompt routes to the expensive fixture model', () => {
  const router = new Router();
  const prompt =
    'Please analyze, explain, and refactor this architecture, then compare designs ' +
    'and optimize performance thoroughly across a very long and detailed multi-part ' +
    'request spanning many many words to exceed the fifty word threshold easily here.';
  const result = router.route(prompt);
  assert.equal(result.model, 'expensive');
});

test('repeating a prompt is a cache hit that costs nothing and saves the baseline cost', () => {
  const router = new Router();
  const prompt = 'summarize this document for me please';
  const first = router.route(prompt);
  const second = router.route(prompt);

  assert.equal(first.cacheHit, false);
  assert.equal(second.cacheHit, true);
  assert.equal(second.cost, 0);
  assert.ok(second.saved > 0);
  assert.equal(second.response, first.response);
});

test('route() reports baselineCost so callers can compute a savings ratio for a pull', () => {
  const router = new Router();
  const result = router.route('hi');
  assert.ok(result.baselineCost > 0);
  assert.equal(result.saved, result.baselineCost - result.cost);
});

test('routing decisions are deterministic for the same prompt', () => {
  const routerA = new Router();
  const routerB = new Router();
  const prompt = 'explain the tradeoffs of this caching design';
  const resultA = routerA.route(prompt);
  const resultB = routerB.route(prompt);
  assert.equal(resultA.model, resultB.model);
  assert.equal(resultA.response, resultB.response);
  assert.equal(resultA.cost, resultB.cost);
});

test('the cost ledger accumulates spend and savings pull over pull', () => {
  const router = new Router();
  const first = router.route('hi');
  const second = router.route('hi'); // cache hit, costs nothing

  assert.equal(first.pull, 1);
  assert.equal(second.pull, 2);
  assert.equal(second.totalSpent, first.totalSpent);
  assert.equal(second.totalSaved, first.totalSaved + second.saved);
  assert.equal(router.ledger.summary().pulls, 2);
  assert.equal(router.ledger.summary().totalSaved, second.totalSaved);
});

test('cumulative savings across a prompt sequence is deterministic', () => {
  const prompts = ['hi', 'hi', 'analyze and refactor this architecture in detail please', 'hi'];

  const run = () => {
    const router = new Router();
    return prompts.map((p) => router.route(p));
  };

  const resultsA = run();
  const resultsB = run();

  assert.deepEqual(
    resultsA.map((r) => r.totalSaved),
    resultsB.map((r) => r.totalSaved)
  );
  assert.ok(resultsA[resultsA.length - 1].totalSaved > resultsA[0].totalSaved);
});

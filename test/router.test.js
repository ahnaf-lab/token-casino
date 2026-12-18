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

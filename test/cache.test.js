'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { SemanticCache, jaccardSimilarity, tokenize } = require('../src/cache');

test('exact repeated prompt hits the cache', () => {
  const cache = new SemanticCache();
  cache.store('what is the capital of france', { text: 'Paris' });
  const hit = cache.lookup('what is the capital of france');
  assert.ok(hit);
  assert.equal(hit.response.text, 'Paris');
});

test('a paraphrase with enough word overlap hits the cache', () => {
  const cache = new SemanticCache(0.6);
  cache.store('what is the capital of france', { text: 'Paris' });
  const hit = cache.lookup("what's the capital city of france");
  assert.ok(hit, 'expected a near-duplicate phrasing to be treated as a cache hit');
});

test('an unrelated prompt misses the cache', () => {
  const cache = new SemanticCache();
  cache.store('what is the capital of france', { text: 'Paris' });
  const hit = cache.lookup('explain quantum entanglement in detail');
  assert.equal(hit, null);
});

test('jaccardSimilarity of identical token sets is 1', () => {
  assert.equal(jaccardSimilarity(tokenize('a b c'), tokenize('c b a')), 1);
});

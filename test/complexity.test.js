'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreComplexity, DEFAULT_THRESHOLD } = require('../src/complexity');

test('short simple prompt scores below the complexity threshold', () => {
  const score = scoreComplexity('hi there');
  assert.ok(score < DEFAULT_THRESHOLD, `expected ${score} < ${DEFAULT_THRESHOLD}`);
});

test('long prompt with code and reasoning keywords scores above the threshold', () => {
  const prompt =
    'Please analyze, explain, and refactor this architecture, then compare designs ' +
    'and optimize performance thoroughly across a very long and detailed multi-part ' +
    'request spanning many many words to exceed the fifty word threshold easily here, ' +
    'including this snippet: ```function foo() { return 1; }```';
  const score = scoreComplexity(prompt);
  assert.ok(score >= DEFAULT_THRESHOLD, `expected ${score} >= ${DEFAULT_THRESHOLD}`);
});

test('scoring is a pure deterministic function of the text', () => {
  const a = scoreComplexity('explain the design of this system');
  const b = scoreComplexity('explain the design of this system');
  assert.equal(a, b);
});

test('empty prompt scores zero', () => {
  assert.equal(scoreComplexity(''), 0);
});

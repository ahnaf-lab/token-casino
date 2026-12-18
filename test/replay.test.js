'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { parseTranscript, runReplay } = require('../src/replay');

test('parseTranscript drops blank lines and comment lines, keeping prompt order', () => {
  const text = [
    '# a recorded transcript',
    '',
    'hi',
    '  ',
    '# another comment',
    'summarize this for me',
  ].join('\n');

  assert.deepEqual(parseTranscript(text), ['hi', 'summarize this for me']);
});

test('runReplay routes every prompt in order and returns one result per prompt', () => {
  const transcript = ['hi', 'summarize this long design document in detail'];
  const { results, summary } = runReplay(transcript);

  assert.equal(results.length, 2);
  assert.equal(results[0].prompt, 'hi');
  assert.equal(results[0].pull, 1);
  assert.equal(results[1].pull, 2);
  assert.equal(summary.pulls, 2);
});

test('runReplay on a fresh router reproduces identical totals for the same transcript', () => {
  const transcript = [
    'hi',
    'summarize this long design document in detail',
    'summarize this long design document in detail',
  ];

  const a = runReplay(transcript);
  const b = runReplay(transcript);

  assert.deepEqual(a.summary, b.summary);
  // Same prompt twice in a row should hit the semantic cache the second time.
  assert.equal(a.results[2].cacheHit, true);
  assert.equal(a.results[2].cost, 0);
});

test('runReplay accepts raw transcript text and parses it itself', () => {
  const text = '# header\nhi\n\nhi\n';
  const { results, summary } = runReplay(text);

  assert.equal(results.length, 2);
  assert.equal(summary.pulls, 2);
  assert.equal(results[1].cacheHit, true);
});

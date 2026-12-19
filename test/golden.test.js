'use strict';

// Golden tests: a fixed prompt sequence (the recorded transcript fixture)
// routed through a fresh Router must land on exactly these reel symbols and
// exactly this jackpot, every time. Unlike the other test files, which
// assert properties (deterministic, cache hit saves the baseline, etc.),
// these pin down literal expected values computed once from the real code,
// so a change that quietly shifts the complexity heuristic, the cache
// threshold, the fixture costs, or the reel-symbol mapping gets caught even
// if it still satisfies every property-based assertion elsewhere.

const test = require('node:test');
const assert = require('node:assert/strict');

const { runReplay, readTranscriptFile } = require('../src/replay');
const { finalSymbols, buildSpinFrames } = require('../src/slotmachine');

const TRANSCRIPT_PATH = require('node:path').join(__dirname, '..', 'fixtures', 'sample-transcript.txt');

// Expected per-pull outcomes for fixtures/sample-transcript.txt, in order.
const EXPECTED_PULLS = [
  { prompt: 'hi', model: 'cheap', cacheHit: false, cost: 0.0002, saved: 0.0298, totalSaved: 0.0298, symbols: ['LEMON', 'BAR', 'BELL'] },
  { prompt: 'summarize this long design document in detail', model: 'cheap', cacheHit: false, cost: 0.0002, saved: 0.0298, totalSaved: 0.0596, symbols: ['LEMON', 'BAR', 'BELL'] },
  { prompt: 'summarize this long design document in detail', model: 'cheap', cacheHit: true, cost: 0, saved: 0.03, totalSaved: 0.0896, symbols: ['LEMON', 'STAR', 'SEVEN'] },
  { prompt: 'refactor and analyze the following code for performance regressions', model: 'expensive', cacheHit: false, cost: 0.03, saved: 0, totalSaved: 0.0896, symbols: ['DIAMOND', 'BAR', 'CHERRY'] },
  { prompt: 'hi', model: 'cheap', cacheHit: true, cost: 0, saved: 0.03, totalSaved: 0.1196, symbols: ['LEMON', 'STAR', 'SEVEN'] },
];

const EXPECTED_SUMMARY = {
  pulls: 5,
  totalSpent: 0.0304,
  totalBaseline: 0.15,
  totalSaved: 0.1196,
  savingsRate: 0.7973333333333333,
};

function runFixtureTranscript() {
  const text = readTranscriptFile(TRANSCRIPT_PATH);
  return runReplay(text);
}

test('golden: the sample transcript produces exactly the expected route result per pull', () => {
  const { results } = runFixtureTranscript();
  assert.equal(results.length, EXPECTED_PULLS.length);

  results.forEach((result, i) => {
    const expected = EXPECTED_PULLS[i];
    assert.equal(result.prompt, expected.prompt, `pull ${i + 1} prompt`);
    assert.equal(result.model, expected.model, `pull ${i + 1} model`);
    assert.equal(result.cacheHit, expected.cacheHit, `pull ${i + 1} cacheHit`);
    assert.equal(result.cost, expected.cost, `pull ${i + 1} cost`);
    assert.equal(result.saved, expected.saved, `pull ${i + 1} saved`);
    assert.equal(result.totalSaved, expected.totalSaved, `pull ${i + 1} totalSaved`);
  });
});

test('golden: the sample transcript lands on exactly the expected reel symbols per pull', () => {
  const { results } = runFixtureTranscript();

  results.forEach((result, i) => {
    assert.deepEqual(finalSymbols(result), EXPECTED_PULLS[i].symbols, `pull ${i + 1} reel symbols`);
  });
});

test('golden: the sample transcript ends on exactly the expected jackpot summary', () => {
  const { summary } = runFixtureTranscript();
  assert.deepEqual(summary, EXPECTED_SUMMARY);
});

test('golden: the spin animation for pull 1 of the sample transcript is an exact, reproducible frame sequence', () => {
  const { results } = runFixtureTranscript();
  const frames = buildSpinFrames(results[0], { spinLength: 4 });

  assert.deepEqual(frames, [
    ['DIAMOND', 'STAR', 'BELL'],
    ['DIAMOND', 'BAR', 'SEVEN'],
    ['DIAMOND', 'BAR', 'BELL'],
    ['DIAMOND', 'STAR', 'BELL'],
    ['LEMON', 'BAR', 'BELL'],
  ]);
});

test('golden: the spin animation for pull 3 (a cache hit) of the sample transcript is an exact, reproducible frame sequence', () => {
  const { results } = runFixtureTranscript();
  const frames = buildSpinFrames(results[2], { spinLength: 4 });

  assert.deepEqual(frames, [
    ['DIAMOND', 'STAR', 'BELL'],
    ['LEMON', 'BAR', 'BELL'],
    ['LEMON', 'STAR', 'SEVEN'],
    ['DIAMOND', 'STAR', 'SEVEN'],
    ['LEMON', 'STAR', 'SEVEN'],
  ]);
});

test('golden: re-running the same fixed transcript reproduces the identical summary (no drift across runs)', () => {
  const a = runFixtureTranscript();
  const b = runFixtureTranscript();
  assert.deepEqual(a.summary, b.summary);
  assert.deepEqual(a.summary, EXPECTED_SUMMARY);
});

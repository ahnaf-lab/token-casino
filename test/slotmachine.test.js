'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  savingsTier,
  finalSymbols,
  buildSpinFrames,
  renderFrame,
  playSpin,
  SYMBOLS,
} = require('../src/slotmachine');

function makeResult(overrides = {}) {
  return {
    pull: 1,
    model: 'cheap',
    cacheHit: false,
    cost: 0.0002,
    saved: 0.0298,
    baselineCost: 0.03,
    ...overrides,
  };
}

test('savingsTier: cache hit (cost 0) is a jackpot', () => {
  const result = makeResult({ cacheHit: true, cost: 0, saved: 0.03, baselineCost: 0.03 });
  assert.equal(savingsTier(result), 'jackpot');
});

test('savingsTier: cheap routing with partial savings is a win', () => {
  const result = makeResult({ model: 'cheap', cost: 0.0002, saved: 0.0298, baselineCost: 0.03 });
  assert.equal(savingsTier(result), 'win');
});

test('savingsTier: expensive routing with no savings is a push', () => {
  const result = makeResult({ model: 'expensive', cost: 0.03, saved: 0, baselineCost: 0.03 });
  assert.equal(savingsTier(result), 'push');
});

test('finalSymbols maps model, cache, and savings tier to the right reel symbols', () => {
  const cacheHitResult = makeResult({ model: 'expensive', cacheHit: true, cost: 0, saved: 0.03, baselineCost: 0.03 });
  assert.deepEqual(finalSymbols(cacheHitResult), [
    SYMBOLS.model.expensive,
    SYMBOLS.cache.hit,
    SYMBOLS.savings.jackpot,
  ]);

  const missResult = makeResult({ model: 'cheap', cacheHit: false, cost: 0.0002, saved: 0.0298, baselineCost: 0.03 });
  assert.deepEqual(finalSymbols(missResult), [SYMBOLS.model.cheap, SYMBOLS.cache.miss, SYMBOLS.savings.win]);
});

test('buildSpinFrames ends on the final symbols and has spinLength decoy frames before it', () => {
  const result = makeResult({ pull: 7 });
  const frames = buildSpinFrames(result, { spinLength: 5 });
  assert.equal(frames.length, 6);
  assert.deepEqual(frames[frames.length - 1], finalSymbols(result));
});

test('buildSpinFrames is deterministic for the same pull number', () => {
  const resultA = makeResult({ pull: 3 });
  const resultB = makeResult({ pull: 3 });
  assert.deepEqual(buildSpinFrames(resultA), buildSpinFrames(resultB));
});

test('buildSpinFrames differs for different pull numbers (not a constant sequence)', () => {
  const framesA = buildSpinFrames(makeResult({ pull: 1 }), { spinLength: 6 });
  const framesB = buildSpinFrames(makeResult({ pull: 2 }), { spinLength: 6 });
  const decoysA = framesA.slice(0, -1);
  const decoysB = framesB.slice(0, -1);
  assert.notDeepEqual(decoysA, decoysB);
});

test('renderFrame pads each reel and encloses them in brackets', () => {
  const frame = renderFrame(['A', 'BB', 'CCC']);
  assert.match(frame, /^\[ .*\]$/);
  assert.ok(frame.includes('A'));
  assert.ok(frame.includes('BB'));
  assert.ok(frame.includes('CCC'));
});

test('playSpin writes one frame per spin step plus the final frame, and resolves with the final symbols', async () => {
  const written = [];
  const result = makeResult({ pull: 4 });
  const finalFrame = await playSpin(result, {
    write: (s) => written.push(s),
    sleep: () => Promise.resolve(),
    spinLength: 3,
  });

  // 3 decoy frames + 1 final frame + trailing newline write = 5 writes
  assert.equal(written.length, 5);
  assert.deepEqual(finalFrame, finalSymbols(result));
  assert.ok(written[written.length - 1] === '\n');
});

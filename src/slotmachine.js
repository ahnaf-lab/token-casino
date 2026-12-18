'use strict';

// Maps router outcomes to slot-reel symbols. Three reels: which fixture
// model tier was called, whether the semantic cache served the answer, and
// how much of the baseline cost that pull actually saved. Kept separate
// from the CLI/animation code below so the mapping itself is a pure,
// synchronous function that's easy to assert on in tests.
const SYMBOLS = {
  model: { cheap: 'LEMON', expensive: 'DIAMOND' },
  cache: { hit: 'STAR', miss: 'BAR' },
  savings: { jackpot: 'SEVEN', win: 'BELL', push: 'CHERRY' },
};

// A route result saves 100% of baseline on a cache hit (cost is 0), some
// positive fraction when routed to the cheap model, and nothing when routed
// to the expensive model with no cache hit. Those three cases are what the
// third reel ("savings tier") displays.
function savingsTier(result) {
  const { saved, baselineCost } = result;
  if (!(baselineCost > 0)) return 'push';
  const ratio = saved / baselineCost;
  if (ratio >= 0.999) return 'jackpot';
  if (ratio > 0) return 'win';
  return 'push';
}

function finalSymbols(result) {
  const model = SYMBOLS.model[result.model];
  const cache = SYMBOLS.cache[result.cacheHit ? 'hit' : 'miss'];
  const savings = SYMBOLS.savings[savingsTier(result)];
  if (!model || !cache || !savings) {
    throw new Error(`Cannot map route result to reel symbols: ${JSON.stringify(result)}`);
  }
  return [model, cache, savings];
}

// Small deterministic PRNG (mulberry32) seeded from the pull number, so the
// same pull always spins through the same sequence of decoy symbols. No
// Math.random anywhere in this module: the animation is cosmetic, but the
// project's whole point is determinism, so even cosmetic randomness is
// reproducible from the seed.
function mulberry32(seed) {
  let state = seed | 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const REEL_ORDER = ['model', 'cache', 'savings'];
const REEL_OPTIONS = {
  model: Object.values(SYMBOLS.model),
  cache: Object.values(SYMBOLS.cache),
  savings: Object.values(SYMBOLS.savings),
};

// Builds the full sequence of frames for one spin: `spinLength` decoy frames
// of pseudo-random symbols, followed by exactly one final frame holding the
// real outcome. The seed is derived from the pull number so replaying the
// same pull sequence through a fresh router reproduces the same animation.
function buildSpinFrames(result, { spinLength = 8 } = {}) {
  const rand = mulberry32(result.pull || 1);
  const frames = [];
  for (let i = 0; i < spinLength; i += 1) {
    frames.push(
      REEL_ORDER.map((reel) => {
        const options = REEL_OPTIONS[reel];
        const idx = Math.floor(rand() * options.length) % options.length;
        return options[idx];
      })
    );
  }
  frames.push(finalSymbols(result));
  return frames;
}

function renderFrame(symbols) {
  return `[ ${symbols.map((s) => s.padEnd(8, ' ')).join('| ')}]`;
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Plays one spin by writing successive frames to `write`, pausing `delayMs`
// between them via `sleep`. Both are injectable so tests can run the full
// animation loop synchronously without waiting on real timers or capturing
// real stdout.
async function playSpin(
  result,
  { write = (s) => process.stdout.write(s), delayMs = 80, sleep = defaultSleep, spinLength = 8 } = {}
) {
  const frames = buildSpinFrames(result, { spinLength });
  for (const frame of frames) {
    write(`\r${renderFrame(frame)}`);
    await sleep(delayMs);
  }
  write('\n');
  return frames[frames.length - 1];
}

module.exports = {
  SYMBOLS,
  savingsTier,
  finalSymbols,
  buildSpinFrames,
  renderFrame,
  playSpin,
  mulberry32,
};

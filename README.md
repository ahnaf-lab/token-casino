# token-casino

A terminal slot-machine where every pull sends a prompt through a real,
deterministic cost-aware router. The router picks between a cheap and an
expensive fixture model using a complexity heuristic and a semantic cache,
then three reels spin and land on the routing decision, the cache outcome,
and a running jackpot of dollars saved versus an "always call the expensive
model" baseline.

So far this project has the router core (the complexity heuristic, the
semantic cache, the fixture model provider, and the `Router` that ties them
together), a cost ledger that records the actual cost and baseline cost of
every pull and keeps a running total of money saved, the slot-machine
terminal UI itself (an interactive session where each line you type is a
pull of the lever, reels spin and land on that pull's outcome, and the
jackpot keeps growing for as long as the session is open), a replay mode
that feeds a recorded transcript of prompts through the same router
non-interactively, for running the whole thing unattended in CI, and a set
of golden tests that pin a fixed prompt sequence to the exact reel symbols,
spin-animation frames, and final jackpot it must produce.

## Install

```
npm install
```

There are no runtime dependencies — everything is built on Node's standard
library (`node:test`, `node:assert`), so install just sets up the project.

## Usage

Run the slot machine:

```
npm start
```

This opens an interactive session. Type a prompt and press enter to "pull
the lever": the router scores and routes that prompt for real, three reels
spin and land on the outcome, and a running jackpot is printed underneath.
Type `exit` (or `quit`, or press Ctrl+D) to leave.

```
token-casino: type a prompt and press enter to pull the lever ("exit" to quit)
> hi
[ LEMON   | BAR     | BELL    ]
model=cheap cache=MISS cost=$0.0002 saved=$0.0298
jackpot: $0.0298 saved over 1 pull(s) (spent $0.0002 of a $0.0300 baseline)
> hi
[ LEMON   | STAR    | SEVEN   ]
model=cheap cache=HIT cost=$0.0000 saved=$0.0300
jackpot: $0.0598 saved over 2 pull(s) (spent $0.0002 of a $0.0600 baseline)
```

The three reels are read directly off that pull's route result
(`src/slotmachine.js`): the first shows which fixture model tier was called
(`LEMON` cheap / `DIAMOND` expensive), the second shows the semantic cache
outcome (`STAR` hit / `BAR` miss), and the third shows how much of the
baseline cost that pull actually saved (`SEVEN` jackpot — a cache hit saved
the whole baseline; `BELL` win — routed cheap, partial savings; `CHERRY`
push — routed expensive with nothing saved). The jackpot line is the same
running `totalSaved`/`totalSpent`/`totalBaseline` the cost ledger keeps.

You can also run a single pull non-interactively by passing the prompt as
arguments, which is handy for scripting or quick checks:

```
node src/cli.js "summarize this document for me please"
```

### Replay mode

For CI, `--replay` feeds a recorded transcript (one prompt per line; blank
lines and lines starting with `#` are comments) through a fresh router with
no animation and no stdin, printing one block per prompt plus a final
summary:

```
npm run replay -- fixtures/sample-transcript.txt
```
```
> hi
[ LEMON   | BAR     | BELL    ]
model=cheap cache=MISS cost=$0.0002 saved=$0.0298
jackpot: $0.0298 saved over 1 pull(s) (spent $0.0002 of a $0.0300 baseline)
...
replay complete: 5 pull(s), $0.0304 spent, $0.1196 saved of $0.1500 baseline (79.7% savings)
```

Add `--json` for a single machine-readable line (`{ results, summary }`)
instead, for a CI step that wants to assert on the numbers rather than parse
text:

```
node src/cli.js --replay fixtures/sample-transcript.txt --json
```

Because the router and its semantic cache are both deterministic, replaying
the same transcript file always produces the same per-pull results and the
same final summary — the point of running it in CI at all.

The router is also usable as a plain library, independent of the CLI:

```js
const { Router } = require('./src/router');

const router = new Router();
console.log(router.route('hi'));
console.log(router.route('hi')); // same prompt -> cache hit, cost 0
```

Each call to `route(prompt)` returns the complexity score, which fixture
model was picked, whether the semantic cache served the answer, the cost and
baseline cost of that call, and how much was saved versus always calling the
expensive model. Every pull is also recorded in `router.ledger`, a
`CostLedger` (`src/ledger.js`) that keeps the running `totalSpent`,
`totalBaseline`, and `totalSaved` across calls on the same `Router`
instance:

```js
const router = new Router();
router.route('hi');
router.route('hi'); // cache hit, costs nothing
console.log(router.ledger.summary());
// { pulls: 2, totalSpent: ..., totalBaseline: ..., totalSaved: ..., savingsRate: ... }
console.log(router.ledger.history()); // one entry per pull, in order
```

Because the ledger only ever accumulates the numbers it's handed, replaying
the same sequence of prompts through a fresh `Router` always produces the
same `totalSpent`/`totalSaved` at every step.

Run the test suite with:

```
npm test
```

### Golden tests

`test/golden.test.js` runs the recorded `fixtures/sample-transcript.txt`
transcript through a fresh `Router` and asserts the *exact* result: each
pull's model choice, cache outcome, cost, running jackpot, reel symbols, and
one pull's full spin-animation frame sequence, plus the final summary,
against literal expected values. Everything the router touches is
deterministic (the fixture provider, the token-set cache, and the
pull-seeded PRNG in `src/slotmachine.js`), so these values never drift
between runs — a golden test here catches any change that quietly shifts
the complexity heuristic, the cache threshold, the fixture costs, or the
reel-symbol mapping, even if it would still pass the property-based
assertions in the other test files.

## What this demonstrates

- **Cost optimization (routing + caching + a cost ledger + a live display):**
  `src/router.js`'s `Router.route` scores each prompt with `scoreComplexity`
  (`src/complexity.js`) to decide between a cheap and an expensive fixture
  model, and checks `SemanticCache.lookup` (`src/cache.js`) first so a
  paraphrase of an earlier prompt costs nothing. Every pull's actual cost and
  baseline cost are handed to `CostLedger.record` (`src/ledger.js`), which
  keeps the running `totalSpent`, `totalBaseline`, and `totalSaved`. The
  slot machine in `src/slotmachine.js` (`finalSymbols`, `savingsTier`) reads
  those same numbers to decide what the reels land on, and `src/cli.js`
  (`describePull`) prints the running jackpot after every pull — the cost
  savings this milestone's logic exists to produce, made visible.
  `src/replay.js` (`runReplay`) and the `--replay` flag in `src/cli.js`
  (`runReplayFile`) feed a whole recorded transcript through the same
  router non-interactively, so the savings a CI run produces are exactly
  reproducible from the transcript file alone. `test/golden.test.js` locks
  that reproducibility in as a test: it pins the fixed transcript fixture to
  the literal reel symbols and jackpot totals it must produce, so a later
  change that silently shifts routing, caching, or cost numbers fails a
  test instead of just quietly changing the dashboard.
- **Prompt engineering (versioning, testing, auto-optimization):** not part
  of this milestone. The project has the router core, cost ledger, and
  slot-machine UI so far; prompt versioning and optimization will be added
  in a later milestone.

## Design notes

- **Provider interface:** `src/provider.js` exposes `complete(modelKey, prompt)`
  behind the same shape a real API client would use. The implementation here
  is a deterministic fixture (a simple string hash, no network calls, no
  randomness) so the router and its tests never depend on a live model.
- **Complexity heuristic:** `scoreComplexity` in `src/complexity.js` combines
  word count, average word length, presence of code, and reasoning keywords
  (e.g. "analyze", "refactor", "compare") into a 0-1 score, compared against
  `DEFAULT_THRESHOLD` to choose cheap vs. expensive.
- **Semantic cache:** `SemanticCache` in `src/cache.js` avoids needing a real
  embedding model by comparing prompts as token sets with Jaccard similarity.
  Two prompts that share enough of their words are treated as the same
  request. This keeps caching deterministic and dependency-free while still
  catching paraphrases, not just exact string matches.
- **Slot machine:** `src/slotmachine.js` maps a route result onto three reel
  symbols — model tier, cache hit/miss, and a "savings tier" derived from
  `saved / baselineCost` (a cache hit saves the whole baseline, cheap routing
  saves part of it, expensive routing with no cache hit saves nothing). The
  spin animation (`buildSpinFrames`) is seeded from the pull number with a
  small PRNG (`mulberry32`), not `Math.random`, so the decoy frames before
  the reels land are reproducible too — kept in the spirit of a project
  that's otherwise entirely deterministic. `src/cli.js` runs the interactive
  loop (one `Router` instance kept alive for the whole session, so the
  jackpot accumulates pull over pull) and is the only place that touches
  `process.stdin`/`stdout` directly; everything it calls into is a pure
  function that tests exercise without a real terminal or real timers.
- **Cost ledger:** `CostLedger` in `src/ledger.js` stores one entry per pull
  (cost, baseline cost, saved, and running totals) and derives `totalSaved`
  as `totalBaseline - totalSpent` on every read rather than accumulating it
  separately, so the running savings figure can't drift out of sync with the
  per-pull numbers it's built from.
- **Replay mode:** `src/replay.js` parses a transcript into a list of
  prompts (`parseTranscript`) and routes them through a fresh `Router` in
  order (`runReplay`), with no TTY, no stdin, and no spin animation — just
  the route results and the ledger's final summary. `src/cli.js` wires this
  up behind `--replay <file>` (`runReplayFile`), so CI can run
  `npm run replay -- some-transcript.txt` against a fixture file
  (`fixtures/sample-transcript.txt`) and get deterministic, scriptable
  output; `--json` switches that output to one machine-readable object for
  pipelines that want to assert on the numbers directly.

## Status

Built autonomously, one milestone at a time, and gated on its tests passing.
The router core, cost ledger, slot-machine terminal UI (reel animation,
jackpot display), a non-interactive replay mode for CI, and a golden-test
suite pinning a fixed prompt sequence to its exact reel outcomes and
jackpot are implemented and tested; the prompt-engineering milestones
(versioning, testing, automatic optimization) are not yet built.

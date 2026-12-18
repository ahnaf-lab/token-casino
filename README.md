# token-casino

A terminal slot-machine where every pull sends a prompt through a real,
deterministic cost-aware router. The router picks between a cheap and an
expensive fixture model using a complexity heuristic and a semantic cache,
then the reels are meant to reveal the routing decision, the cache outcome,
and a running jackpot of dollars saved versus an "always call the expensive
model" baseline.

So far this project has the router core (the complexity heuristic, the
semantic cache, the fixture model provider, and the `Router` that ties them
together) plus a cost ledger that records the actual cost and baseline cost
of every pull and keeps a running total of money saved. The slot-machine
terminal UI is not built yet.

## Install

```
npm install
```

There are no runtime dependencies — everything is built on Node's standard
library (`node:test`, `node:assert`), so install just sets up the project.

## Usage

The router is a plain library for now; there is no CLI yet. Use it from a
script or the REPL:

```js
const { Router } = require('./src/router');

const router = new Router();
console.log(router.route('hi'));
console.log(router.route('hi')); // same prompt -> cache hit, cost 0
```

Each call to `route(prompt)` returns the complexity score, which fixture
model was picked, whether the semantic cache served the answer, the cost of
that call, and how much was saved versus always calling the expensive model.
Every pull is also recorded in `router.ledger`, a `CostLedger`
(`src/ledger.js`) that keeps the running `totalSpent`, `totalBaseline`, and
`totalSaved` across calls on the same `Router` instance:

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

## What this demonstrates

- **Cost optimization (routing + caching + a cost ledger):** `src/router.js`'s
  `Router.route` scores each prompt with `scoreComplexity`
  (`src/complexity.js`) to decide between a cheap and an expensive fixture
  model, and checks `SemanticCache.lookup` (`src/cache.js`) first so a
  paraphrase of an earlier prompt costs nothing. Every pull's actual cost and
  baseline cost are handed to `CostLedger.record` (`src/ledger.js`), which
  keeps the running `totalSpent`, `totalBaseline`, and `totalSaved` — the
  numbers this milestone's logic exists to minimize, and what the jackpot
  display will read from.
- **Prompt engineering (versioning, testing, auto-optimization):** not part
  of this milestone. The project only has the router core so far; prompt
  versioning and optimization will be added in a later milestone.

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
- **Cost ledger:** `CostLedger` in `src/ledger.js` stores one entry per pull
  (cost, baseline cost, saved, and running totals) and derives `totalSaved`
  as `totalBaseline - totalSpent` on every read rather than accumulating it
  separately, so the running savings figure can't drift out of sync with the
  per-pull numbers it's built from.

## Status

Built autonomously, one milestone at a time, and gated on its tests passing.
The router core and cost ledger are implemented and tested; the
slot-machine UI, jackpot display, and prompt-engineering milestones are not
yet built.

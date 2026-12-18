# token-casino

A terminal slot-machine where every pull sends a prompt through a real,
deterministic cost-aware router. The router picks between a cheap and an
expensive fixture model using a complexity heuristic and a semantic cache,
then the reels are meant to reveal the routing decision, the cache outcome,
and a running jackpot of dollars saved versus an "always call the expensive
model" baseline.

This milestone builds the router core only: the complexity heuristic, the
semantic cache, the fixture model provider, and the `Router` that ties them
together. The slot-machine terminal UI is not built yet.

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
that call, and how much was saved versus always calling the expensive model
(`totalSaved` accumulates across calls on the same `Router` instance).

Run the test suite with:

```
npm test
```

## What this demonstrates

- **Cost optimization (routing + caching):** `src/router.js`'s `Router.route`
  scores each prompt with `scoreComplexity` (`src/complexity.js`) to decide
  between a cheap and an expensive fixture model, and checks
  `SemanticCache.lookup` (`src/cache.js`) first so a paraphrase of an earlier
  prompt costs nothing. `Router` tracks `totalSpent` and `totalSaved` against
  an always-expensive baseline, which is the number this milestone's logic
  exists to minimize.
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

## Status

Built autonomously, one milestone at a time, and gated on its tests passing.
This milestone (router core) is implemented and tested; the slot-machine UI,
jackpot display, and prompt-engineering milestones are not yet built.

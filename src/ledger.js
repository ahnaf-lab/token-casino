'use strict';

// A running record of what each pull cost and what it would have cost under
// an "always call the expensive model" baseline. Kept as its own module (not
// inline in the router) so the savings math has one place to live and one
// place to test: given the same sequence of per-pull costs, two ledgers
// always produce identical totals, independent of wall-clock time or any
// other non-deterministic input.
class CostLedger {
  constructor() {
    this.entries = [];
    this.totalSpent = 0;
    this.totalBaseline = 0;
  }

  // Records one pull's actual cost against the baseline cost it would have
  // incurred, and returns the ledger entry (including running totals) for
  // that pull. `meta` is any extra, caller-supplied context (e.g. which
  // model was used) that should be attached to the entry as-is.
  record({ cost, baselineCost, ...meta }) {
    if (!(cost >= 0) || !(baselineCost >= 0)) {
      throw new Error('cost and baselineCost must be non-negative numbers');
    }

    this.totalSpent += cost;
    this.totalBaseline += baselineCost;

    const entry = {
      ...meta,
      pull: this.entries.length + 1,
      cost,
      baselineCost,
      saved: baselineCost - cost,
      totalSpent: this.totalSpent,
      totalBaseline: this.totalBaseline,
      totalSaved: this.totalBaseline - this.totalSpent,
    };
    this.entries.push(entry);
    return entry;
  }

  history() {
    return this.entries.slice();
  }

  // totalSaved is derived from totalBaseline - totalSpent rather than kept
  // as a separately accumulated running sum, so it can't drift out of sync
  // with the per-pull figures it's built from.
  summary() {
    const pulls = this.entries.length;
    const totalSaved = this.totalBaseline - this.totalSpent;
    return {
      pulls,
      totalSpent: this.totalSpent,
      totalBaseline: this.totalBaseline,
      totalSaved,
      savingsRate: this.totalBaseline === 0 ? 0 : totalSaved / this.totalBaseline,
    };
  }
}

module.exports = { CostLedger };

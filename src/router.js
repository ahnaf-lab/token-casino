'use strict';

const { scoreComplexity, DEFAULT_THRESHOLD } = require('./complexity');
const { SemanticCache, DEFAULT_SIMILARITY_THRESHOLD } = require('./cache');
const { MODELS, complete } = require('./provider');
const { CostLedger } = require('./ledger');

/**
 * Routes a prompt to a cheap or expensive fixture model based on a
 * complexity score, consulting a semantic cache first. Every pull is
 * recorded in a CostLedger against an "always call the expensive model"
 * baseline, which is the number the slot machine's jackpot is built from.
 */
class Router {
  constructor({
    complexityThreshold = DEFAULT_THRESHOLD,
    cacheSimilarityThreshold = DEFAULT_SIMILARITY_THRESHOLD,
  } = {}) {
    this.complexityThreshold = complexityThreshold;
    this.cache = new SemanticCache(cacheSimilarityThreshold);
    this.ledger = new CostLedger();
  }

  route(prompt) {
    const complexity = scoreComplexity(prompt);
    const chosenModel = complexity >= this.complexityThreshold ? 'expensive' : 'cheap';
    const baselineCost = MODELS.expensive.costPerCall;

    const cacheHit = this.cache.lookup(prompt);
    let cost;
    let responseText;
    if (cacheHit) {
      cost = 0;
      responseText = cacheHit.response.text;
    } else {
      const response = complete(chosenModel, prompt);
      this.cache.store(prompt, response);
      cost = response.cost;
      responseText = response.text;
    }

    const entry = this.ledger.record({
      cost,
      baselineCost,
      model: chosenModel,
      cacheHit: Boolean(cacheHit),
    });

    return {
      prompt,
      complexity,
      model: chosenModel,
      cacheHit: Boolean(cacheHit),
      response: responseText,
      cost: entry.cost,
      baselineCost: entry.baselineCost,
      saved: entry.saved,
      pull: entry.pull,
      totalSpent: entry.totalSpent,
      totalSaved: entry.totalSaved,
      totalBaseline: entry.totalBaseline,
    };
  }
}

module.exports = { Router };

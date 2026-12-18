'use strict';

const { scoreComplexity, DEFAULT_THRESHOLD } = require('./complexity');
const { SemanticCache, DEFAULT_SIMILARITY_THRESHOLD } = require('./cache');
const { MODELS, complete } = require('./provider');

/**
 * Routes a prompt to a cheap or expensive fixture model based on a
 * complexity score, consulting a semantic cache first. Tracks how much was
 * spent versus how much an "always call the expensive model" baseline would
 * have cost, which is the number the slot machine's jackpot is built from.
 */
class Router {
  constructor({
    complexityThreshold = DEFAULT_THRESHOLD,
    cacheSimilarityThreshold = DEFAULT_SIMILARITY_THRESHOLD,
  } = {}) {
    this.complexityThreshold = complexityThreshold;
    this.cache = new SemanticCache(cacheSimilarityThreshold);
    this.totalSpent = 0;
    this.totalSaved = 0;
  }

  route(prompt) {
    const complexity = scoreComplexity(prompt);
    const chosenModel = complexity >= this.complexityThreshold ? 'expensive' : 'cheap';
    const baselineCost = MODELS.expensive.costPerCall;

    const cacheHit = this.cache.lookup(prompt);
    if (cacheHit) {
      const saved = baselineCost;
      this.totalSaved += saved;
      return {
        prompt,
        complexity,
        model: chosenModel,
        cacheHit: true,
        response: cacheHit.response.text,
        cost: 0,
        saved,
        totalSpent: this.totalSpent,
        totalSaved: this.totalSaved,
      };
    }

    const response = complete(chosenModel, prompt);
    this.cache.store(prompt, response);
    const saved = baselineCost - response.cost;
    this.totalSpent += response.cost;
    this.totalSaved += saved;

    return {
      prompt,
      complexity,
      model: chosenModel,
      cacheHit: false,
      response: response.text,
      cost: response.cost,
      saved,
      totalSpent: this.totalSpent,
      totalSaved: this.totalSaved,
    };
  }
}

module.exports = { Router };

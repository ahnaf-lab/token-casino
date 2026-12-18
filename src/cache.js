'use strict';

const DEFAULT_SIMILARITY_THRESHOLD = 0.75;

function tokenize(text) {
  return new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );
}

function jaccardSimilarity(a, b) {
  if (a.size === 0 && b.size === 0) return 1;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 1 : intersection / union;
}

/**
 * A deterministic stand-in for a semantic cache: instead of embeddings, it
 * compares prompts by token-set (Jaccard) overlap, so paraphrases that share
 * most of their words are treated as the same request without ever touching
 * a network or a random/model-dependent similarity score.
 */
class SemanticCache {
  constructor(similarityThreshold = DEFAULT_SIMILARITY_THRESHOLD) {
    this.similarityThreshold = similarityThreshold;
    this.entries = [];
  }

  lookup(prompt) {
    const tokens = tokenize(prompt);
    let best = null;
    let bestScore = 0;
    for (const entry of this.entries) {
      const score = jaccardSimilarity(tokens, entry.tokens);
      if (score >= this.similarityThreshold && score > bestScore) {
        best = entry;
        bestScore = score;
      }
    }
    return best;
  }

  store(prompt, response) {
    const entry = { prompt, tokens: tokenize(prompt), response };
    this.entries.push(entry);
    return entry;
  }

  size() {
    return this.entries.length;
  }
}

module.exports = { SemanticCache, jaccardSimilarity, tokenize, DEFAULT_SIMILARITY_THRESHOLD };

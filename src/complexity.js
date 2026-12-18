'use strict';

// Keywords that tend to show up in prompts that need real reasoning rather
// than a lookup or a short reply.
const COMPLEX_KEYWORDS =
  /\b(analyze|explain|design|architecture|optimi[sz]e|compare|summarize|refactor|derive|prove)\b/gi;

const CODE_SIGNAL = /```|\bfunction\b|\bclass\b|\bdef\b|=>/;

const DEFAULT_THRESHOLD = 0.35;

/**
 * Score how "complex" a prompt looks, on a 0-1 scale, using cheap surface
 * heuristics (length, vocabulary, presence of code, reasoning keywords).
 * No model call is made; this is a deterministic function of the text only.
 */
function scoreComplexity(prompt) {
  const text = String(prompt ?? '');
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const avgWordLength = wordCount === 0 ? 0 : words.reduce((sum, w) => sum + w.length, 0) / wordCount;
  const keywordMatches = text.match(COMPLEX_KEYWORDS) || [];

  let score = 0;
  score += Math.min(wordCount / 50, 1) * 0.4;
  score += Math.min(avgWordLength / 8, 1) * 0.15;
  score += CODE_SIGNAL.test(text) ? 0.2 : 0;
  score += Math.min(keywordMatches.length / 3, 1) * 0.25;

  return Math.round(Math.min(score, 1) * 100) / 100;
}

module.exports = { scoreComplexity, DEFAULT_THRESHOLD };

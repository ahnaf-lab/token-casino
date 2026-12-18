'use strict';

// Provider interface: anything that can serve a "completion" for a model
// key just needs to expose `complete(modelKey, prompt)`. This fixture
// provider is deterministic and makes no network calls, so tests (and the
// router) never depend on a live API. A real provider could implement the
// same shape later without the router changing.

const MODELS = {
  cheap: { name: 'cheap-fixture', costPerCall: 0.0002 },
  expensive: { name: 'expensive-fixture', costPerCall: 0.03 },
};

// Small deterministic string hash (no crypto, no randomness) so the same
// prompt always produces the same fixture response.
function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

function complete(modelKey, prompt) {
  const model = MODELS[modelKey];
  if (!model) {
    throw new Error(`Unknown model: ${modelKey}`);
  }
  const digest = hashString(String(prompt ?? ''));
  return {
    model: modelKey,
    text: `[${model.name}:${digest}] response to prompt of length ${String(prompt ?? '').length}`,
    cost: model.costPerCall,
  };
}

module.exports = { MODELS, complete, hashString };

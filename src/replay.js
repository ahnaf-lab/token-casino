'use strict';

const fs = require('node:fs');
const { Router } = require('./router');

// A transcript is plain text: one prompt per line. Blank lines and lines
// whose first non-whitespace character is '#' are ignored, so a recorded
// transcript file can carry comments without them being treated as prompts.
function parseTranscript(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
}

// Feeds every prompt in `transcript` (raw text, or an already-parsed array)
// through `router` in order, returning one route result per prompt plus the
// ledger's final summary. There is no spin animation and no stdin here:
// replay is meant to run unattended against a recorded file, e.g. in CI,
// not against an interactive terminal.
function runReplay(transcript, { router = new Router() } = {}) {
  const prompts = Array.isArray(transcript) ? transcript : parseTranscript(transcript);
  const results = prompts.map((prompt) => router.route(prompt));
  return { results, summary: router.ledger.summary() };
}

function readTranscriptFile(path) {
  return fs.readFileSync(path, 'utf8');
}

module.exports = { parseTranscript, runReplay, readTranscriptFile };

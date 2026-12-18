'use strict';

const readline = require('node:readline');
const { Router } = require('./router');
const { playSpin, renderFrame, finalSymbols } = require('./slotmachine');

const EXIT_COMMANDS = new Set(['exit', 'quit', ':q']);

function formatUsd(n) {
  return `$${n.toFixed(4)}`;
}

// Renders the post-spin readout for one pull: the landed reels plus the
// cost/saved figures for that pull and the running jackpot across the
// whole session. `router` carries the ledger, so the jackpot persists for
// as long as the same Router instance is reused across pulls.
function describePull(result) {
  const lines = [
    renderFrame(finalSymbols(result)),
    `model=${result.model} cache=${result.cacheHit ? 'HIT' : 'MISS'} cost=${formatUsd(result.cost)} saved=${formatUsd(result.saved)}`,
    `jackpot: ${formatUsd(result.totalSaved)} saved over ${result.pull} pull(s) (spent ${formatUsd(result.totalSpent)} of a ${formatUsd(result.totalBaseline)} baseline)`,
  ];
  return lines.join('\n');
}

// Spins once for `prompt` on `router`, printing the animation (skipped
// when stdout isn't a TTY, e.g. piped output in tests/CI) and the readout.
async function pull(router, prompt, { log = console.log } = {}) {
  const result = router.route(prompt);
  const isTTY = Boolean(process.stdout.isTTY);
  await playSpin(result, {
    delayMs: isTTY ? 80 : 0,
    write: isTTY ? undefined : () => {},
  });
  log(describePull(result));
  return result;
}

async function runInteractive(router, { input = process.stdin, output = process.stdout } = {}) {
  output.write('token-casino: type a prompt and press enter to pull the lever ("exit" to quit)\n');
  const rl = readline.createInterface({ input, output, prompt: '> ' });
  rl.prompt();

  for await (const line of rl) {
    const prompt = line.trim();
    if (!prompt) {
      rl.prompt();
      continue;
    }
    if (EXIT_COMMANDS.has(prompt.toLowerCase())) {
      break;
    }
    await pull(router, prompt);
    rl.prompt();
  }
  rl.close();
}

async function main(argv) {
  const promptArg = argv.slice(2).join(' ').trim();
  const router = new Router();

  if (promptArg) {
    await pull(router, promptArg);
    return;
  }

  await runInteractive(router);
}

if (require.main === module) {
  main(process.argv).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}

module.exports = { main, pull, describePull, runInteractive };

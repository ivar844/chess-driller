/**
 * Self-play calibration for the Kids Mode bot ladder.
 * Run: node scripts/calibrate-kids-bots.mjs [--games 6] [--step 4] [--from 0] [--to 44]
 * Prints how often the stronger bot (index + step) beats the weaker one. Expect clearly above 50%.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !path.extname(specifier) && context.parentURL) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const tsPath = path.resolve(parentDir, specifier + '.ts');
      if (fs.existsSync(tsPath)) return { url: pathToFileURL(tsPath).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : def;
};
const GAMES = arg('games', 6);
const STEP = arg('step', 4);
const FROM = arg('from', 0);
const TO = arg('to', 44);
const MAX_PLIES = 160;

const require = createRequire(path.join(ROOT, 'package.json'));
const { Chess } = await import(pathToFileURL(path.join(ROOT, 'node_modules/chess.js/dist/esm/chess.js')).href);
const { KIDS_BOTS } = await import(pathToFileURL(path.join(ROOT, 'src/kids/kidsBots.ts')).href);
const { chooseBotMove } = await import(pathToFileURL(path.join(ROOT, 'src/kids/botBrain.ts')).href);

const origCwd = process.cwd();
process.chdir(path.join(ROOT, 'node_modules', 'stockfish.js'));
let sfListener = null;
globalThis.postMessage = (msg) => {
  for (const line of String(msg ?? '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed && sfListener) sfListener(trimmed);
  }
};
globalThis.close = () => {};
globalThis.fetch = undefined;
require(path.join(process.cwd(), 'stockfish.wasm.js'));
process.chdir(origCwd);
const send = (cmd) => globalThis.onmessage({ data: cmd });

function waitFor(pred) {
  return new Promise((resolve) => {
    sfListener = (line) => {
      if (pred(line)) {
        sfListener = null;
        resolve(line);
      }
    };
  });
}

await new Promise((r) => setTimeout(r, 150));
let p = waitFor((l) => l === 'uciok');
send('uci');
await p;
p = waitFor((l) => l === 'readyok');
send('isready');
await p;

let curMultiPv = 1;
async function evaluate(fen, opts) {
  if (opts.multiPv !== curMultiPv) {
    curMultiPv = opts.multiPv;
    const pr = waitFor((l) => l === 'readyok');
    send(`setoption name MultiPV value ${opts.multiPv}`);
    send('isready');
    await pr;
  }
  return new Promise((resolve) => {
    const map = new Map();
    sfListener = (line) => {
      if (line.startsWith('info ') && line.includes(' pv ') && !line.includes('bound')) {
        const mpv = Number((line.match(/\bmultipv\s+(\d+)/) ?? [0, 1])[1]);
        const depth = Number((line.match(/\bdepth\s+(\d+)/) ?? [0, 0])[1]);
        const pv = line
          .slice(line.indexOf(' pv ') + 4)
          .trim()
          .split(/\s+/)
          .filter((tok) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(tok));
        const prev = map.get(mpv);
        if (pv.length > 0 && (!prev || depth >= prev.depth)) map.set(mpv, { depth, mpv, pvUci: pv });
      } else if (line.startsWith('bestmove ')) {
        sfListener = null;
        resolve({
          bestMove: line.split(/\s+/)[1],
          lines: Array.from(map.values()).sort((a, b) => a.mpv - b.mpv),
        });
      }
    };
    send('ucinewgame');
    send(`position fen ${fen}`);
    send(`go depth ${opts.depth}`);
  });
}

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function material(chess, color) {
  let s = 0;
  for (const row of chess.board()) for (const sq of row) if (sq && sq.color === color) s += VAL[sq.type];
  return s;
}

/** 1 = white wins, 0 = black wins, 0.5 = draw */
async function playGame(whiteBot, blackBot) {
  const chess = new Chess();
  for (let ply = 0; ply < MAX_PLIES; ply++) {
    if (chess.isGameOver()) break;
    const bot = chess.turn() === 'w' ? whiteBot : blackBot;
    const mv = await chooseBotMove(chess.fen(), bot, evaluate);
    if (!mv) break;
    chess.move({ from: mv.from, to: mv.to, promotion: mv.promotion ?? 'q' });
  }
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 0 : 1;
  if (chess.isGameOver()) return 0.5;
  const diff = material(chess, 'w') - material(chess, 'b');
  if (diff >= 4) return 1;
  if (diff <= -4) return 0;
  return 0.5;
}

let monotonicFails = 0;
for (let i = FROM; i + STEP <= TO; i += STEP) {
  const weak = KIDS_BOTS[i];
  const strong = KIDS_BOTS[i + STEP];
  let strongScore = 0;
  for (let g = 0; g < GAMES; g++) {
    const strongWhite = g % 2 === 0;
    const r = await playGame(strongWhite ? strong : weak, strongWhite ? weak : strong);
    strongScore += strongWhite ? r : 1 - r;
  }
  const pct = Math.round((strongScore / GAMES) * 100);
  if (pct < 55) monotonicFails++;
  console.log(
    `${String(i).padStart(2)} ${weak.nameEn.padEnd(18)} (${weak.elo}) vs ${String(i + STEP).padStart(2)} ${strong.nameEn.padEnd(18)} (${strong.elo}): stronger scores ${pct}%${pct < 55 ? '  <-- check' : ''}`,
  );
}
console.log(monotonicFails === 0 ? 'Ladder looks monotonic.' : `${monotonicFails} pairing(s) below 55% - tune botBrain/kidsBots.`);
process.exit(0);

/**
 * Automated Stockfish + Chess.js verification gate for Kids Mode puzzles.
 * Run via: npm run verify:kids
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Allow Node's native TS loader to resolve extensionless relative imports (e.g. './kidsChessHelpers')
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !path.extname(specifier) && context.parentURL) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const tsPath = path.resolve(parentDir, specifier + '.ts');
      if (fs.existsSync(tsPath)) {
        return { url: pathToFileURL(tsPath).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const require = createRequire(path.join(ROOT, 'package.json'));
const { Chess } = await import(
  pathToFileURL(path.join(ROOT, 'node_modules/chess.js/dist/esm/chess.js')).href
);
const { KIDS_LESSON_PUZZLES } = await import(
  pathToFileURL(path.join(ROOT, 'src/kids/lessonData.ts')).href
);
const {
  FREE_FOOD_PUZZLES,
  SAVE_PIECE_PUZZLES,
  MATE_IN_1_PUZZLES,
} = await import(pathToFileURL(path.join(ROOT, 'src/kids/puzzleData.ts')).href);
const {
  findBlackAttackersInPosition,
  isFreeCaptureMove,
  hasOpponentMateIn1,
} = await import(pathToFileURL(path.join(ROOT, 'src/kids/kidsChessHelpers.ts')).href);
const {
  STAR_HUNT_LEVELS,
  getHeroMoveSquares,
  getAllDangerSquares,
} = await import(pathToFileURL(path.join(ROOT, 'src/kids/starHuntData.ts')).href);

// Boot Stockfish 10 WASM inside Node
const origCwd = process.cwd();
process.chdir(path.join(ROOT, 'node_modules', 'stockfish.js'));

let sfListener = null;
globalThis.postMessage = (msg) => {
  const s = String(msg ?? '');
  for (const line of s.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed && sfListener) sfListener(trimmed);
  }
};
globalThis.close = () => {};
globalThis.fetch = undefined;
require(path.join(process.cwd(), 'stockfish.wasm.js'));
process.chdir(origCwd);

function send(cmd) {
  globalThis.onmessage({ data: cmd });
}

function waitFor(pred, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      sfListener = null;
      reject(new Error('Stockfish timeout'));
    }, timeoutMs);
    sfListener = (line) => {
      if (pred(line)) {
        clearTimeout(timer);
        sfListener = null;
        resolve(line);
      }
    };
  });
}

function parseInfo(line) {
  if (!line.startsWith('info ')) return null;
  if (!line.includes(' score ') || !line.includes(' pv ')) return null;
  if (line.includes(' upperbound') || line.includes(' lowerbound')) return null;
  const depthM = line.match(/\bdepth\s+(\d+)/);
  const mpvM = line.match(/\bmultipv\s+(\d+)/);
  const cpM = line.match(/\bscore\s+cp\s+(-?\d+)/);
  const mateM = line.match(/\bscore\s+mate\s+(-?\d+)/);
  const pvIdx = line.indexOf(' pv ');
  if (pvIdx < 0) return null;
  const pv = line
    .slice(pvIdx + 4)
    .trim()
    .split(/\s+/)
    .filter((tok) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(tok));
  if (pv.length === 0) return null;
  return {
    multipv: mpvM ? Number(mpvM[1]) : 1,
    depth: depthM ? Number(depthM[1]) : 0,
    cp: cpM ? Number(cpM[1]) : undefined,
    mate: mateM ? Number(mateM[1]) : undefined,
    pv,
  };
}

function scoreToNum(info) {
  if (!info) return -99999;
  if (info.mate !== undefined) {
    return info.mate > 0 ? 100000 - info.mate * 100 : -100000 - info.mate * 100;
  }
  return info.cp ?? 0;
}

function fmtScore(info) {
  if (!info) return '?';
  if (info.mate !== undefined) return `M${info.mate}`;
  return `${info.cp >= 0 ? '+' : ''}${(info.cp / 100).toFixed(2)}`;
}

async function initSf() {
  await new Promise((r) => setTimeout(r, 150));
  const p1 = waitFor((l) => l === 'uciok');
  send('uci');
  await p1;
  const p2 = waitFor((l) => l === 'readyok');
  send('setoption name Hash value 32');
  send('isready');
  await p2;
}

let curMultiPv = 1;
async function evaluate(fen, depth = 13, multiPv = 5) {
  if (multiPv !== curMultiPv) {
    curMultiPv = multiPv;
    const pr = waitFor((l) => l === 'readyok');
    send(`setoption name MultiPV value ${multiPv}`);
    send('isready');
    await pr;
  }
  return new Promise((resolve) => {
    const map = new Map();
    sfListener = (line) => {
      const info = parseInfo(line);
      if (info) {
        const prev = map.get(info.multipv);
        if (!prev || info.depth >= prev.depth) map.set(info.multipv, info);
      } else if (line.startsWith('bestmove ')) {
        sfListener = null;
        const lines = Array.from(map.values()).sort((a, b) => a.multipv - b.multipv);
        resolve({ bestMove: line.split(/\s+/)[1], lines });
      }
    };
    send('ucinewgame');
    send(`position fen ${fen}`);
    send(`go depth ${depth}`);
  });
}

function applyUci(chess, uci) {
  try {
    return chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] || 'q',
    });
  } catch {
    return null;
  }
}

const VALID_SQ = /^[a-h][1-8]$/;

function findChessNotation(text) {
  const rx =
    /\b([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|O-O(?:-O)?|[a-h]-lín\w*|[a-h]-file)\b/g;
  const hits = [];
  let m;
  while ((m = rx.exec(text)) !== null) {
    hits.push(m[0]);
  }
  return [...new Set(hits)];
}

await initSf();

let totalErrors = 0;
function fail(id, msg) {
  totalErrors += 1;
  console.error(`  [FAIL] ${id}: ${msg}`);
}

console.log(`Verifying ${KIDS_LESSON_PUZZLES.length} lesson puzzles (Stig 2–4)...`);

for (const p of KIDS_LESSON_PUZZLES) {
  let c;
  try {
    c = new Chess(p.fen);
  } catch {
    fail(p.id, `Invalid FEN: ${p.fen}`);
    continue;
  }

  if (p.setupMoveUci) {
    const sm = applyUci(c, p.setupMoveUci);
    if (!sm) {
      fail(p.id, `Illegal setupMoveUci: ${p.setupMoveUci}`);
      continue;
    }
  }

  const startFen = c.fen();
  if (c.inCheck()) {
    fail(p.id, `Puzzle starts in check! (${startFen})`);
  }
  if (c.turn() !== 'w') {
    fail(p.id, `Expected White to move after setup, got ${c.turn()}`);
    continue;
  }

  // Validate highlight squares
  for (const sq of p.focusSquares ?? []) {
    if (!VALID_SQ.test(sq)) fail(p.id, `Invalid focusSquare: ${sq}`);
  }
  for (const [a, b] of p.threatArrows ?? []) {
    if (!VALID_SQ.test(a) || !VALID_SQ.test(b)) fail(p.id, `Invalid threatArrow: ${a}->${b}`);
  }

  // Validate zero chess coordinates in kids-facing text (both IS and EN)
  const coordsIs = findChessNotation([p.titleIs, p.promptIs, p.hintIs, p.explainIs].join(' '));
  if (coordsIs.length > 0) {
    fail(p.id, `Chess notation in Icelandic text: ${coordsIs.join(', ')}`);
  }
  const coordsEn = findChessNotation([p.titleEn, p.promptEn, p.hintEn, p.explainEn].join(' '));
  if (coordsEn.length > 0) {
    fail(p.id, `Chess notation in English text: ${coordsEn.join(', ')}`);
  }

  const ev = await evaluate(startFen, 13, 5);
  const topLines = ev.lines;
  const bestLine = topLines[0];
  const bestScore = scoreToNum(bestLine);

  const sol0 = p.solutionUci[0];
  const cSol = new Chess(startFen);
  const mv0 = applyUci(cSol, sol0);
  if (!mv0) {
    fail(p.id, `Illegal solutionUci[0]: ${sol0}`);
    continue;
  }

  let sol0Score;
  let blackReplyStr = '';
  if (cSol.isCheckmate()) {
    sol0Score = 99900;
  } else if (cSol.isDraw()) {
    sol0Score = 0;
  } else {
    if (hasOpponentMateIn1(cSol.fen())) {
      fail(p.id, `solution ${sol0} (${mv0.san}) allows opponent Mate in 1!`);
    }
    const evAfter = await evaluate(cSol.fen(), 13, 2);
    sol0Score = -scoreToNum(evAfter.lines[0]);
    blackReplyStr = evAfter.lines[0]
      ? `${evAfter.lines[0].pv[0]} (${fmtScore(evAfter.lines[0])})`
      : '';
  }

  if (sol0Score <= -50000) {
    fail(p.id, `solution ${sol0} gets White mated! Black: ${blackReplyStr}`);
  }

  const allowed = new Set([sol0, ...(p.acceptedFirstMoves ?? [])]);
  const bestUnaccepted = topLines.find(
    (l) => !allowed.has(l.pv[0]) && !allowed.has(l.pv[0].slice(0, 4)),
  );
  const bestUnacceptedScore = bestUnaccepted ? scoreToNum(bestUnaccepted) : -99999;

  // Pack-specific tactical rigor
  if (p.packId === 'mate-in-2') {
    if (p.solutionUci.length !== 3) {
      fail(p.id, `mate-in-2 must have 3-ply solutionUci`);
    }
    if (bestLine?.mate === 1) {
      fail(p.id, `Position already has Mate in 1 (${bestLine.pv[0]})!`);
    }
    // Verify EVERY legal Black reply allows Mate in 1
    const cAfterW1 = new Chess(startFen);
    applyUci(cAfterW1, sol0);
    const allBlackReplies = cAfterW1.moves({ verbose: true });
    if (allBlackReplies.length === 0) {
      fail(p.id, `White move 1 is already mate/stalemate, not mate in 2`);
    }
    for (const bm of allBlackReplies) {
      const cB = new Chess(cAfterW1.fen());
      cB.move(bm);
      const hasM1 = cB.moves({ verbose: true }).some((wm) => {
        const ct = new Chess(cB.fen());
        ct.move(wm);
        return ct.isCheckmate();
      });
      if (!hasM1) {
        fail(p.id, `Not forced Mate in 2: Black escapes with ${bm.from}${bm.to} (${bm.san})`);
      }
    }
    // Verify scripted line
    const cLine = new Chess(startFen);
    applyUci(cLine, p.solutionUci[0]);
    const bm = applyUci(cLine, p.solutionUci[1]);
    if (!bm) fail(p.id, `Illegal scripted reply ${p.solutionUci[1]}`);
    else {
      const wm = applyUci(cLine, p.solutionUci[2]);
      if (!wm || !cLine.isCheckmate()) {
        fail(p.id, `Scripted move 2 ${p.solutionUci[2]} is not checkmate`);
      }
    }
    // Make sure no other move is a different Mate in 2 (excluding rook underpromotion on same square)
    for (const l of topLines) {
      const u = l.pv[0];
      if (u.slice(0, 4) !== sol0.slice(0, 4) && l.mate !== undefined && l.mate > 0 && l.mate <= 2) {
        fail(p.id, `Alternative Mate in <=2 exists: ${u} (M${l.mate})`);
      }
    }
  } else if (p.packId === 'golden-rules') {
    if (sol0Score < -50) {
      fail(p.id, `golden-rules solution ${sol0} leaves White worse (${(sol0Score / 100).toFixed(2)})`);
    }
    if (bestScore - sol0Score > 120) {
      fail(
        p.id,
        `golden-rules solution ${sol0} (${(sol0Score / 100).toFixed(2)}) far behind best ${bestLine.pv[0]} (${fmtScore(bestLine)})`,
      );
    }
  } else if (p.packId === 'king-safety' || p.packId === 'scholars-mate') {
    if (sol0Score < -60) {
      fail(p.id, `king-safety solution ${sol0} leaves White losing (${(sol0Score / 100).toFixed(2)}, Black: ${blackReplyStr})`);
    }
    if (bestScore - sol0Score > 120) {
      fail(
        p.id,
        `king-safety solution ${sol0} (${(sol0Score / 100).toFixed(2)}) far behind best ${bestLine.pv[0]} (${fmtScore(bestLine)})`,
      );
    }
    // Must actually solve a real danger: best unaccepted move should be notably worse (or clearly inferior)
    if (bestUnaccepted && bestUnacceptedScore > sol0Score - 80 && !p.allowEqualAlternatives) {
      fail(
        p.id,
        `king-safety has unaccepted equally good move ${bestUnaccepted.pv[0]} (${fmtScore(bestUnaccepted)}) vs sol (${(sol0Score / 100).toFixed(2)})`,
      );
    }
  } else {
    // Tactical packs: good-trades, forks, pins-skewers, mixed-master
    if (sol0Score < 180) {
      fail(
        p.id,
        `tactical solution ${sol0} (${mv0.san}) not clearly winning (${(sol0Score / 100).toFixed(2)}, Black: ${blackReplyStr})`,
      );
    }
    if (bestLine && sol0 !== bestLine.pv[0] && bestScore - sol0Score > 100 && bestScore < 50000) {
      fail(
        p.id,
        `tactical solution ${sol0} (${(sol0Score / 100).toFixed(2)}) worse than best ${bestLine.pv[0]} (${fmtScore(bestLine)})`,
      );
    }
    // Ensure the tactic is genuinely unique (gap >= 150cp over any unaccepted move)
    if (bestUnaccepted && sol0Score - bestUnacceptedScore < 150) {
      fail(
        p.id,
        `tactical puzzle not uniquely best: sol=${sol0}(${(sol0Score / 100).toFixed(2)}) vs unaccepted ${bestUnaccepted.pv[0]}(${fmtScore(bestUnaccepted)})`,
      );
    }
  }

  // Verify every acceptedFirstMove
  for (const alt of p.acceptedFirstMoves ?? []) {
    if (p.solutionUci.length > 1) {
      fail(p.id, `acceptedFirstMoves must not be used on multi-move puzzles (${alt})`);
      continue;
    }
    const cAlt = new Chess(startFen);
    const mAlt = applyUci(cAlt, alt);
    if (!mAlt) {
      fail(p.id, `Illegal acceptedFirstMove: ${alt}`);
      continue;
    }
    if (!cAlt.isCheckmate() && !cAlt.isDraw()) {
      if (hasOpponentMateIn1(cAlt.fen())) {
        fail(p.id, `acceptedFirstMove ${alt} allows opponent Mate in 1!`);
        continue;
      }
      const evAlt = await evaluate(cAlt.fen(), 12, 1);
      const altScore = -scoreToNum(evAlt.lines[0]);
      const minAllowed = p.packId === 'golden-rules' || p.packId === 'king-safety' || p.packId === 'scholars-mate' ? -60 : 180;
      if (altScore < minAllowed) {
        fail(
          p.id,
          `acceptedFirstMove ${alt} (${mAlt.san}) too weak: ${(altScore / 100).toFixed(2)} (Black: ${evAlt.lines[0]?.pv[0]})`,
        );
      }
    }
  }
}

console.log(`Verifying Stig 1 puzzles (${FREE_FOOD_PUZZLES.length} free-food, ${SAVE_PIECE_PUZZLES.length} save-piece, ${MATE_IN_1_PUZZLES.length} mate-in-1)...`);

for (const p of FREE_FOOD_PUZZLES) {
  const coordsIs = findChessNotation(p.promptIs);
  const coordsEn = findChessNotation(p.promptEn);
  if (coordsIs.length > 0) fail(p.id, `Notation in promptIs: ${coordsIs.join(', ')}`);
  if (coordsEn.length > 0) fail(p.id, `Notation in promptEn: ${coordsEn.join(', ')}`);

  const check = isFreeCaptureMove(p.fen, p.hintFrom, p.hintTo);
  if (!check.isFree) fail(p.id, `Hint ${p.hintFrom}${p.hintTo} is not a free capture!`);

  const c = new Chess(p.fen);
  if (c.inCheck()) fail(p.id, `Puzzle starts in check!`);
  const mv = applyUci(c, `${p.hintFrom}${p.hintTo}`);
  if (!mv) {
    fail(p.id, `Illegal hint ${p.hintFrom}${p.hintTo}`);
    continue;
  }
  if (!c.isCheckmate()) {
    if (hasOpponentMateIn1(c.fen())) {
      fail(p.id, `Hint ${p.hintFrom}${p.hintTo} allows opponent Mate in 1!`);
    }
    const ev = await evaluate(c.fen(), 12, 1);
    const wScore = -scoreToNum(ev.lines[0]);
    if (wScore < 150) {
      fail(p.id, `Hint ${p.hintFrom}${p.hintTo} only gives ${(wScore / 100).toFixed(2)} (Black: ${ev.lines[0]?.pv[0]})`);
    }
  }
}

for (const p of SAVE_PIECE_PUZZLES) {
  const coordsIs = findChessNotation(p.promptIs);
  const coordsEn = findChessNotation(p.promptEn);
  if (coordsIs.length > 0) fail(p.id, `Notation in promptIs: ${coordsIs.join(', ')}`);
  if (coordsEn.length > 0) fail(p.id, `Notation in promptEn: ${coordsEn.join(', ')}`);

  if (!p.endangeredSquare) {
    fail(p.id, 'Missing endangeredSquare');
    continue;
  }
  const attackers = findBlackAttackersInPosition(p.fen, p.endangeredSquare);
  if (attackers.length === 0) {
    fail(p.id, `endangeredSquare ${p.endangeredSquare} is not actually attacked!`);
  }
  const evStart = await evaluate(p.fen, 12, 2);
  if (evStart.lines[0]?.mate === 1) {
    fail(p.id, `Save-piece puzzle has missed Mate in 1 (${evStart.lines[0].pv[0]})!`);
  }
  const c = new Chess(p.fen);
  if (c.inCheck()) fail(p.id, `Puzzle starts in check!`);
  const mv = applyUci(c, `${p.hintFrom}${p.hintTo}`);
  if (!mv) {
    fail(p.id, `Illegal hint ${p.hintFrom}${p.hintTo}`);
    continue;
  }
  if (!c.isCheckmate()) {
    if (hasOpponentMateIn1(c.fen())) {
      fail(p.id, `Hint ${p.hintFrom}${p.hintTo} allows opponent Mate in 1!`);
    }
    const ev = await evaluate(c.fen(), 12, 1);
    const wScore = -scoreToNum(ev.lines[0]);
    if (wScore < -80) {
      fail(p.id, `Hint ${p.hintFrom}${p.hintTo} leaves White losing ${(wScore / 100).toFixed(2)} (Black: ${ev.lines[0]?.pv[0]})`);
    }
  }
}

for (const p of MATE_IN_1_PUZZLES) {
  const coordsIs = findChessNotation(p.promptIs);
  const coordsEn = findChessNotation(p.promptEn);
  if (coordsIs.length > 0) fail(p.id, `Notation in promptIs: ${coordsIs.join(', ')}`);
  if (coordsEn.length > 0) fail(p.id, `Notation in promptEn: ${coordsEn.join(', ')}`);

  const c = new Chess(p.fen);
  if (c.inCheck()) fail(p.id, `Puzzle starts in check!`);
  const mv = applyUci(c, `${p.hintFrom}${p.hintTo}`);
  if (!mv || !c.isCheckmate()) {
    fail(p.id, `Hint ${p.hintFrom}${p.hintTo} is not checkmate!`);
  }
}

console.log(`Verifying ${STAR_HUNT_LEVELS.length} Star Hunt levels...`);

for (const lvl of STAR_HUNT_LEVELS) {
  const danger = getAllDangerSquares(lvl.guards);
  if (danger.has(lvl.hero.square)) fail(lvl.id, `Hero starts on danger square ${lvl.hero.square}`);
  for (const s of lvl.stars) {
    if (danger.has(s)) fail(lvl.id, `Star ${s} is on danger square`);
  }
  const startMask = (1 << lvl.stars.length) - 1;
  const visited = new Set([`${lvl.hero.square}:${startMask}`]);
  const queue = [{ sq: lvl.hero.square, mask: startMask }];
  let solvable = false;
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.mask === 0) {
      solvable = true;
      break;
    }
    const rem = lvl.stars.filter((_, i) => (cur.mask & (1 << i)) !== 0);
    for (const next of getHeroMoveSquares({ type: lvl.hero.type, square: cur.sq }, lvl.guards, rem, (lvl.victims ?? []).filter((v) => rem.includes(v)))) {
      if (danger.has(next)) continue;
      let nextMask = cur.mask;
      const idx = lvl.stars.indexOf(next);
      if (idx >= 0) nextMask &= ~(1 << idx);
      const key = `${next}:${nextMask}`;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ sq: next, mask: nextMask });
      }
    }
  }
  if (!solvable) fail(lvl.id, 'Level is not solvable!');
}

if (totalErrors > 0) {
  console.error(`\nFAILED with ${totalErrors} error(s).`);
  process.exit(1);
}

console.log('\nALL KIDS PUZZLES & LEVELS PASSED STOCKFISH VERIFICATION!');
process.exit(0);

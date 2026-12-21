import { Chess } from 'chess.js';
import type { EvalLeak, SideColor, StoredGame } from '../../shared/types';
import { fetchCloudEval } from './analysis';
import { toPosKey } from './tree';

const MAX_PLY = 24;
const MIN_GAMES_DEFAULT = 2;
const MIN_LOSS_CP = 40;
const MATE_CP = 1000;
const REQUEST_DELAY_MS = 150;

interface MoveAgg {
  fenBefore: string;
  fenAfter: string;
  color: SideColor;
  line: string[];
  playedSan: string;
  playedUci: string;
  games: number;
  W: number;
  D: number;
  L: number;
}

const MAX_CONTINUATION_PLIES = 7;

interface TurnEval {
  cp: number;
  bestUci: string;
  pv: string;
}

export interface EvalLeakOptions {
  includeBullet: boolean;
  minGames: number;
}

function collectRepeatedMoves(games: StoredGame[], options: EvalLeakOptions): MoveAgg[] {
  const map = new Map<string, MoveAgg>();

  for (const game of games) {
    if (game.timeClass === 'bullet' && !options.includeBullet) continue;
    const chess = new Chess();
    const line: string[] = [];
    const limit = Math.min(game.moves.length, MAX_PLY);

    for (let ply = 0; ply < limit; ply++) {
      const turn = chess.turn();
      const fenBefore = chess.fen();
      let mv;
      try {
        mv = chess.move(game.moves[ply]);
      } catch {
        break;
      }
      if (!mv) break;

      if (turn === game.color) {
        const key = `${game.color}|${toPosKey(fenBefore)}|${mv.san}`;
        let agg = map.get(key);
        if (!agg) {
          agg = {
            fenBefore,
            fenAfter: chess.fen(),
            color: game.color,
            line: [...line],
            playedSan: mv.san,
            playedUci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
            games: 0,
            W: 0,
            D: 0,
            L: 0,
          };
          map.set(key, agg);
        }
        agg.games += 1;
        agg[game.result] += 1;
      }
      line.push(mv.san);
    }
  }

  return Array.from(map.values()).filter((m) => m.games >= options.minGames);
}

async function fetchTurnEval(fen: string): Promise<TurnEval | null> {
  const cloud = await fetchCloudEval(fen);
  const pv = cloud.pvs[0];
  if (!cloud.available || !pv) return null;

  const turn = fen.split(' ')[1];
  const sign = turn === 'w' ? 1 : -1;
  let cp = pv.cp ?? 0;
  if (pv.mate !== undefined) {
    cp = pv.mate > 0 ? MATE_CP : -MATE_CP;
  }
  return { cp: sign * cp, bestUci: pv.moves.split(' ')[0], pv: pv.moves };
}

function pvToSan(fen: string, pv: string): string[] {
  const chess = new Chess(fen);
  const line: string[] = [];
  for (const uci of pv.split(' ').slice(0, MAX_CONTINUATION_PLIES)) {
    try {
      const mv = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!mv) break;
      line.push(mv.san);
    } catch {
      break;
    }
  }
  return line;
}

function pvToSanLine(fen: string, pv: string): string[] {
  const line = pvToSan(fen, pv);
  // The line must end on the player's own move so the drill ends on a move to play
  if (line.length % 2 === 0) line.pop();
  return line;
}

function uciToSan(fen: string, uci: string): string | null {
  try {
    const mv = new Chess(fen).move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
    return mv ? mv.san : null;
  } catch {
    return null;
  }
}

export interface DeviationAnalysis {
  lossCp: number;
  continuation?: string[];
}

// Loss of the move played in a game, and the engine line that follows the repertoire move
export async function analyzeDeviation(
  fen: string,
  playedSan: string,
  expectedSan: string,
): Promise<DeviationAnalysis | null> {
  let afterPlayedFen: string;
  let afterExpectedFen: string;
  try {
    const played = new Chess(fen);
    played.move(playedSan);
    afterPlayedFen = played.fen();
    const expected = new Chess(fen);
    expected.move(expectedSan);
    afterExpectedFen = expected.fen();
  } catch {
    return null;
  }

  const before = await fetchTurnEval(fen);
  await sleep(REQUEST_DELAY_MS);
  const afterPlayed = await fetchTurnEval(afterPlayedFen);
  await sleep(REQUEST_DELAY_MS);
  const afterExpected = await fetchTurnEval(afterExpectedFen);
  if (!before || !afterPlayed) return null;

  const lossCp = Math.max(0, before.cp + afterPlayed.cp);

  let continuation: string[] | undefined;
  if (afterExpected) {
    const line = [expectedSan, ...pvToSan(afterExpectedFen, afterExpected.pv)];
    if (line.length % 2 === 0) line.pop();
    if (line.length >= 3) continuation = line;
  }
  return { lossCp, continuation };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface EvalLeakResult {
  leaks: EvalLeak[];
  candidatesChecked: number;
  unavailable: number;
}

export const DEFAULT_EVAL_LEAK_OPTIONS: EvalLeakOptions = {
  includeBullet: false,
  minGames: MIN_GAMES_DEFAULT,
};

export async function findEvalLeaks(
  games: StoredGame[],
  onProgress?: (done: number, total: number) => void,
  options: EvalLeakOptions = DEFAULT_EVAL_LEAK_OPTIONS,
): Promise<EvalLeakResult> {
  const candidates = collectRepeatedMoves(games, options);
  const leaks: EvalLeak[] = [];
  let unavailable = 0;

  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    onProgress?.(i, candidates.length);

    const before = await fetchTurnEval(cand.fenBefore);
    await sleep(REQUEST_DELAY_MS);
    const after = await fetchTurnEval(cand.fenAfter);
    await sleep(REQUEST_DELAY_MS);

    if (!before || !after) {
      unavailable += 1;
      continue;
    }
    if (before.bestUci === cand.playedUci) continue;

    // `after` is from the opponent's point of view (they are to move)
    const evalAfterForMe = -after.cp;
    const lossCp = before.cp - evalAfterForMe;
    if (lossCp < MIN_LOSS_CP) continue;

    const bestSan = uciToSan(cand.fenBefore, before.bestUci);
    if (!bestSan) continue;

    leaks.push({
      id: `${cand.color}|${toPosKey(cand.fenBefore)}|${cand.playedSan}`,
      color: cand.color,
      posKey: toPosKey(cand.fenBefore),
      fen: cand.fenBefore,
      line: cand.line,
      playedSan: cand.playedSan,
      bestSan,
      bestUci: before.bestUci,
      bestLineSan: pvToSanLine(cand.fenBefore, before.pv),
      bestEvalCp: before.cp,
      games: cand.games,
      W: cand.W,
      D: cand.D,
      L: cand.L,
      scorePct: Math.round(((cand.W + 0.5 * cand.D) / cand.games) * 100),
      lossCp,
      impact: cand.games * lossCp,
    });
  }

  onProgress?.(candidates.length, candidates.length);
  leaks.sort((a, b) => b.impact - a.impact);
  return { leaks, candidatesChecked: candidates.length, unavailable };
}

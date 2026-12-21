import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { KidsBotProfile } from './kidsBots';
import { PIECE_VALUES } from './kidsChessHelpers';

export interface BotEngineEval {
  (
    fen: string,
    opts: { depth: number; multiPv: number; signal?: AbortSignal },
  ): Promise<{ bestMove: string; lines: Array<{ pvUci: string[] }> }>;
}

function pickWeightedIndex(weights: number[]): number {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let r = Math.random() * sum;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return 0;
}

function randomMove(chess: Chess): Move | null {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  return moves[Math.floor(Math.random() * moves.length)];
}

function pieceValue(piece: PieceSymbol): number {
  return piece === 'k' ? 0 : PIECE_VALUES[piece];
}

/** How many points the mover loses if the moved piece can be captured on its new square */
function hangingPenalty(fen: string, move: Move): number {
  const after = new Chess(fen);
  after.move(move);
  const attackers = after.moves({ verbose: true }).filter((m) => m.to === move.to && m.captured);
  if (attackers.length === 0) return 0;

  const cheapest = attackers.reduce((a, b) => (pieceValue(a.piece) <= pieceValue(b.piece) ? a : b));
  const afterCapture = new Chess(after.fen());
  afterCapture.move(cheapest);
  const defended = afterCapture.moves({ verbose: true }).some((m) => m.to === move.to && m.captured);

  const lost = pieceValue(move.piece);
  if (!defended) return lost;
  return Math.max(0, lost - pieceValue(cheapest.piece));
}

export function pickHeuristicMove(fen: string, bot: KidsBotProfile): Move | null {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  const skill = bot.skill;
  const scored = moves.map((m) => {
    let score = Math.random() * 4;
    if (m.san.includes('#') && Math.random() < 0.3 + 0.7 * skill) {
      score += 100;
    }
    if (m.captured && Math.random() < 0.25 + 0.75 * skill) {
      score += pieceValue(m.captured) * 2;
    }
    if (Math.random() < skill) {
      score -= hangingPenalty(fen, m) * 2;
    }
    return { move: m, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].move;
}

function uciToMove(fen: string, uci: string): Move | null {
  if (uci.length < 4) return null;
  try {
    return new Chess(fen).move({
      from: uci.slice(0, 2) as Square,
      to: uci.slice(2, 4) as Square,
      promotion: (uci[4] as PieceSymbol | undefined) ?? 'q',
    });
  } catch {
    return null;
  }
}

/** Returns the chosen move as { from, to, promotion } for the given position, or null if there is none */
export async function chooseBotMove(
  fen: string,
  bot: KidsBotProfile,
  evaluate: BotEngineEval | null,
  signal?: AbortSignal,
): Promise<Move | null> {
  const chess = new Chess(fen);

  if (Math.random() < bot.randomChance) {
    return randomMove(chess);
  }

  if (bot.useEngine && evaluate) {
    try {
      const res = await evaluate(fen, { depth: bot.depth, multiPv: bot.multiPv, signal });
      if (signal?.aborted) return null;
      let uci = res.bestMove;
      if (res.lines.length > 0) {
        const weights = bot.lineWeights.slice(0, res.lines.length);
        const pick = res.lines[pickWeightedIndex(weights)] ?? res.lines[0];
        uci = pick.pvUci[0] ?? res.bestMove;
      }
      const move = uciToMove(fen, uci);
      if (move) return move;
    } catch {
      if (signal?.aborted) return null;
    }
  }

  return pickHeuristicMove(fen, { ...bot, skill: Math.max(bot.skill, 0.9) });
}

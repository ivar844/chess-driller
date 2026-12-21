import type { Key } from 'chessground/types';
import { applyPawnWarMove, PAWN_WAR_START_FEN, pawnWarMoves, pawnWarTurn } from './pawnWar';

export type MiniGameId = 'pawns' | 'knights';
export type MiniColor = 'w' | 'b';

export interface MiniMove {
  from: Key;
  to: Key;
}

export interface MiniGameRules {
  id: MiniGameId;
  startFen: string;
  moves: (fen: string) => MiniMove[];
  apply: (fen: string, move: MiniMove) => string;
  /** Winner of the position, or null while the game goes on. The side to move loses if it has no move. */
  winner: (fen: string) => MiniColor | null;
  /** Static score from White's point of view */
  evaluate: (fen: string) => number;
}

function turnOf(fen: string): MiniColor {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

function rowsOf(fen: string): string[] {
  return fen.split(' ')[0].split('/');
}

function expandRow(row: string): string[] {
  const cells: string[] = [];
  for (const ch of row) {
    if (ch >= '1' && ch <= '8') {
      for (let i = 0; i < Number(ch); i++) cells.push('');
    } else {
      cells.push(ch);
    }
  }
  return cells;
}

function toGrid(fen: string): string[][] {
  return rowsOf(fen).map(expandRow);
}

function gridToFen(grid: string[][], turn: MiniColor): string {
  const rows = grid.map((row) => {
    let out = '';
    let empty = 0;
    for (const cell of row) {
      if (cell === '') {
        empty += 1;
      } else {
        if (empty > 0) out += String(empty);
        empty = 0;
        out += cell;
      }
    }
    if (empty > 0) out += String(empty);
    return out;
  });
  return `${rows.join('/')} ${turn} - - 0 1`;
}

function keyOf(file: number, row: number): Key {
  return `${String.fromCharCode(97 + file)}${8 - row}` as Key;
}

// ---------- Pawn game: only pawns, first to reach the far rank wins ----------

const pawnGame: MiniGameRules = {
  id: 'pawns',
  startFen: PAWN_WAR_START_FEN,
  moves: (fen) => pawnWarMoves(fen).map((m) => ({ from: m.from, to: m.to })),
  apply: (fen, move) => applyPawnWarMove(fen, move.from, move.to)?.fen ?? fen,
  winner: (fen) => {
    const rows = rowsOf(fen);
    if (rows[0].includes('P')) return 'w';
    if (rows[7].includes('p')) return 'b';
    if (pawnWarMoves(fen).length === 0) return pawnWarTurn(fen) === 'w' ? 'b' : 'w';
    return null;
  },
  evaluate: (fen) => {
    const grid = toGrid(fen);
    let score = 0;
    for (let row = 0; row < 8; row++) {
      for (let file = 0; file < 8; file++) {
        if (grid[row][file] === 'P') score += 10 + (6 - row) * (6 - row);
        if (grid[row][file] === 'p') score -= 10 + (row - 1) * (row - 1);
      }
    }
    return score;
  },
};

// ---------- Knight game: only knights, capture all the enemy knights ----------

const KNIGHT_JUMPS = [
  [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2],
];

const KNIGHT_START_FEN = '1nn2nn1/8/8/8/8/8/8/1NN2NN1 w - - 0 1';

function knightMoves(fen: string): MiniMove[] {
  const grid = toGrid(fen);
  const mine = turnOf(fen) === 'w' ? 'N' : 'n';
  const moves: MiniMove[] = [];
  for (let row = 0; row < 8; row++) {
    for (let file = 0; file < 8; file++) {
      if (grid[row][file] !== mine) continue;
      for (const [df, dr] of KNIGHT_JUMPS) {
        const f = file + df;
        const r = row + dr;
        if (f < 0 || f > 7 || r < 0 || r > 7) continue;
        if (grid[r][f] === mine) continue;
        moves.push({ from: keyOf(file, row), to: keyOf(f, r) });
      }
    }
  }
  return moves;
}

function countPieces(fen: string, piece: string): number {
  return rowsOf(fen).join('').split(piece).length - 1;
}

const knightGame: MiniGameRules = {
  id: 'knights',
  startFen: KNIGHT_START_FEN,
  moves: knightMoves,
  apply: (fen, move) => {
    const grid = toGrid(fen);
    const fromFile = move.from.charCodeAt(0) - 97;
    const fromRow = 8 - Number(move.from[1]);
    const toFile = move.to.charCodeAt(0) - 97;
    const toRow = 8 - Number(move.to[1]);
    grid[toRow][toFile] = grid[fromRow][fromFile];
    grid[fromRow][fromFile] = '';
    return gridToFen(grid, turnOf(fen) === 'w' ? 'b' : 'w');
  },
  winner: (fen) => {
    if (countPieces(fen, 'n') === 0) return 'w';
    if (countPieces(fen, 'N') === 0) return 'b';
    if (knightMoves(fen).length === 0) return turnOf(fen) === 'w' ? 'b' : 'w';
    return null;
  },
  evaluate: (fen) => (countPieces(fen, 'N') - countPieces(fen, 'n')) * 100,
};

export const MINI_GAMES: Record<MiniGameId, MiniGameRules> = { pawns: pawnGame, knights: knightGame };

export function miniTurn(fen: string): MiniColor {
  return turnOf(fen);
}

export function miniDests(rules: MiniGameRules, fen: string): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  for (const m of rules.moves(fen)) {
    const list = dests.get(m.from);
    if (list) list.push(m.to);
    else dests.set(m.from, [m.to]);
  }
  return dests;
}

// ---------- Bot ----------

const WIN_SCORE = 100000;

function negamax(rules: MiniGameRules, fen: string, depth: number, alpha: number, beta: number): number {
  const sign = turnOf(fen) === 'w' ? 1 : -1;
  const won = rules.winner(fen);
  if (won) return won === turnOf(fen) ? WIN_SCORE + depth : -(WIN_SCORE + depth);
  if (depth === 0) return sign * rules.evaluate(fen);
  let best = -Infinity;
  for (const m of rules.moves(fen)) {
    const score = -negamax(rules, rules.apply(fen, m), depth - 1, -beta, -alpha);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Search depth and chance of a random move for a bot with the given Elo (about 100 to 1200). */
export function miniBotStrength(elo: number): { depth: number; randomChance: number } {
  if (elo < 300) return { depth: 1, randomChance: 0.6 };
  if (elo < 600) return { depth: 1, randomChance: 0.25 };
  if (elo < 800) return { depth: 2, randomChance: 0.15 };
  if (elo < 1000) return { depth: 3, randomChance: 0.08 };
  return { depth: 4, randomChance: 0.02 };
}

export function pickMiniMove(rules: MiniGameRules, fen: string, elo: number): MiniMove | null {
  const moves = rules.moves(fen);
  if (moves.length === 0) return null;
  const { depth, randomChance } = miniBotStrength(elo);
  if (Math.random() < randomChance) return moves[Math.floor(Math.random() * moves.length)];

  let bestScore = -Infinity;
  let best: MiniMove[] = [];
  for (const m of moves) {
    const score = -negamax(rules, rules.apply(fen, m), depth - 1, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      best = [m];
    } else if (score === bestScore) {
      best.push(m);
    }
  }
  return best[Math.floor(Math.random() * best.length)];
}

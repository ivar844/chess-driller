export type MatePieceType = 'q' | 'r';

export interface MatePiece {
  type: MatePieceType;
  sq: number;
}

/** Square index: rank * 8 + file, a1 = 0, h8 = 63 */
export interface MatePos {
  wk: number;
  bk: number;
  pieces: MatePiece[];
  whiteToMove: boolean;
}

export interface MateMove {
  from: number;
  to: number;
  /** 'k' for the White King, otherwise the index of the piece in pieces[] */
  mover: 'k' | number;
  uci: string;
}

export type MoveKind = 'mate' | 'check' | 'squeeze' | 'king' | 'wait';

const MATE_SCORE = 100000;
const DRAW_SCORE = -4000;
const FILES = 'abcdefgh';

const ROOK_DIRS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const QUEEN_DIRS: Array<[number, number]> = [...ROOK_DIRS, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KING_DIRS = QUEEN_DIRS;

const PIECE_VALUE: Record<MatePieceType, number> = { q: 9, r: 5 };

export function sqName(sq: number): string {
  return `${FILES[sq & 7]}${(sq >> 3) + 1}`;
}

export function sqFromName(name: string): number {
  return (Number(name[1]) - 1) * 8 + FILES.indexOf(name[0]);
}

export function parseMateFen(fen: string): MatePos | null {
  const parts = fen.split(' ');
  const rows = parts[0].split('/');
  if (rows.length !== 8) return null;
  let wk = -1;
  let bk = -1;
  const pieces: MatePiece[] = [];
  for (let i = 0; i < 8; i++) {
    const rank = 7 - i;
    let file = 0;
    for (const ch of rows[i]) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
        continue;
      }
      const sq = rank * 8 + file;
      if (ch === 'K') wk = sq;
      else if (ch === 'k') bk = sq;
      else if (ch === 'Q') pieces.push({ type: 'q', sq });
      else if (ch === 'R') pieces.push({ type: 'r', sq });
      else return null;
      file += 1;
    }
  }
  if (wk < 0 || bk < 0) return null;
  return { wk, bk, pieces, whiteToMove: parts[1] !== 'b' };
}

function chebyshev(a: number, b: number): number {
  return Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));
}

function onBoard(f: number, r: number): boolean {
  return f >= 0 && f < 8 && r >= 0 && r < 8;
}

function buildOcc(pos: MatePos, skipPiece = -1, includeBlackKing = false): Uint8Array {
  const occ = new Uint8Array(64);
  occ[pos.wk] = 1;
  pos.pieces.forEach((p, i) => {
    if (i !== skipPiece) occ[p.sq] = 1;
  });
  if (includeBlackKing) occ[pos.bk] = 1;
  return occ;
}

/** Squares attacked by White. The Black King does not block (x-ray) so it cannot hide behind itself. */
function whiteAttacks(pos: MatePos, skipPiece = -1): Uint8Array {
  const att = new Uint8Array(64);
  const occ = buildOcc(pos, skipPiece, false);
  const wkf = pos.wk & 7;
  const wkr = pos.wk >> 3;
  for (const [df, dr] of KING_DIRS) {
    if (onBoard(wkf + df, wkr + dr)) att[(wkr + dr) * 8 + wkf + df] = 1;
  }
  pos.pieces.forEach((p, i) => {
    if (i === skipPiece) return;
    const dirs = p.type === 'q' ? QUEEN_DIRS : ROOK_DIRS;
    const pf = p.sq & 7;
    const pr = p.sq >> 3;
    for (const [df, dr] of dirs) {
      let f = pf + df;
      let r = pr + dr;
      while (onBoard(f, r)) {
        const s = r * 8 + f;
        att[s] = 1;
        if (occ[s]) break;
        f += df;
        r += dr;
      }
    }
  });
  return att;
}

export function isBlackInCheck(pos: MatePos): boolean {
  return whiteAttacks(pos)[pos.bk] === 1;
}

/** Legal Black King destinations */
export function blackDests(pos: MatePos): number[] {
  const att = whiteAttacks(pos);
  const out: number[] = [];
  const bf = pos.bk & 7;
  const br = pos.bk >> 3;
  for (const [df, dr] of KING_DIRS) {
    if (!onBoard(bf + df, br + dr)) continue;
    const d = (br + dr) * 8 + bf + df;
    const capturedIdx = pos.pieces.findIndex((p) => p.sq === d);
    if (d === pos.wk) continue;
    if (capturedIdx >= 0) {
      const attAfter = whiteAttacks(pos, capturedIdx);
      if (!attAfter[d]) out.push(d);
      continue;
    }
    if (!att[d]) out.push(d);
  }
  return out;
}

export function whiteMoves(pos: MatePos): MateMove[] {
  const moves: MateMove[] = [];
  const occAll = buildOcc(pos, -1, true);
  const wkf = pos.wk & 7;
  const wkr = pos.wk >> 3;
  for (const [df, dr] of KING_DIRS) {
    if (!onBoard(wkf + df, wkr + dr)) continue;
    const to = (wkr + dr) * 8 + wkf + df;
    if (occAll[to]) continue;
    if (chebyshev(to, pos.bk) <= 1) continue;
    moves.push({ from: pos.wk, to, mover: 'k', uci: sqName(pos.wk) + sqName(to) });
  }
  pos.pieces.forEach((p, i) => {
    const dirs = p.type === 'q' ? QUEEN_DIRS : ROOK_DIRS;
    const pf = p.sq & 7;
    const pr = p.sq >> 3;
    for (const [df, dr] of dirs) {
      let f = pf + df;
      let r = pr + dr;
      while (onBoard(f, r)) {
        const s = r * 8 + f;
        if (occAll[s]) break;
        moves.push({ from: p.sq, to: s, mover: i, uci: sqName(p.sq) + sqName(s) });
        f += df;
        r += dr;
      }
    }
  });
  return moves;
}

export function applyWhite(pos: MatePos, m: MateMove): MatePos {
  if (m.mover === 'k') return { wk: m.to, bk: pos.bk, pieces: pos.pieces, whiteToMove: false };
  const pieces = pos.pieces.map((p, i) => (i === m.mover ? { type: p.type, sq: m.to } : p));
  return { wk: pos.wk, bk: pos.bk, pieces, whiteToMove: false };
}

export function applyBlack(pos: MatePos, to: number): MatePos {
  const pieces = pos.pieces.filter((p) => p.sq !== to);
  return { wk: pos.wk, bk: to, pieces, whiteToMove: true };
}

function boxSize(pos: MatePos): number {
  const att = whiteAttacks(pos);
  const seen = new Uint8Array(64);
  const stack = [pos.bk];
  seen[pos.bk] = 1;
  let count = 0;
  while (stack.length > 0) {
    const s = stack.pop() as number;
    count += 1;
    const f = s & 7;
    const r = s >> 3;
    for (const [df, dr] of KING_DIRS) {
      if (!onBoard(f + df, r + dr)) continue;
      const n = (r + dr) * 8 + f + df;
      if (seen[n] || att[n]) continue;
      seen[n] = 1;
      stack.push(n);
    }
  }
  return count;
}

function evalStatic(pos: MatePos): number {
  if (pos.pieces.length === 0) return DRAW_SCORE;
  let score = 0;
  for (const p of pos.pieces) score += PIECE_VALUE[p.type] * 100;
  const box = boxSize(pos);
  score -= box * 14;
  const kd = chebyshev(pos.wk, pos.bk);
  const box2 = box <= 12 ? 1 : 0.4;
  score -= kd * 9 * box2;
  const bf = pos.bk & 7;
  const br = pos.bk >> 3;
  const edge = Math.min(bf, 7 - bf, br, 7 - br);
  score -= edge * 12;
  // Rooks next to the black king can be taken for free: they are checked by the search, keep rooks away anyway
  if (!pos.whiteToMove) {
    score -= blackDests(pos).length * 6;
    if (isBlackInCheck(pos)) score += 15;
  }
  return score;
}

function minimax(pos: MatePos, depth: number, alpha: number, beta: number, ply: number): number {
  if (pos.whiteToMove) {
    if (depth === 0) return evalStatic(pos);
    const moves = whiteMoves(pos);
    let best = -Infinity;
    for (const m of moves) {
      const v = minimax(applyWhite(pos, m), depth - 1, alpha, beta, ply + 1);
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }
  const dests = blackDests(pos);
  if (dests.length === 0) {
    return isBlackInCheck(pos) ? MATE_SCORE - ply : DRAW_SCORE;
  }
  if (depth === 0) return evalStatic(pos);
  let best = Infinity;
  for (const d of dests) {
    const v = minimax(applyBlack(pos, d), depth - 1, alpha, beta, ply + 1);
    if (v < best) best = v;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
  }
  return best;
}

function sameSetup(a: MatePos, b: MatePos): boolean {
  if (a.wk !== b.wk || a.bk !== b.bk || a.pieces.length !== b.pieces.length) return false;
  return a.pieces.every((p) => b.pieces.some((q) => q.type === p.type && q.sq === p.sq));
}

/** Picks the best move for White. `seen` positions (after White's move) are discouraged to avoid shuffling. */
export function coachMove(pos: MatePos, seen: MatePos[] = [], depth = 4): MateMove | null {
  const moves = whiteMoves(pos);
  if (moves.length === 0) return null;
  let bestMove: MateMove | null = null;
  let bestScore = -Infinity;
  for (const m of moves) {
    const next = applyWhite(pos, m);
    let score = minimax(next, depth - 1, -Infinity, Infinity, 1);
    if (seen.some((s) => sameSetup(s, next))) score -= 400;
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }
  return bestMove;
}

/** A sensible Black defence: the reply that makes White's best result worst. */
export function defenderMove(pos: MatePos, depth = 3): number | null {
  const dests = blackDests(pos);
  if (dests.length === 0) return null;
  let best = dests[0];
  let bestScore = Infinity;
  for (const d of dests) {
    const v = minimax(applyBlack(pos, d), depth - 1, -Infinity, Infinity, 1);
    if (v < bestScore) {
      bestScore = v;
      best = d;
    }
  }
  return best;
}

export function describeMove(pos: MatePos, m: MateMove): MoveKind {
  const next = applyWhite(pos, m);
  const dests = blackDests(next);
  const check = isBlackInCheck(next);
  if (check && dests.length === 0) return 'mate';
  if (check) return 'check';
  if (m.mover === 'k') return 'king';
  const before = boxSize(pos);
  const after = boxSize(next);
  return after < before ? 'squeeze' : 'wait';
}

export function isStalemateAfterWhite(pos: MatePos, m: MateMove): boolean {
  const next = applyWhite(pos, m);
  return blackDests(next).length === 0 && !isBlackInCheck(next);
}

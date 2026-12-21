// King + pawn versus king, solved once at start-up (retrograde analysis).
// White always owns the pawn. Used by the Pawn Endings school so the kid plays on
// until the pawn becomes a Queen (or the defender holds the draw).

export interface KpkPosition {
  whiteKing: number;
  blackKing: number;
  pawn: number;
  whiteToMove: boolean;
}

export type KpkMove = { from: number; to: number; kind: 'king' | 'push' | 'double' | 'promote' | 'capture' };

const DRAW = 1;
const WIN = 2;

const SIZE = 2 * 64 * 64 * 64;

function index(whiteToMove: boolean, wk: number, bk: number, p: number): number {
  return (whiteToMove ? 0 : 1) | (wk << 1) | (bk << 7) | (p << 13);
}

export function fileOf(sq: number): number {
  return sq & 7;
}

export function rankOf(sq: number): number {
  return sq >> 3;
}

export function distance(a: number, b: number): number {
  return Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
}

function kingTargets(sq: number): number[] {
  const out: number[] = [];
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const f = fileOf(sq) + df;
      const r = rankOf(sq) + dr;
      if (f >= 0 && f < 8 && r >= 0 && r < 8) out.push(r * 8 + f);
    }
  }
  return out;
}

const KING_TARGETS: number[][] = Array.from({ length: 64 }, (_, sq) => kingTargets(sq));

/** Squares a White pawn on `p` attacks */
function pawnAttacks(p: number): number[] {
  const out: number[] = [];
  const r = rankOf(p) + 1;
  if (r > 7) return out;
  if (fileOf(p) > 0) out.push(r * 8 + fileOf(p) - 1);
  if (fileOf(p) < 7) out.push(r * 8 + fileOf(p) + 1);
  return out;
}

const PAWN_ATTACKS: number[][] = Array.from({ length: 64 }, (_, sq) => pawnAttacks(sq));

function isValid(whiteToMove: boolean, wk: number, bk: number, p: number): boolean {
  if (rankOf(p) < 1 || rankOf(p) > 6) return false;
  if (wk === bk || wk === p || bk === p) return false;
  if (distance(wk, bk) <= 1) return false;
  if (whiteToMove && PAWN_ATTACKS[p].includes(bk)) return false;
  return true;
}

function promotionWins(wk: number, bk: number, p: number): boolean {
  const promo = p + 8;
  return wk !== promo && (distance(bk, promo) > 1 || distance(wk, promo) === 1);
}

function blackKingMoves(wk: number, bk: number, p: number): number[] {
  return KING_TARGETS[bk].filter((to) => to !== p && distance(to, wk) > 1 && !PAWN_ATTACKS[p].includes(to));
}

function blackCanCapture(wk: number, bk: number, p: number): boolean {
  return distance(bk, p) === 1 && distance(wk, p) !== 1;
}

function whiteMoves(wk: number, bk: number, p: number): KpkMove[] {
  const moves: KpkMove[] = [];
  for (const to of KING_TARGETS[wk]) {
    if (to !== p && distance(to, bk) > 1) moves.push({ from: wk, to, kind: 'king' });
  }
  const one = p + 8;
  if (one !== wk && one !== bk) {
    moves.push({ from: p, to: one, kind: rankOf(p) === 6 ? 'promote' : 'push' });
    const two = p + 16;
    if (rankOf(p) === 1 && two !== wk && two !== bk) moves.push({ from: p, to: two, kind: 'double' });
  }
  return moves;
}

let results: Uint8Array | null = null;
let depths: Uint8Array | null = null;

function solve(): void {
  const cur = new Uint8Array(SIZE);
  const depth = new Uint8Array(SIZE);

  for (let wtm = 0; wtm < 2; wtm++) {
    const whiteToMove = wtm === 0;
    for (let wk = 0; wk < 64; wk++) {
      for (let bk = 0; bk < 64; bk++) {
        for (let p = 8; p < 56; p++) {
          if (!isValid(whiteToMove, wk, bk, p)) continue;
          const i = index(whiteToMove, wk, bk, p);
          if (whiteToMove) {
            if (rankOf(p) === 6 && promotionWins(wk, bk, p)) cur[i] = WIN;
          } else if (blackCanCapture(wk, bk, p) || blackKingMoves(wk, bk, p).length === 0) {
            cur[i] = DRAW;
          }
        }
      }
    }
  }

  let changed = true;
  let pass = 0;
  while (changed && pass < 250) {
    changed = false;
    pass += 1;
    const next = cur.slice();
    for (let wtm = 0; wtm < 2; wtm++) {
      const whiteToMove = wtm === 0;
      for (let wk = 0; wk < 64; wk++) {
        for (let bk = 0; bk < 64; bk++) {
          for (let p = 8; p < 56; p++) {
            const i = index(whiteToMove, wk, bk, p);
            if (cur[i] !== 0 || !isValid(whiteToMove, wk, bk, p)) continue;

            if (whiteToMove) {
              let anyWin = false;
              let allDraw = true;
              for (const m of whiteMoves(wk, bk, p)) {
                if (m.kind === 'promote') {
                  // A promotion that is not winning counts as a draw
                  if (!promotionWins(wk, bk, p)) continue;
                  anyWin = true;
                  continue;
                }
                const nwk = m.kind === 'king' ? m.to : wk;
                const np = m.kind === 'king' ? p : m.to;
                const r = cur[index(false, nwk, bk, np)];
                if (r === WIN) anyWin = true;
                if (r !== DRAW) allDraw = false;
              }
              if (anyWin) {
                next[i] = WIN;
                depth[i] = pass;
                changed = true;
              } else if (allDraw) {
                next[i] = DRAW;
                changed = true;
              }
            } else {
              let anyDraw = false;
              let allWin = true;
              let maxDepth = 0;
              for (const to of blackKingMoves(wk, bk, p)) {
                const j = index(true, wk, to, p);
                const r = cur[j];
                if (r === DRAW) anyDraw = true;
                if (r !== WIN) allWin = false;
                else maxDepth = Math.max(maxDepth, depth[j]);
              }
              if (anyDraw) {
                next[i] = DRAW;
                changed = true;
              } else if (allWin) {
                next[i] = WIN;
                depth[i] = maxDepth + 1;
                changed = true;
              }
            }
          }
        }
      }
    }
    cur.set(next);
  }

  results = cur;
  depths = depth;
}

function ensureSolved(): void {
  if (results === null) solve();
}

export function isWin(pos: KpkPosition): boolean {
  ensureSolved();
  return results![index(pos.whiteToMove, pos.whiteKing, pos.blackKing, pos.pawn)] === WIN;
}

function winDepth(whiteToMove: boolean, wk: number, bk: number, p: number): number {
  return depths![index(whiteToMove, wk, bk, p)];
}

/** Squares in algebraic form, e.g. 'e4' */
export function squareName(sq: number): string {
  return `${'abcdefgh'[fileOf(sq)]}${rankOf(sq) + 1}`;
}

export function squareFromName(name: string): number {
  return (Number(name[1]) - 1) * 8 + 'abcdefgh'.indexOf(name[0]);
}

export function parseKpkFen(fen: string): KpkPosition | null {
  const [board, turn] = fen.split(' ');
  let wk = -1;
  let bk = -1;
  let pawn = -1;
  const rows = board.split('/');
  for (let row = 0; row < 8; row++) {
    let file = 0;
    for (const ch of rows[row]) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
        continue;
      }
      const sq = (7 - row) * 8 + file;
      if (ch === 'K') wk = sq;
      else if (ch === 'k') bk = sq;
      else if (ch === 'P') pawn = sq;
      else return null;
      file += 1;
    }
  }
  if (wk < 0 || bk < 0 || pawn < 0) return null;
  return { whiteKing: wk, blackKing: bk, pawn, whiteToMove: turn !== 'b' };
}

export function toKpkFen(pos: KpkPosition, pawnPiece = 'P'): string {
  const board: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let row = '';
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const sq = rank * 8 + file;
      const ch = sq === pos.whiteKing ? 'K' : sq === pos.blackKing ? 'k' : sq === pos.pawn ? pawnPiece : '';
      if (ch === '') {
        empty += 1;
      } else {
        if (empty > 0) row += String(empty);
        empty = 0;
        row += ch;
      }
    }
    if (empty > 0) row += String(empty);
    board.push(row);
  }
  return `${board.join('/')} ${pos.whiteToMove ? 'w' : 'b'} - - 0 1`;
}

export interface EvaluatedWhiteMove {
  move: KpkMove;
  /** true when the position is still a win for White after the move */
  wins: boolean;
  /** Plies left to promotion after the move (smaller is faster) */
  depth: number;
}

export function evaluateWhiteMoves(pos: KpkPosition): EvaluatedWhiteMove[] {
  ensureSolved();
  const out: EvaluatedWhiteMove[] = [];
  for (const m of whiteMoves(pos.whiteKing, pos.blackKing, pos.pawn)) {
    if (m.kind === 'promote') {
      out.push({ move: m, wins: promotionWins(pos.whiteKing, pos.blackKing, pos.pawn), depth: 0 });
      continue;
    }
    const nwk = m.kind === 'king' ? m.to : pos.whiteKing;
    const np = m.kind === 'king' ? pos.pawn : m.to;
    const i = index(false, nwk, pos.blackKing, np);
    out.push({ move: m, wins: results![i] === WIN, depth: results![i] === WIN ? winDepth(false, nwk, pos.blackKing, np) : 999 });
  }
  return out;
}

export function bestWhiteMove(pos: KpkPosition): KpkMove | null {
  const all = evaluateWhiteMoves(pos);
  if (all.length === 0) return null;
  const winning = all.filter((e) => e.wins).sort((a, b) => a.depth - b.depth);
  if (winning.length > 0) return winning[0].move;
  // Drawn position: push the pawn on (but never a pointless promotion) so the defender has to find the draw
  const pushes = all.filter((e) => e.move.kind === 'push' || e.move.kind === 'double');
  if (pushes.length > 0) return pushes[0].move;
  const kingMoves = all.filter((e) => e.move.kind === 'king');
  return (kingMoves.length > 0 ? kingMoves[0] : all[0]).move;
}

export interface EvaluatedBlackMove {
  to: number;
  /** true when Black can still draw after the move (or captures the pawn) */
  holds: boolean;
  captures: boolean;
  depth: number;
}

export function evaluateBlackMoves(pos: KpkPosition): EvaluatedBlackMove[] {
  ensureSolved();
  const out: EvaluatedBlackMove[] = [];
  const moves = [...blackKingMoves(pos.whiteKing, pos.blackKing, pos.pawn)];
  if (blackCanCapture(pos.whiteKing, pos.blackKing, pos.pawn)) moves.push(pos.pawn);
  for (const to of moves) {
    if (to === pos.pawn) {
      out.push({ to, holds: true, captures: true, depth: 0 });
      continue;
    }
    const i = index(true, pos.whiteKing, to, pos.pawn);
    const win = results![i] === WIN;
    out.push({ to, holds: !win, captures: false, depth: win ? depths![i] : 0 });
  }
  return out;
}

export function bestBlackMove(pos: KpkPosition): number | null {
  const all = evaluateBlackMoves(pos);
  if (all.length === 0) return null;
  const capture = all.find((e) => e.captures);
  if (capture) return capture.to;
  const holding = all.filter((e) => e.holds);
  if (holding.length > 0) {
    // Prefer staying close to the pawn
    holding.sort((a, b) => distance(a.to, pos.pawn) - distance(b.to, pos.pawn));
    return holding[0].to;
  }
  return all.sort((a, b) => b.depth - a.depth)[0].to;
}

export function applyWhiteMove(pos: KpkPosition, move: KpkMove): KpkPosition {
  if (move.kind === 'king') return { ...pos, whiteKing: move.to, whiteToMove: false };
  return { ...pos, pawn: move.to, whiteToMove: false };
}

export function applyBlackMove(pos: KpkPosition, to: number): KpkPosition {
  return { ...pos, blackKing: to, whiteToMove: true };
}

export function hasBlackMoves(pos: KpkPosition): boolean {
  return blackKingMoves(pos.whiteKing, pos.blackKing, pos.pawn).length > 0 || blackCanCapture(pos.whiteKing, pos.blackKing, pos.pawn);
}

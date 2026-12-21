import type { Key } from 'chessground/types';

export type PawnWarColor = 'w' | 'b';

export interface PawnWarMove {
  from: Key;
  to: Key;
  captured: boolean;
  reachedEnd: boolean;
}

export const PAWN_WAR_START_FEN = '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1';

type Grid = Array<Array<string | null>>;

function parseGrid(fen: string): Grid {
  const rows = fen.split(' ')[0].split('/');
  return rows.map((row) => {
    const cells: Array<string | null> = [];
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        for (let i = 0; i < Number(ch); i++) cells.push(null);
      } else {
        cells.push(ch);
      }
    }
    return cells;
  });
}

function gridToFen(grid: Grid, turn: PawnWarColor): string {
  const rows = grid.map((row) => {
    let out = '';
    let empty = 0;
    for (const cell of row) {
      if (cell === null) {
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

export function pawnWarTurn(fen: string): PawnWarColor {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

export function pawnWarMoves(fen: string): PawnWarMove[] {
  const grid = parseGrid(fen);
  const color = pawnWarTurn(fen);
  const mine = color === 'w' ? 'P' : 'p';
  const dir = color === 'w' ? -1 : 1;
  const startRow = color === 'w' ? 6 : 1;
  const lastRow = color === 'w' ? 0 : 7;
  const moves: PawnWarMove[] = [];

  for (let row = 0; row < 8; row++) {
    for (let file = 0; file < 8; file++) {
      if (grid[row][file] !== mine) continue;
      const from = keyOf(file, row);
      const oneRow = row + dir;
      if (oneRow < 0 || oneRow > 7) continue;

      if (grid[oneRow][file] === null) {
        moves.push({ from, to: keyOf(file, oneRow), captured: false, reachedEnd: oneRow === lastRow });
        const twoRow = row + 2 * dir;
        if (row === startRow && grid[twoRow][file] === null) {
          moves.push({ from, to: keyOf(file, twoRow), captured: false, reachedEnd: false });
        }
      }

      for (const side of [-1, 1]) {
        const f = file + side;
        if (f < 0 || f > 7) continue;
        const target = grid[oneRow][f];
        if (target !== null && target !== mine) {
          moves.push({ from, to: keyOf(f, oneRow), captured: true, reachedEnd: oneRow === lastRow });
        }
      }
    }
  }
  return moves;
}

export function pawnWarDests(fen: string): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  for (const m of pawnWarMoves(fen)) {
    const list = dests.get(m.from);
    if (list) list.push(m.to);
    else dests.set(m.from, [m.to]);
  }
  return dests;
}

export function applyPawnWarMove(fen: string, from: Key, to: Key): { fen: string; move: PawnWarMove } | null {
  const move = pawnWarMoves(fen).find((m) => m.from === from && m.to === to);
  if (!move) return null;

  const grid = parseGrid(fen);
  const color = pawnWarTurn(fen);
  const fromFile = from.charCodeAt(0) - 97;
  const fromRow = 8 - Number(from[1]);
  const toFile = to.charCodeAt(0) - 97;
  const toRow = 8 - Number(to[1]);
  grid[toRow][toFile] = grid[fromRow][fromFile];
  grid[fromRow][fromFile] = null;
  return { fen: gridToFen(grid, color === 'w' ? 'b' : 'w'), move };
}

/** The side to move loses if it has no legal pawn move (all pawns blocked or captured). */
export function pawnWarIsStuck(fen: string): boolean {
  return pawnWarMoves(fen).length === 0;
}

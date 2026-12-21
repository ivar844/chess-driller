import type { PieceSymbol } from 'chess.js';
import type { Key } from 'chessground/types';

export type StarHuntHeroType = 'p' | 'r' | 'b' | 'n' | 'q' | 'k';
export type StarHuntGuardType = 'r' | 'b' | 'n' | 'q' | 'p';

export interface StarHuntGuard {
  type: StarHuntGuardType;
  square: Key;
}

export interface StarHuntLevel {
  id: string;
  titleIs: string;
  titleEn: string;
  promptIs: string;
  promptEn: string;
  hero: {
    type: StarHuntHeroType;
    square: Key;
  };
  guards: StarHuntGuard[];
  stars: Key[];
  /** Black pawns standing on these (star) squares; a Pawn hero may only capture diagonally onto these. */
  victims?: Key[];
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function keyToCoords(key: Key): [number, number] {
  const file = key.charCodeAt(0) - 97; // 0..7 (a..h)
  const rank = Number(key[1]) - 1; // 0..7 (1..8)
  return [file, rank];
}

export function coordsToKey(file: number, rank: number): Key | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Key;
}

export function buildStarHuntFen(
  hero: { type: StarHuntHeroType; square: Key },
  guards: StarHuntGuard[],
  victims: Key[] = [],
): string {
  const board: Array<Array<string | null>> = Array.from({ length: 8 }, () =>
    Array<string | null>(8).fill(null),
  );
  for (const v of victims) {
    const [vf, vr] = keyToCoords(v);
    board[vr][vf] = 'p';
  }

  const [hf, hr] = keyToCoords(hero.square);
  board[hr][hf] = hero.type.toUpperCase();

  for (const g of guards) {
    const [gf, gr] = keyToCoords(g.square);
    board[gr][gf] = g.type.toLowerCase();
  }

  const rows: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let row = '';
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (!cell) {
        empty += 1;
      } else {
        if (empty > 0) {
          row += String(empty);
          empty = 0;
        }
        row += cell;
      }
    }
    if (empty > 0) row += String(empty);
    rows.push(row);
  }
  return `${rows.join('/')} w - - 0 1`;
}

function getSlidingSquares(
  from: Key,
  directions: Array<[number, number]>,
  blockers: Set<Key>,
  includeBlockerSquare: boolean,
): Key[] {
  const [sf, sr] = keyToCoords(from);
  const out: Key[] = [];
  for (const [df, dr] of directions) {
    let f = sf + df;
    let r = sr + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const sq = coordsToKey(f, r)!;
      if (blockers.has(sq)) {
        if (includeBlockerSquare) out.push(sq);
        break;
      }
      out.push(sq);
      f += df;
      r += dr;
    }
  }
  return out;
}

const ROOK_DIRS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const BISHOP_DIRS: Array<[number, number]> = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

const QUEEN_DIRS: Array<[number, number]> = [...ROOK_DIRS, ...BISHOP_DIRS];

const KNIGHT_JUMPS: Array<[number, number]> = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];

export function getHeroMoveSquares(
  hero: { type: StarHuntHeroType; square: Key },
  guards: StarHuntGuard[],
  remainingStars: Key[] = [],
  victims: Key[] = [],
): Key[] {
  const guardSet = new Set<Key>(guards.map((g) => g.square));
  const starSet = new Set<Key>(remainingStars);
  const [sf, sr] = keyToCoords(hero.square);

  if (hero.type === 'p') {
    const out: Key[] = [];
    const oneUp = coordsToKey(sf, sr + 1);
    if (oneUp && !guardSet.has(oneUp)) {
      out.push(oneUp);
      if (sr === 1) {
        const twoUp = coordsToKey(sf, sr + 2);
        if (twoUp && !guardSet.has(twoUp)) out.push(twoUp);
      }
    }
    // Pawns capture diagonally forward, but only when an enemy pawn stands there
    const victimSet = new Set<Key>(victims);
    for (const df of [-1, 1]) {
      const diag = coordsToKey(sf + df, sr + 1);
      if (diag && !guardSet.has(diag) && starSet.has(diag) && victimSet.has(diag)) {
        out.push(diag);
      }
    }
    return out;
  }
  if (hero.type === 'r') {
    return getSlidingSquares(hero.square, ROOK_DIRS, guardSet, false);
  }
  if (hero.type === 'b') {
    return getSlidingSquares(hero.square, BISHOP_DIRS, guardSet, false);
  }
  if (hero.type === 'q') {
    return getSlidingSquares(hero.square, QUEEN_DIRS, guardSet, false);
  }
  if (hero.type === 'n') {
    const out: Key[] = [];
    for (const [df, dr] of KNIGHT_JUMPS) {
      const sq = coordsToKey(sf + df, sr + dr);
      if (sq && !guardSet.has(sq)) out.push(sq);
    }
    return out;
  }
  // king
  const out: Key[] = [];
  for (const [df, dr] of QUEEN_DIRS) {
    const sq = coordsToKey(sf + df, sr + dr);
    if (sq && !guardSet.has(sq)) out.push(sq);
  }
  return out;
}

export function getGuardAttackedSquares(
  guard: StarHuntGuard,
  allGuards: StarHuntGuard[],
): Key[] {
  const otherGuards = new Set<Key>(
    allGuards.filter((g) => g.square !== guard.square).map((g) => g.square),
  );
  const [sf, sr] = keyToCoords(guard.square);

  if (guard.type === 'r') {
    return getSlidingSquares(guard.square, ROOK_DIRS, otherGuards, false);
  }
  if (guard.type === 'b') {
    return getSlidingSquares(guard.square, BISHOP_DIRS, otherGuards, false);
  }
  if (guard.type === 'q') {
    return getSlidingSquares(guard.square, QUEEN_DIRS, otherGuards, false);
  }
  if (guard.type === 'n') {
    const out: Key[] = [];
    for (const [df, dr] of KNIGHT_JUMPS) {
      const sq = coordsToKey(sf + df, sr + dr);
      if (sq) out.push(sq);
    }
    return out;
  }
  // Black pawn attacks diagonally down (rank - 1)
  const out: Key[] = [];
  const left = coordsToKey(sf - 1, sr - 1);
  const right = coordsToKey(sf + 1, sr - 1);
  if (left) out.push(left);
  if (right) out.push(right);
  return out;
}

export function findGuardAttackingSquare(
  target: Key,
  guards: StarHuntGuard[],
): StarHuntGuard | null {
  for (const g of guards) {
    const attacked = getGuardAttackedSquares(g, guards);
    if (attacked.includes(target)) {
      return g;
    }
  }
  return null;
}

export function getAllDangerSquares(guards: StarHuntGuard[]): Set<Key> {
  const set = new Set<Key>();
  for (const g of guards) {
    for (const sq of getGuardAttackedSquares(g, guards)) {
      set.add(sq);
    }
  }
  return set;
}

/**
 * BFS over safe squares to find the best next safe square moving toward the nearest remaining star.
 */
export function findNextSafeHintSquare(
  hero: { type: StarHuntHeroType; square: Key },
  guards: StarHuntGuard[],
  remainingStars: Key[],
  victims: Key[] = [],
): Key | null {
  if (remainingStars.length === 0) return null;
  const starSet = new Set(remainingStars);
  const danger = getAllDangerSquares(guards);

  const visited = new Set<Key>([hero.square]);
  const queue: Array<{ sq: Key; firstStep: Key | null }> = [{ sq: hero.square, firstStep: null }];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const moves = getHeroMoveSquares({ type: hero.type, square: curr.sq }, guards, remainingStars, victims);
    for (const next of moves) {
      if (danger.has(next) || visited.has(next)) continue;
      const firstStep = curr.firstStep ?? next;
      if (starSet.has(next)) {
        return firstStep;
      }
      visited.add(next);
      queue.push({ sq: next, firstStep });
    }
  }
  return null;
}

export function guardPieceType(g: StarHuntGuard): PieceSymbol {
  return g.type;
}

export const STAR_HUNT_LEVELS: StarHuntLevel[] = [
  {
    id: 'sh-p1',
    titleIs: 'Peðið marsérar áfram',
    titleEn: 'Pawn March',
    promptIs: 'Peðið fer áfram (1 eða 2 skref í fyrsta leik) — náðu stjörnunum!',
    promptEn: 'The Pawn marches forward (1 or 2 steps on move 1) — grab the stars!',
    hero: { type: 'p', square: 'e2' },
    guards: [],
    stars: ['e4', 'e6', 'e7'],
  },
  {
    id: 'sh-p2',
    titleIs: 'Peðið bítur á ská!',
    titleEn: 'Pawn Captures Diagonally!',
    promptIs: 'Peð fer beint áfram, en það drepur á ská – og aðeins ef það er svart peð á reitnum! Safnaðu stjörnunum!',
    promptEn: 'Pawns march straight but only capture diagonally – and only when an enemy pawn is there! Grab the stars!',
    hero: { type: 'p', square: 'd2' },
    guards: [],
    stars: ['d4', 'e5', 'f6'],
    victims: ['e5', 'f6'],
  },
  {
    id: 'sh-k0',
    titleIs: 'Kóngurinn fer eitt skref',
    titleEn: 'King’s First Steps',
    promptIs: 'Kóngurinn getur farið 1 skref í allar áttir — náðu stjörnunum!',
    promptEn: 'The King moves 1 step in any direction — grab the stars!',
    hero: { type: 'k', square: 'd4' },
    guards: [],
    stars: ['e5', 'f4', 'e3', 'd3'],
  },
  {
    id: 'sh-1',
    titleIs: 'Hrókurinn á ferðinni',
    titleEn: 'Rook Adventure',
    promptIs: 'Safnaðu öllum stjörnunum með hróknum!',
    promptEn: 'Collect all the stars with the Rook!',
    hero: { type: 'r', square: 'a1' },
    guards: [],
    stars: ['a7', 'f7', 'f2'],
  },
  {
    id: 'sh-2',
    titleIs: 'Skálínur biskupsins',
    titleEn: 'Bishop Diagonals',
    promptIs: 'Biskupinn fer á ská — náðu stjörnunum!',
    promptEn: 'The Bishop moves diagonally — grab the stars!',
    hero: { type: 'b', square: 'c1' },
    guards: [],
    stars: ['f4', 'c7', 'a5'],
  },
  {
    id: 'sh-3',
    titleIs: 'Riddarahopp!',
    titleEn: 'Knight Hops!',
    promptIs: 'Riddarinn hoppar í L — safnaðu stjörnunum!',
    promptEn: 'The Knight hops in an L — collect the stars!',
    hero: { type: 'n', square: 'b1' },
    guards: [],
    stars: ['c3', 'e4', 'd6'],
  },
  {
    id: 'sh-4',
    titleIs: 'Ofur-drottningin',
    titleEn: 'Super Queen',
    promptIs: 'Drottningin fer bæði beint og á ská!',
    promptEn: 'The Queen goes straight and diagonally!',
    hero: { type: 'q', square: 'd1' },
    guards: [],
    stars: ['d6', 'g3', 'b3', 'b7'],
  },
  {
    id: 'sh-5',
    titleIs: 'Passaðu þig á hróknum!',
    titleEn: 'Watch out for the Rook!',
    promptIs: 'Safnaðu stjörnunum án þess að lenda í hróknum!',
    promptEn: 'Collect the stars without landing in the Rook’s path!',
    hero: { type: 'q', square: 'a1' },
    guards: [{ type: 'r', square: 'e5' }],
    stars: ['a4', 'd7', 'h7'],
  },
  {
    id: 'sh-6',
    titleIs: 'Leyniskyttan (Biskup)',
    titleEn: 'Sniper Bishop',
    promptIs: 'Biskupinn sér langt á ská — finndu öruggu leiðina!',
    promptEn: 'The Bishop sees far diagonally — find the safe path!',
    hero: { type: 'r', square: 'b1' },
    guards: [{ type: 'b', square: 'd4' }],
    stars: ['b7', 'e7', 'e2'],
  },
  {
    id: 'sh-7',
    titleIs: 'Riddari og peðavakt',
    titleEn: 'Knight vs Pawns',
    promptIs: 'Hoppaðu framhjá peðunum — þau bíta á ská niður!',
    promptEn: 'Hop past the pawns — they bite diagonally down!',
    hero: { type: 'n', square: 'b1' },
    guards: [
      { type: 'p', square: 'd5' },
      { type: 'p', square: 'f6' },
    ],
    stars: ['c3', 'd4', 'e6', 'g4'],
  },
  {
    id: 'sh-8',
    titleIs: 'Hrókur í völundarhúsi',
    titleEn: 'Rook Maze',
    promptIs: 'Tveir biskupar vakta borðið — lærðu að smeygja þér framhjá!',
    promptEn: 'Two Bishops guard the board — sneak past them!',
    hero: { type: 'r', square: 'b1' },
    guards: [
      { type: 'b', square: 'd4' },
      { type: 'b', square: 'f6' },
    ],
    stars: ['b5', 'f5', 'f1', 'h1'],
  },
  {
    id: 'sh-9',
    titleIs: 'Riddarahopp í hættu',
    titleEn: 'Brave Knight',
    promptIs: 'Hrókurinn vaktar röðina og línuna — hoppaðu yfir hann!',
    promptEn: 'The Rook guards its row and file — jump over it!',
    hero: { type: 'n', square: 'a1' },
    guards: [{ type: 'r', square: 'd4' }],
    stars: ['b3', 'c5', 'e6', 'g5'],
  },
  {
    id: 'sh-10',
    titleIs: 'Kóngurinn í göngutúr',
    titleEn: 'King’s Safe Walk',
    promptIs: 'Kóngurinn fer eitt skref í einu — passaðu þig á vaktmönnunum!',
    promptEn: 'The King moves one step at a time — stay safe!',
    hero: { type: 'k', square: 'b2' },
    guards: [
      { type: 'r', square: 'e8' },
      { type: 'b', square: 'h5' },
    ],
    stars: ['c3', 'b4', 'd5'],
  },
  {
    id: 'sh-11',
    titleIs: 'Biskup vs Riddari',
    titleEn: 'Bishop vs Knight',
    promptIs: 'Passaðu þig á hoppunum hjá svarta riddaranum!',
    promptEn: 'Watch out for the Black Knight’s jumps!',
    hero: { type: 'b', square: 'a2' },
    guards: [
      { type: 'n', square: 'e4' },
      { type: 'r', square: 'h8' },
    ],
    stars: ['c4', 'd5', 'f7', 'b7'],
  },
  {
    id: 'sh-12',
    titleIs: 'Meistaraborðið!',
    titleEn: 'Master Board!',
    promptIs: 'Þrír vaktmenn! Getur drottningin náð öllum fjórum stjörnunum?',
    promptEn: 'Three guards! Can the Queen collect all four stars?',
    hero: { type: 'q', square: 'a1' },
    guards: [
      { type: 'r', square: 'd5' },
      { type: 'b', square: 'g4' },
      { type: 'n', square: 'c7' },
    ],
    stars: ['a4', 'c4', 'f7', 'h6'],
  },
];

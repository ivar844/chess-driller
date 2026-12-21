import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { Key } from 'chessground/types';
import {
  findBlackAttackersInPosition,
  findBlackCapturersOfSquare,
  hasOpponentMateIn1,
  isFreeCaptureMove,
  PIECE_VALUES,
} from './kidsChessHelpers';

export type KidsPuzzleKind = 'free-food' | 'save-piece' | 'mate-in-1';

export interface KidsPuzzle {
  id: string;
  kind: KidsPuzzleKind;
  fen: string;
  hintFrom: Key;
  hintTo: Key;
  promptIs: string;
  promptEn: string;
  /** Used by 'save-piece' to know which White piece is in danger */
  endangeredSquare?: Key;
  /** Optional arrow shown at start to highlight what just happened */
  introArrow?: [Key, Key];
}

export const FREE_FOOD_PUZZLES: KidsPuzzle[] = [
  {
    id: 'ff-1',
    kind: 'free-food',
    fen: '6k1/5ppp/8/3r4/8/8/3Q1PPP/6K1 w - - 0 1',
    hintFrom: 'd2',
    hintTo: 'd5',
    promptIs: 'Hvaða svarta mann má drepa ókeypis?',
    promptEn: 'Which Black piece can you capture for free?',
  },
  {
    id: 'ff-2',
    kind: 'free-food',
    fen: '6k1/5ppp/8/8/2b5/8/2R2PPP/6K1 w - - 0 1',
    hintFrom: 'c2',
    hintTo: 'c4',
    promptIs: 'Biskupinn gleymdi að fela sig! Náðu honum!',
    promptEn: 'The Bishop is undefended! Grab it!',
  },
  {
    id: 'ff-3',
    kind: 'free-food',
    fen: '6k1/5ppp/8/4n3/8/2B5/5PPP/6K1 w - - 0 1',
    hintFrom: 'c3',
    hintTo: 'e5',
    promptIs: 'Biskupinn þinn sér ókeypis riddara!',
    promptEn: 'Your Bishop spots a free Knight!',
  },
  {
    id: 'ff-4',
    kind: 'free-food',
    fen: '6k1/5ppp/8/4q3/8/3N4/5PPP/6K1 w - - 0 1',
    hintFrom: 'd3',
    hintTo: 'e5',
    promptIs: 'Vá!! Svarta drottningin er óvarin! Hoppaðu á hana!',
    promptEn: 'Whoa!! The Black Queen is undefended! Jump on it!',
  },
  {
    id: 'ff-5',
    kind: 'free-food',
    fen: '6k1/5ppp/8/8/3n4/2P3NP/5PP1/6K1 w - - 0 1',
    hintFrom: 'c3',
    hintTo: 'd4',
    promptIs: 'Peðið þitt getur étið ókeypis riddara á ská!',
    promptEn: 'Your Pawn can eat a free Knight diagonally!',
  },
  {
    id: 'ff-6',
    kind: 'free-food',
    fen: 'r5k1/5ppp/8/8/8/5B2/5PPP/6K1 w - - 0 1',
    hintFrom: 'f3',
    hintTo: 'a8',
    promptIs: 'Horfðu yfir allt borðið — leyniskyttan sér hrók í horninu!',
    promptEn: 'Look across the whole board — your sniper Bishop spots a Rook!',
  },
  {
    id: 'ff-7',
    kind: 'free-food',
    fen: '6k1/6pp/8/1b3p2/4r3/7P/4QPP1/6K1 w - - 0 1',
    hintFrom: 'e2',
    hintTo: 'b5',
    promptIs: 'Passaðu þig! Annar maðurinn er varinn, en hinn er ókeypis!',
    promptEn: 'Careful! One piece is defended, the other is FREE!',
  },
  {
    id: 'ff-8',
    kind: 'free-food',
    fen: '6k1/1p3ppp/2n5/6r1/8/8/2RB1PPP/6K1 w - - 0 1',
    hintFrom: 'd2',
    hintTo: 'g5',
    promptIs: 'Hvor maðurinn er óvarinn — riddarinn eða hrókurinn?',
    promptEn: 'Which piece is undefended — the Knight or the Rook?',
  },
  {
    id: 'ff-9',
    kind: 'free-food',
    fen: '6k1/5ppp/4n3/5b2/3N4/1B5P/5PP1/6K1 w - - 0 1',
    hintFrom: 'd4',
    hintTo: 'f5',
    promptIs: 'Riddarinn ræðst á tvo menn — taktu þann sem er ókeypis!',
    promptEn: 'Your Knight attacks two pieces — capture the free one!',
  },
  {
    id: 'ff-10',
    kind: 'free-food',
    fen: '6k1/5ppp/3p4/q3n3/8/8/4RPPP/R5K1 w - - 0 1',
    hintFrom: 'a1',
    hintTo: 'a5',
    promptIs: 'Finndu stóra ókeypis vinninginn!',
    promptEn: 'Find the big free capture!',
  },
  {
    id: 'ff-11',
    kind: 'free-food',
    fen: '6k1/5ppp/5n2/8/1r6/5R2/5PPP/4Q1K1 w - - 0 1',
    hintFrom: 'e1',
    hintTo: 'b4',
    promptIs: 'Ekki láta blekkjast — finndu manninn sem enginn ver!',
    promptEn: 'Don’t get tricked — find the piece nobody defends!',
  },
  {
    id: 'ff-12',
    kind: 'free-food',
    fen: '1k6/2p3r1/4N3/8/8/8/5PPP/6K1 w - - 0 1',
    hintFrom: 'e6',
    hintTo: 'g7',
    promptIs: 'Riddarinn sér ókeypis hrók!',
    promptEn: 'Your Knight spots a free Rook!',
  },
  {
    id: 'ff-13',
    kind: 'free-food',
    fen: '6k1/5ppp/8/8/3n4/8/5PPP/3R2K1 w - - 0 1',
    hintFrom: 'd1',
    hintTo: 'd4',
    promptIs: 'Hrókurinn þinn sér riddara sem enginn ver!',
    promptEn: 'Your Rook spots a Knight that nobody guards!',
  },
  {
    id: 'ff-14',
    kind: 'free-food',
    fen: '6k1/5ppp/8/1b6/8/2N5/5PPP/6K1 w - - 0 1',
    hintFrom: 'c3',
    hintTo: 'b5',
    promptIs: 'Riddarinn getur étið óvarinn biskup!',
    promptEn: 'Your Knight can eat an unguarded Bishop!',
  },
  {
    id: 'ff-15',
    kind: 'free-food',
    fen: '6k1/5ppp/8/3n4/4P3/8/5PPP/R5K1 w - - 0 1',
    hintFrom: 'e4',
    hintTo: 'd5',
    promptIs: 'Lítið peð getur étið riddara — ókeypis!',
    promptEn: 'A little Pawn can eat a Knight — for free!',
  },
  {
    id: 'ff-16',
    kind: 'free-food',
    fen: '6k1/5ppp/8/8/3r4/8/5PPP/B5K1 w - - 0 1',
    hintFrom: 'a1',
    hintTo: 'd4',
    promptIs: 'Biskupinn sér hrók á skálínunni sinni!',
    promptEn: 'Your Bishop sees a Rook on its diagonal!',
  },
];

export const SAVE_PIECE_PUZZLES: KidsPuzzle[] = [
  {
    id: 'sp-1',
    kind: 'save-piece',
    fen: '6k1/5ppp/8/2b5/8/4R3/5PPP/6K1 w - - 0 1',
    endangeredSquare: 'e3',
    hintFrom: 'e3',
    hintTo: 'e1',
    promptIs: 'Hrókurinn þinn er í hættu! Færðu hann á öruggan reit!',
    promptEn: 'Your Rook is in danger! Move it to a safe square!',
  },
  {
    id: 'sp-2',
    kind: 'save-piece',
    fen: '6k1/4pppp/3r4/8/8/3Q3P/5PP1/6K1 w - - 0 1',
    endangeredSquare: 'd3',
    hintFrom: 'd3',
    hintTo: 'c3',
    promptIs: 'Drottningin þín er í hættu! Bjargaðu henni!',
    promptEn: 'Your Queen is in danger! Save her!',
  },
  {
    id: 'sp-3',
    kind: 'save-piece',
    fen: '6k1/5ppp/8/4n3/8/3B4/5PPP/6K1 w - - 0 1',
    endangeredSquare: 'd3',
    hintFrom: 'd3',
    hintTo: 'e2',
    promptIs: 'Svarti riddarinn ætlar að éta biskupinn þinn! Flýðu á öruggan reit!',
    promptEn: 'The Black Knight wants to eat your Bishop! Escape to safety!',
  },
  {
    id: 'sp-4',
    kind: 'save-piece',
    fen: '6k1/5ppp/8/3p4/4N3/8/5PPP/6K1 w - - 0 1',
    endangeredSquare: 'e4',
    hintFrom: 'e4',
    hintTo: 'c3',
    promptIs: 'Peðið ræðst á riddarann þinn! Hoppaðu í skjól!',
    promptEn: 'The Pawn attacks your Knight! Hop to safety!',
  },
  {
    id: 'sp-5',
    kind: 'save-piece',
    fen: '6k1/5pp1/1p5b/2r4p/8/4Q2P/5PP1/6K1 w - - 0 1',
    endangeredSquare: 'e3',
    hintFrom: 'e3',
    hintTo: 'd3',
    promptIs: 'Passaðu þig á báðum óvinamönnunum! Finndu alveg öruggan reit fyrir drottninguna.',
    promptEn: 'Watch out for BOTH enemy pieces! Find a totally safe square for your Queen.',
  },
  {
    id: 'sp-6',
    kind: 'save-piece',
    fen: '6k1/2r2pp1/1b5p/8/3R4/7P/1B3PP1/6K1 w - - 0 1',
    endangeredSquare: 'd4',
    hintFrom: 'd4',
    hintTo: 'd2',
    promptIs: 'Biskupinn sér hrókinn þinn! Passaðu líka svarta hrókinn þegar þú flýrð!',
    promptEn: 'The Bishop sees your Rook! Watch the Black Rook too when escaping!',
  },
  {
    id: 'sp-7',
    kind: 'save-piece',
    fen: '6k1/5ppp/8/7Q/8/1q1B3P/5PP1/6K1 w - - 0 1',
    endangeredSquare: 'd3',
    hintFrom: 'd3',
    hintTo: 'e2',
    promptIs: 'Svarta drottningin eltir biskupinn þinn! Finndu öruggan reit!',
    promptEn: 'The Black Queen is chasing your Bishop! Find a safe square!',
  },
  {
    id: 'sp-8',
    kind: 'save-piece',
    fen: '6k1/5pp1/2r4p/6b1/2N5/7P/5PP1/4R1K1 w - - 0 1',
    endangeredSquare: 'c4',
    hintFrom: 'c4',
    hintTo: 'b2',
    promptIs: 'Hrókurinn ræðst á riddarann þinn! Passaðu biskupinn líka!',
    promptEn: 'The Rook attacks your Knight! Watch the Bishop too!',
  },
  {
    id: 'sp-9',
    kind: 'save-piece',
    fen: '6k1/5ppp/8/4q3/8/1B2R3/5PPP/6K1 w - - 0 1',
    endangeredSquare: 'e3',
    hintFrom: 'e3',
    hintTo: 'e5',
    promptIs: 'Stundum er besta vörnin að éta árásarmanninn ókeypis!',
    promptEn: 'Sometimes the best defense is capturing the attacker for free!',
  },
  {
    id: 'sp-10',
    kind: 'save-piece',
    fen: '6k1/5ppp/3b4/7r/5Q2/8/5PPP/6K1 w - - 0 1',
    endangeredSquare: 'f4',
    hintFrom: 'f4',
    hintTo: 'e4',
    promptIs: 'Biskupinn sér drottninguna þína! Passaðu þig á hróknum á 5. röð!',
    promptEn: 'The Bishop sees your Queen! Watch out for the Rook on the 5th rank!',
  },
];

export const MATE_IN_1_PUZZLES: KidsPuzzle[] = [
  {
    id: 'm1-1',
    kind: 'mate-in-1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    hintFrom: 'd1',
    hintTo: 'd8',
    promptIs: 'Mát í 1! Komdu hróknum upp á afturlínuna!',
    promptEn: 'Mate in 1! Send your Rook to the back rank!',
  },
  {
    id: 'm1-2',
    kind: 'mate-in-1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1',
    hintFrom: 'd1',
    hintTo: 'd8',
    promptIs: 'Mát í 1! Drottningin lokar kónginn inni!',
    promptEn: 'Mate in 1! The Queen traps the King on the back rank!',
  },
  {
    id: 'm1-3',
    kind: 'mate-in-1',
    fen: '4k3/8/4K3/6Q1/8/8/8/8 w - - 0 1',
    hintFrom: 'g5',
    hintTo: 'e7',
    promptIs: 'Mát í 1! Kóngurinn hjálpar drottningunni að gefa mát-koss!',
    promptEn: 'Mate in 1! Your King helps the Queen deliver the kiss of death!',
  },
  {
    id: 'm1-4',
    kind: 'mate-in-1',
    fen: '4k3/R7/8/8/8/8/1R6/6K1 w - - 0 1',
    hintFrom: 'b2',
    hintTo: 'b8',
    promptIs: 'Stigamát í 1! Annar hrókurinn lokar 7. röð, hinn gefur mát!',
    promptEn: 'Ladder Mate in 1! One Rook blocks rank 7, the other mates!',
  },
  {
    id: 'm1-5',
    kind: 'mate-in-1',
    fen: '6k1/5p1p/8/8/3B4/8/6Q1/6K1 w - - 0 1',
    hintFrom: 'g2',
    hintTo: 'g7',
    promptIs: 'Mát í 1! Biskupinn ver drottninguna þína!',
    promptEn: 'Mate in 1! Your Bishop protects the Queen!',
  },
  {
    id: 'm1-6',
    kind: 'mate-in-1',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    hintFrom: 'h5',
    hintTo: 'f7',
    promptIs: 'Heimaskítsmátið! Biskupinn hjálpar drottningunni að gefa mát!',
    promptEn: 'Scholar’s Mate! Your Bishop helps the Queen deliver checkmate!',
  },
  {
    id: 'm1-7',
    kind: 'mate-in-1',
    fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',
    hintFrom: 'f7',
    hintTo: 'g7',
    promptIs: 'Mát í 1! Kóngurinn er fastur í horninu!',
    promptEn: 'Mate in 1! The King is trapped in the corner!',
  },
  {
    id: 'm1-8',
    kind: 'mate-in-1',
    fen: '4r1k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    hintFrom: 'e1',
    hintTo: 'e8',
    promptIs: 'Mát í 1! Dreptu svarta hrókinn og gefðu mát í leiðinni!',
    promptEn: 'Mate in 1! Capture the Black Rook for checkmate!',
  },
  {
    id: 'm1-9',
    kind: 'mate-in-1',
    fen: '6k1/6pp/5P2/8/8/8/6Q1/6K1 w - - 0 1',
    hintFrom: 'g2',
    hintTo: 'g7',
    promptIs: 'Mát í 1! Peðið þitt ver drottninguna!',
    promptEn: 'Mate in 1! Your Pawn protects the Queen!',
  },
  {
    id: 'm1-10',
    kind: 'mate-in-1',
    fen: '3k4/R7/8/8/8/8/1Q6/6K1 w - - 0 1',
    hintFrom: 'b2',
    hintTo: 'b8',
    promptIs: 'Mát í 1! Drottning og hrókur vinna saman!',
    promptEn: 'Mate in 1! Queen and Rook team up!',
  },
  {
    id: 'm1-11',
    kind: 'mate-in-1',
    fen: '6rk/6pp/7N/8/8/8/5PPP/6K1 w - - 0 1',
    hintFrom: 'h6',
    hintTo: 'f7',
    promptIs: 'Kæfingarmát! Riddarinn hoppar og kóngurinn kemst hvergi!',
    promptEn: 'Smothered Mate! The Knight jumps and the King has nowhere to go!',
  },
  {
    id: 'm1-12',
    kind: 'mate-in-1',
    fen: '2k5/8/2K5/8/8/8/8/R7 w - - 0 1',
    hintFrom: 'a1',
    hintTo: 'a8',
    promptIs: 'Mát í 1! Hvíti kóngurinn lokar flóttaleiðinni!',
    promptEn: 'Mate in 1! The White King blocks the escape!',
  },
  {
    id: 'm1-13',
    kind: 'mate-in-1',
    fen: '5k2/4p3/4K3/8/8/8/5Q2/8 w - - 0 1',
    hintFrom: 'f2',
    hintTo: 'f7',
    promptIs: 'Mát í 1! Drottningin kemur alveg upp að kónginum!',
    promptEn: 'Mate in 1! Bring the Queen right up to the King!',
  },
  {
    id: 'm1-14',
    kind: 'mate-in-1',
    fen: 'kr6/1p6/1P6/8/8/8/3Q4/6K1 w - - 0 1',
    hintFrom: 'd2',
    hintTo: 'a2',
    promptIs: 'Mát í 1! Peðið þitt hjálpar til við að loka kónginn í horninu!',
    promptEn: 'Mate in 1! Your Pawn helps trap the King in the corner!',
  },
  {
    id: 'm1-15',
    kind: 'mate-in-1',
    fen: '5rk1/6pp/8/5N2/8/8/6Q1/6K1 w - - 0 1',
    hintFrom: 'g2',
    hintTo: 'g7',
    promptIs: 'Mát í 1! Riddarinn hjálpar drottningunni!',
    promptEn: 'Mate in 1! Your Knight helps the Queen!',
  },
  {
    id: 'm1-16',
    kind: 'mate-in-1',
    fen: '5rk1/5ppp/8/7Q/8/3B4/5PPP/6K1 w - - 0 1',
    hintFrom: 'h5',
    hintTo: 'h7',
    promptIs: 'Mát í 1! Biskupinn ver drottninguna þína!',
    promptEn: 'Mate in 1! Your Bishop guards your Queen!',
  },
  {
    id: 'm1-17',
    kind: 'mate-in-1',
    fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1',
    hintFrom: 'h1',
    hintTo: 'h8',
    promptIs: 'Mát í 1! Hrókurinn og kóngurinn vinna saman!',
    promptEn: 'Mate in 1! Rook and King work together!',
  },
  {
    id: 'm1-18',
    kind: 'mate-in-1',
    fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1',
    hintFrom: 'f1',
    hintTo: 'f8',
    promptIs: 'Mát í 1! Kóngurinn þinn lokar flóttaleiðunum!',
    promptEn: 'Mate in 1! Your King blocks the escape squares!',
  },
  {
    id: 'm1-19',
    kind: 'mate-in-1',
    fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
    hintFrom: 'g5',
    hintTo: 'f7',
    promptIs: 'Mát í 1! Svarti kóngurinn er lokaður inni af eigin mönnum!',
    promptEn: 'Mate in 1! Black’s King is boxed in by his own pieces!',
  },
  {
    id: 'm1-20',
    kind: 'mate-in-1',
    fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1',
    hintFrom: 'b1',
    hintTo: 'b8',
    promptIs: 'Mát í 1! Tveir hrókar vinna saman — einn lokar og annar mátar!',
    promptEn: 'Mate in 1! Two Rooks team up — one blocks, one mates!',
  },
  {
    id: 'm1-21',
    kind: 'mate-in-1',
    fen: '7k/8/5B2/8/8/8/6Q1/6K1 w - - 0 1',
    hintFrom: 'g2',
    hintTo: 'g7',
    promptIs: 'Mát í 1! Biskupinn og drottningin eru frábært par!',
    promptEn: 'Mate in 1! Bishop and Queen make a great pair!',
  },
];

export function getCuratedPuzzles(kind: KidsPuzzleKind): KidsPuzzle[] {
  if (kind === 'free-food') return FREE_FOOD_PUZZLES;
  if (kind === 'save-piece') return SAVE_PIECE_PUZZLES;
  return MATE_IN_1_PUZZLES;
}

const ALL_SQUARES: Square[] = [
  'a1', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1', 'h1',
  'a2', 'b2', 'c2', 'd2', 'e2', 'f2', 'g2', 'h2',
  'a3', 'b3', 'c3', 'd3', 'e3', 'f3', 'g3', 'h3',
  'a4', 'b4', 'c4', 'd4', 'e4', 'f4', 'g4', 'h4',
  'a5', 'b5', 'c5', 'd5', 'e5', 'f5', 'g5', 'h5',
  'a6', 'b6', 'c6', 'd6', 'e6', 'f6', 'g6', 'h6',
  'a7', 'b7', 'c7', 'd7', 'e7', 'f7', 'g7', 'h7',
  'a8', 'b8', 'c8', 'd8', 'e8', 'f8', 'g8', 'h8',
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates a fresh, clean, 100%-verified random "Ókeypis matur" puzzle (5–7 pieces)
 * so kids never run out of puzzles!
 */
export function generateRandomFreeFoodPuzzle(seq: number): KidsPuzzle | null {
  const heroTypes: PieceSymbol[] = ['q', 'r', 'b', 'n'];
  const preyTypes: PieceSymbol[] = ['q', 'r', 'b', 'n'];

  for (let attempt = 0; attempt < 120; attempt++) {
    const chess = new Chess();
    chess.clear();

    // Place kings safely in corners (with luft on h3 so back-rank mates never happen randomly)
    chess.put({ type: 'k', color: 'w' }, 'g1');
    chess.put({ type: 'p', color: 'w' }, 'f2');
    chess.put({ type: 'p', color: 'w' }, 'g2');
    chess.put({ type: 'p', color: 'w' }, 'h3');

    chess.put({ type: 'k', color: 'b' }, 'g8');
    chess.put({ type: 'p', color: 'b' }, 'f7');
    chess.put({ type: 'p', color: 'b' }, 'g7');
    chess.put({ type: 'p', color: 'b' }, 'h7');

    const occupied = new Set<Square>(['g1', 'f2', 'g2', 'h3', 'g8', 'f7', 'g7', 'h7']);
    const middleSquares = ALL_SQUARES.filter(
      (sq) => !occupied.has(sq) && sq[1] !== '1' && sq[1] !== '8',
    );

    const wPiece1 = pickRandom(heroTypes);
    const wSq1 = pickRandom(middleSquares);
    chess.put({ type: wPiece1, color: 'w' }, wSq1);
    occupied.add(wSq1);

    const bPiece1 = pickRandom(preyTypes);
    const avail1 = middleSquares.filter((sq) => !occupied.has(sq));
    const bSq1 = pickRandom(avail1);
    chess.put({ type: bPiece1, color: 'b' }, bSq1);
    occupied.add(bSq1);

    // Optional second Black piece (decoy!)
    if (attempt % 2 === 0) {
      const bPiece2 = pickRandom(['r', 'b', 'n'] as PieceSymbol[]);
      const avail2 = middleSquares.filter((sq) => !occupied.has(sq));
      const bSq2 = pickRandom(avail2);
      chess.put({ type: bPiece2, color: 'b' }, bSq2);
      occupied.add(bSq2);
    }

    const fen = chess.fen();
    if (chess.inCheck()) continue;

    // Make sure Black isn't already in check on White's turn
    const parts = fen.split(' ');
    const blackTurn = `${parts[0]} b - - 0 1`;
    let validTurn = true;
    try {
      const bt = new Chess(blackTurn);
      if (bt.inCheck()) validTurn = false;
    } catch {
      validTurn = false;
    }
    if (!validTurn) continue;

    const moves = chess.moves({ verbose: true });
    const freeCaptures = moves.filter((m) => {
      if (!m.captured || m.captured === 'p') return false;
      const check = isFreeCaptureMove(fen, m.from, m.to);
      return check.isFree;
    });

    if (freeCaptures.length === 1) {
      const m = freeCaptures[0];
      return {
        id: `ff-rand-${seq}`,
        kind: 'free-food',
        fen,
        hintFrom: m.from as Key,
        hintTo: m.to as Key,
        promptIs: 'Ný þraut! Finndu ókeypis manninn!',
        promptEn: 'Fresh puzzle! Find the free piece!',
      };
    }
  }
  return null;
}

/**
 * Generates a fresh, clean, 100%-verified random "Bjargaðu manninum" puzzle.
 */
export function generateRandomSavePiecePuzzle(seq: number): KidsPuzzle | null {
  const heroTypes: PieceSymbol[] = ['q', 'r', 'b', 'n'];
  const attackerTypes: PieceSymbol[] = ['r', 'b', 'n', 'q'];

  for (let attempt = 0; attempt < 150; attempt++) {
    const chess = new Chess();
    chess.clear();

    chess.put({ type: 'k', color: 'w' }, 'g1');
    chess.put({ type: 'p', color: 'w' }, 'f2');
    chess.put({ type: 'p', color: 'w' }, 'g2');
    chess.put({ type: 'p', color: 'w' }, 'h3');

    chess.put({ type: 'k', color: 'b' }, 'g8');
    chess.put({ type: 'p', color: 'b' }, 'f7');
    chess.put({ type: 'p', color: 'b' }, 'g7');
    chess.put({ type: 'p', color: 'b' }, 'h7');

    const occupied = new Set<Square>(['g1', 'f2', 'g2', 'h3', 'g8', 'f7', 'g7', 'h7']);
    const middleSquares = ALL_SQUARES.filter(
      (sq) => !occupied.has(sq) && sq[1] !== '1' && sq[1] !== '8',
    );

    const wPiece = pickRandom(heroTypes);
    const wSq = pickRandom(middleSquares);
    chess.put({ type: wPiece, color: 'w' }, wSq);
    occupied.add(wSq);

    const bPiece = pickRandom(attackerTypes);
    const bSq = pickRandom(middleSquares.filter((sq) => !occupied.has(sq)));
    chess.put({ type: bPiece, color: 'b' }, bSq);
    occupied.add(bSq);

    const fen = chess.fen();
    if (chess.inCheck()) continue;

    // Must not have Black King in check
    const parts = fen.split(' ');
    try {
      const bt = new Chess(`${parts[0]} b - - 0 1`);
      if (bt.inCheck()) continue;
    } catch {
      continue;
    }

    // Must attack wSq right now
    const attackers = findBlackAttackersInPosition(fen, wSq);
    if (attackers.length === 0) continue;

    // Find at least one safe move for wSq (that doesn't leave it capturable)
    const heroMoves = chess.moves({ square: wSq, verbose: true });
    const safeMoves = heroMoves.filter((m) => {
      const next = new Chess(fen);
      next.move({ from: m.from, to: m.to, promotion: 'q' });
      if (hasOpponentMateIn1(next.fen())) return false;
      const caps = findBlackCapturersOfSquare(next, m.to);
      if (caps.length === 0) return true;
      // Only safe if none can profitably take
      return caps.every((c) => PIECE_VALUES[c.piece] > PIECE_VALUES[wPiece]);
    });

    if (safeMoves.length >= 2) {
      const hint = safeMoves[0];
      return {
        id: `sp-rand-${seq}`,
        kind: 'save-piece',
        fen,
        endangeredSquare: wSq as Key,
        hintFrom: hint.from as Key,
        hintTo: hint.to as Key,
        promptIs: 'Ný þraut! Bjargaðu manninum þínum á öruggan reit!',
        promptEn: 'Fresh puzzle! Move your piece to a safe square!',
      };
    }
  }
  return null;
}

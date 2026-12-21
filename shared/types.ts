export type SideColor = 'w' | 'b';
export type TimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily' | 'classical';
export type GameResult = 'W' | 'D' | 'L';
export type GameSource = 'chesscom' | 'lichess';

export type DrillSpeed = 'instant' | 'quick' | 'fast' | 'normal' | 'relaxed' | 'slow';
export type Language = 'is' | 'en';
export type OpponentSource = 'games' | 'lichess' | 'mixed';

export interface UserProfile {
  id: string;
  name: string;
  icon: string;
  color: string;
  createdAt: number;
}

export interface Settings {
  username: string; // Chess.com username (optional if lichessUsername is set)
  lichessUsername: string; // Lichess username (optional if username is set)
  timeClasses: TimeClass[];
  monthsToFetch: number; // 0 = all available archives
  lichessToken: string;
  lichessRatings: number[]; // e.g. [1200, 1400, 1600]
  drillStartFromMoveOne: boolean;
  defaultBuildStyle: 'human' | 'engine' | 'played';
  masteryTarget: number; // consecutive correct reps to count as mastered (default 5)
  sessionSize: number; // cards per drill session (default 16)
  maxNewPerSession: number; // max brand-new cards per session (default 8)
  drillSpeed: DrillSpeed; // opponent reply speed (default 'fast')
  learnNewFirst: boolean; // show new card move once before testing (default true)
  revealOnMistake: boolean;
  reviewStartMinutes: number;
  reviewMaxMinutes: number;
  retryMinutes: number;
  previewMinutes: number;
  language: Language;
  setupSkipped?: boolean;
}

export interface GamePlyEval {
  cp?: number; // White POV
  mate?: number; // White POV
  bestUci?: string;
}

export interface StoredGame {
  id: string;
  source?: GameSource;
  url: string;
  endTime: number;
  timeClass: TimeClass;
  color: SideColor;
  result: GameResult;
  myRating: number;
  oppRating: number;
  eco: string;
  openingName: string;
  moves: string[]; // Full game SAN array (up to 300 plies)
  evals?: Array<GamePlyEval | null>; // Optional Lichess server analysis per ply
}

export interface PlayerProfileSummary {
  username: string;
  lichessUsername?: string;
  sources?: GameSource[];
  rapidRating?: number;
  rapidRecord?: { win: number; loss: number; draw: number };
  blitzRating?: number;
  blitzRecord?: { win: number; loss: number; draw: number };
  bulletRating?: number;
  dailyRating?: number;
  classicalRating?: number;
  lastSyncedAt: number | null;
  totalGamesCached: number;
}

export interface GamesCache {
  profile: PlayerProfileSummary;
  games: StoredGame[];
}

export interface MoveStat {
  san: string;
  uci: string;
  games: number;
  W: number;
  D: number;
  L: number;
  scorePct: number;
  nextPosKey: string;
  avgOppRating: number;
}

export interface PositionStats {
  posKey: string;
  fen: string;
  total: number;
  W: number;
  D: number;
  L: number;
  scorePct: number;
  openingName: string;
  sampleLine: string[];
  moves: MoveStat[];
}

export interface OpeningSummary {
  eco: string;
  name: string;
  color: SideColor;
  games: number;
  W: number;
  D: number;
  L: number;
  scorePct: number;
  sampleLine: string[];
}

export interface LeakItem {
  posKey: string;
  fen: string;
  color: SideColor;
  line: string[];
  openingName: string;
  games: number;
  W: number;
  D: number;
  L: number;
  scorePct: number;
  topPlayedMove?: string;
  inRepertoire: boolean;
  repertoireMove?: string;
  impactScore: number;
}

export interface EvalLeak {
  id: string;
  color: SideColor;
  posKey: string;
  fen: string;
  line: string[]; // moves before the position
  playedSan: string;
  bestSan: string;
  bestUci: string;
  bestLineSan: string[]; // engine line starting with bestSan
  bestEvalCp: number; // from the player's point of view
  games: number;
  W: number;
  D: number;
  L: number;
  scorePct: number;
  lossCp: number;
  impact: number; // games * lossCp
}

export interface RepertoireEntry {
  posKey: string;
  fen: string;
  color: SideColor;
  moveSan: string;
  moveUci: string;
  altMoves?: string[];
  line: string[];
  openingName: string;
  note: string;
  source: 'human' | 'engine' | 'played' | 'manual' | 'pgn' | 'catalog';
  evalCp?: number;
  weight: number; // frequency weight (games encountered or scaled probability)
  oppMoveSharePct?: number; // % of games where opponent plays the last move from parent pos
  reachPct?: number; // cumulative % likelihood of reaching this position from root
  statsSource?: OpponentSource;
  addedAt: number;
}

export interface RepertoireStore {
  white: Record<string, RepertoireEntry>;
  black: Record<string, RepertoireEntry>;
}

export interface CardProgress {
  posKey: string;
  color: SideColor;
  reps: number;
  lapses: number;
  ease: number; // SM-2 ease factor, default 2.5
  intervalDays: number;
  dueAt: number; // epoch ms
  lastReviewedAt: number;
  lastCorrect: boolean;
  totalCorrect?: number;
  totalWrong?: number;
}

export type ProgressStore = Record<string, CardProgress>; // key = `${color}:${posKey}`

export interface EngineCandidate {
  san: string;
  uci: string;
  pvSan: string[];
  cp?: number; // from side-to-move POV
  mate?: number; // from side-to-move POV
  evalText: string;
  isBest: boolean;
  isHumanPick: boolean;
  humanReason?: string;
  myGames?: number;
  myScorePct?: number;
  lichessGames?: number;
  lichessScorePct?: number;
}

export interface PositionAnalysis {
  posKey: string;
  fen: string;
  turn: SideColor;
  depth?: number;
  cloudEvalAvailable: boolean;
  candidates: EngineCandidate[];
  lichessMoves: Array<{
    san: string;
    uci: string;
    games: number;
    whitePct: number;
    drawPct: number;
    blackPct: number;
    scoreForTurnPct: number;
  }>;
  lichessStatus: 'ok' | 'no-token' | 'error';
}

export interface DashboardData {
  profile: PlayerProfileSummary;
  counts: {
    rapid: number;
    blitz: number;
    bullet: number;
    daily: number;
    classical: number;
    white: number;
    black: number;
  };
  repertoireCounts: {
    whiteTotal: number;
    whiteDue: number;
    whiteMastered: number;
    blackTotal: number;
    blackDue: number;
    blackMastered: number;
  };
  whiteOpenings: OpeningSummary[];
  blackOpenings: OpeningSummary[];
  leaks: LeakItem[];
}

export interface AutoBuildRequest {
  color: SideColor;
  style: 'human' | 'engine' | 'played';
  minGames: number;
  maxPly: number;
  overwriteExisting: boolean;
  startLine?: string[];
  openingLabel?: string;
  opponentSource?: OpponentSource;
  minReachPct?: number; // e.g. 2 means stop expanding lines below 2% cumulative probability
  maxEntries?: number;
}

export interface AutoBuildResult {
  added: number;
  updated: number;
  skipped: number;
  totalInRepertoire: number;
}

export type GameDeviationKind =
  | 'player_deviation'
  | 'opponent_novelty'
  | 'in_book'
  | 'outside_repertoire';

export interface GameDeviation {
  gameId: string;
  url: string;
  source?: GameSource;
  endTime: number;
  timeClass: TimeClass;
  color: SideColor;
  result: GameResult;
  myRating: number;
  oppRating: number;
  eco: string;
  openingName: string;
  kind: GameDeviationKind;
  bookMovesMatched: number;
  posKey?: string;
  fen?: string;
  line: string[];
  ply?: number;
  moveNumber?: number;
  playedSan?: string;
  expectedSan?: string;
  expectedUci?: string;
  isAltMove?: boolean;
  oppMoveSan?: string;
  repertoireOpeningName?: string;
  repeatCount?: number;
}

export interface DeviationReport {
  gamesScanned: number;
  totalGamesAvailable: number;
  playerDeviations: number;
  opponentNovelties: number;
  inBook: number;
  outsideRepertoire: number;
  items: GameDeviation[];
}

export interface DrillFocusRequest {
  id: number;
  color: SideColor;
  posKeys: string[];
  label: Record<Language, string>;
  playedMoveByPosKey?: Record<string, string>;
  playedLossCpByPosKey?: Record<string, number>; // centipawns lost by the move played in the game
  continuationByPosKey?: Record<string, string[]>; // best line in SAN, starting with the player's move
}

export type TacticMotif =
  | 'mate'
  | 'back_rank'
  | 'fork'
  | 'hanging_piece'
  | 'pin_skewer'
  | 'discovered_attack'
  | 'promotion'
  | 'winning_trade'
  | 'forcing_check'
  | 'defensive_move'
  | 'tactical_strike';

export interface TacticPuzzle {
  id: string;
  gameId: string;
  gameUrl: string;
  source?: GameSource;
  endTime: number;
  timeClass: TimeClass;
  color: SideColor;
  openingName: string;
  ply: number;
  moveNumber: number;
  fen: string;
  fenBeforeOppMove?: string;
  oppLastMoveUci?: string;
  oppLastMoveSan?: string;
  playedSan: string;
  playedUci: string;
  solutionUci: string[];
  solutionSan: string[];
  evalBestCp?: number;
  evalBestMate?: number;
  evalPlayedCp?: number;
  evalPlayedMate?: number;
  swingCp: number;
  primaryMotif: TacticMotif;
  motifs: TacticMotif[];
  kind: 'missed_win' | 'blunder';
  createdAt: number;
}

export interface TacticProgress {
  puzzleId: string;
  reps: number;
  lapses: number;
  ease: number;
  intervalDays: number;
  dueAt: number;
  lastReviewedAt: number;
  lastCorrect: boolean;
  totalCorrect: number;
  totalWrong: number;
}

export type TacticProgressStore = Record<string, TacticProgress>;

export interface TacticsStore {
  puzzles: TacticPuzzle[];
  scannedGameIds: string[];
  lastScannedAt: number | null;
}

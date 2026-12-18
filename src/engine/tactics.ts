import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type {
  GamePlyEval,
  Language,
  Settings,
  SideColor,
  StoredGame,
  TacticMotif,
  TacticProgress,
  TacticPuzzle,
} from '../../shared/types';
import { DEFAULT_REVIEW_TIMING, updateCardProgress, type ReviewGrade } from './sm2';
import type { ChessEngine, EnginePvLine } from './stockfishWorker';

const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const FILES = 'abcdefgh';

export const MOTIF_LABELS: Record<TacticMotif, Record<Language, string>> = {
  mate: { is: 'Mát', en: 'Checkmate' },
  back_rank: { is: 'Bakhliðarmát', en: 'Back-rank mate' },
  fork: { is: 'Gaffall', en: 'Fork' },
  hanging_piece: { is: 'Óvarinn maður', en: 'Hanging piece' },
  pin_skewer: { is: 'Binding / Spjót', en: 'Pin / Skewer' },
  discovered_attack: { is: 'Afhjúpuð árás', en: 'Discovered attack' },
  promotion: { is: 'Peð í drottningu', en: 'Promotion' },
  winning_trade: { is: 'Liðsvinningur', en: 'Material win' },
  forcing_check: { is: 'Þvingandi skák', en: 'Forcing check' },
  defensive_move: { is: 'Varnarleikur', en: 'Defensive resource' },
  tactical_strike: { is: 'Vinningsleikur', en: 'Winning tactic' },
};

export function motifLabel(motif: TacticMotif, language: Language): string {
  return MOTIF_LABELS[motif][language];
}

export function scoreToCp(cp?: number, mate?: number): number {
  if (mate !== undefined) {
    if (mate > 0) return 10000 - Math.min(mate, 50) * 100;
    return -10000 - Math.max(mate, -50) * 100;
  }
  return cp ?? 0;
}

export function formatEvalPov(cp?: number, mate?: number): string {
  if (mate !== undefined) {
    return mate > 0 ? `M${mate}` : `-M${Math.abs(mate)}`;
  }
  if (cp === undefined) return '0.0';
  const pawns = cp / 100;
  const sign = pawns > 0 ? '+' : '';
  return `${sign}${pawns.toFixed(1)}`;
}

function toCoords(sq: Square): [number, number] {
  return [FILES.indexOf(sq[0]), Number(sq[1]) - 1];
}

function toSquare(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Square;
}

function getPieceAttackedSquares(chess: Chess, sq: Square): Square[] {
  const piece = chess.get(sq);
  if (!piece) return [];
  const [f, r] = toCoords(sq);
  const attacked: Square[] = [];

  const pushIfValid = (nf: number, nr: number) => {
    const s = toSquare(nf, nr);
    if (s) attacked.push(s);
  };

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? 1 : -1;
    pushIfValid(f - 1, r + dir);
    pushIfValid(f + 1, r + dir);
    return attacked;
  }

  if (piece.type === 'n') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [df, dr] of jumps) pushIfValid(f + df, r + dr);
    return attacked;
  }

  if (piece.type === 'k') {
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df !== 0 || dr !== 0) pushIfValid(f + df, r + dr);
      }
    }
    return attacked;
  }

  const dirs: Array<[number, number]> = [];
  if (piece.type === 'b' || piece.type === 'q') {
    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }
  if (piece.type === 'r' || piece.type === 'q') {
    dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  }

  for (const [df, dr] of dirs) {
    let nf = f + df;
    let nr = r + dr;
    while (nf >= 0 && nf <= 7 && nr >= 0 && nr <= 7) {
      const s = toSquare(nf, nr)!;
      attacked.push(s);
      if (chess.get(s)) break;
      nf += df;
      nr += dr;
    }
  }

  return attacked;
}

function getAttackersOf(chess: Chess, target: Square, byColor: Color): Square[] {
  const result: Square[] = [];
  for (let f = 0; f < 8; f++) {
    for (let r = 0; r < 8; r++) {
      const sq = toSquare(f, r)!;
      const p = chess.get(sq);
      if (!p || p.color !== byColor) continue;
      if (getPieceAttackedSquares(chess, sq).includes(target)) {
        result.push(sq);
      }
    }
  }
  return result;
}

function isBackRankMate(chess: Chess, moverColor: Color): boolean {
  if (!chess.isCheckmate()) return false;
  const oppColor: Color = moverColor === 'w' ? 'b' : 'w';
  const backRank = oppColor === 'w' ? 0 : 7;
  const pawnRank = oppColor === 'w' ? 1 : 6;

  let kingFile = -1;
  for (let f = 0; f < 8; f++) {
    const sq = toSquare(f, backRank)!;
    const p = chess.get(sq);
    if (p && p.type === 'k' && p.color === oppColor) {
      kingFile = f;
      break;
    }
  }
  if (kingFile < 0) return false;

  let ownPawnsBlocking = 0;
  for (let df = -1; df <= 1; df++) {
    const sq = toSquare(kingFile + df, pawnRank);
    if (!sq) continue;
    const p = chess.get(sq);
    if (p && p.type === 'p' && p.color === oppColor) ownPawnsBlocking += 1;
  }
  return ownPawnsBlocking >= 2;
}

function applyUciMove(chess: Chess, uci: string) {
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;
  const promotion = uci.length >= 5 ? (uci[4] as PieceSymbol) : undefined;
  try {
    return chess.move({ from, to, promotion });
  } catch {
    return null;
  }
}

export function classifyTacticMotifs(
  fen: string,
  solutionUci: string[],
  evalBestMate?: number,
  kind: 'missed_win' | 'blunder' = 'missed_win',
): { primaryMotif: TacticMotif; motifs: TacticMotif[] } {
  const motifs: TacticMotif[] = [];
  const add = (m: TacticMotif) => {
    if (!motifs.includes(m)) motifs.push(m);
  };

  if (solutionUci.length === 0) {
    return { primaryMotif: 'tactical_strike', motifs: ['tactical_strike'] };
  }

  const before = new Chess(fen);
  const moverColor = before.turn();
  const oppColor: Color = moverColor === 'w' ? 'b' : 'w';

  // 1. Mate / Back-rank mate detection across the solution PV
  const mateSim = new Chess(fen);
  let foundMate = evalBestMate !== undefined && evalBestMate > 0 && evalBestMate <= 5;
  let foundBackRank = false;
  let foundPromotion = false;

  for (let i = 0; i < solutionUci.length; i++) {
    const uci = solutionUci[i];
    if (i % 2 === 0 && uci.length >= 5) foundPromotion = true;
    const mv = applyUciMove(mateSim, uci);
    if (!mv) break;
    if (mateSim.isCheckmate()) {
      foundMate = true;
      if (isBackRankMate(mateSim, moverColor)) {
        foundBackRank = true;
      }
      break;
    }
  }

  if (foundBackRank) add('back_rank');
  if (foundMate) add('mate');
  if (foundPromotion) add('promotion');

  // Inspect first move on the board
  const afterFirst = new Chess(fen);
  const firstMove = applyUciMove(afterFirst, solutionUci[0]);
  if (!firstMove) {
    return {
      primaryMotif: motifs[0] ?? 'tactical_strike',
      motifs: motifs.length > 0 ? motifs : ['tactical_strike'],
    };
  }

  const toSq = firstMove.to as Square;
  const fromSq = firstMove.from as Square;
  const movedPiece = afterFirst.get(toSq);

  // 2. Fork detection: moved piece attacks >= 2 valuable enemy pieces simultaneously
  if (movedPiece) {
    const attackedSquares = getPieceAttackedSquares(afterFirst, toSq);
    const moverVal = PIECE_VALUE[movedPiece.type];
    let valuableTargets = 0;

    for (const sq of attackedSquares) {
      const target = afterFirst.get(sq);
      if (!target || target.color !== oppColor) continue;
      const targetVal = PIECE_VALUE[target.type];
      if (target.type === 'k') {
        valuableTargets += 1;
      } else if (targetVal > moverVal) {
        valuableTargets += 1;
      } else if (targetVal >= 3) {
        const defenders = getAttackersOf(afterFirst, sq, oppColor);
        if (defenders.length === 0 || targetVal >= 5) {
          valuableTargets += 1;
        }
      }
    }

    if (valuableTargets >= 2) {
      add('fork');
    }
  }

  // 3. Discovered attack / discovered check
  for (let f = 0; f < 8; f++) {
    for (let r = 0; r < 8; r++) {
      const sq = toSquare(f, r)!;
      if (sq === fromSq || sq === toSq) continue;
      const p = afterFirst.get(sq);
      if (!p || p.color !== moverColor) continue;
      if (p.type !== 'b' && p.type !== 'r' && p.type !== 'q') continue;

      const attackedBefore = new Set(getPieceAttackedSquares(before, sq));
      const attackedAfter = getPieceAttackedSquares(afterFirst, sq);

      for (const targetSq of attackedAfter) {
        if (attackedBefore.has(targetSq)) continue;
        const target = afterFirst.get(targetSq);
        if (!target || target.color !== oppColor) continue;
        const val = PIECE_VALUE[target.type];
        const undefended = getAttackersOf(afterFirst, targetSq, oppColor).length === 0;
        if (target.type === 'k' || val >= 5 || (val >= 3 && undefended)) {
          add('discovered_attack');
        }
      }
    }
  }

  // 4. Pin / Skewer along sliding rays from the moved piece
  if (movedPiece && (movedPiece.type === 'b' || movedPiece.type === 'r' || movedPiece.type === 'q')) {
    const [tf, tr] = toCoords(toSq);
    const dirs: Array<[number, number]> = [];
    if (movedPiece.type === 'b' || movedPiece.type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    if (movedPiece.type === 'r' || movedPiece.type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }

    for (const [df, dr] of dirs) {
      let nf = tf + df;
      let nr = tr + dr;
      let firstEnemy: { type: PieceSymbol; sq: Square } | null = null;
      let secondEnemy: { type: PieceSymbol; sq: Square } | null = null;

      while (nf >= 0 && nf <= 7 && nr >= 0 && nr <= 7) {
        const s = toSquare(nf, nr)!;
        const p = afterFirst.get(s);
        if (p) {
          if (p.color === moverColor) break;
          if (!firstEnemy) {
            firstEnemy = { type: p.type, sq: s };
          } else {
            secondEnemy = { type: p.type, sq: s };
            break;
          }
        }
        nf += df;
        nr += dr;
      }

      if (firstEnemy && secondEnemy) {
        const v1 = PIECE_VALUE[firstEnemy.type];
        const v2 = PIECE_VALUE[secondEnemy.type];
        const isPin = v2 > v1 && v1 >= 3;
        const isSkewer = (firstEnemy.type === 'k' || v1 >= 5) && v2 >= 3;
        if (isPin || isSkewer) {
          add('pin_skewer');
        }
      }
    }
  }

  // 5. Hanging piece (capturing an undefended or under-defended non-pawn piece)
  if (firstMove.captured && PIECE_VALUE[firstMove.captured] >= 3) {
    const defendersBefore = getAttackersOf(before, toSq, oppColor);
    const attackersBefore = getAttackersOf(before, toSq, moverColor);
    if (
      defendersBefore.length === 0 ||
      PIECE_VALUE[firstMove.captured] > PIECE_VALUE[firstMove.piece] ||
      attackersBefore.length > defendersBefore.length
    ) {
      add('hanging_piece');
    }
  }

  // 6. Net material gain across the tactical PV (e.g. winning the exchange or a piece via combination)
  if (motifs.length === 0) {
    const matSim = new Chess(fen);
    let netMaterial = 0;
    for (let i = 0; i < solutionUci.length; i++) {
      const mv = applyUciMove(matSim, solutionUci[i]);
      if (!mv) break;
      if (mv.captured) {
        const val = PIECE_VALUE[mv.captured];
        netMaterial += i % 2 === 0 ? val : -val;
      }
    }
    if (netMaterial >= 2) {
      add('winning_trade');
    }
  }

  // 7. Forcing check (starts with a check that forces a winning sequence)
  if (motifs.length === 0 && afterFirst.isCheck()) {
    add('forcing_check');
  }

  // 8. Defensive resource (best move saves a piece or stops opponent's winning threat)
  if (motifs.length === 0 && kind === 'blunder') {
    add('defensive_move');
  }

  if (motifs.length === 0) {
    motifs.push('tactical_strike');
  }

  return { primaryMotif: motifs[0], motifs };
}

export function extractTacticSequence(
  fen: string,
  pvUci: string[],
  evalBestMate?: number,
  maxPlayerMoves = 3,
): { solutionUci: string[]; solutionSan: string[] } {
  const chess = new Chess(fen);
  const solutionUci: string[] = [];
  const solutionSan: string[] = [];
  const maxPlies = maxPlayerMoves * 2 - 1;

  for (let i = 0; i < Math.min(pvUci.length, maxPlies); i++) {
    const mv = applyUciMove(chess, pvUci[i]);
    if (!mv) break;
    solutionUci.push(pvUci[i]);
    solutionSan.push(mv.san);
    if (chess.isCheckmate() || chess.isDraw()) break;
  }

  // Always end on a player move (odd number of plies)
  if (solutionUci.length > 1 && solutionUci.length % 2 === 0) {
    solutionUci.pop();
    solutionSan.pop();
  }

  // Trim trailing quiet player moves if we already won cleanly on move 1 (unless forced mate)
  const isMateSeq = evalBestMate !== undefined && evalBestMate > 0 && evalBestMate <= 4;
  if (!isMateSeq && solutionUci.length >= 3) {
    const sim = new Chess(fen);
    const tacticalFlags: boolean[] = [];
    for (let i = 0; i < solutionUci.length; i++) {
      const mv = applyUciMove(sim, solutionUci[i]);
      if (!mv) break;
      const isTactical =
        Boolean(mv.captured) ||
        Boolean(mv.promotion) ||
        sim.isCheck() ||
        sim.isCheckmate();
      tacticalFlags.push(isTactical);
    }

    while (solutionUci.length >= 3 && !tacticalFlags[solutionUci.length - 1]) {
      solutionUci.pop();
      solutionSan.pop();
      solutionUci.pop();
      solutionSan.pop();
    }
  }

  return { solutionUci, solutionSan };
}

function lichessEvalForPlayer(
  entry: GamePlyEval | null | undefined,
  playerColor: SideColor,
): number | null {
  if (!entry) return null;
  const whiteCp = scoreToCp(entry.cp, entry.mate);
  return playerColor === 'w' ? whiteCp : -whiteCp;
}

function isUniqueTactic(pv1: EnginePvLine, pv2?: EnginePvLine): boolean {
  if (!pv2) return true;
  if (pv1.mate !== undefined && pv1.mate > 0) {
    if (pv2.mate === undefined || pv2.mate <= 0) return true;
    return pv2.mate > pv1.mate + 1;
  }
  const s1 = scoreToCp(pv1.cp, pv1.mate);
  const s2 = scoreToCp(pv2.cp, pv2.mate);
  return s1 - s2 >= 130;
}

export interface TacticsScanProgress {
  gamesDone: number;
  gamesTotal: number;
  currentPly: number;
  currentGamePlies: number;
  puzzlesFound: number;
  currentOpening: string;
}

export interface ScanGamesOptions {
  games: StoredGame[];
  alreadyScannedIds: Set<string>;
  maxGames?: number;
  sinceEndTime?: number; // Unix seconds; only scan games ended at or after this timestamp
  depth: number;
  engine: ChessEngine;
  signal?: AbortSignal;
  onProgress?: (progress: TacticsScanProgress) => void;
  onPuzzleFound?: (puzzle: TacticPuzzle) => void;
  onGameScanned?: (gameId: string) => void;
}

const MIN_TACTIC_PLY = 6;
const MIN_SWING_CP = 180;
const MAX_PUZZLES_PER_GAME = 3;
const MIN_PLY_GAP_BETWEEN_PUZZLES = 4;

export async function scanGamesForTactics(opts: ScanGamesOptions): Promise<{
  scannedCount: number;
  puzzlesFound: TacticPuzzle[];
}> {
  const {
    games,
    alreadyScannedIds,
    maxGames,
    sinceEndTime,
    depth,
    engine,
    signal,
    onProgress,
    onPuzzleFound,
    onGameScanned,
  } = opts;

  const filtered = [...games]
    .sort((a, b) => b.endTime - a.endTime)
    .filter((g) => {
      if (alreadyScannedIds.has(g.id)) return false;
      if (g.moves.length < 12) return false;
      if (sinceEndTime !== undefined && g.endTime < sinceEndTime) return false;
      return true;
    });

  const candidates =
    maxGames && maxGames > 0 ? filtered.slice(0, maxGames) : filtered;

  const preDepth = Math.max(6, Math.min(8, depth - 2));
  const puzzlesFound: TacticPuzzle[] = [];
  let scannedCount = 0;

  for (let gIdx = 0; gIdx < candidates.length; gIdx++) {
    if (signal?.aborted) break;
    const game = candidates[gIdx];
    await engine.newGame();

    // Replay full game once to build snapshots for player turns
    const chess = new Chess();
    interface TurnSnapshot {
      ply: number;
      fen: string;
      fenBeforeOppMove?: string;
      oppLastMoveUci?: string;
      oppLastMoveSan?: string;
      playedSan: string;
      playedUci: string;
      fenAfterPlayed: string;
    }

    const snapshots: TurnSnapshot[] = [];
    let prevFen = chess.fen();
    let lastOppUci: string | undefined;
    let lastOppSan: string | undefined;
    let fenBeforeOpp: string | undefined;

    for (let ply = 0; ply < game.moves.length; ply++) {
      const fenBefore = chess.fen();
      const turn = chess.turn();
      let mv;
      try {
        mv = chess.move(game.moves[ply]);
      } catch {
        break;
      }
      if (!mv) break;
      const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;
      const fenAfter = chess.fen();

      if (turn === game.color) {
        if (ply >= MIN_TACTIC_PLY && !chess.isGameOver()) {
          snapshots.push({
            ply,
            fen: fenBefore,
            fenBeforeOppMove: fenBeforeOpp,
            oppLastMoveUci: lastOppUci,
            oppLastMoveSan: lastOppSan,
            playedSan: mv.san,
            playedUci: uci,
            fenAfterPlayed: fenAfter,
          });
        }
      } else {
        fenBeforeOpp = prevFen;
        lastOppUci = uci;
        lastOppSan = mv.san;
      }

      prevFen = fenAfter;
    }

    const hasLichessEvals = Array.isArray(game.evals) && game.evals.length > 0;
    let gamePuzzlesCount = 0;
    let lastPuzzlePly = -99;

    for (let sIdx = 0; sIdx < snapshots.length; sIdx++) {
      if (signal?.aborted) break;
      if (gamePuzzlesCount >= MAX_PUZZLES_PER_GAME) break;

      const snap = snapshots[sIdx];
      if (snap.ply - lastPuzzlePly < MIN_PLY_GAP_BETWEEN_PUZZLES) continue;

      onProgress?.({
        gamesDone: gIdx,
        gamesTotal: candidates.length,
        currentPly: snap.ply + 1,
        currentGamePlies: game.moves.length,
        puzzlesFound: puzzlesFound.length,
        currentOpening: game.openingName,
      });

      // Fast filter using Lichess server-side evals when available
      let likelyCandidate = false;
      if (hasLichessEvals && game.evals) {
        const beforeCp = lichessEvalForPlayer(game.evals[snap.ply - 1], game.color);
        const afterCp = lichessEvalForPlayer(game.evals[snap.ply], game.color);
        if (beforeCp !== null && afterCp !== null) {
          if (beforeCp < -350 || afterCp > 450 || beforeCp - afterCp < 160) {
            continue;
          }
          likelyCandidate = true;
        }
      }

      // Pass 1: quick single-PV pre-screen if no Lichess eval pre-qualified it
      if (!likelyCandidate) {
        const pre = await engine.evaluate(snap.fen, { depth: preDepth, multiPv: 1, signal });
        const preBest = pre.lines[0];
        if (!preBest) continue;
        const preBestMove = preBest.pvUci[0] ?? pre.bestMove;
        if (!preBestMove || preBestMove === snap.playedUci) continue;

        const preBestCp = scoreToCp(preBest.cp, preBest.mate);
        if (preBestCp < -300) continue;

        const preAfter = await engine.evaluate(snap.fenAfterPlayed, {
          depth: preDepth,
          multiPv: 1,
          signal,
        });
        const preAfterLine = preAfter.lines[0];
        if (!preAfterLine) continue;
        const prePlayedCp = -scoreToCp(preAfterLine.cp, preAfterLine.mate);
        if (prePlayedCp > 450) continue;
        if (preBestCp - prePlayedCp < MIN_SWING_CP) continue;
      }

      // Pass 2: deep MultiPV=2 verification for sharp, unique tactics
      const deep = await engine.evaluate(snap.fen, { depth, multiPv: 2, signal });
      const pv1 = deep.lines[0];
      const pv2 = deep.lines[1];
      if (!pv1 || pv1.pvUci.length === 0) continue;
      if (pv1.pvUci[0] === snap.playedUci) continue;

      const bestCp = scoreToCp(pv1.cp, pv1.mate);
      if (bestCp < -150) continue;
      if (!isUniqueTactic(pv1, pv2)) continue;

      let evalPlayedCp: number | undefined;
      let evalPlayedMate: number | undefined;
      if (pv2 && pv2.pvUci[0] === snap.playedUci) {
        evalPlayedCp = pv2.cp;
        evalPlayedMate = pv2.mate;
      } else {
        const afterEval = await engine.evaluate(snap.fenAfterPlayed, {
          depth: Math.max(8, depth - 2),
          multiPv: 1,
          signal,
        });
        const lineAfter = afterEval.lines[0];
        if (!lineAfter) continue;
        evalPlayedCp = lineAfter.cp !== undefined ? -lineAfter.cp : undefined;
        evalPlayedMate = lineAfter.mate !== undefined ? -lineAfter.mate : undefined;
      }

      const playedCp = scoreToCp(evalPlayedCp, evalPlayedMate);
      const swingCp = bestCp - playedCp;
      if (swingCp < MIN_SWING_CP || playedCp > 450) continue;

      const { solutionUci, solutionSan } = extractTacticSequence(
        snap.fen,
        pv1.pvUci,
        pv1.mate,
      );
      if (solutionUci.length === 0) continue;

      const kind: 'missed_win' | 'blunder' =
        bestCp >= 150 || (pv1.mate !== undefined && pv1.mate > 0) ? 'missed_win' : 'blunder';

      const { primaryMotif, motifs } = classifyTacticMotifs(
        snap.fen,
        solutionUci,
        pv1.mate,
        kind,
      );

      const puzzle: TacticPuzzle = {
        id: `${game.id}:${snap.ply}`,
        gameId: game.id,
        gameUrl: game.url,
        source: game.source,
        endTime: game.endTime,
        timeClass: game.timeClass,
        color: game.color,
        openingName: game.openingName,
        ply: snap.ply,
        moveNumber: Math.floor(snap.ply / 2) + 1,
        fen: snap.fen,
        fenBeforeOppMove: snap.fenBeforeOppMove,
        oppLastMoveUci: snap.oppLastMoveUci,
        oppLastMoveSan: snap.oppLastMoveSan,
        playedSan: snap.playedSan,
        playedUci: snap.playedUci,
        solutionUci,
        solutionSan,
        evalBestCp: pv1.cp,
        evalBestMate: pv1.mate,
        evalPlayedCp,
        evalPlayedMate,
        swingCp,
        primaryMotif,
        motifs,
        kind,
        createdAt: Date.now(),
      };

      puzzlesFound.push(puzzle);
      gamePuzzlesCount += 1;
      lastPuzzlePly = snap.ply;
      onPuzzleFound?.(puzzle);
    }

    if (!signal?.aborted) {
      scannedCount += 1;
      onGameScanned?.(game.id);
    }
  }

  onProgress?.({
    gamesDone: scannedCount,
    gamesTotal: candidates.length,
    currentPly: 0,
    currentGamePlies: 0,
    puzzlesFound: puzzlesFound.length,
    currentOpening: '',
  });

  return { scannedCount, puzzlesFound };
}

export function updateTacticProgress(
  existing: TacticProgress | undefined,
  puzzleId: string,
  color: SideColor,
  grade: ReviewGrade,
  now = Date.now(),
  settings?: Settings | null,
): TacticProgress {
  const masteryTarget = settings?.masteryTarget ?? 5;
  const timing = settings
    ? {
        reviewStartMinutes: settings.reviewStartMinutes,
        reviewMaxMinutes: settings.reviewMaxMinutes,
        retryMinutes: settings.retryMinutes,
        previewMinutes: settings.previewMinutes,
      }
    : DEFAULT_REVIEW_TIMING;

  const mapped = existing
    ? {
        posKey: existing.puzzleId,
        color,
        reps: existing.reps,
        lapses: existing.lapses,
        ease: existing.ease,
        intervalDays: existing.intervalDays,
        dueAt: existing.dueAt,
        lastReviewedAt: existing.lastReviewedAt,
        lastCorrect: existing.lastCorrect,
        totalCorrect: existing.totalCorrect,
        totalWrong: existing.totalWrong,
      }
    : undefined;

  const next = updateCardProgress(mapped, color, puzzleId, grade, now, masteryTarget, timing);
  return {
    puzzleId,
    reps: next.reps,
    lapses: next.lapses,
    ease: next.ease,
    intervalDays: next.intervalDays,
    dueAt: next.dueAt,
    lastReviewedAt: next.lastReviewedAt,
    lastCorrect: next.lastCorrect,
    totalCorrect: next.totalCorrect ?? next.reps,
    totalWrong: next.totalWrong ?? next.lapses,
  };
}

export function isTacticMastered(
  prog: TacticProgress | undefined,
  masteryTarget = 5,
): boolean {
  return Boolean(prog && prog.reps >= masteryTarget);
}

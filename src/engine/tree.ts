import { Chess } from 'chess.js';
import type {
  DashboardData,
  GamesCache,
  LeakItem,
  MoveStat,
  OpeningSummary,
  PositionStats,
  ProgressStore,
  RepertoireStore,
  SideColor,
  StoredGame,
} from '../../shared/types';
import { isCardMastered, progressKey } from './sm2';

export function toPosKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

interface InternalMoveAgg {
  san: string;
  uci: string;
  games: number;
  W: number;
  D: number;
  L: number;
  nextPosKey: string;
  oppRatingSum: number;
}

interface InternalPosAgg {
  posKey: string;
  fen: string;
  total: number;
  W: number;
  D: number;
  L: number;
  openingCounts: Map<string, number>;
  sampleLine: string[];
  minPly: number;
  moves: Map<string, InternalMoveAgg>;
}

export interface ColorIndex {
  byPosKey: Map<string, InternalPosAgg>;
  openings: OpeningSummary[];
}

export interface GameTreeIndex {
  builtFromTimestamp: number | null;
  gameCount: number;
  white: ColorIndex;
  black: ColorIndex;
}

const INDEX_MAX_PLY = 20;

function calcScorePct(W: number, D: number, total: number): number {
  if (total === 0) return 0;
  return Math.round(((W + 0.5 * D) / total) * 100);
}

function topKey(map: Map<string, number>): string {
  let best = 'Byrjun';
  let bestCount = -1;
  for (const [k, v] of map.entries()) {
    if (v > bestCount) {
      best = k;
      bestCount = v;
    }
  }
  return best;
}

function buildColorIndex(games: StoredGame[], color: SideColor): ColorIndex {
  const byPosKey = new Map<string, InternalPosAgg>();
  const openingMap = new Map<
    string,
    { eco: string; name: string; games: number; W: number; D: number; L: number; sampleLine: string[] }
  >();

  for (const game of games) {
    if (game.color !== color) continue;

    const opKey = `${game.eco}|${game.openingName}`;
    let op = openingMap.get(opKey);
    if (!op) {
      op = {
        eco: game.eco,
        name: game.openingName,
        games: 0,
        W: 0,
        D: 0,
        L: 0,
        sampleLine: game.moves.slice(0, 6),
      };
      openingMap.set(opKey, op);
    }
    op.games += 1;
    op[game.result] += 1;

    const chess = new Chess();
    const limit = Math.min(game.moves.length, INDEX_MAX_PLY);
    const playedSoFar: string[] = [];

    for (let ply = 0; ply < limit; ply++) {
      const fen = chess.fen();
      const posKey = toPosKey(fen);

      let pos = byPosKey.get(posKey);
      if (!pos) {
        pos = {
          posKey,
          fen,
          total: 0,
          W: 0,
          D: 0,
          L: 0,
          openingCounts: new Map(),
          sampleLine: [...playedSoFar],
          minPly: ply,
          moves: new Map(),
        };
        byPosKey.set(posKey, pos);
      } else if (ply < pos.minPly) {
        pos.minPly = ply;
        pos.sampleLine = [...playedSoFar];
      }

      pos.total += 1;
      pos[game.result] += 1;
      if (ply >= 2) {
        const label = `${game.eco} ${game.openingName}`;
        pos.openingCounts.set(label, (pos.openingCounts.get(label) ?? 0) + 1);
      }

      const san = game.moves[ply];
      let moveResult;
      try {
        moveResult = chess.move(san);
      } catch {
        break;
      }
      if (!moveResult) break;

      const uci = `${moveResult.from}${moveResult.to}${moveResult.promotion ?? ''}`;
      const nextPosKey = toPosKey(chess.fen());

      let mv = pos.moves.get(moveResult.san);
      if (!mv) {
        mv = {
          san: moveResult.san,
          uci,
          games: 0,
          W: 0,
          D: 0,
          L: 0,
          nextPosKey,
          oppRatingSum: 0,
        };
        pos.moves.set(moveResult.san, mv);
      }
      mv.games += 1;
      mv[game.result] += 1;
      mv.oppRatingSum += game.oppRating || 0;

      playedSoFar.push(moveResult.san);
    }
  }

  const openings: OpeningSummary[] = Array.from(openingMap.values())
    .sort((a, b) => b.games - a.games)
    .map((o) => ({
      eco: o.eco,
      name: o.name,
      color,
      games: o.games,
      W: o.W,
      D: o.D,
      L: o.L,
      scorePct: calcScorePct(o.W, o.D, o.games),
      sampleLine: o.sampleLine,
    }));

  return { byPosKey, openings };
}

export function buildGameTreeIndex(cache: GamesCache): GameTreeIndex {
  return {
    builtFromTimestamp: cache.profile.lastSyncedAt,
    gameCount: cache.games.length,
    white: buildColorIndex(cache.games, 'w'),
    black: buildColorIndex(cache.games, 'b'),
  };
}

export function getPositionStats(
  index: GameTreeIndex,
  color: SideColor,
  posKey: string,
): PositionStats | null {
  const colorIdx = color === 'w' ? index.white : index.black;
  const pos = colorIdx.byPosKey.get(posKey);
  if (!pos) return null;

  const moves: MoveStat[] = Array.from(pos.moves.values())
    .sort((a, b) => b.games - a.games)
    .map((m) => ({
      san: m.san,
      uci: m.uci,
      games: m.games,
      W: m.W,
      D: m.D,
      L: m.L,
      scorePct: calcScorePct(m.W, m.D, m.games),
      nextPosKey: m.nextPosKey,
      avgOppRating: m.games > 0 ? Math.round(m.oppRatingSum / m.games) : 0,
    }));

  return {
    posKey: pos.posKey,
    fen: pos.fen,
    total: pos.total,
    W: pos.W,
    D: pos.D,
    L: pos.L,
    scorePct: calcScorePct(pos.W, pos.D, pos.total),
    openingName: topKey(pos.openingCounts),
    sampleLine: pos.sampleLine,
    moves,
  };
}

export function detectLeaks(
  index: GameTreeIndex,
  repertoire: RepertoireStore,
  limit = 12,
): LeakItem[] {
  const leaks: LeakItem[] = [];

  const scanColor = (color: SideColor) => {
    const colorIdx = color === 'w' ? index.white : index.black;
    const repMap = color === 'w' ? repertoire.white : repertoire.black;

    for (const pos of colorIdx.byPosKey.values()) {
      const turn = pos.fen.split(' ')[1] as SideColor;
      if (turn !== color) continue;
      if (pos.minPly < 2 || pos.minPly > 12) continue;
      if (pos.total < 5) continue;

      const scorePct = calcScorePct(pos.W, pos.D, pos.total);
      if (scorePct > 47) continue;

      const sortedMoves = Array.from(pos.moves.values()).sort((a, b) => b.games - a.games);
      const repEntry = repMap[pos.posKey];
      const impactScore = Math.round(pos.total * (52 - scorePct));

      leaks.push({
        posKey: pos.posKey,
        fen: pos.fen,
        color,
        line: pos.sampleLine,
        openingName: topKey(pos.openingCounts),
        games: pos.total,
        W: pos.W,
        D: pos.D,
        L: pos.L,
        scorePct,
        topPlayedMove: sortedMoves[0]?.san,
        inRepertoire: Boolean(repEntry),
        repertoireMove: repEntry?.moveSan,
        impactScore,
      });
    }
  };

  scanColor('w');
  scanColor('b');

  leaks.sort((a, b) => b.impactScore - a.impactScore);

  const selected: LeakItem[] = [];
  for (const item of leaks) {
    const lineStr = item.line.join(' ');
    const isRedundant = selected.some((s) => {
      if (s.color !== item.color) return false;
      const sStr = s.line.join(' ');
      return sStr.startsWith(lineStr) || lineStr.startsWith(sStr);
    });
    if (!isRedundant) {
      selected.push(item);
    }
    if (selected.length >= limit) break;
  }

  return selected;
}

export function buildDashboardData(
  cache: GamesCache,
  index: GameTreeIndex,
  repertoire: RepertoireStore,
  progress: ProgressStore,
  masteryTarget = 5,
): DashboardData {
  const now = Date.now();

  const countRep = (color: SideColor) => {
    const entries = Object.values(color === 'w' ? repertoire.white : repertoire.black);
    let due = 0;
    let mastered = 0;
    for (const entry of entries) {
      const p = progress[progressKey(color, entry.posKey)];
      if (!p || p.dueAt <= now) {
        due += 1;
      }
      if (isCardMastered(p, masteryTarget)) {
        mastered += 1;
      }
    }
    return { total: entries.length, due, mastered };
  };

  const wRep = countRep('w');
  const bRep = countRep('b');

  return {
    profile: cache.profile,
    counts: {
      rapid: cache.games.filter((g) => g.timeClass === 'rapid').length,
      blitz: cache.games.filter((g) => g.timeClass === 'blitz').length,
      bullet: cache.games.filter((g) => g.timeClass === 'bullet').length,
      daily: cache.games.filter((g) => g.timeClass === 'daily').length,
      classical: cache.games.filter((g) => g.timeClass === 'classical').length,
      white: cache.games.filter((g) => g.color === 'w').length,
      black: cache.games.filter((g) => g.color === 'b').length,
    },
    repertoireCounts: {
      whiteTotal: wRep.total,
      whiteDue: wRep.due,
      whiteMastered: wRep.mastered,
      blackTotal: bRep.total,
      blackDue: bRep.due,
      blackMastered: bRep.mastered,
    },
    whiteOpenings: index.white.openings.slice(0, 12),
    blackOpenings: index.black.openings.slice(0, 12),
    leaks: detectLeaks(index, repertoire, 10),
  };
}

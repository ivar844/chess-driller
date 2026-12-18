import { Chess } from 'chess.js';
import type {
  DeviationReport,
  GameDeviation,
  RepertoireEntry,
  RepertoireStore,
  StoredGame,
} from '../../shared/types';
import { toPosKey } from './tree';

const MAX_TRANSPOSITION_PLY = 12;

function buildContinuationParents(repMap: Record<string, RepertoireEntry>): Set<string> {
  const parents = new Set<string>();
  for (const entry of Object.values(repMap)) {
    if (entry.line.length === 0) continue;
    const chess = new Chess();
    let ok = true;
    for (let i = 0; i < entry.line.length - 1; i++) {
      try {
        if (!chess.move(entry.line[i])) {
          ok = false;
          break;
        }
      } catch {
        ok = false;
        break;
      }
    }
    if (ok) {
      parents.add(toPosKey(chess.fen()));
    }
  }
  return parents;
}

function analyzeGameAgainstRepertoire(
  game: StoredGame,
  repMap: Record<string, RepertoireEntry>,
  hasRepliesAfter: Set<string>,
): GameDeviation {
  const base = {
    gameId: game.id,
    url: game.url,
    source: game.source,
    endTime: game.endTime,
    timeClass: game.timeClass,
    color: game.color,
    result: game.result,
    myRating: game.myRating,
    oppRating: game.oppRating,
    eco: game.eco,
    openingName: game.openingName,
  };

  if (Object.keys(repMap).length === 0) {
    return {
      ...base,
      kind: 'outside_repertoire',
      bookMovesMatched: 0,
      line: game.moves.slice(0, 6),
    };
  }

  const chess = new Chess();
  const playedSoFar: string[] = [];
  let bookMovesMatched = 0;
  let lastBookOpeningName: string | undefined;
  let lastMatchedAfterMyMovePosKey: string | null = null;
  let lastMatchedPly = -1;
  let lastOppMoveSan: string | undefined;

  for (let ply = 0; ply < game.moves.length; ply++) {
    const fen = chess.fen();
    const posKey = toPosKey(fen);
    const turn = chess.turn();

    let mv;
    try {
      mv = chess.move(game.moves[ply]);
    } catch {
      break;
    }
    if (!mv) break;

    const playedUci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;

    if (turn === game.color) {
      const repEntry = repMap[posKey];
      if (repEntry) {
        const isExpected = mv.san === repEntry.moveSan || playedUci === repEntry.moveUci;
        if (isExpected) {
          bookMovesMatched += 1;
          lastBookOpeningName = repEntry.openingName;
          lastMatchedAfterMyMovePosKey = toPosKey(chess.fen());
          lastMatchedPly = ply;
        } else {
          return {
            ...base,
            kind: 'player_deviation',
            bookMovesMatched,
            posKey,
            fen,
            line: [...playedSoFar],
            ply,
            moveNumber: Math.floor(ply / 2) + 1,
            playedSan: mv.san,
            expectedSan: repEntry.moveSan,
            expectedUci: repEntry.moveUci,
            isAltMove: Boolean(repEntry.altMoves?.includes(mv.san)),
            oppMoveSan: lastOppMoveSan,
            repertoireOpeningName: repEntry.openingName,
          };
        }
      } else if (bookMovesMatched > 0) {
        if (lastMatchedAfterMyMovePosKey && hasRepliesAfter.has(lastMatchedAfterMyMovePosKey)) {
          return {
            ...base,
            kind: 'opponent_novelty',
            bookMovesMatched,
            posKey,
            fen,
            line: [...playedSoFar],
            ply,
            moveNumber: Math.floor(ply / 2) + 1,
            playedSan: mv.san,
            oppMoveSan: lastOppMoveSan,
            repertoireOpeningName: lastBookOpeningName,
          };
        }

        return {
          ...base,
          kind: 'in_book',
          bookMovesMatched,
          line: playedSoFar.slice(0, lastMatchedPly + 1),
          repertoireOpeningName: lastBookOpeningName,
        };
      } else if (ply >= MAX_TRANSPOSITION_PLY) {
        break;
      }
    } else {
      lastOppMoveSan = mv.san;
    }

    playedSoFar.push(mv.san);
  }

  if (bookMovesMatched > 0) {
    return {
      ...base,
      kind: 'in_book',
      bookMovesMatched,
      line: playedSoFar.slice(0, lastMatchedPly + 1),
      repertoireOpeningName: lastBookOpeningName,
    };
  }

  return {
    ...base,
    kind: 'outside_repertoire',
    bookMovesMatched: 0,
    line: playedSoFar.slice(0, 6),
  };
}

export function buildDeviationReport(
  games: StoredGame[],
  repertoire: RepertoireStore,
  maxGames = 50,
): DeviationReport {
  const sorted = [...games].sort((a, b) => b.endTime - a.endTime);
  const recent = sorted.slice(0, Math.max(1, maxGames));

  const whiteParents = buildContinuationParents(repertoire.white);
  const blackParents = buildContinuationParents(repertoire.black);

  const items: GameDeviation[] = [];
  const repeatCounts = new Map<string, number>();

  let playerDeviations = 0;
  let opponentNovelties = 0;
  let inBook = 0;
  let outsideRepertoire = 0;

  for (const game of recent) {
    const repMap = game.color === 'w' ? repertoire.white : repertoire.black;
    const parents = game.color === 'w' ? whiteParents : blackParents;
    const result = analyzeGameAgainstRepertoire(game, repMap, parents);
    items.push(result);

    if (result.kind === 'player_deviation') {
      playerDeviations += 1;
    } else if (result.kind === 'opponent_novelty') {
      opponentNovelties += 1;
    } else if (result.kind === 'in_book') {
      inBook += 1;
    } else {
      outsideRepertoire += 1;
    }

    if ((result.kind === 'player_deviation' || result.kind === 'opponent_novelty') && result.posKey) {
      const key = `${result.kind}:${result.color}:${result.posKey}`;
      repeatCounts.set(key, (repeatCounts.get(key) ?? 0) + 1);
    }
  }

  for (const item of items) {
    if ((item.kind === 'player_deviation' || item.kind === 'opponent_novelty') && item.posKey) {
      const key = `${item.kind}:${item.color}:${item.posKey}`;
      item.repeatCount = repeatCounts.get(key) ?? 1;
    }
  }

  return {
    gamesScanned: recent.length,
    totalGamesAvailable: games.length,
    playerDeviations,
    opponentNovelties,
    inBook,
    outsideRepertoire,
    items,
  };
}

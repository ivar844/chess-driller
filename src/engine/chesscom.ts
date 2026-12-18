import type {
  GameResult,
  GamesCache,
  PlayerProfileSummary,
  Settings,
  SideColor,
  StoredGame,
  TimeClass,
} from '../../shared/types';
import { getTranslator } from '../i18n';

const MAX_STORED_PLIES = 300;

interface ChessComGame {
  url: string;
  pgn?: string;
  end_time: number;
  time_class: string;
  rules: string;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
}

function parsePgnMoves(pgn: string): string[] {
  const withoutHeaders = pgn.replace(/\[[^\]]*\]\s*/g, ' ');
  const withoutComments = withoutHeaders.replace(/\{[^}]*\}/g, ' ');
  const withoutVariations = withoutComments.replace(/\([^)]*\)/g, ' ');
  const withoutBlackNums = withoutVariations.replace(/\d+\.\.\./g, ' ');
  const tokens = withoutBlackNums
    .trim()
    .split(/\s+/)
    .filter(
      (t) =>
        t.length > 0 &&
        !/^\d+\.$/.test(t) &&
        !/^\$\d+$/.test(t) &&
        !['1-0', '0-1', '1/2-1/2', '*'].includes(t),
    );
  return tokens.slice(0, MAX_STORED_PLIES);
}

function parseOpeningHeader(pgn: string): { eco: string; openingName: string } {
  const ecoMatch = pgn.match(/\[ECO "([^"]+)"\]/);
  const urlMatch = pgn.match(/\[ECOUrl "https:\/\/www\.chess\.com\/openings\/([^"]+)"\]/);
  const eco = ecoMatch ? ecoMatch[1] : '?';
  let openingName = 'Óþekkt byrjun';
  if (urlMatch) {
    openingName = urlMatch[1]
      .replace(/-\d+\..*$/, '')
      .replace(/-/g, ' ')
      .trim();
  }
  return { eco, openingName };
}

function normalizeResult(resultStr: string): GameResult {
  if (resultStr === 'win') return 'W';
  if (
    [
      'agreed',
      'repetition',
      'stalemate',
      'insufficient',
      '50move',
      'timevsinsufficient',
    ].includes(resultStr)
  ) {
    return 'D';
  }
  return 'L';
}

async function fetchJson<T>(url: string, t: ReturnType<typeof getTranslator>): Promise<T> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (res.status === 404) {
    throw new Error(t('Notandanafn fannst ekki á Chess.com', 'Username not found on Chess.com'));
  }
  if (!res.ok) {
    throw new Error(t(`Chess.com API villa (${res.status})`, `Chess.com API error (${res.status})`));
  }
  return (await res.json()) as T;
}

export async function syncChessComGames(
  settings: Settings,
  onProgress?: (status: string) => void,
): Promise<GamesCache> {
  const t = getTranslator(settings.language);
  const username = settings.username.trim().toLowerCase();
  if (!username) {
    throw new Error(t('Notandanafn á Chess.com vantar', 'Chess.com username is missing'));
  }

  onProgress?.(t(`Sæki prófíl fyrir ${username}...`, `Fetching the profile for ${username}...`));
  const [stats, archivesData] = await Promise.all([
    fetchJson<Record<string, unknown>>(
      `https://api.chess.com/pub/player/${encodeURIComponent(username)}/stats`,
      t,
    ),
    fetchJson<{ archives: string[] }>(
      `https://api.chess.com/pub/player/${encodeURIComponent(username)}/games/archives`,
      t,
    ),
  ]);

  const allArchives = archivesData.archives ?? [];
  const targetArchives =
    settings.monthsToFetch > 0
      ? allArchives.slice(-settings.monthsToFetch)
      : allArchives;

  const allowedClasses = new Set<TimeClass>(settings.timeClasses);
  const games: StoredGame[] = [];

  const batchSize = 5;
  for (let i = 0; i < targetArchives.length; i += batchSize) {
    const batch = targetArchives.slice(i, i + batchSize);
    const doneCount = Math.min(i + batch.length, targetArchives.length);
    onProgress?.(t(`Sæki skákir (${doneCount}/${targetArchives.length} mánuðir)...`, `Fetching games (${doneCount}/${targetArchives.length} months)...`));

    const responses = await Promise.all(
      batch.map((url) =>
        fetchJson<{ games?: ChessComGame[] }>(url, t).catch(() => ({ games: [] })),
      ),
    );

    for (const resp of responses) {
      for (const g of resp.games ?? []) {
        if (g.rules !== 'chess' || !g.pgn) continue;
        const tc = g.time_class as TimeClass;
        if (!allowedClasses.has(tc)) continue;

        const isWhite = g.white.username.toLowerCase() === username;
        const isBlack = g.black.username.toLowerCase() === username;
        if (!isWhite && !isBlack) continue;

        const moves = parsePgnMoves(g.pgn);
        if (moves.length < 2) continue;

        const color: SideColor = isWhite ? 'w' : 'b';
        const mySide = isWhite ? g.white : g.black;
        const oppSide = isWhite ? g.black : g.white;
        const { eco, openingName } = parseOpeningHeader(g.pgn);

        games.push({
          id: `chesscom_${g.url.split('/').pop() ?? `${g.end_time}-${games.length}`}`,
          source: 'chesscom',
          url: g.url,
          endTime: g.end_time,
          timeClass: tc,
          color,
          result: normalizeResult(mySide.result),
          myRating: mySide.rating,
          oppRating: oppSide.rating,
          eco,
          openingName,
          moves,
        });
      }
    }
  }

  games.sort((a, b) => b.endTime - a.endTime);

  const rapidStats = stats.chess_rapid as
    | { last?: { rating?: number }; record?: { win: number; loss: number; draw: number } }
    | undefined;
  const blitzStats = stats.chess_blitz as
    | { last?: { rating?: number }; record?: { win: number; loss: number; draw: number } }
    | undefined;
  const bulletStats = stats.chess_bullet as
    | { last?: { rating?: number } }
    | undefined;
  const dailyStats = stats.chess_daily as
    | { last?: { rating?: number } }
    | undefined;

  const profile: PlayerProfileSummary = {
    username: settings.username.trim(),
    sources: ['chesscom'],
    rapidRating: rapidStats?.last?.rating,
    rapidRecord: rapidStats?.record,
    blitzRating: blitzStats?.last?.rating,
    blitzRecord: blitzStats?.record,
    bulletRating: bulletStats?.last?.rating,
    dailyRating: dailyStats?.last?.rating,
    lastSyncedAt: Date.now(),
    totalGamesCached: games.length,
  };

  return { profile, games };
}

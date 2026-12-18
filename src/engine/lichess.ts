import type {
  GamePlyEval,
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
const MAX_LICHESS_GAMES = 1500;

interface LichessAnalysisEntry {
  eval?: number;
  mate?: number;
  best?: string;
}

interface LichessGameJson {
  id: string;
  variant?: string;
  speed?: string;
  perf?: string;
  createdAt?: number;
  lastMoveAt?: number;
  winner?: 'white' | 'black';
  moves?: string;
  analysis?: LichessAnalysisEntry[];
  opening?: { eco?: string; name?: string };
  players?: {
    white?: { user?: { id?: string; name?: string }; rating?: number };
    black?: { user?: { id?: string; name?: string }; rating?: number };
  };
}

interface LichessUserJson {
  username?: string;
  perfs?: {
    bullet?: { rating?: number };
    blitz?: { rating?: number };
    rapid?: { rating?: number };
    classical?: { rating?: number };
    correspondence?: { rating?: number };
  };
}

function mapTimeClassesToLichessPerfTypes(classes: TimeClass[]): string[] {
  const out = new Set<string>();
  for (const tc of classes) {
    if (tc === 'bullet') {
      out.add('bullet');
      out.add('ultraBullet');
    } else if (tc === 'blitz') {
      out.add('blitz');
    } else if (tc === 'rapid') {
      out.add('rapid');
    } else if (tc === 'classical') {
      out.add('classical');
    } else if (tc === 'daily') {
      out.add('correspondence');
    }
  }
  return Array.from(out);
}

function mapLichessSpeedToTimeClass(speed: string | undefined): TimeClass | null {
  switch (speed) {
    case 'ultraBullet':
    case 'bullet':
      return 'bullet';
    case 'blitz':
      return 'blitz';
    case 'rapid':
      return 'rapid';
    case 'classical':
      return 'classical';
    case 'correspondence':
      return 'daily';
    default:
      return null;
  }
}

export async function syncLichessGames(
  settings: Settings,
  onProgress?: (status: string) => void,
): Promise<GamesCache> {
  const t = getTranslator(settings.language);
  const username = settings.lichessUsername.trim();
  if (!username) {
    throw new Error(t('Lichess notandanafn vantar', 'Lichess username is missing'));
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (settings.lichessToken.trim()) {
    headers.Authorization = `Bearer ${settings.lichessToken.trim()}`;
  }

  onProgress?.(t(`Sæki Lichess prófíl fyrir ${username}...`, `Fetching the Lichess profile for ${username}...`));
  const userRes = await fetch(`https://lichess.org/api/user/${encodeURIComponent(username)}`, {
    headers,
  });
  if (userRes.status === 404) {
    throw new Error(t(`Notandinn „${username}“ fannst ekki á Lichess`, `User “${username}” was not found on Lichess`));
  }
  if (!userRes.ok) {
    throw new Error(t(`Lichess API villa (${userRes.status})`, `Lichess API error (${userRes.status})`));
  }
  const userJson = (await userRes.json()) as LichessUserJson;

  const perfTypes = mapTimeClassesToLichessPerfTypes(settings.timeClasses);
  if (perfTypes.length === 0) {
    throw new Error(t('Enginn gildur tímaflokkur valinn fyrir Lichess', 'No supported Lichess time control selected'));
  }

  const params = new URLSearchParams({
    perfType: perfTypes.join(','),
    opening: 'true',
    moves: 'true',
    clocks: 'false',
    evals: 'true',
    pgnInJson: 'false',
    max: String(MAX_LICHESS_GAMES),
  });

  if (settings.monthsToFetch > 0) {
    const sinceDate = new Date();
    sinceDate.setMonth(sinceDate.getMonth() - settings.monthsToFetch);
    params.set('since', String(sinceDate.getTime()));
  }

  const gamesHeaders: Record<string, string> = { Accept: 'application/x-ndjson' };
  if (settings.lichessToken.trim()) {
    gamesHeaders.Authorization = `Bearer ${settings.lichessToken.trim()}`;
  }

  onProgress?.(t(`Sæki skákir frá Lichess fyrir ${username}...`, `Fetching Lichess games for ${username}...`));
  const gamesRes = await fetch(
    `https://lichess.org/api/games/user/${encodeURIComponent(username)}?${params.toString()}`,
    { headers: gamesHeaders },
  );
  if (!gamesRes.ok) {
    throw new Error(t(`Gat ekki sótt Lichess skákir (${gamesRes.status})`, `Could not fetch Lichess games (${gamesRes.status})`));
  }

  const games: StoredGame[] = [];
  const lowerUser = username.toLowerCase();

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let g: LichessGameJson;
    try {
      g = JSON.parse(trimmed) as LichessGameJson;
    } catch {
      return;
    }
    if (g.variant && g.variant !== 'standard') return;
    if (!g.moves) return;

    const tc = mapLichessSpeedToTimeClass(g.speed ?? g.perf);
    if (!tc) return;

    const whiteId = (g.players?.white?.user?.id ?? g.players?.white?.user?.name ?? '').toLowerCase();
    const blackId = (g.players?.black?.user?.id ?? g.players?.black?.user?.name ?? '').toLowerCase();
    const isWhite = whiteId === lowerUser;
    const isBlack = blackId === lowerUser;
    if (!isWhite && !isBlack) return;

    const moves = g.moves.trim().split(/\s+/).filter(Boolean).slice(0, MAX_STORED_PLIES);
    if (moves.length < 2) return;

    let evals: Array<GamePlyEval | null> | undefined;
    if (Array.isArray(g.analysis) && g.analysis.length > 0) {
      evals = g.analysis.slice(0, moves.length).map((entry) => {
        if (!entry || (entry.eval === undefined && entry.mate === undefined)) return null;
        return {
          cp: entry.eval,
          mate: entry.mate,
          bestUci: entry.best,
        };
      });
    }

    const color: SideColor = isWhite ? 'w' : 'b';
    let result: GameResult = 'D';
    if (g.winner === 'white') result = isWhite ? 'W' : 'L';
    else if (g.winner === 'black') result = isBlack ? 'W' : 'L';

    const myRating = isWhite ? g.players?.white?.rating ?? 0 : g.players?.black?.rating ?? 0;
    const oppRating = isWhite ? g.players?.black?.rating ?? 0 : g.players?.white?.rating ?? 0;

    games.push({
      id: `lichess_${g.id}`,
      source: 'lichess',
      url: `https://lichess.org/${g.id}`,
      endTime: Math.round((g.lastMoveAt ?? g.createdAt ?? Date.now()) / 1000),
      timeClass: tc,
      color,
      result,
      myRating,
      oppRating,
      eco: g.opening?.eco ?? '?',
      openingName: g.opening?.name ?? 'Óþekkt byrjun',
      moves,
      evals,
    });
  };

  // Stream NDJSON cleanly so progress updates live as Lichess sends games
  if (gamesRes.body) {
    const reader = gamesRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        processLine(buffer.slice(0, idx));
        buffer = buffer.slice(idx + 1);
        if (games.length > 0 && games.length % 25 === 0) {
          onProgress?.(t(`Sæki Lichess skákir (${games.length} skákir sóttar)...`, `Fetching Lichess games (${games.length} loaded)...`));
        }
      }
    }
    if (buffer.trim()) processLine(buffer);
  } else {
    const text = await gamesRes.text();
    for (const line of text.split('\n')) {
      processLine(line);
    }
  }

  games.sort((a, b) => b.endTime - a.endTime);

  const profile: PlayerProfileSummary = {
    username: userJson.username ?? username,
    lichessUsername: userJson.username ?? username,
    sources: ['lichess'],
    rapidRating: userJson.perfs?.rapid?.rating,
    blitzRating: userJson.perfs?.blitz?.rating,
    bulletRating: userJson.perfs?.bullet?.rating,
    classicalRating: userJson.perfs?.classical?.rating,
    dailyRating: userJson.perfs?.correspondence?.rating,
    lastSyncedAt: Date.now(),
    totalGamesCached: games.length,
  };

  return { profile, games };
}

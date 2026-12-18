import type { GameSource, GamesCache, PlayerProfileSummary, Settings, StoredGame } from '../../shared/types';
import { syncChessComGames } from './chesscom';
import { syncLichessGames } from './lichess';
import { getTranslator } from '../i18n';

export async function syncAllGames(
  settings: Settings,
  onProgress?: (status: string) => void,
): Promise<GamesCache> {
  const hasChessCom = Boolean(settings.username.trim());
  const hasLichess = Boolean(settings.lichessUsername.trim());

  if (!hasChessCom && !hasLichess) {
    const t = getTranslator(settings.language);
    throw new Error(t('Sláðu inn Chess.com og/eða Lichess notandanafn', 'Enter a Chess.com or Lichess username'));
  }

  const allGames: StoredGame[] = [];
  const sources: GameSource[] = [];
  let ccProfile: PlayerProfileSummary | null = null;
  let liProfile: PlayerProfileSummary | null = null;

  if (hasChessCom) {
    const cc = await syncChessComGames(settings, onProgress);
    ccProfile = cc.profile;
    allGames.push(...cc.games);
    sources.push('chesscom');
  }

  if (hasLichess) {
    const li = await syncLichessGames(settings, onProgress);
    liProfile = li.profile;
    allGames.push(...li.games);
    sources.push('lichess');
  }

  allGames.sort((a, b) => b.endTime - a.endTime);

  const displayName =
    ccProfile && liProfile
      ? `${ccProfile.username} / ${liProfile.lichessUsername}`
      : ccProfile?.username ?? liProfile?.lichessUsername ?? '';

  const profile: PlayerProfileSummary = {
    username: displayName,
    lichessUsername: liProfile?.lichessUsername,
    sources,
    rapidRating: ccProfile?.rapidRating ?? liProfile?.rapidRating,
    rapidRecord: ccProfile?.rapidRecord,
    blitzRating: ccProfile?.blitzRating ?? liProfile?.blitzRating,
    blitzRecord: ccProfile?.blitzRecord,
    bulletRating: ccProfile?.bulletRating ?? liProfile?.bulletRating,
    dailyRating: ccProfile?.dailyRating ?? liProfile?.dailyRating,
    classicalRating: liProfile?.classicalRating,
    lastSyncedAt: Date.now(),
    totalGamesCached: allGames.length,
  };

  return { profile, games: allGames };
}

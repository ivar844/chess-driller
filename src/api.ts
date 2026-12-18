import { Chess } from 'chess.js';
import type {
  AutoBuildRequest,
  AutoBuildResult,
  CardProgress,
  DashboardData,
  DeviationReport,
  GamesCache,
  PositionAnalysis,
  PositionStats,
  ProgressStore,
  RepertoireEntry,
  RepertoireStore,
  Settings,
  SideColor,
  StoredGame,
  TacticProgress,
  TacticProgressStore,
  TacticsStore,
  UserProfile,
} from '../shared/types';
import {
  createBackupPayload,
  createProfile as createStoredProfile,
  deleteProfile as deleteStoredProfile,
  getActiveProfile,
  getActiveProfileId,
  loadGamesCache,
  loadProfiles,
  loadProgress,
  loadRepertoire,
  loadSettings,
  loadTacticProgress,
  loadTacticsStore,
  restoreBackupPayload,
  saveGamesCache,
  saveProgress,
  saveRepertoire,
  saveSettings,
  saveTacticProgress,
  saveTacticsStore,
  setActiveProfileId,
  updateProfile as updateStoredProfile,
  type BackupPayload,
} from './engine/storage';
import { syncAllGames } from './engine/sync';
import {
  buildDashboardData,
  buildGameTreeIndex,
  getPositionStats,
  toPosKey,
  type GameTreeIndex,
} from './engine/tree';
import { buildDeviationReport } from './engine/deviations';
import {
  analyzePosition,
  autoBuildRepertoire,
  checkExplorerProxy,
  exportRepertoireToPgn,
  importPgnToRepertoire,
  testLichessToken,
} from './engine/analysis';
import { applyCatalogStarterLines, OPENINGS_CATALOG } from './engine/openingsCatalog';
import { progressKey, updateCardProgress, type ReviewGrade } from './engine/sm2';
import { updateTacticProgress } from './engine/tactics';
import { getTranslator } from './i18n';

let gamesCacheMem: GamesCache | null = null;
let gameIndexMem: GameTreeIndex | null = null;

function invalidateMemoryCache(): void {
  gamesCacheMem = null;
  gameIndexMem = null;
}

async function ensureIndex(): Promise<{ cache: GamesCache; index: GameTreeIndex }> {
  if (!gamesCacheMem) {
    gamesCacheMem = await loadGamesCache();
  }
  if (!gameIndexMem) {
    gameIndexMem = buildGameTreeIndex(gamesCacheMem);
  }
  return { cache: gamesCacheMem, index: gameIndexMem };
}

export const api = {
  getProfiles(): {
    profiles: UserProfile[];
    activeProfileId: string;
    activeProfile: UserProfile;
  } {
    const profiles = loadProfiles();
    const activeProfileId = getActiveProfileId();
    const activeProfile = getActiveProfile();
    return { profiles, activeProfileId, activeProfile };
  },

  switchProfile(profileId: string): {
    profiles: UserProfile[];
    activeProfileId: string;
    activeProfile: UserProfile;
  } {
    const activeProfile = setActiveProfileId(profileId);
    invalidateMemoryCache();
    return {
      profiles: loadProfiles(),
      activeProfileId: activeProfile.id,
      activeProfile,
    };
  },

  createProfile(input: {
    name: string;
    icon?: string;
    color?: string;
  }): {
    profile: UserProfile;
    profiles: UserProfile[];
    activeProfileId: string;
  } {
    const res = createStoredProfile(input);
    invalidateMemoryCache();
    return res;
  },

  updateProfile(
    profileId: string,
    patch: Partial<Pick<UserProfile, 'name' | 'icon' | 'color'>>,
  ): {
    profile: UserProfile;
    profiles: UserProfile[];
  } {
    return updateStoredProfile(profileId, patch);
  },

  async deleteProfile(profileId: string): Promise<{
    profiles: UserProfile[];
    activeProfileId: string;
    activeProfile: UserProfile;
  }> {
    const prevActive = getActiveProfileId();
    const res = await deleteStoredProfile(profileId);
    if (prevActive === profileId || res.activeProfileId !== prevActive) {
      invalidateMemoryCache();
    }
    return {
      ...res,
      activeProfile: getActiveProfile(),
    };
  },

  async getSettings(): Promise<Settings> {
    return loadSettings();
  },

  async saveSettings(patch: Partial<Settings>): Promise<Settings> {
    const updated: Settings = { ...loadSettings(), ...patch };
    saveSettings(updated);
    return updated;
  },

  async syncGames(onProgress?: (status: string) => void): Promise<DashboardData> {
    const settings = loadSettings();
    const fresh = await syncAllGames(settings, onProgress);
    gamesCacheMem = fresh;
    await saveGamesCache(fresh);
    gameIndexMem = buildGameTreeIndex(fresh);

    const repertoire = loadRepertoire();
    const progress = loadProgress();
    return buildDashboardData(fresh, gameIndexMem, repertoire, progress, settings.masteryTarget);
  },

  async getDashboard(): Promise<DashboardData> {
    const { cache, index } = await ensureIndex();
    const settings = loadSettings();
    const repertoire = loadRepertoire();
    const progress = loadProgress();
    return buildDashboardData(cache, index, repertoire, progress, settings.masteryTarget);
  },

  async getRecentDeviations(maxGames = 50): Promise<DeviationReport> {
    const { cache } = await ensureIndex();
    const repertoire = loadRepertoire();
    return buildDeviationReport(cache.games, repertoire, maxGames);
  },

  async testLichessToken(token: string): Promise<{ ok: boolean; message: string }> {
    return testLichessToken(token, getTranslator(loadSettings().language));
  },

  async isExplorerProxyAvailable(): Promise<boolean> {
    return checkExplorerProxy();
  },

  async getPositionStats(
    color: SideColor,
    fen: string,
  ): Promise<{ posKey: string; fen: string; stats: PositionStats | null }> {
    const { index } = await ensureIndex();
    const posKey = toPosKey(fen);
    const stats = getPositionStats(index, color, posKey);
    return { posKey, fen, stats };
  },

  async analyzePosition(
    color: SideColor,
    fen: string,
    ply: number,
  ): Promise<PositionAnalysis> {
    const { index } = await ensureIndex();
    const settings = loadSettings();
    return analyzePosition(fen, color, index, settings, ply);
  },

  async getRepertoire(): Promise<RepertoireStore> {
    return loadRepertoire();
  },

  async saveRepertoireEntry(payload: {
    color: SideColor;
    fen: string;
    moveSan: string;
    line: string[];
    note?: string;
    source?: RepertoireEntry['source'];
    evalCp?: number;
    altMoves?: string[];
  }): Promise<{ entry: RepertoireEntry; repertoire: RepertoireStore }> {
    const { index } = await ensureIndex();
    const chess = new Chess(payload.fen);
    const played = chess.move(payload.moveSan);
    if (!played) {
      const t = getTranslator(loadSettings().language);
      throw new Error(t(`Ólöglegur leikur: ${payload.moveSan}`, `Illegal move: ${payload.moveSan}`));
    }

    const posKey = toPosKey(payload.fen);
    const stats = getPositionStats(index, payload.color, posKey);
    const repertoire = loadRepertoire();
    const map = payload.color === 'w' ? repertoire.white : repertoire.black;

    const entry: RepertoireEntry = {
      posKey,
      fen: payload.fen,
      color: payload.color,
      moveSan: played.san,
      moveUci: `${played.from}${played.to}${played.promotion ?? ''}`,
      altMoves: payload.altMoves,
      line: Array.isArray(payload.line) ? payload.line : stats?.sampleLine ?? [],
      openingName: stats?.openingName ?? 'Byrjun',
      note: payload.note ?? '',
      source: payload.source ?? 'manual',
      evalCp: payload.evalCp,
      weight: Math.max(1, stats?.total ?? 1),
      addedAt: Date.now(),
    };

    map[posKey] = entry;
    saveRepertoire(repertoire);
    return { entry, repertoire };
  },

  async deleteRepertoireEntry(
    color: SideColor,
    posKey: string,
  ): Promise<{ ok: boolean; repertoire: RepertoireStore }> {
    const repertoire = loadRepertoire();
    const map = color === 'w' ? repertoire.white : repertoire.black;
    delete map[posKey];
    saveRepertoire(repertoire);
    return { ok: true, repertoire };
  },

  async clearRepertoire(
    color: SideColor | 'all',
  ): Promise<{ ok: boolean; repertoire: RepertoireStore }> {
    const repertoire = loadRepertoire();
    if (color === 'w') repertoire.white = {};
    else if (color === 'b') repertoire.black = {};
    else {
      repertoire.white = {};
      repertoire.black = {};
    }
    saveRepertoire(repertoire);
    return { ok: true, repertoire };
  },

  async autoBuildRepertoire(
    req: AutoBuildRequest,
    onProgress?: (status: string) => void,
  ): Promise<{ result: AutoBuildResult; repertoire: RepertoireStore }> {
    const { index } = await ensureIndex();
    const settings = loadSettings();
    const repertoire = loadRepertoire();
    const result = await autoBuildRepertoire(req, index, repertoire, settings, onProgress);
    saveRepertoire(repertoire);
    return { result, repertoire };
  },

  async addCatalogOpening(
    itemId: string,
    opts?: {
      useLichessCommunity?: boolean;
      minReachPct?: number;
      maxPly?: number;
      overwriteExisting?: boolean;
    },
    onProgress?: (status: string) => void,
  ): Promise<{
    added: number;
    updated: number;
    totalInRepertoire: number;
    usedLichess: boolean;
    repertoire: RepertoireStore;
  }> {
    const settings = loadSettings();
    const t = getTranslator(settings.language);
    const item = OPENINGS_CATALOG.find((o) => o.id === itemId);
    if (!item) {
      throw new Error(t('Byrjun fannst ekki í safni', 'Opening not found in the catalogue'));
    }

    const { index } = await ensureIndex();
    const repertoire = loadRepertoire();

    // Always seed the starter lines first (gives opening root moves + clear Icelandic notes)
    const starter = applyCatalogStarterLines(item, repertoire, opts?.overwriteExisting ?? false);
    let added = starter.added;
    let updated = starter.updated;
    let usedLichess = false;

    const wantLichess = opts?.useLichessCommunity ?? true;
    const hasCommunity = Boolean(settings.lichessToken.trim()) || (await checkExplorerProxy());
    if (wantLichess && hasCommunity) {
      usedLichess = true;
      onProgress?.(t(`Sæki algengustu andsvör fyrir ${item.name} frá Lichess...`, `Fetching common replies for ${item.name} from Lichess...`));
      const res = await autoBuildRepertoire(
        {
          color: item.color,
          style: settings.defaultBuildStyle ?? 'human',
          minGames: 2,
          maxPly: opts?.maxPly ?? 14,
          overwriteExisting: false,
          startLine: item.startLine,
          openingLabel: `${item.eco} ${item.name}`,
          opponentSource: 'lichess',
          minReachPct: opts?.minReachPct ?? 2,
          maxEntries: 60,
        },
        index,
        repertoire,
        settings,
        onProgress,
      );
      added += res.added;
      updated += res.updated;
    }

    saveRepertoire(repertoire);
    const totalInRepertoire = Object.keys(
      item.color === 'w' ? repertoire.white : repertoire.black,
    ).length;

    return { added, updated, totalInRepertoire, usedLichess, repertoire };
  },

  async importPgn(
    color: SideColor,
    pgn: string,
  ): Promise<{ result: { imported: number }; repertoire: RepertoireStore }> {
    const { index } = await ensureIndex();
    const repertoire = loadRepertoire();
    const result = importPgnToRepertoire(pgn, color, repertoire, index);
    saveRepertoire(repertoire);
    return { result, repertoire };
  },

  async exportPgn(color: SideColor): Promise<{ pgn: string }> {
    const repertoire = loadRepertoire();
    return { pgn: exportRepertoireToPgn(color, repertoire) };
  },

  async getProgress(): Promise<ProgressStore> {
    return loadProgress();
  },

  recordReviewSync(
    color: SideColor,
    posKey: string,
    grade: ReviewGrade,
  ): { card: CardProgress; progress: ProgressStore } {
    const settings = loadSettings();
    const progress = loadProgress();
    const key = progressKey(color, posKey);
    progress[key] = updateCardProgress(
      progress[key],
      color,
      posKey,
      grade,
      Date.now(),
      settings.masteryTarget ?? 5,
      settings,
    );
    saveProgress(progress);
    return { card: progress[key], progress };
  },

  async recordReview(
    color: SideColor,
    posKey: string,
    grade: ReviewGrade,
  ): Promise<{ card: CardProgress; progress: ProgressStore }> {
    return this.recordReviewSync(color, posKey, grade);
  },

  async resetProgress(
    color: SideColor | 'all',
  ): Promise<{ ok: boolean; progress: ProgressStore }> {
    const progress = loadProgress();
    if (color === 'w' || color === 'b') {
      for (const key of Object.keys(progress)) {
        if (key.startsWith(`${color}:`)) delete progress[key];
      }
      saveProgress(progress);
    } else {
      saveProgress({});
    }
    return { ok: true, progress: loadProgress() };
  },

  exportBackup(): BackupPayload {
    return createBackupPayload();
  },

  importBackup(payload: BackupPayload): void {
    restoreBackupPayload(payload);
  },

  async getCachedGames(): Promise<StoredGame[]> {
    const { cache } = await ensureIndex();
    return cache.games;
  },

  async getTacticsStore(): Promise<TacticsStore> {
    return loadTacticsStore();
  },

  async saveTacticsStore(store: TacticsStore): Promise<void> {
    await saveTacticsStore(store);
  },

  async clearTacticsStore(): Promise<TacticsStore> {
    const empty: TacticsStore = { puzzles: [], scannedGameIds: [], lastScannedAt: null };
    await saveTacticsStore(empty);
    return empty;
  },

  async deleteTacticPuzzle(puzzleId: string): Promise<TacticsStore> {
    const store = await loadTacticsStore();
    const updated: TacticsStore = {
      ...store,
      puzzles: store.puzzles.filter((p) => p.id !== puzzleId),
    };
    await saveTacticsStore(updated);
    return updated;
  },

  async getTacticProgress(): Promise<TacticProgressStore> {
    return loadTacticProgress();
  },

  recordTacticReviewSync(
    puzzleId: string,
    color: SideColor,
    grade: ReviewGrade,
  ): { card: TacticProgress; progress: TacticProgressStore } {
    const settings = loadSettings();
    const progress = loadTacticProgress();
    const updated = updateTacticProgress(
      progress[puzzleId],
      puzzleId,
      color,
      grade,
      Date.now(),
      settings,
    );
    progress[puzzleId] = updated;
    saveTacticProgress(progress);
    return { card: updated, progress };
  },

  async resetTacticProgress(): Promise<TacticProgressStore> {
    saveTacticProgress({});
    return {};
  },
};

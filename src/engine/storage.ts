import type {
  GamesCache,
  ProgressStore,
  RepertoireStore,
  Settings,
  TacticProgressStore,
  TacticsStore,
} from '../../shared/types';
import { getTranslator } from '../i18n';
import { DEFAULT_REVIEW_TIMING, updatePendingLearningReviews } from './sm2';

export interface CachedCloudEval {
  fetchedAt: number;
  available: boolean;
  depth?: number;
  pvs: Array<{
    moves: string;
    cp?: number;
    mate?: number;
  }>;
}

export interface CachedLichessExplorer {
  fetchedAt: number;
  moves: Array<{
    uci: string;
    san: string;
    white: number;
    draws: number;
    black: number;
  }>;
}

export const DEFAULT_SETTINGS: Settings = {
  username: '',
  lichessUsername: '',
  timeClasses: ['rapid', 'blitz'],
  monthsToFetch: 18,
  lichessToken: '',
  lichessRatings: [1200, 1400, 1600],
  drillStartFromMoveOne: false,
  defaultBuildStyle: 'human',
  masteryTarget: 5,
  sessionSize: 16,
  maxNewPerSession: 8,
  drillSpeed: 'fast',
  learnNewFirst: true,
  revealOnMistake: false,
  ...DEFAULT_REVIEW_TIMING,
  language: 'is',
};

const LS_PREFIX = 'chess_driller_v1_';
const IDB_NAME = 'chess_driller_db';
const IDB_STORE = 'kv';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string, fallback: T): Promise<T> {
  try {
    const db = await openDb();
    return await new Promise<T>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result !== undefined ? (req.result as T) : fallback);
      req.onerror = () => resolve(fallback);
    });
  } catch {
    return fallback;
  }
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // non-fatal if storage quota exceeded
  }
}

function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function lsSet<T>(key: string, value: T): void {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function loadSettings(): Settings {
  const loaded = lsGet<Partial<Settings>>('settings', {});
  return { ...DEFAULT_SETTINGS, ...loaded };
}

export function saveSettings(settings: Settings): void {
  lsSet('settings', settings);
}

export function loadRepertoire(): RepertoireStore {
  return lsGet<RepertoireStore>('repertoire', { white: {}, black: {} });
}

export function saveRepertoire(rep: RepertoireStore): void {
  lsSet('repertoire', rep);
}

export function loadProgress(): ProgressStore {
  const progress = lsGet<ProgressStore>('progress', {});
  if (updatePendingLearningReviews(progress, loadSettings())) saveProgress(progress);
  return progress;
}

export function saveProgress(progress: ProgressStore): void {
  lsSet('progress', progress);
}

export async function loadGamesCache(): Promise<GamesCache> {
  return idbGet<GamesCache>('games_cache', {
    profile: {
      username: loadSettings().username,
      lastSyncedAt: null,
      totalGamesCached: 0,
    },
    games: [],
  });
}

export async function saveGamesCache(cache: GamesCache): Promise<void> {
  await idbSet('games_cache', cache);
}

export async function loadEvalCache(): Promise<Record<string, CachedCloudEval>> {
  return idbGet<Record<string, CachedCloudEval>>('eval_cache', {});
}

export async function saveEvalCache(cache: Record<string, CachedCloudEval>): Promise<void> {
  await idbSet('eval_cache', cache);
}

export async function loadExplorerCache(): Promise<Record<string, CachedLichessExplorer>> {
  return idbGet<Record<string, CachedLichessExplorer>>('explorer_cache', {});
}

export async function saveExplorerCache(cache: Record<string, CachedLichessExplorer>): Promise<void> {
  await idbSet('explorer_cache', cache);
}

export async function loadTacticsStore(): Promise<TacticsStore> {
  return idbGet<TacticsStore>('tactics_store', {
    puzzles: [],
    scannedGameIds: [],
    lastScannedAt: null,
  });
}

export async function saveTacticsStore(store: TacticsStore): Promise<void> {
  await idbSet('tactics_store', store);
}

export function loadTacticProgress(): TacticProgressStore {
  return lsGet<TacticProgressStore>('tactic_progress', {});
}

export function saveTacticProgress(progress: TacticProgressStore): void {
  lsSet('tactic_progress', progress);
}

export interface BackupPayload {
  version: 1;
  exportedAt: number;
  settings: Omit<Settings, 'lichessToken'>;
  repertoire: RepertoireStore;
  progress: ProgressStore;
  tacticProgress?: TacticProgressStore;
}

export function createBackupPayload(): BackupPayload {
  const { lichessToken: _omit, ...safeSettings } = loadSettings();
  return {
    version: 1,
    exportedAt: Date.now(),
    settings: safeSettings,
    repertoire: loadRepertoire(),
    progress: loadProgress(),
    tacticProgress: loadTacticProgress(),
  };
}

export function restoreBackupPayload(payload: BackupPayload): void {
  const current = loadSettings();
  if (!payload || payload.version !== 1) {
    const t = getTranslator(current.language);
    throw new Error(t('Ógild afritsskrá', 'Invalid backup file'));
  }
  if (payload.settings) {
    saveSettings({ ...current, ...payload.settings });
  }
  if (payload.repertoire) {
    saveRepertoire({
      white: payload.repertoire.white ?? {},
      black: payload.repertoire.black ?? {},
    });
  }
  if (payload.progress) {
    saveProgress(payload.progress);
  }
  if (payload.tacticProgress) {
    saveTacticProgress(payload.tacticProgress);
  }
}

import type {
  EvalLeak,
  GamesCache,
  ProgressStore,
  RepertoireStore,
  Settings,
  TacticProgressStore,
  TacticsStore,
  UserProfile,
} from '../../shared/types';
import { getTranslator } from '../i18n';
import { DEFAULT_REVIEW_TIMING, updatePendingLearningReviews } from './sm2';

export const DEFAULT_PROFILE_ID = 'default';
export const PROFILE_ICONS = ['♞', '♙', '♔', '♕', '♖', '♗'] as const;
export const PROFILE_COLORS = [
  '#3ecf8e',
  '#5aa9ff',
  '#f5b942',
  '#c084fc',
  '#f06565',
  '#2dd4bf',
] as const;

const GENERIC_DEFAULT_NAMES = new Set(['Spilari 1', 'Player 1']);
const PROFILES_KEY = 'profiles';
const ACTIVE_PROFILE_KEY = 'active_profile';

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

async function idbDelete(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // non-fatal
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

function lsRemove(key: string): void {
  try {
    localStorage.removeItem(LS_PREFIX + key);
  } catch {
    // ignore
  }
}

function profileLsKey(key: string, profileId = getActiveProfileId()): string {
  return profileId === DEFAULT_PROFILE_ID ? key : `p_${profileId}_${key}`;
}

function profileIdbKey(key: string, profileId = getActiveProfileId()): string {
  return profileId === DEFAULT_PROFILE_ID ? key : `p_${profileId}_${key}`;
}

function saveProfiles(profiles: UserProfile[]): void {
  lsSet(PROFILES_KEY, profiles);
}

export function loadProfiles(): UserProfile[] {
  const stored = lsGet<UserProfile[] | null>(PROFILES_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }

  // Bootstrap the original single user from existing legacy storage without moving any keys
  const legacySettings = lsGet<Partial<Settings>>('settings', {});
  const defaultName =
    legacySettings.username?.trim() ||
    legacySettings.lichessUsername?.trim() ||
    (legacySettings.language === 'en' ? 'Player 1' : 'Spilari 1');

  const initial: UserProfile = {
    id: DEFAULT_PROFILE_ID,
    name: defaultName,
    icon: PROFILE_ICONS[0],
    color: PROFILE_COLORS[0],
    createdAt: Date.now(),
  };
  saveProfiles([initial]);
  lsSet(ACTIVE_PROFILE_KEY, DEFAULT_PROFILE_ID);
  return [initial];
}

export function getActiveProfileId(): string {
  const profiles = loadProfiles();
  const active = lsGet<string | null>(ACTIVE_PROFILE_KEY, null);
  if (active && profiles.some((p) => p.id === active)) {
    return active;
  }
  const fallback = profiles[0].id;
  lsSet(ACTIVE_PROFILE_KEY, fallback);
  return fallback;
}

export function getActiveProfile(): UserProfile {
  const profiles = loadProfiles();
  const activeId = getActiveProfileId();
  return profiles.find((p) => p.id === activeId) ?? profiles[0];
}

export function setActiveProfileId(profileId: string): UserProfile {
  const profiles = loadProfiles();
  const found = profiles.find((p) => p.id === profileId);
  if (!found) {
    const t = getTranslator(loadSettings().language);
    throw new Error(t('Notandi fannst ekki', 'Profile not found'));
  }
  lsSet(ACTIVE_PROFILE_KEY, profileId);
  return found;
}

export function createProfile(input: {
  name: string;
  icon?: string;
  color?: string;
}): { profile: UserProfile; profiles: UserProfile[]; activeProfileId: string } {
  const currentLanguage = loadSettings().language;
  const t = getTranslator(currentLanguage);
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error(t('Sláðu inn nafn fyrir notanda', 'Enter a name for the profile'));
  }

  const profiles = loadProfiles();
  const usedColors = new Set(profiles.map((p) => p.color));
  const usedIcons = new Set(profiles.map((p) => p.icon));
  const nextColor =
    input.color ??
    PROFILE_COLORS.find((c) => !usedColors.has(c)) ??
    PROFILE_COLORS[profiles.length % PROFILE_COLORS.length];
  const nextIcon =
    input.icon ??
    PROFILE_ICONS.find((ic) => !usedIcons.has(ic)) ??
    PROFILE_ICONS[profiles.length % PROFILE_ICONS.length];

  const id = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const profile: UserProfile = {
    id,
    name: trimmedName,
    icon: nextIcon,
    color: nextColor,
    createdAt: Date.now(),
  };

  const nextProfiles = [...profiles, profile];
  saveProfiles(nextProfiles);
  lsSet(ACTIVE_PROFILE_KEY, id);
  // Seed initial settings with the current UI language so switching doesn't unexpectedly flip language
  lsSet(profileLsKey('settings', id), { ...DEFAULT_SETTINGS, language: currentLanguage });

  return { profile, profiles: nextProfiles, activeProfileId: id };
}

export function updateProfile(
  profileId: string,
  patch: Partial<Pick<UserProfile, 'name' | 'icon' | 'color'>>,
): { profile: UserProfile; profiles: UserProfile[] } {
  const t = getTranslator(loadSettings().language);
  const profiles = loadProfiles();
  const idx = profiles.findIndex((p) => p.id === profileId);
  if (idx === -1) {
    throw new Error(t('Notandi fannst ekki', 'Profile not found'));
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : profiles[idx].name;
  if (!nextName) {
    throw new Error(t('Nafn má ekki vera tómt', 'Name cannot be empty'));
  }

  const updated: UserProfile = {
    ...profiles[idx],
    name: nextName,
    icon: patch.icon ?? profiles[idx].icon,
    color: patch.color ?? profiles[idx].color,
  };
  const nextProfiles = profiles.map((p, i) => (i === idx ? updated : p));
  saveProfiles(nextProfiles);
  return { profile: updated, profiles: nextProfiles };
}

export async function deleteProfile(
  profileId: string,
): Promise<{ profiles: UserProfile[]; activeProfileId: string }> {
  const t = getTranslator(loadSettings().language);
  const profiles = loadProfiles();
  if (profiles.length <= 1) {
    throw new Error(t('Ekki hægt að eyða eina notandanum', 'Cannot delete the only profile'));
  }
  if (!profiles.some((p) => p.id === profileId)) {
    throw new Error(t('Notandi fannst ekki', 'Profile not found'));
  }

  lsRemove(profileLsKey('settings', profileId));
  lsRemove(profileLsKey('repertoire', profileId));
  lsRemove(profileLsKey('progress', profileId));
  lsRemove(profileLsKey('tactic_progress', profileId));
  await Promise.all([
    idbDelete(profileIdbKey('games_cache', profileId)),
    idbDelete(profileIdbKey('tactics_store', profileId)),
  ]);

  const remaining = profiles.filter((p) => p.id !== profileId);
  saveProfiles(remaining);

  const currentActive = lsGet<string | null>(ACTIVE_PROFILE_KEY, null);
  const nextActive =
    currentActive && remaining.some((p) => p.id === currentActive)
      ? currentActive
      : remaining[0].id;
  lsSet(ACTIVE_PROFILE_KEY, nextActive);

  return { profiles: remaining, activeProfileId: nextActive };
}

export function loadSettings(): Settings {
  const loaded = lsGet<Partial<Settings>>(profileLsKey('settings'), {});
  return { ...DEFAULT_SETTINGS, ...loaded };
}

export function saveSettings(settings: Settings): void {
  const activeId = getActiveProfileId();
  lsSet(profileLsKey('settings', activeId), settings);

  // If the original default profile still has a generic placeholder name, sync it to the username once set
  const inferredName = settings.username.trim() || settings.lichessUsername.trim();
  if (activeId === DEFAULT_PROFILE_ID && inferredName) {
    const profiles = loadProfiles();
    const def = profiles.find((p) => p.id === DEFAULT_PROFILE_ID);
    if (def && GENERIC_DEFAULT_NAMES.has(def.name)) {
      saveProfiles(
        profiles.map((p) => (p.id === DEFAULT_PROFILE_ID ? { ...p, name: inferredName } : p)),
      );
    }
  }
}

export function loadRepertoire(): RepertoireStore {
  return lsGet<RepertoireStore>(profileLsKey('repertoire'), { white: {}, black: {} });
}

export function saveRepertoire(rep: RepertoireStore): void {
  lsSet(profileLsKey('repertoire'), rep);
}

export function loadProgress(): ProgressStore {
  const progress = lsGet<ProgressStore>(profileLsKey('progress'), {});
  if (updatePendingLearningReviews(progress, loadSettings())) saveProgress(progress);
  return progress;
}

export function saveProgress(progress: ProgressStore): void {
  lsSet(profileLsKey('progress'), progress);
}

export interface SavedEvalLeaks {
  analysedAt: number;
  gamesAnalysed: number;
  candidates?: number;
  unavailable: number;
  leaks: EvalLeak[];
}

export function loadEvalLeaks(): SavedEvalLeaks | null {
  return lsGet<SavedEvalLeaks | null>(profileLsKey('evalLeaks'), null);
}

export function saveEvalLeaks(data: SavedEvalLeaks): void {
  lsSet(profileLsKey('evalLeaks'), data);
}

export async function loadGamesCache(): Promise<GamesCache> {
  return idbGet<GamesCache>(profileIdbKey('games_cache'), {
    profile: {
      username: loadSettings().username,
      lastSyncedAt: null,
      totalGamesCached: 0,
    },
    games: [],
  });
}

export async function saveGamesCache(cache: GamesCache): Promise<void> {
  await idbSet(profileIdbKey('games_cache'), cache);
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
  return idbGet<TacticsStore>(profileIdbKey('tactics_store'), {
    puzzles: [],
    scannedGameIds: [],
    lastScannedAt: null,
  });
}

export async function saveTacticsStore(store: TacticsStore): Promise<void> {
  await idbSet(profileIdbKey('tactics_store'), store);
}

export function loadTacticProgress(): TacticProgressStore {
  return lsGet<TacticProgressStore>(profileLsKey('tactic_progress'), {});
}

export function saveTacticProgress(progress: TacticProgressStore): void {
  lsSet(profileLsKey('tactic_progress'), progress);
}

export interface BackupPayload {
  version: 1;
  exportedAt: number;
  profileName?: string;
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
    profileName: getActiveProfile().name,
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

import type { KidsBotId, KidsBotRecord } from './kidsBots';
import type { KidsBeltId, KidsLessonPackId } from './lessonData';

export interface KidSticker {
  id: string;
  emoji: string;
  nameIs: string;
  nameEn: string;
  starsRequired: number;
}

export const KID_STICKERS: KidSticker[] = [
  { id: 'puppy', emoji: '🐶', nameIs: 'Hvolpur', nameEn: 'Puppy', starsRequired: 0 },
  { id: 'fox', emoji: '🦊', nameIs: 'Refur', nameEn: 'Fox', starsRequired: 15 },
  { id: 'lion', emoji: '🦁', nameIs: 'Ljón', nameEn: 'Lion', starsRequired: 30 },
  { id: 'panda', emoji: '🐼', nameIs: 'Panda', nameEn: 'Panda', starsRequired: 50 },
  { id: 'frog', emoji: '🐸', nameIs: 'Froskur', nameEn: 'Frog', starsRequired: 75 },
  { id: 'owl', emoji: '🦉', nameIs: 'Ugla', nameEn: 'Owl', starsRequired: 100 },
  { id: 'dino', emoji: '🦖', nameIs: 'Risaeðla', nameEn: 'T-Rex', starsRequired: 140 },
  { id: 'unicorn', emoji: '🦄', nameIs: 'Einhyrningur', nameEn: 'Unicorn', starsRequired: 190 },
  { id: 'octopus', emoji: '🐙', nameIs: 'Kolkrabbi', nameEn: 'Octopus', starsRequired: 250 },
  { id: 'dragon', emoji: '🐉', nameIs: 'Dreki', nameEn: 'Dragon', starsRequired: 320 },
  { id: 'rocket', emoji: '🚀', nameIs: 'Geimflaug', nameEn: 'Rocket', starsRequired: 400 },
  { id: 'crown', emoji: '👑', nameIs: 'Skákmeistari', nameEn: 'Chess Master', starsRequired: 500 },
];

export type KidsGameId =
  | 'star-hunt'
  | 'free-food'
  | 'save-piece'
  | 'mate-in-1'
  | 'boss'
  | 'opening-coach'
  | 'bots'
  | 'bots-challenge'
  | 'adventure-boss'
  | `lesson:${KidsLessonPackId}`
  | `exam:${KidsBeltId}`;

export interface KidsProgress {
  stars: number;
  avatarId: string;
  muted: boolean;
  selectedBelt: KidsBeltId;
  completedStarHunt: string[];
  completedFreeFood: string[];
  completedSavePiece: string[];
  completedMateIn1: string[];
  completedLessons: string[];
  adventureDone: string[];
  earnedBelts: KidsBeltId[];
  openingCoachWins: number;
  bossWins: {
    queenRook: number;
    ladder: number;
    queen: number;
    pawnWar: number;
  };
  botWins: Record<KidsBotId, number>;
  botRecords: Record<KidsBotId, KidsBotRecord>;
  bestStreak: number;
}

const KIDS_STORAGE_KEY = 'skak-aevintyri:v1';
export const DEFAULT_KIDS_PROFILE_ID = 'default';

// The first profile keeps the original key so existing progress is not lost.
function progressKey(profileId: string): string {
  return profileId === DEFAULT_KIDS_PROFILE_ID ? KIDS_STORAGE_KEY : `${KIDS_STORAGE_KEY}:${profileId}`;
}

const DEFAULT_BOT_WINS: Record<KidsBotId, number> = {};

const DEFAULT_BOT_RECORDS: Record<KidsBotId, KidsBotRecord> = {};

const DEFAULT_PROGRESS: KidsProgress = {
  stars: 0,
  avatarId: 'puppy',
  muted: false,
  selectedBelt: 1,
  completedStarHunt: [],
  completedFreeFood: [],
  completedSavePiece: [],
  completedMateIn1: [],
  completedLessons: [],
  adventureDone: [],
  earnedBelts: [],
  openingCoachWins: 0,
  bossWins: {
    queenRook: 0,
    ladder: 0,
    queen: 0,
    pawnWar: 0,
  },
  botWins: { ...DEFAULT_BOT_WINS },
  botRecords: { ...DEFAULT_BOT_RECORDS },
  bestStreak: 0,
};

export function loadKidsProgress(profileId: string): KidsProgress {
  try {
    const raw = window.localStorage.getItem(progressKey(profileId));
    if (!raw) {
      return {
        ...DEFAULT_PROGRESS,
        bossWins: { ...DEFAULT_PROGRESS.bossWins },
        botWins: { ...DEFAULT_BOT_WINS },
        botRecords: { ...DEFAULT_BOT_RECORDS },
      };
    }
    const parsed = JSON.parse(raw) as Partial<KidsProgress>;
    const belt = parsed.selectedBelt;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      selectedBelt: belt === 1 || belt === 2 || belt === 3 || belt === 4 ? belt : 1,
      completedStarHunt: Array.isArray(parsed.completedStarHunt) ? parsed.completedStarHunt : [],
      completedFreeFood: Array.isArray(parsed.completedFreeFood) ? parsed.completedFreeFood : [],
      completedSavePiece: Array.isArray(parsed.completedSavePiece) ? parsed.completedSavePiece : [],
      completedMateIn1: Array.isArray(parsed.completedMateIn1) ? parsed.completedMateIn1 : [],
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      adventureDone: Array.isArray(parsed.adventureDone) ? parsed.adventureDone : [],
      earnedBelts: Array.isArray(parsed.earnedBelts) ? parsed.earnedBelts : [],
      openingCoachWins: typeof parsed.openingCoachWins === 'number' ? parsed.openingCoachWins : 0,
      bossWins: {
        ...DEFAULT_PROGRESS.bossWins,
        ...(parsed.bossWins ?? {}),
      },
      botWins: {
        ...DEFAULT_BOT_WINS,
        ...(parsed.botWins ?? {}),
      },
      botRecords: {
        ...DEFAULT_BOT_RECORDS,
        ...(parsed.botRecords ?? {}),
      },
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      bossWins: { ...DEFAULT_PROGRESS.bossWins },
      botWins: { ...DEFAULT_BOT_WINS },
      botRecords: { ...DEFAULT_BOT_RECORDS },
    };
  }
}

export function saveKidsProgress(profileId: string, progress: KidsProgress): void {
  try {
    window.localStorage.setItem(progressKey(profileId), JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export function deleteKidsProgress(profileId: string): void {
  try {
    window.localStorage.removeItem(progressKey(profileId));
  } catch {
    // ignore storage errors
  }
}

export function getUnlockedStickers(stars: number): KidSticker[] {
  return KID_STICKERS.filter((s) => stars >= s.starsRequired);
}

export function getNextSticker(stars: number): KidSticker | null {
  return KID_STICKERS.find((s) => stars < s.starsRequired) ?? null;
}

export function getNewlyUnlockedSticker(oldStars: number, newStars: number): KidSticker | null {
  const unlocked = KID_STICKERS.filter((s) => s.starsRequired > oldStars && s.starsRequired <= newStars);
  return unlocked.length > 0 ? unlocked[unlocked.length - 1] : null;
}

export function getAvatarSticker(avatarId: string): KidSticker {
  return KID_STICKERS.find((s) => s.id === avatarId) ?? KID_STICKERS[0];
}

import type { KidsBotId } from './KidsBotGame';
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
  { id: 'fox', emoji: '🦊', nameIs: 'Refur', nameEn: 'Fox', starsRequired: 5 },
  { id: 'lion', emoji: '🦁', nameIs: 'Ljón', nameEn: 'Lion', starsRequired: 10 },
  { id: 'panda', emoji: '🐼', nameIs: 'Panda', nameEn: 'Panda', starsRequired: 15 },
  { id: 'frog', emoji: '🐸', nameIs: 'Froskur', nameEn: 'Frog', starsRequired: 20 },
  { id: 'owl', emoji: '🦉', nameIs: 'Ugla', nameEn: 'Owl', starsRequired: 25 },
  { id: 'dino', emoji: '🦖', nameIs: 'Risaeðla', nameEn: 'T-Rex', starsRequired: 30 },
  { id: 'unicorn', emoji: '🦄', nameIs: 'Einhyrningur', nameEn: 'Unicorn', starsRequired: 40 },
  { id: 'octopus', emoji: '🐙', nameIs: 'Kolkrabbi', nameEn: 'Octopus', starsRequired: 50 },
  { id: 'dragon', emoji: '🐉', nameIs: 'Dreki', nameEn: 'Dragon', starsRequired: 65 },
  { id: 'rocket', emoji: '🚀', nameIs: 'Geimflaug', nameEn: 'Rocket', starsRequired: 80 },
  { id: 'crown', emoji: '👑', nameIs: 'Skákmeistari', nameEn: 'Chess Master', starsRequired: 100 },
];

export type KidsGameId =
  | 'star-hunt'
  | 'free-food'
  | 'save-piece'
  | 'mate-in-1'
  | 'boss'
  | 'opening-coach'
  | 'bots'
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
  earnedBelts: KidsBeltId[];
  openingCoachWins: number;
  bossWins: {
    queenRook: number;
    ladder: number;
    queen: number;
    pawnWar: number;
  };
  botWins: Record<KidsBotId, number>;
  bestStreak: number;
}

const KIDS_STORAGE_KEY = 'skak-aevintyri:v1';
const KIDS_MODE_KEY = 'chess-driller:kids-mode';

const DEFAULT_BOT_WINS: Record<KidsBotId, number> = {
  palli: 0,
  runa: 0,
  benni: 0,
  halla: 0,
  mani: 0,
};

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
  earnedBelts: [],
  openingCoachWins: 0,
  bossWins: {
    queenRook: 0,
    ladder: 0,
    queen: 0,
    pawnWar: 0,
  },
  botWins: { ...DEFAULT_BOT_WINS },
  bestStreak: 0,
};

export function loadKidsMode(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'kids' || window.location.hash === '#kids') {
      return true;
    }
    return window.localStorage.getItem(KIDS_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveKidsMode(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(KIDS_MODE_KEY, '1');
    } else {
      window.localStorage.removeItem(KIDS_MODE_KEY);
      if (window.location.hash === '#kids') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      const url = new URL(window.location.href);
      if (url.searchParams.get('mode') === 'kids') {
        url.searchParams.delete('mode');
        window.history.replaceState(null, '', url.toString());
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function loadKidsProgress(): KidsProgress {
  try {
    const raw = window.localStorage.getItem(KIDS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROGRESS,
        bossWins: { ...DEFAULT_PROGRESS.bossWins },
        botWins: { ...DEFAULT_BOT_WINS },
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
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      bossWins: { ...DEFAULT_PROGRESS.bossWins },
      botWins: { ...DEFAULT_BOT_WINS },
    };
  }
}

export function saveKidsProgress(progress: KidsProgress): void {
  try {
    window.localStorage.setItem(KIDS_STORAGE_KEY, JSON.stringify(progress));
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

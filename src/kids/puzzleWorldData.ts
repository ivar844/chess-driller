import type { KidsProgress, MateSchoolModeId } from './kidsStorage';
import { KIDS_LESSON_PUZZLES, type KidsLessonPuzzle } from './lessonData';

export type WorldStep =
  | { type: 'puzzle'; id: string }
  | { type: 'mate-school'; mode: MateSchoolModeId };

export type WorldProgress = Pick<KidsProgress, 'completedLessons' | 'mateSchoolWins'>;

export type WorldPlayTarget =
  | { type: 'puzzles'; puzzles: KidsLessonPuzzle[] }
  | { type: 'mate-school'; mode: MateSchoolModeId };

function puzzleSteps(ids: string[]): WorldStep[] {
  return ids.map((id) => ({ type: 'puzzle', id }));
}

export interface PuzzleWorld {
  id: string;
  emoji: string;
  colorClass: string;
  nameIs: string;
  nameEn: string;
  storyIs: string;
  storyEn: string;
  /** Ordered steps on the path: a lesson puzzle or a Mate School game. */
  steps: WorldStep[];
}

export interface Outfit {
  id: string;
  worldId: string;
  emoji: string;
  nameIs: string;
  nameEn: string;
  /** Number of solved steps in the world needed to unlock this outfit */
  stepsRequired: number;
}

export const PUZZLE_WORLDS: PuzzleWorld[] = [
  {
    id: 'pirates',
    emoji: '🏴‍☠️',
    colorClass: 'world-pirates',
    nameIs: 'Sjóræningjaeyjan',
    nameEn: 'Pirate Island',
    storyIs: 'Fjársjóðskortið er týnt! Leystu þrautirnar til að finna fjársjóðinn.',
    storyEn: 'The treasure map is lost! Solve the puzzles to find the treasure.',
    steps: puzzleSteps(['gt-1', 'gt-2', 'gt-3', 'fk-1', 'fk-2', 'ps-1', 'ps-2', 'fk-3', 'm2-1', 'm2-2']),
  },
  {
    id: 'space',
    emoji: '🚀',
    colorClass: 'world-space',
    nameIs: 'Geimurinn',
    nameEn: 'Outer Space',
    storyIs: 'Geimskipið þitt er lent á ókunnri plánetu! Leystu þrautirnar til að komast heim.',
    storyEn: 'Your spaceship has landed on a strange planet! Solve the puzzles to fly home.',
    steps: puzzleSteps(['ks-2', 'ks-3', 'fk-4', 'fk-5', 'ps-3', 'ps-4', 'ps-5', 'm2-3', 'm2-4', 'm2-5']),
  },
  {
    id: 'castle',
    emoji: '🏰',
    colorClass: 'world-castle',
    nameIs: 'Riddarakastalinn',
    nameEn: 'Knight’s Castle',
    storyIs: 'Verðir kastalans eru á vakt! Leystu þrautirnar til að verða riddari kóngsins.',
    storyEn: 'The castle guards are on watch! Solve the puzzles to become the King’s knight.',
    steps: [
      { type: 'puzzle', id: 'gr-1' },
      { type: 'puzzle', id: 'gr-3' },
      { type: 'puzzle', id: 'ks-1' },
      { type: 'mate-school', mode: 'ladder' },
      { type: 'puzzle', id: 'ks-4' },
      { type: 'puzzle', id: 'ks-6' },
      { type: 'mate-school', mode: 'queen' },
      { type: 'puzzle', id: 'fk-6' },
      { type: 'puzzle', id: 'ps-6' },
      { type: 'mate-school', mode: 'rook' },
    ],
  },
];

export const OUTFITS: Outfit[] = [
  { id: 'pirate-flag', worldId: 'pirates', emoji: '🏴‍☠️', nameIs: 'Sjóræningjafáni', nameEn: 'Pirate Flag', stepsRequired: 3 },
  { id: 'pirate-parrot', worldId: 'pirates', emoji: '🦜', nameIs: 'Páfagaukur', nameEn: 'Parrot', stepsRequired: 6 },
  { id: 'pirate-treasure', worldId: 'pirates', emoji: '💎', nameIs: 'Fjársjóðurinn', nameEn: 'The Treasure', stepsRequired: 10 },
  { id: 'space-ufo', worldId: 'space', emoji: '🛸', nameIs: 'Fljúgandi diskur', nameEn: 'Flying Saucer', stepsRequired: 3 },
  { id: 'space-alien', worldId: 'space', emoji: '👽', nameIs: 'Geimvera', nameEn: 'Alien Friend', stepsRequired: 6 },
  { id: 'space-rocket', worldId: 'space', emoji: '🚀', nameIs: 'Eldflaugin', nameEn: 'The Rocket', stepsRequired: 10 },
  { id: 'castle-shield', worldId: 'castle', emoji: '🛡️', nameIs: 'Skjöldur', nameEn: 'Shield', stepsRequired: 3 },
  { id: 'castle-sword', worldId: 'castle', emoji: '🗡️', nameIs: 'Sverð', nameEn: 'Sword', stepsRequired: 6 },
  { id: 'castle-castle', worldId: 'castle', emoji: '🏰', nameIs: 'Kastalinn þinn', nameEn: 'Your Castle', stepsRequired: 10 },
];

export function isStepDone(step: WorldStep, progress: WorldProgress): boolean {
  if (step.type === 'puzzle') return progress.completedLessons.includes(step.id);
  return (progress.mateSchoolWins[step.mode] ?? 0) > 0;
}

export function getWorldSteps(world: PuzzleWorld, progress: WorldProgress): number {
  return world.steps.filter((step) => isStepDone(step, progress)).length;
}

export function getWorldPlayTarget(world: PuzzleWorld, progress: WorldProgress): WorldPlayTarget {
  const firstOpen = world.steps.findIndex((step) => !isStepDone(step, progress));
  const openStep = firstOpen === -1 ? undefined : world.steps[firstOpen];
  if (openStep && openStep.type === 'mate-school') {
    return { type: 'mate-school', mode: openStep.mode };
  }

  // Puzzles up to the next unfinished Mate School step (or all puzzles when none is left)
  const nextMate = world.steps.findIndex((step, i) => i > firstOpen && step.type === 'mate-school' && !isStepDone(step, progress));
  const segment = nextMate === -1 || firstOpen === -1 ? world.steps : world.steps.slice(0, nextMate);
  const puzzles = segment
    .filter((step): step is { type: 'puzzle'; id: string } => step.type === 'puzzle')
    .map((step) => KIDS_LESSON_PUZZLES.find((p) => p.id === step.id))
    .filter((p): p is KidsLessonPuzzle => p !== undefined);
  return { type: 'puzzles', puzzles };
}

export function isOutfitUnlocked(outfit: Outfit, progress: WorldProgress): boolean {
  const world = PUZZLE_WORLDS.find((w) => w.id === outfit.worldId);
  if (!world) return false;
  return getWorldSteps(world, progress) >= outfit.stepsRequired;
}

export function getUnlockedOutfitIds(progress: WorldProgress): string[] {
  return OUTFITS.filter((o) => isOutfitUnlocked(o, progress)).map((o) => o.id);
}

export function getEquippedOutfit(progress: KidsProgress): Outfit | null {
  const outfit = OUTFITS.find((o) => o.id === progress.outfitId);
  if (!outfit || !isOutfitUnlocked(outfit, progress)) return null;
  return outfit;
}

export function getNewlyUnlockedOutfit(oldProgress: WorldProgress, newProgress: WorldProgress): Outfit | null {
  const before = getUnlockedOutfitIds(oldProgress);
  const fresh = OUTFITS.filter((o) => isOutfitUnlocked(o, newProgress) && !before.includes(o.id));
  return fresh.length > 0 ? fresh[fresh.length - 1] : null;
}
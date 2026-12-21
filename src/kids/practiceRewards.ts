import { ADVENTURE_WORLDS } from './adventureData';
import type { KidsProgress } from './kidsStorage';
import { getLessonsForPack, KIDS_LESSON_PUZZLES, type KidsLessonPackId } from './lessonData';
import { PAWN_ENDING_LEVELS } from './pawnEndingLevels';
import { FREE_FOOD_PUZZLES, MATE_IN_1_PUZZLES, SAVE_PIECE_PUZZLES } from './puzzleData';
import { STAR_HUNT_LEVELS } from './starHuntData';

export interface PracticeGroup {
  id: string;
  emoji: string;
  nameIs: string;
  nameEn: string;
  rewardIs: string;
  rewardEn: string;
  bonusStars: number;
}

export const PRACTICE_GROUPS: PracticeGroup[] = [
  { id: 'basics', emoji: '🌱', nameIs: 'Grunnur', nameEn: 'Basics', rewardIs: 'Grunnmeistari', rewardEn: 'Basics Master', bonusStars: 10 },
  { id: 'openings', emoji: '🧭', nameIs: 'Byrjun og leikáætlun', nameEn: 'Openings & plans', rewardIs: 'Leikáætlunarmeistari', rewardEn: 'Game Plan Master', bonusStars: 10 },
  { id: 'tactics', emoji: '🍴', nameIs: 'Taktík', nameEn: 'Tactics', rewardIs: 'Taktíkmeistari', rewardEn: 'Tactics Master', bonusStars: 10 },
  { id: 'mates', emoji: '👑', nameIs: 'Mát', nameEn: 'Checkmates', rewardIs: 'Mátmeistari', rewardEn: 'Checkmate Master', bonusStars: 10 },
  { id: 'pawns', emoji: '♟️', nameIs: 'Peðsendatöfl', nameEn: 'Pawn endings', rewardIs: 'Peðameistari', rewardEn: 'Pawn Master', bonusStars: 10 },
  { id: 'traps', emoji: '🪤', nameIs: 'Byrjanagildrur', nameEn: 'Opening traps', rewardIs: 'Gildrumeistari', rewardEn: 'Trap Master', bonusStars: 10 },
  { id: 'master', emoji: '🧠', nameIs: 'Meistaraþrautir', nameEn: 'Master puzzles', rewardIs: 'Þrautameistari', rewardEn: 'Puzzle Master', bonusStars: 10 },
];

export interface GroupProgress {
  done: number;
  total: number;
}

function countDone(ids: string[], completed: string[]): GroupProgress {
  return { done: ids.filter((id) => completed.includes(id)).length, total: ids.length };
}

function packProgress(packId: KidsLessonPackId, progress: KidsProgress): GroupProgress {
  return countDone(
    getLessonsForPack(packId).map((p) => p.id),
    progress.completedLessons,
  );
}

function sum(parts: GroupProgress[]): GroupProgress {
  return {
    done: parts.reduce((a, p) => a + p.done, 0),
    total: parts.reduce((a, p) => a + p.total, 0),
  };
}

export function getGroupProgress(group: PracticeGroup, progress: KidsProgress): GroupProgress {
  switch (group.id) {
    case 'basics':
      return sum([
        countDone(STAR_HUNT_LEVELS.map((l) => l.id), progress.completedStarHunt),
        countDone(FREE_FOOD_PUZZLES.map((p) => p.id), progress.completedFreeFood),
        countDone(SAVE_PIECE_PUZZLES.map((p) => p.id), progress.completedSavePiece),
        countDone(MATE_IN_1_PUZZLES.map((p) => p.id), progress.completedMateIn1),
      ]);
    case 'openings':
      return sum([
        { done: Math.min(progress.openingCoachWins, 1), total: 1 },
        packProgress('golden-rules', progress),
        packProgress('king-safety', progress),
        packProgress('scholars-mate', progress),
        packProgress('good-trades', progress),
      ]);
    case 'tactics':
      return sum([packProgress('forks', progress), packProgress('pins-skewers', progress), packProgress('mate-in-2', progress)]);
    case 'mates':
      return sum([
        {
          done: (['ladder', 'rook', 'queen'] as const).filter((m) => (progress.mateSchoolWins[m] ?? 0) > 0).length,
          total: 3,
        },
        packProgress('basic-mates', progress),
        packProgress('mate-patterns', progress),
      ]);
    case 'pawns':
      return sum([
        packProgress('pawn-endings', progress),
        countDone(PAWN_ENDING_LEVELS.map((l) => l.id), progress.completedPawnEndings),
      ]);
    case 'traps':
      return packProgress('opening-traps', progress);
    default:
      return packProgress('mixed-master', progress);
  }
}

export function isGroupDone(group: PracticeGroup, progress: KidsProgress): boolean {
  const { done, total } = getGroupProgress(group, progress);
  return total > 0 && done >= total;
}

export function getNewPracticeRewards(progress: KidsProgress): PracticeGroup[] {
  return PRACTICE_GROUPS.filter((g) => !progress.practiceRewards.includes(g.id) && isGroupDone(g, progress));
}

function countKnown(ids: string[], known: string[]): number {
  return ids.filter((id) => known.includes(id)).length;
}

const ADVENTURE_FIGHT_STARS = ADVENTURE_WORLDS.flatMap((w) => w.nodes).flatMap((n) => (n.type === 'fight' ? [{ id: n.id, stars: n.stars }] : []));
const TOTAL_BONUS_STARS = PRACTICE_GROUPS.reduce((a, g) => a + g.bonusStars, 0);

/** Stars that can be earned once from the content (not counting repeats), versus what the child has earned. */
export function getStarProgress(progress: KidsProgress): { earned: number; total: number } {
  const starHuntIds = STAR_HUNT_LEVELS.map((l) => l.id);
  const lessonIds = KIDS_LESSON_PUZZLES.map((p) => p.id);
  const singleStarPuzzleIds = [
    ...FREE_FOOD_PUZZLES.map((p) => p.id),
    ...SAVE_PIECE_PUZZLES.map((p) => p.id),
    ...MATE_IN_1_PUZZLES.map((p) => p.id),
  ];
  const completedSingle = [...progress.completedFreeFood, ...progress.completedSavePiece, ...progress.completedMateIn1];

  const total =
    starHuntIds.length * 2 +
    singleStarPuzzleIds.length +
    lessonIds.length * 2 +
    PAWN_ENDING_LEVELS.length * 2 +
    ADVENTURE_FIGHT_STARS.reduce((a, f) => a + f.stars, 0) +
    3 * 5 +
    3 +
    TOTAL_BONUS_STARS;

  const earnedAdventure = ADVENTURE_FIGHT_STARS.filter((f) => progress.adventureDone.includes(f.id)).reduce((a, f) => a + f.stars, 0);
  const earnedMateSchool = (['ladder', 'rook', 'queen'] as const).filter((m) => (progress.mateSchoolWins[m] ?? 0) > 0).length * 5;
  const earnedBonus = PRACTICE_GROUPS.filter((g) => progress.practiceRewards.includes(g.id)).reduce((a, g) => a + g.bonusStars, 0);

  const earned =
    countKnown(starHuntIds, progress.completedStarHunt) * 2 +
    countKnown(singleStarPuzzleIds, completedSingle) +
    countKnown(lessonIds, progress.completedLessons) * 2 +
    countKnown(PAWN_ENDING_LEVELS.map((l) => l.id), progress.completedPawnEndings) * 2 +
    earnedAdventure +
    earnedMateSchool +
    (progress.openingCoachWins > 0 ? 3 : 0) +
    earnedBonus;

  return { earned, total };
}

import type { CardProgress, SideColor } from '../../shared/types';

export type ReviewGrade = 'perfect' | 'good_alt' | 'hint' | 'wrong';

const DAY_MS = 24 * 60 * 60 * 1000;

export function progressKey(color: SideColor, posKey: string): string {
  return `${color}:${posKey}`;
}

export function updateCardProgress(
  existing: CardProgress | undefined,
  color: SideColor,
  posKey: string,
  grade: ReviewGrade,
  now = Date.now(),
): CardProgress {
  const base: CardProgress = existing ?? {
    posKey,
    color,
    reps: 0,
    lapses: 0,
    ease: 2.5,
    intervalDays: 0,
    dueAt: now,
    lastReviewedAt: now,
    lastCorrect: false,
  };

  let { reps, lapses, ease, intervalDays } = base;

  if (grade === 'wrong') {
    reps = 0;
    lapses += 1;
    ease = Math.max(1.3, ease - 0.2);
    intervalDays = 0;
    return {
      ...base,
      reps,
      lapses,
      ease: Number(ease.toFixed(2)),
      intervalDays,
      dueAt: now + 10 * 60 * 1000,
      lastReviewedAt: now,
      lastCorrect: false,
    };
  }

  if (grade === 'hint') {
    reps = Math.max(0, reps - 1);
    ease = Math.max(1.3, ease - 0.12);
    intervalDays = 0.17;
    return {
      ...base,
      reps,
      lapses,
      ease: Number(ease.toFixed(2)),
      intervalDays,
      dueAt: now + 4 * 60 * 60 * 1000,
      lastReviewedAt: now,
      lastCorrect: false,
    };
  }

  const quality = grade === 'perfect' ? 5 : 3;
  reps += 1;
  if (reps === 1) {
    intervalDays = grade === 'perfect' ? 1 : 0.5;
  } else if (reps === 2) {
    intervalDays = grade === 'perfect' ? 3 : 1.5;
  } else {
    intervalDays = Math.round(intervalDays * ease * 10) / 10;
  }

  ease = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  ease = Math.max(1.3, Math.min(3.0, ease));

  return {
    ...base,
    reps,
    lapses,
    ease: Number(ease.toFixed(2)),
    intervalDays,
    dueAt: now + Math.round(intervalDays * DAY_MS),
    lastReviewedAt: now,
    lastCorrect: true,
  };
}

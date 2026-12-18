import type { CardProgress, ProgressStore, RepertoireEntry, Settings, SideColor } from '../../shared/types';
import { getOpeningFamily } from '../chessUtils';

export type ReviewGrade = 'perfect' | 'good_alt' | 'hint' | 'wrong' | 'preview';

const MINUTE_MS = 60 * 1000;
const DAY_MINUTES = 24 * 60;
const DAY_MS = DAY_MINUTES * MINUTE_MS;

type ReviewTiming = Pick<Settings, 'reviewStartMinutes' | 'reviewMaxMinutes' | 'retryMinutes' | 'previewMinutes'>;

export const DEFAULT_REVIEW_TIMING: ReviewTiming = {
  reviewStartMinutes: 2,
  reviewMaxMinutes: 30,
  retryMinutes: 3,
  previewMinutes: 2,
};

function learningIntervalMinutes(reps: number, ease: number, timing: ReviewTiming): number {
  const minutes = timing.reviewStartMinutes * Math.pow(1.7, reps - 1) * (ease / 2.5);
  return Math.min(timing.reviewMaxMinutes, Math.max(1, Math.round(minutes)));
}

// Recalculate pending learning reviews from their last recall. Already-ready cards stay ready.
export function updatePendingLearningReviews(progress: ProgressStore, settings: Settings, now = Date.now()): boolean {
  let changed = false;
  for (const [key, card] of Object.entries(progress)) {
    if (!card.lastCorrect || card.reps < 1 || card.reps >= settings.masteryTarget || card.dueAt <= now) continue;
    const minutes = learningIntervalMinutes(card.reps, card.ease, settings);
    const dueAt = card.lastReviewedAt + minutes * MINUTE_MS;
    if (dueAt === card.dueAt) continue;
    progress[key] = { ...card, dueAt, intervalDays: minutes / DAY_MINUTES };
    changed = true;
  }
  return changed;
}

export function progressKey(color: SideColor, posKey: string): string {
  return `${color}:${posKey}`;
}

export function isCardMastered(
  p: CardProgress | undefined,
  masteryTarget = 5,
): boolean {
  if (!p) return false;
  return p.reps >= masteryTarget;
}

export function getCardMasteryRatio(
  p: CardProgress | undefined,
  masteryTarget = 5,
): number {
  if (!p || p.reps <= 0) return 0;
  return Math.min(1, p.reps / Math.max(1, masteryTarget));
}

export interface OpeningMasterySummary {
  name: string;
  total: number;
  mastered: number;
  learning: number;
  unseen: number;
  due: number;
  masteryPct: number;
  accuracyPct: number | null;
  totalReviews: number;
  sampleLine: string[];
}

export function computeOpeningMastery(
  entries: RepertoireEntry[],
  progress: ProgressStore,
  color: SideColor,
  masteryTarget = 5,
  now = Date.now(),
): OpeningMasterySummary[] {
  const groups = new Map<
    string,
    {
      entries: RepertoireEntry[];
      mastered: number;
      learning: number;
      unseen: number;
      due: number;
      weightedMasterySum: number;
      weightSum: number;
      totalCorrect: number;
      totalWrong: number;
      shortestLine: string[];
    }
  >();

  for (const entry of entries) {
    const family = getOpeningFamily(entry.openingName, entry.line);
    let g = groups.get(family);
    if (!g) {
      g = {
        entries: [],
        mastered: 0,
        learning: 0,
        unseen: 0,
        due: 0,
        weightedMasterySum: 0,
        weightSum: 0,
        totalCorrect: 0,
        totalWrong: 0,
        shortestLine: [...entry.line, entry.moveSan],
      };
      groups.set(family, g);
    }

    g.entries.push(entry);
    const fullLine = [...entry.line, entry.moveSan];
    if (fullLine.length < g.shortestLine.length && fullLine.length >= 2) {
      g.shortestLine = fullLine;
    }

    const p = progress[progressKey(color, entry.posKey)];
    const ratio = getCardMasteryRatio(p, masteryTarget);
    const w = entry.reachPct && entry.reachPct > 0 ? entry.reachPct : Math.max(1, entry.weight);

    g.weightedMasterySum += ratio * w;
    g.weightSum += w;

    if (!p) {
      g.unseen += 1;
      g.due += 1;
    } else {
      if (isCardMastered(p, masteryTarget)) g.mastered += 1;
      else g.learning += 1;
      if (p.dueAt <= now) g.due += 1;
      g.totalCorrect += p.totalCorrect ?? p.reps;
      g.totalWrong += p.totalWrong ?? p.lapses;
    }
  }

  return Array.from(groups.entries())
    .map(([name, g]) => {
      const masteryPct =
        g.weightSum > 0 ? Math.round((g.weightedMasterySum / g.weightSum) * 100) : 0;
      const totalReviews = g.totalCorrect + g.totalWrong;
      const accuracyPct =
        totalReviews > 0 ? Math.round((g.totalCorrect / totalReviews) * 100) : null;
      return {
        name,
        total: g.entries.length,
        mastered: g.mastered,
        learning: g.learning,
        unseen: g.unseen,
        due: g.due,
        masteryPct,
        accuracyPct,
        totalReviews,
        sampleLine: g.shortestLine,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export function updateCardProgress(
  existing: CardProgress | undefined,
  color: SideColor,
  posKey: string,
  grade: ReviewGrade,
  now = Date.now(),
  masteryTarget = 5,
  timing: ReviewTiming = DEFAULT_REVIEW_TIMING,
): CardProgress {
  if (existing && (grade === 'preview' || (grade === 'perfect' && existing.dueAt > now))) {
    return existing;
  }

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
    totalCorrect: 0,
    totalWrong: 0,
  };

  let { reps, lapses, ease, intervalDays } = base;
  const totalCorrect = base.totalCorrect ?? base.reps;
  const totalWrong = base.totalWrong ?? base.lapses;

  if (grade === 'preview') {
    return { ...base, dueAt: now + timing.previewMinutes * MINUTE_MS };
  }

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
      dueAt: now + timing.retryMinutes * MINUTE_MS,
      lastReviewedAt: now,
      lastCorrect: false,
      totalCorrect,
      totalWrong: totalWrong + 1,
    };
  }

  if (grade === 'hint' || grade === 'good_alt') {
    ease = Math.max(1.3, ease - 0.12);
    intervalDays = 0;
    return {
      ...base,
      reps: 0,
      lapses,
      ease: Number(ease.toFixed(2)),
      intervalDays,
      dueAt: now + timing.retryMinutes * MINUTE_MS,
      lastReviewedAt: now,
      lastCorrect: false,
      totalCorrect,
      totalWrong,
    };
  }

  const target = Math.max(1, masteryTarget);
  reps += 1;
  ease = Math.min(3.0, Number((ease + 0.1).toFixed(2)));

  if (reps < target) {
    intervalDays = learningIntervalMinutes(reps, ease, timing) / DAY_MINUTES;
  } else if (reps === target) {
    intervalDays = 4 * learningIntervalMinutes(reps, ease, timing) / DAY_MINUTES;
  } else {
    intervalDays = Math.min(365, Math.max(intervalDays, 4 / DAY_MINUTES) * ease);
  }

  return {
    ...base,
    reps,
    lapses,
    ease,
    intervalDays,
    dueAt: now + Math.round(intervalDays * DAY_MS),
    lastReviewedAt: now,
    lastCorrect: true,
    totalCorrect: totalCorrect + 1,
    totalWrong,
  };
}

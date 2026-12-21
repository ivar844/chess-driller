import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Flame,
  Lightbulb,
  Play,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DrillFocusRequest,
  DrillSpeed,
  Language,
  ProgressStore,
  RepertoireEntry,
  RepertoireStore,
  Settings,
  SideColor,
} from '../../shared/types';
import { api } from '../api';
import {
  formatLine,
  getLegalDests,
  getOpeningFamily,
  getOpeningVariation,
  playTone,
} from '../chessUtils';
import { computeOpeningMastery, isCardMastered, type ReviewGrade } from '../engine/sm2';
import { DEFAULT_SETTINGS } from '../engine/storage';
import { getTranslator, openingLabel, useLanguage, useText } from '../i18n';
import { Board } from './Board';

type DrillMode = 'due' | 'weighted' | 'weak';

interface DrillViewProps {
  initialColor: SideColor;
  initialOpening?: string;
  initialPrefixLine?: string[] | null;
  initialFocusRequest?: DrillFocusRequest | null;
  repertoire: RepertoireStore;
  progress: ProgressStore;
  settings: Settings | null;
  onSettingsUpdated: (s: Settings) => void;
  onProgressUpdated: (progress: ProgressStore) => void;
  onOpenInExplorer: (color: SideColor, line: string[]) => void;
}

interface FeedbackState {
  kind: 'info' | 'ok' | 'warn' | 'err';
  title: Record<Language, string>;
  detail?: Record<Language, string>;
}

function bilingual(is: string, en: string): Record<Language, string> {
  return { is, en };
}

const SPEED_TIMING: Record<
  DrillSpeed,
  { animMs: number; chainDelayMs: number; newCardDelayMs: number; oppMoveDelayMs: number }
> = {
  instant: { animMs: 0, chainDelayMs: 0, newCardDelayMs: 140, oppMoveDelayMs: 0 },
  quick: { animMs: 50, chainDelayMs: 35, newCardDelayMs: 180, oppMoveDelayMs: 45 },
  fast: { animMs: 85, chainDelayMs: 75, newCardDelayMs: 220, oppMoveDelayMs: 90 },
  normal: { animMs: 155, chainDelayMs: 220, newCardDelayMs: 420, oppMoveDelayMs: 210 },
  relaxed: { animMs: 200, chainDelayMs: 350, newCardDelayMs: 560, oppMoveDelayMs: 360 },
  slow: { animMs: 240, chainDelayMs: 550, newCardDelayMs: 740, oppMoveDelayMs: 550 },
};

const EMPTY_SESSION_STATS = { previewed: 0, reviewed: 0, correct: 0, wrong: 0, assisted: 0, skipped: 0, newlyMastered: 0 };

function MasteryDots({ reps, target }: { reps: number; target: number }) {
  const t = useText();
  const filled = Math.min(reps, target);
  return (
    <span
      className="mastery-dots"
      title={t(`${filled} af ${target} réttum rifjunum án hjálpar`, `${filled} of ${target} correct reviews without help`)}
    >
      {target <= 10 && Array.from({ length: target }).map((_, idx) => (
        <span
          key={idx}
          className={`mastery-dot ${idx < filled ? 'filled' : ''}`}
        />
      ))}
      <span className="muted" style={{ fontSize: '0.76rem', marginLeft: 4 }}>
        {filled}/{target}
      </span>
    </span>
  );
}

function formatOppFrequency(card: RepertoireEntry, t: ReturnType<typeof getTranslator>): string {
  const parts: string[] = [];
  if (card.oppMoveSharePct !== undefined && card.oppMoveSharePct > 0) {
    parts.push(t(`${card.oppMoveSharePct}% í þessari stöðu`, `${card.oppMoveSharePct}% in this position`));
  }
  if (card.reachPct !== undefined && card.reachPct > 0 && card.reachPct < 100) {
    parts.push(t(`~${card.reachPct}% skáka`, `~${card.reachPct}% of games`));
  }
  if (parts.length > 0) return parts.join(' · ');
  if (card.weight > 1) return t(`Komið upp ${card.weight}x`, `Seen ${card.weight} times`);
  return t('Úr æfingatrénu', 'From your repertoire');
}

export function DrillView({
  initialColor,
  initialOpening = 'ALL',
  initialPrefixLine = null,
  initialFocusRequest = null,
  repertoire,
  progress,
  settings,
  onSettingsUpdated,
  onProgressUpdated,
  onOpenInExplorer,
}: DrillViewProps) {
  const language = useLanguage();
  const t = useText();
  const masteryTarget = settings?.masteryTarget ?? 5;
  const sessionSize = settings?.sessionSize ?? DEFAULT_SETTINGS.sessionSize;
  const maxNewPerSession = settings?.maxNewPerSession ?? DEFAULT_SETTINGS.maxNewPerSession;
  const drillSpeed: DrillSpeed = settings?.drillSpeed ?? 'fast';
  const learnNewFirst = settings?.learnNewFirst ?? true;
  const revealOnMistake = settings?.revealOnMistake ?? false;
  const timing = SPEED_TIMING[drillSpeed];

  const [color, setColor] = useState<SideColor>(initialColor);
  const [mode, setMode] = useState<DrillMode>('due');
  const [fromMoveOne, setFromMoveOne] = useState(settings?.drillStartFromMoveOne ?? false);
  const [openingFilter, setOpeningFilter] = useState<string>(initialOpening);
  const [variationFilter, setVariationFilter] = useState<string>('ALL');
  const [prefixLine, setPrefixLine] = useState<string[] | null>(initialPrefixLine);
  const [focusRequest, setFocusRequest] = useState<DrillFocusRequest | null>(initialFocusRequest);
  const [muted, setMuted] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);

  const [currentCard, setCurrentCard] = useState<RepertoireEntry | null>(null);
  const [fen, setFen] = useState<string>(new Chess().fen());
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [shapes, setShapes] = useState<DrawShape[]>([]);
  const [waitingUser, setWaitingUser] = useState(false);
  const [stepIndex, setStepIndex] = useState(0); // used in fromMoveOne mode
  const [isLearnPreview, setIsLearnPreview] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [freePractice, setFreePractice] = useState(false);

  const [feedback, setFeedback] = useState<FeedbackState>({
    kind: 'info',
    title: bilingual('Tilbúið til æfingar', 'Ready to practise'),
    detail: bilingual('Spilaðu vistaða leikinn.', 'Play the move from your repertoire.'),
  });

  const [sessionStats, setSessionStats] = useState(EMPTY_SESSION_STATS);

  const shownKeysRef = useRef(new Set<string>());
  const seenCountRef = useRef<number>(0);
  const retryQueueRef = useRef<Array<{ card: RepertoireEntry; readyAt: number }>>([]);
  const attemptRef = useRef<'perfect' | 'hint' | 'wrong'>('perfect');
  const newSeenCountRef = useRef<number>(0);
  const progressRef = useRef<ProgressStore>(progress);
  progressRef.current = progress;
  const timerRef = useRef<number | null>(null);
  const continuationRef = useRef<{ moves: string[]; idx: number } | null>(null);

  useEffect(() => {
    setColor(initialColor);
  }, [initialColor]);

  useEffect(() => {
    setOpeningFilter(initialOpening || 'ALL');
    setVariationFilter('ALL');
  }, [initialOpening]);

  useEffect(() => {
    setPrefixLine(initialPrefixLine && initialPrefixLine.length > 0 ? initialPrefixLine : null);
  }, [initialPrefixLine]);

  useEffect(() => {
    setFocusRequest(initialFocusRequest ?? null);
  }, [initialFocusRequest]);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const entries = useMemo(() => {
    const map = color === 'w' ? repertoire.white : repertoire.black;
    return Object.values(map);
  }, [color, repertoire]);

  // Mastery breakdown per opening family
  const openingFamilies = useMemo(
    () => computeOpeningMastery(entries, progress, color, masteryTarget),
    [entries, progress, color, masteryTarget],
  );

  const isFocusedDrill = Boolean(focusRequest && focusRequest.posKeys.length > 0);
  const effectiveSessionSize = isFocusedDrill
    ? Math.max(1, focusRequest!.posKeys.length)
    : sessionSize;

  const selectedFamilySummary = useMemo(() => {
    if (openingFilter === 'ALL' || prefixLine || isFocusedDrill) return null;
    return openingFamilies.find((f) => f.name === openingFilter) ?? null;
  }, [openingFamilies, openingFilter, prefixLine, isFocusedDrill]);

  // Sub-variations inside the selected opening family
  const familyVariations = useMemo(() => {
    if (openingFilter === 'ALL') return [];
    const map = new Map<string, number>();
    for (const e of entries) {
      if (getOpeningFamily(e.openingName, e.line) !== openingFilter) continue;
      const variation = getOpeningVariation(e.openingName);
      map.set(variation, (map.get(variation) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [entries, openingFilter]);

  const filteredEntries = useMemo(() => {
    let list = entries;
    if (focusRequest && focusRequest.posKeys.length > 0) {
      const posSet = new Set(focusRequest.posKeys);
      const order = new Map(focusRequest.posKeys.map((k, idx) => [k, idx]));
      return list
        .filter((e) => posSet.has(e.posKey))
        .sort((a, b) => (order.get(a.posKey) ?? 0) - (order.get(b.posKey) ?? 0));
    }
    if (prefixLine && prefixLine.length > 0) {
      list = list.filter((e) => {
        const full = [...e.line, e.moveSan];
        return prefixLine.every((m, idx) => full[idx] === m);
      });
    } else if (openingFilter !== 'ALL') {
      list = list.filter((e) => getOpeningFamily(e.openingName, e.line) === openingFilter);
      if (variationFilter !== 'ALL') {
        list = list.filter((e) => getOpeningVariation(e.openingName) === variationFilter);
      }
    }
    return list;
  }, [entries, focusRequest, openingFilter, variationFilter, prefixLine]);

  const dueCount = useMemo(() => {
    let count = 0;
    for (const entry of filteredEntries) {
      const card = progress[`${color}:${entry.posKey}`];
      if (!isCardMastered(card, masteryTarget)) count += 1;
    }
    return count;
  }, [filteredEntries, progress, color, masteryTarget]);

  const buildPriorityQueue = useCallback(
    (progSnapshot: ProgressStore, practice: boolean): RepertoireEntry[] => {
      const canAddNew = newSeenCountRef.current < maxNewPerSession;
      const eligible = filteredEntries.filter((entry) => {
        if (shownKeysRef.current.has(entry.posKey)) return false;
        if (practice || isFocusedDrill) return true;
        const p = progSnapshot[`${color}:${entry.posKey}`];
        if (!p) return canAddNew;
        if (mode === 'due') return !isCardMastered(p, masteryTarget);
        return true;
      });
      if (isFocusedDrill) {
        return eligible;
      }

      const nowTs = Date.now();
      const scored = eligible.map((entry) => {
        const p = progSnapshot[`${color}:${entry.posKey}`];
        const importance = entry.reachPct ? entry.reachPct * 4 : entry.weight * 2;

        let priority = importance;
        if (mode === 'due') {
          if (p) {
            const missedBoost = !p.lastCorrect ? 450 : 0;
            const ageMin = Math.min(600, Math.max(0, (nowTs - p.lastReviewedAt) / 60000));
            priority += 1100 + missedBoost + p.lapses * 180 - p.reps * 90 + ageMin;
          } else {
            priority += 950 + importance;
          }
          // Slightly prefer shallower lines first so openings build cleanly from the root
          priority -= entry.line.length * 12;
        } else if (mode === 'weak') {
          priority = (p ? p.lapses * 400 + (3 - p.ease) * 200 : 50) + importance;
        } else {
          priority = importance * 5 + Math.random() * 15;
        }

        return { entry, priority };
      });

      scored.sort((a, b) => b.priority - a.priority);
      return scored.map((s) => s.entry);
    },
    [filteredEntries, color, mode, maxNewPerSession, isFocusedDrill, masteryTarget],
  );

  // Setup a card on the board (either fresh or directly chained from previous board state!)
  const loadCard = useCallback(
    (card: RepertoireEntry, practice: boolean, chainedFromChess?: Chess, forceTestFromMemory = false) => {
      clearTimer();
      continuationRef.current = null;
      setCurrentCard(card);
      attemptRef.current = 'perfect';
      shownKeysRef.current.add(card.posKey);
      seenCountRef.current += 1;

      const cardProg = progressRef.current[`${color}:${card.posKey}`];
      if (!practice && !cardProg && !forceTestFromMemory) newSeenCountRef.current += 1;
      const shouldLearnPreview =
        !forceTestFromMemory &&
        !practice &&
        !isFocusedDrill &&
        learnNewFirst &&
        !fromMoveOne &&
        !cardProg;

      setIsLearnPreview(shouldLearnPreview);

      const previewShapes: DrawShape[] = shouldLearnPreview
        ? [
            {
              orig: card.moveUci.slice(0, 2) as Key,
              dest: card.moveUci.slice(2, 4) as Key,
              brush: 'blue',
            },
          ]
        : [];

      const oppMove = card.line.length > 0 ? card.line[card.line.length - 1] : null;
      const oppShare = card.oppMoveSharePct ? ` (${card.oppMoveSharePct}%)` : '';
      const oppMoveText = oppMove
        ? bilingual(`Andstæðingur lék ${oppMove}${oppShare}`, `Opponent played ${oppMove}${oppShare}`)
        : bilingual('Þinn upphafsleikur', 'Your first move');
      const playedInGame = focusRequest?.playedMoveByPosKey?.[card.posKey];
      const playedLossCp = focusRequest?.playedLossCpByPosKey?.[card.posKey];
      const lossText = playedLossCp !== undefined ? ` (−${(playedLossCp / 100).toFixed(2)})` : '';
      const basePositionInfo = bilingual(
        `${openingLabel(card.openingName, 'is')} · ${formatOppFrequency(card, getTranslator('is'))}`,
        `${openingLabel(card.openingName, 'en')} · ${formatOppFrequency(card, getTranslator('en'))}`,
      );
      const positionInfo = playedInGame
        ? bilingual(
            `Í nýlegri skák lékst þú ${playedInGame}${lossText} · ${basePositionInfo.is}`,
            `In a recent game you played ${playedInGame}${lossText} · ${basePositionInfo.en}`,
          )
        : basePositionInfo;

      const setCardFeedback = () => {
        if (shouldLearnPreview) {
          setFeedback({
            kind: 'info',
            title: bilingual(`Ný staða: leiktu ${card.moveSan}`, `New position: play ${card.moveSan}`),
            detail: bilingual(
              `${card.note ? `${card.note} — ` : ''}Kemur aftur án örvar eftir 2 stöður.`,
              `${card.note ? `${card.note} — ` : ''}Follow the arrow — this position returns without the arrow in 2 positions.`,
            ),
          });
        } else {
          setFeedback({
            kind: 'info',
            title: bilingual(`${oppMoveText.is} — hvert er svarið þitt?`, `${oppMoveText.en} — what’s your reply?`),
            detail: positionInfo,
          });
        }
      };

      // FAST PATH: Chaining directly down the same line — zero rebuild, near-zero lag!
      if (chainedFromChess && oppMove) {
        const applyOppReply = () => {
          try {
            const played = chainedFromChess.move(oppMove);
            setFen(chainedFromChess.fen());
            if (played) {
              setLastMove([played.from as Key, played.to as Key]);
              playTone('move', muted);
            }
          } catch {
            setFen(card.fen);
            setLastMove(undefined);
          }
          setShapes(previewShapes);
          setWaitingUser(true);
          setCardFeedback();
        };

        if (timing.chainDelayMs === 0) {
          applyOppReply();
        } else {
          setWaitingUser(false);
          timerRef.current = window.setTimeout(applyOppReply, timing.chainDelayMs);
        }
        return;
      }

      if (fromMoveOne && card.line.length > 0) {
        const start = new Chess();
        setFen(start.fen());
        setLastMove(undefined);
        setShapes([]);
        setStepIndex(0);

        if (color === 'b') {
          const playFirst = () => {
            try {
              const mv = start.move(card.line[0]);
              setFen(start.fen());
              if (mv) {
                setLastMove([mv.from as Key, mv.to as Key]);
                playTone('move', muted);
              }
            } catch {
              setFen(card.fen);
              setLastMove(undefined);
            }
            setStepIndex(1);
            setWaitingUser(true);
          };
          if (timing.oppMoveDelayMs === 0) {
            playFirst();
          } else {
            setWaitingUser(false);
            timerRef.current = window.setTimeout(playFirst, timing.oppMoveDelayMs);
          }
        } else {
          setWaitingUser(true);
        }

        setFeedback({
          kind: 'info',
          title: bilingual('Spilaðu línuna frá byrjun', 'Play the line from the start'),
          detail: positionInfo,
        });
        return;
      }

      // Standard fresh card load
      const chess = new Chess();
      if (card.line.length === 0 || timing.oppMoveDelayMs === 0) {
        let replayedOk = true;
        for (const san of card.line) {
          try {
            chess.move(san);
          } catch {
            replayedOk = false;
            break;
          }
        }
        const history = replayedOk ? chess.history({ verbose: true }) : [];
        const last = history[history.length - 1];
        setFen(replayedOk ? chess.fen() : card.fen);
        setLastMove(last ? [last.from as Key, last.to as Key] : undefined);
        setShapes(previewShapes);
        setWaitingUser(true);
      } else {
        let replayedOk = true;
        for (let i = 0; i < card.line.length - 1; i++) {
          try {
            chess.move(card.line[i]);
          } catch {
            replayedOk = false;
            break;
          }
        }
        if (!replayedOk) {
          setFen(card.fen);
          setLastMove(undefined);
          setShapes(previewShapes);
          setWaitingUser(true);
        } else {
          const beforeLast = chess.history({ verbose: true }).slice(-1)[0];
          setFen(chess.fen());
          setLastMove(beforeLast ? [beforeLast.from as Key, beforeLast.to as Key] : undefined);
          setShapes([]);
          setWaitingUser(false);

          const oppSan = card.line[card.line.length - 1];
          timerRef.current = window.setTimeout(() => {
            try {
              const played = chess.move(oppSan);
              setFen(chess.fen());
              if (played) {
                setLastMove([played.from as Key, played.to as Key]);
                playTone('move', muted);
              }
            } catch {
              setFen(card.fen);
              setLastMove(undefined);
            }
            setShapes(previewShapes);
            setWaitingUser(true);
          }, timing.oppMoveDelayMs);
        }
      }

      setCardFeedback();
    },
    [fromMoveOne, color, muted, learnNewFirst, isFocusedDrill, focusRequest, timing.chainDelayMs, timing.oppMoveDelayMs],
  );

  const pickNextCard = useCallback(
    (practice: boolean) => {
      const readyRetryIdx = retryQueueRef.current.findIndex(
        (item) => item.readyAt <= seenCountRef.current,
      );
      if (readyRetryIdx >= 0) {
        const [retryItem] = retryQueueRef.current.splice(readyRetryIdx, 1);
        loadCard(retryItem.card, practice, undefined, true);
        return;
      }

      const [next] = shownKeysRef.current.size < effectiveSessionSize
        ? buildPriorityQueue(progressRef.current, practice)
        : [];
      if (next) {
        loadCard(next, practice);
        return;
      }

      if (retryQueueRef.current.length > 0) {
        const retryItem = retryQueueRef.current.shift()!;
        loadCard(retryItem.card, practice, undefined, true);
        return;
      }

      setSessionComplete(true);
      setCurrentCard(null);
      setWaitingUser(false);
    },
    [buildPriorityQueue, loadCard, effectiveSessionSize],
  );

  const startFreshSession = useCallback(
    (enableFreePractice = false) => {
      clearTimer();
      shownKeysRef.current.clear();
      seenCountRef.current = 0;
      retryQueueRef.current = [];
      newSeenCountRef.current = 0;
      setFreePractice(enableFreePractice);
      setSessionComplete(false);
      setSessionStats(EMPTY_SESSION_STATS);

      pickNextCard(enableFreePractice);
    },
    [pickNextCard],
  );

  // Reset session when filter/mode/color changes
  useEffect(() => {
    startFreshSession(false);
    return clearTimer;
  }, [color, mode, filteredEntries, fromMoveOne, focusRequest]);

  // Find a follow-up card in the repertoire if the user just played card.moveSan
  const findFollowUpCard = useCallback(
    (card: RepertoireEntry): RepertoireEntry | null => {
      const prefix = [...card.line, card.moveSan];
      const pool = buildPriorityQueue(progressRef.current, freePractice).filter(
        (candidate) =>
          candidate.line.length === prefix.length + 1 &&
          prefix.every((m, idx) => candidate.line[idx] === m),
      );
      if (pool.length === 0) return null;
      const totalWeight = pool.reduce(
        (sum, c) => sum + Math.max(1, c.oppMoveSharePct ?? c.weight),
        0,
      );
      let r = Math.random() * totalWeight;
      for (const c of pool) {
        r -= Math.max(1, c.oppMoveSharePct ?? c.weight);
        if (r <= 0) return c;
      }
      return pool[0];
    },
    [buildPriorityQueue, freePractice],
  );

  const handleSpeedChange = async (nextSpeed: DrillSpeed) => {
    const updated = await api.saveSettings({ drillSpeed: nextSpeed });
    onSettingsUpdated(updated);
  };

  const handleLearnModeToggle = async (checked: boolean) => {
    const updated = await api.saveSettings({ learnNewFirst: checked });
    onSettingsUpdated(updated);
  };

  const handleRevealOnMistakeToggle = async (checked: boolean) => {
    const updated = await api.saveSettings({ revealOnMistake: checked });
    onSettingsUpdated(updated);
  };

  const recordReview = (card: RepertoireEntry, grade: ReviewGrade) => {
    const result = api.recordReviewSync(color, card.posKey, grade);
    progressRef.current = result.progress;
    onProgressUpdated(result.progress);
    return result.card;
  };

  const showMistake = (card: RepertoireEntry, played: string, from: Key, to: Key, expected: string) => {
    const isTargetMove = !fromMoveOne || stepIndex >= card.line.length;
    const isAlternative = isTargetMove && card.altMoves?.includes(played);
    playTone(isAlternative ? 'move' : 'wrong', muted);
    if (attemptRef.current !== 'wrong' && !isLearnPreview) {
      attemptRef.current = 'wrong';
      setSessionStats((s) => ({ ...s, wrong: s.wrong + 1 }));
      if (!freePractice) recordReview(card, 'wrong');
    }

    if (revealOnMistake || isLearnPreview) {
      const move = new Chess(fen).move(expected);
      setShapes([{ orig: move.from as Key, dest: move.to as Key, brush: 'green' }]);
    } else {
      setShapes([{ orig: from, dest: to, brush: isAlternative ? 'yellow' : 'red' }]);
    }
    setFeedback({
      kind: isAlternative ? 'warn' : 'err',
      title: isAlternative
        ? bilingual(`${played} er líka góður leikur, en ekki sá sem er vistaður.`, `${played} is also good, but it isn’t your saved move.`)
        : bilingual(`Ekki alveg (${played})`, `Not quite (${played})`),
      detail: revealOnMistake || isLearnPreview
        ? bilingual(`Rétti leikurinn er ${expected}. Spilaðu hann á borðinu.`, `The correct move is ${expected}. Play it on the board.`)
        : bilingual('Reyndu aftur, eða smelltu á „Vísbending“ / „Sýna svar“.', 'Try again, or choose “Hint” or “Show answer”.'),
    });
  };

  const finishContinuation = () => {
    continuationRef.current = null;
    setWaitingUser(false);
    const willFinishFocused = isFocusedDrill && shownKeysRef.current.size >= effectiveSessionSize;
    const nextDelay = willFinishFocused ? Math.max(timing.newCardDelayMs, 650) : timing.newCardDelayMs;
    timerRef.current = window.setTimeout(() => pickNextCard(freePractice), nextDelay);
  };

  const playContinuationReply = (chess: Chess) => {
    const reply = () => {
      const cont = continuationRef.current;
      if (!cont) return;
      try {
        const mv = chess.move(cont.moves[cont.idx]);
        setFen(chess.fen());
        if (mv) {
          setLastMove([mv.from as Key, mv.to as Key]);
          playTone('move', muted);
        }
      } catch {
        finishContinuation();
        return;
      }
      cont.idx += 1;
      setShapes([]);
      setWaitingUser(true);
      setFeedback({
        kind: 'info',
        title: bilingual('Haltu áfram — hvert er næsti leikur?', 'Keep going — what is the next move?'),
        detail: bilingual(
          'Þú ert í bestu línu Stockfish. Finndu næsta leik.',
          'You are in the engine’s best line. Find the next move.',
        ),
      });
    };

    setWaitingUser(false);
    if (timing.chainDelayMs === 0) {
      reply();
    } else {
      timerRef.current = window.setTimeout(reply, Math.max(timing.chainDelayMs, 350));
    }
  };

  const handleContinuationMove = (chess: Chess, played: { san: string }, from: Key, to: Key) => {
    const cont = continuationRef.current;
    if (!cont) return;
    const expected = cont.moves[cont.idx];

    if (played.san !== expected) {
      playTone('wrong', muted);
      setShapes([{ orig: from, dest: to, brush: 'red' }]);
      setFeedback({
        kind: 'err',
        title: bilingual(`Ekki alveg (${played.san})`, `Not quite (${played.san})`),
        detail: bilingual(
          'Reyndu aftur, eða smelltu á „Vísbending“ / „Sýna svar“.',
          'Try again, or choose “Hint” or “Show answer”.',
        ),
      });
      return;
    }

    playTone('correct', muted);
    setFen(chess.fen());
    setLastMove([from, to]);
    setShapes([{ orig: from, dest: to, brush: 'green' }]);
    cont.idx += 1;

    if (cont.idx >= cont.moves.length) {
      setFeedback({
        kind: 'ok',
        title: bilingual(`Rétt! ${played.san} — línunni lokið`, `Correct! ${played.san} — line complete`),
      });
      finishContinuation();
      return;
    }

    setFeedback({ kind: 'ok', title: bilingual(`Rétt! ${played.san}`, `Correct! ${played.san}`) });
    playContinuationReply(chess);
  };

  const handleUserMove = (from: Key, to: Key) => {
    if (!currentCard || !waitingUser) return;

    const chess = new Chess(fen);
    let played;
    try {
      played = chess.move({ from, to, promotion: 'q' });
    } catch {
      return;
    }
    if (!played) return;

    if (continuationRef.current) {
      handleContinuationMove(chess, played, from, to);
      return;
    }

    // Handle intermediate moves in "fromMoveOne" mode
    if (fromMoveOne && stepIndex < currentCard.line.length) {
      const expectedSan = currentCard.line[stepIndex];
      if (played.san !== expectedSan) {
        showMistake(currentCard, played.san, from, to, expectedSan);
        return;
      }

      playTone('move', muted);
      setShapes([]);
      setFen(chess.fen());
      setLastMove([from, to]);
      const nextStep = stepIndex + 1;
      setStepIndex(nextStep);

      if (nextStep < currentCard.line.length) {
        const playOpp = () => {
          try {
            const oppMv = chess.move(currentCard.line[nextStep]);
            setFen(chess.fen());
            if (oppMv) {
              setLastMove([oppMv.from as Key, oppMv.to as Key]);
              playTone('move', muted);
            }
          } catch {
            setFen(currentCard.fen);
            setLastMove(undefined);
          }
          setStepIndex(nextStep + 1);
          setWaitingUser(true);
        };
        if (timing.chainDelayMs === 0) {
          playOpp();
        } else {
          setWaitingUser(false);
          timerRef.current = window.setTimeout(playOpp, timing.chainDelayMs);
        }
      }
      return;
    }

    // Target position check!
    if (played.san === currentCard.moveSan) {
      playTone('correct', muted);
      setFen(chess.fen());
      setLastMove([from, to]);
      setShapes([{ orig: from, dest: to, brush: 'green' }]);
      setWaitingUser(false);

      const prevProg = progressRef.current[`${color}:${currentCard.posKey}`];
      const attempt = attemptRef.current;
      const recalled = !isLearnPreview && attempt === 'perfect';
      let updated = prevProg;
      if (!freePractice && (isLearnPreview || recalled)) {
        updated = recordReview(currentCard, isLearnPreview ? 'preview' : 'perfect');
      }
      const justMastered = !isCardMastered(prevProg, masteryTarget) && isCardMastered(updated, masteryTarget);

      setSessionStats((s) => ({
        ...s,
        previewed: s.previewed + Number(isLearnPreview),
        reviewed: s.reviewed + Number(!isLearnPreview),
        correct: s.correct + Number(recalled),
        assisted: s.assisted + Number(!isLearnPreview && attempt === 'hint'),
        newlyMastered: s.newlyMastered + Number(justMastered),
      }));

      if (!freePractice && !isFocusedDrill) {
        const alreadyQueued = retryQueueRef.current.some((item) => item.card.posKey === currentCard.posKey);
        if (!alreadyQueued) {
          if (isLearnPreview) {
            retryQueueRef.current.push({ card: currentCard, readyAt: seenCountRef.current + 2 });
          } else if (!recalled) {
            retryQueueRef.current.push({ card: currentCard, readyAt: seenCountRef.current + 3 });
          }
        }
      }

      let title = bilingual(`Rétt! ${played.san}`, `Correct! ${played.san}`);
      let detail: Record<Language, string> | undefined;
      if (justMastered) {
        title = bilingual(`Kunnað (${masteryTarget}/${masteryTarget})!`, `Mastered (${masteryTarget}/${masteryTarget})!`);
      } else if (isLearnPreview) {
        title = bilingual(`${played.san} — næst prófarðu án örvar`, `${played.san} — next time, try it without the arrow`);
        if (!freePractice && !isFocusedDrill) {
          detail = bilingual('Kemur aftur eftir 2 stöður.', 'Returns in 2 positions.');
        }
      } else if (!recalled) {
        title = bilingual(`${played.san} — nú hefurðu æft rétta leikinn`, `${played.san} — you’ve practised the right move`);
        if (!freePractice && !isFocusedDrill) {
          detail = bilingual('Kemur aftur eftir nokkrar stöður.', 'Returns in a few positions.');
        }
      } else if (!freePractice && updated) {
        detail = bilingual(
          `Kunnátta: ${Math.min(updated.reps, masteryTarget)}/${masteryTarget}`,
          `Mastery: ${Math.min(updated.reps, masteryTarget)}/${masteryTarget}`,
        );
      }
      setFeedback({
        kind: 'ok',
        title,
        detail,
      });

      const continuation = isFocusedDrill
        ? focusRequest?.continuationByPosKey?.[currentCard.posKey]
        : undefined;
      if (continuation && continuation.length >= 3 && continuation[0] === currentCard.moveSan) {
        continuationRef.current = { moves: continuation, idx: 1 };
        playContinuationReply(chess);
        return;
      }

      const followUp = !fromMoveOne && !isFocusedDrill && shownKeysRef.current.size < effectiveSessionSize ? findFollowUpCard(currentCard) : null;
      if (followUp) {
        loadCard(followUp, freePractice, chess);
      } else {
        const willFinishFocused = isFocusedDrill && shownKeysRef.current.size >= effectiveSessionSize;
        const nextDelay = willFinishFocused ? Math.max(timing.newCardDelayMs, 650) : timing.newCardDelayMs;
        timerRef.current = window.setTimeout(() => pickNextCard(freePractice), nextDelay);
      }
      return;
    }

    showMistake(currentCard, played.san, from, to, currentCard.moveSan);
  };

  const showAssistance = (reveal: boolean) => {
    if (!currentCard || !waitingUser || isLearnPreview) return;
    const cont = continuationRef.current;
    if (!cont && attemptRef.current === 'perfect') {
      attemptRef.current = 'hint';
      if (!freePractice) recordReview(currentCard, 'hint');
    }

    let expected = currentCard.moveSan;
    if (cont) {
      expected = cont.moves[cont.idx];
    } else if (fromMoveOne && stepIndex < currentCard.line.length) {
      expected = currentCard.line[stepIndex];
    }
    const move = new Chess(fen).move(expected);
    const orig = move.from as Key;
    setShapes(reveal ? [{ orig, dest: move.to as Key, brush: 'green' }] : [{ orig, brush: 'yellow' }]);
    setFeedback({
      kind: 'warn',
      title: reveal ? bilingual(`Svar: ${expected}`, `Answer: ${expected}`) : bilingual(`Vísbending: hreyfðu manninn á ${orig}`, `Hint: move the piece on ${orig}`),
      detail: reveal ? bilingual('Spilaðu leikinn á borðinu til að festa hann í minni.', 'Play the move on the board to reinforce it.') : undefined,
    });
  };

  const chessForBoard = useMemo(() => new Chess(fen), [fen]);
  const dests = useMemo(
    () => (waitingUser ? getLegalDests(chessForBoard) : new Map()),
    [chessForBoard, waitingUser],
  );
  const turnColor = chessForBoard.turn() === 'w' ? 'white' : 'black';
  const orientation = color === 'w' ? 'white' : 'black';
  const cardProg = currentCard ? progress[`${color}:${currentCard.posKey}`] : undefined;
  const whiteCount = Object.keys(repertoire.white).length;
  const blackCount = Object.keys(repertoire.black).length;
  const positionsSeen = sessionStats.previewed + sessionStats.reviewed + sessionStats.skipped;
  const sessionPct = Math.min(100, Math.round((positionsSeen / Math.max(1, effectiveSessionSize)) * 100));
  const speedLabels: Record<DrillSpeed, string> = {
    instant: t('Strax', 'Instant'),
    quick: t('Mjög hratt', 'Very fast'),
    fast: t('Hratt', 'Fast'),
    normal: t('Venjulegt', 'Normal'),
    relaxed: t('Rólegt', 'Relaxed'),
    slow: t('Hægt', 'Slow'),
  };

  const mobileFilterLabel = isFocusedDrill && focusRequest
    ? focusRequest.label[language]
    : prefixLine && prefixLine.length > 0
      ? formatLine(prefixLine)
      : openingFilter === 'ALL'
        ? t('Allar byrjanir', 'All openings')
        : openingLabel(openingFilter, language);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Top controls */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="mobile-filter-bar">
          <div className="mobile-filter-summary">
            <span>{color === 'w' ? '♔' : '♚'}</span>
            <span className="mobile-filter-summary-text">{mobileFilterLabel}</span>
            {mode === 'due' && dueCount > 0 && (
              <span className="tag tag-green">{dueCount}</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setMuted((m) => !m)}
              title={t('Hljóð', 'Sound')}
              aria-label={t('Hljóð', 'Sound')}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mobileControlsOpen ? 'btn-blue' : ''}`}
              onClick={() => setMobileControlsOpen((v) => !v)}
              aria-expanded={mobileControlsOpen}
            >
              <SlidersHorizontal size={14} />
              {t('Sía', 'Filter')}
              {mobileControlsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>

        <div className={`mobile-collapsible-body ${mobileControlsOpen ? 'open' : ''}`}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="pill-group">
              <button
                className={`pill ${color === 'w' ? 'active' : ''}`}
                onClick={() => {
                  setColor('w');
                  setOpeningFilter('ALL');
                  setVariationFilter('ALL');
                  setPrefixLine(null);
                  setFocusRequest(null);
                }}
              >
                ♔ {t('Hvítt', 'White')} · {whiteCount} {whiteCount === 1 ? t('staða', 'position') : t('stöður', 'positions')}
              </button>
              <button
                className={`pill ${color === 'b' ? 'active' : ''}`}
                onClick={() => {
                  setColor('b');
                  setOpeningFilter('ALL');
                  setVariationFilter('ALL');
                  setPrefixLine(null);
                  setFocusRequest(null);
                }}
              >
                ♚ {t('Svart', 'Black')} · {blackCount} {blackCount === 1 ? t('staða', 'position') : t('stöður', 'positions')}
              </button>
            </div>

            <div className="pill-group">
              <button className={`pill ${mode === 'due' ? 'active' : ''}`} onClick={() => setMode('due')}>
                {t('Upprifjun', 'Review')} · {dueCount} {t(dueCount === 1 ? 'tilbúin' : 'tilbúnar', 'ready')}
              </button>
              <button className={`pill ${mode === 'weighted' ? 'active' : ''}`} onClick={() => setMode('weighted')}>
                {t('Algengustu', 'Most common')}
              </button>
              <button className={`pill ${mode === 'weak' ? 'active' : ''}`} onClick={() => setMode('weak')}>
                {t('Erfiðustu', 'Hardest')}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
              {t('Svarhraði', 'Reply speed')}
              <select className="input" value={drillSpeed} onChange={(e) => handleSpeedChange(e.target.value as DrillSpeed)}>
                {(Object.keys(speedLabels) as DrillSpeed[]).map((speed) => <option key={speed} value={speed}>{speedLabels[speed]}</option>)}
              </select>
            </label>

            <label
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', cursor: 'pointer' }}
              title={t('Sýnir nýjar stöður með ör áður en þær eru prófaðar', 'Shows new positions with an arrow before you review them')}
            >
              <input
                type="checkbox"
                checked={learnNewFirst}
                onChange={(e) => handleLearnModeToggle(e.target.checked)}
              />
              {t('Læra nýjar fyrst', 'Learn new positions first')}
            </label>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={revealOnMistake}
                onChange={(e) => handleRevealOnMistakeToggle(e.target.checked)}
              />
              {t('Sýna réttan leik strax eftir villu', 'Show the right move after a mistake')}
            </label>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={fromMoveOne}
                onChange={(e) => setFromMoveOne(e.target.checked)}
              />
              {t('Frá leik 1', 'From move 1')}
            </label>

            <button className="btn btn-sm" onClick={() => setMuted((m) => !m)} title={t('Hljóð', 'Sound')}>
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </div>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
          {t('Hvítt og svart sýna allar vistaðar stöður. Upprifjun sýnir stöður sem eru tilbúnar í þeirri byrjun eða grein sem þú valdir.', 'White and Black show all saved positions. Review shows how many are ready in the selected opening or branch.')}
        </p>
        {freePractice && !sessionComplete && (
          <span className="tag tag-blue" style={{ alignSelf: 'flex-start' }}>
            {t('Frjáls æfing · breytir ekki framvindu', 'Free practice · does not change progress')}
          </span>
        )}

        {/* Visual opening picker with mastery % */}
        {entries.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="opening-picker">
              <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 600, marginRight: 2 }}>
                {t('Veldu byrjun:', 'Choose an opening:')}
              </span>

              {isFocusedDrill && focusRequest && (
                <button
                  className="opening-chip active"
                  onClick={() => setFocusRequest(null)}
                  title={t('Smelltu til að hreinsa skákasíu', 'Clear the game focus filter')}
                >
                  {focusRequest.label[language]}
                  <span className="chip-count">({filteredEntries.length})</span>
                  <X size={13} />
                </button>
              )}

              {!isFocusedDrill && prefixLine && prefixLine.length > 0 && (
                <button
                  className="opening-chip active"
                  onClick={() => setPrefixLine(null)}
                  title={t('Smelltu til að hreinsa greinasíu', 'Clear the branch filter')}
                >
                  {t('Grein:', 'Branch:')} <span className="mono">{formatLine(prefixLine)}</span>
                  <span className="chip-count">({filteredEntries.length})</span>
                  <X size={13} />
                </button>
              )}

              <button
                className={`opening-chip ${!isFocusedDrill && !prefixLine && openingFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => {
                  setFocusRequest(null);
                  setPrefixLine(null);
                  setOpeningFilter('ALL');
                  setVariationFilter('ALL');
                }}
              >
                {t('Allar byrjanir', 'All openings')} <span className="chip-count">({entries.length})</span>
              </button>

              {openingFamilies.map((f) => (
                <button
                  key={f.name}
                  className={`opening-chip ${!isFocusedDrill && !prefixLine && openingFilter === f.name ? 'active' : ''}`}
                  onClick={() => {
                    setFocusRequest(null);
                    setPrefixLine(null);
                    setOpeningFilter(f.name);
                    setVariationFilter('ALL');
                  }}
                >
                  {openingLabel(f.name, language)}
                  <span className="chip-pct">{f.masteryPct}%</span>
                  <span className="chip-count">
                    ({f.mastered}/{f.total}{f.due > 0 ? ` · ${f.due} ${t('tilbúnar', 'ready')}` : ''})
                  </span>
                </button>
              ))}
            </div>

            {selectedFamilySummary && (
              <div className="opening-progress-strip">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', gap: 10, flexWrap: 'wrap' }}>
                  <span>
                    <strong>{openingLabel(selectedFamilySummary.name, language)}</strong> —{' '}
                    <strong style={{ color: 'var(--accent)' }}>{selectedFamilySummary.masteryPct}%</strong> {t('kunnað', 'mastered')}
                    <span className="muted" style={{ marginLeft: 8 }}>
                      ({selectedFamilySummary.mastered}/{selectedFamilySummary.total} {t('stöður kunnaðar', 'positions mastered')}
                      {selectedFamilySummary.accuracyPct !== null ? ` · ${selectedFamilySummary.accuracyPct}% ${t('hittni', 'accuracy')}` : ''})
                    </span>
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${selectedFamilySummary.masteryPct}%` }}
                  />
                </div>
              </div>
            )}

            {!isFocusedDrill && !prefixLine && openingFilter !== 'ALL' && familyVariations.length > 1 && (
              <div className="opening-picker">
                <span className="muted" style={{ fontSize: '0.78rem', marginRight: 2 }}>
                  {t('Afbrigði:', 'Variations:')}
                </span>
                <button
                  className={`opening-chip ${variationFilter === 'ALL' ? 'active' : ''}`}
                  style={{ padding: '4px 9px', fontSize: '0.78rem' }}
                  onClick={() => setVariationFilter('ALL')}
                >
                  {t('Öll afbrigði', 'All variations')}
                </button>
                {familyVariations.map((v) => (
                  <button
                    key={v.name}
                    className={`opening-chip ${variationFilter === v.name ? 'active' : ''}`}
                    style={{ padding: '4px 9px', fontSize: '0.78rem' }}
                    onClick={() => setVariationFilter(v.name)}
                  >
                    {openingLabel(v.name, language)} <span className="chip-count">({v.count})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <h3>{color === 'w' ? t('Engar vistaðar stöður fyrir hvítt', 'No saved positions for White') : t('Engar vistaðar stöður fyrir svart', 'No saved positions for Black')}</h3>
          <p className="muted">
            {t('Farðu í Yfirlit og veldu „Bæta við byrjun“ eða „Sjálfvirk smíði“.', 'Open the Dashboard and choose “Add an opening” or “Auto-build”.')}
          </p>
        </div>
      ) : sessionComplete ? (
        <div className="card" style={{ maxWidth: 640, margin: '10px auto', textAlign: 'center', padding: 36 }}>
          <div style={{ display: 'inline-flex', padding: 14, borderRadius: 999, background: 'var(--accent-dim)', color: 'var(--accent)', marginBottom: 12 }}>
            <Award size={32} />
          </div>
          <h2 style={{ margin: '0 0 6px' }}>
            {positionsSeen === 0 && !freePractice && dueCount === 0
              ? t('Allar stöður kunnaðar!', 'All positions mastered!')
              : t('Lotu lokið!', 'Session complete!')}
          </h2>
          {positionsSeen > 0 && (
            <div className="muted" style={{ marginBottom: 14 }}>
              {!freePractice && <div>{t('Nýjar stöður sýndar með ör:', 'New positions shown with an arrow:')} <strong>{sessionStats.previewed}</strong></div>}
              <div>{freePractice ? t('Stöður æfðar:', 'Positions practised:') : t('Stöður prófaðar úr minni:', 'Positions tested from memory:')} <strong>{sessionStats.reviewed}</strong></div>
              <div>{t('Réttar í fyrstu tilraun án hjálpar:', 'Correct first time without help:')} <strong>{sessionStats.correct}</strong></div>
              {sessionStats.assisted > 0 && <div>{t('Kláraðar með hjálp án villu:', 'Completed with help and no mistake:')} <strong>{sessionStats.assisted}</strong></div>}
              <div>{t('Stöður með villu:', 'Positions with a mistake:')} <strong>{sessionStats.wrong}</strong></div>
              {sessionStats.skipped > 0 && <div>{t('Sleppt:', 'Skipped:')} <strong>{sessionStats.skipped}</strong></div>}
              {sessionStats.previewed > 0 && <p>{t('Stöður sem þú lærir með ör telja fyrst til kunnáttu þegar þú svarar þeim rétt úr minni.', 'A position shown with an arrow only counts towards mastery when you recall it correctly from memory.')}</p>}
            </div>
          )}

          {!freePractice && !isFocusedDrill && positionsSeen >= sessionSize && (
            <p className="muted">{t('Hámarksfjölda staða í lotunni var náð.', 'You reached the position limit for this session.')}</p>
          )}
          {!freePractice && !isFocusedDrill && positionsSeen < sessionSize && dueCount === 0 && (
            <p className="muted">{t('Allar stöður í þessari síu eru kunnaðar! Þú getur æft áfram í frjálsri æfingu.', 'All positions in this filter are mastered! You can keep going in free practice.')}</p>
          )}
          {!freePractice && !isFocusedDrill && positionsSeen < sessionSize && dueCount > 0 && (
            <p className="muted">
              {t('Fleiri stöður bíða í næstu lotu.', 'More positions are ready in the next session.')}
            </p>
          )}
          {isFocusedDrill && (
            <p className="muted">
              {t('Þú kláraðir valdar stöður úr nýlegum skákum.', 'You completed the selected positions from your recent games.')}
            </p>
          )}

          {sessionStats.newlyMastered > 0 && (
            <div className="tag tag-green" style={{ fontSize: '0.86rem', padding: '5px 12px', marginBottom: 16 }}>
              {t(`Nýjar kunnaðar stöður: ${sessionStats.newlyMastered}`, `Newly mastered positions: ${sessionStats.newlyMastered}`)}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            {isFocusedDrill ? (
              <>
                <button className="btn btn-primary" onClick={() => startFreshSession(false)}>
                  <Play size={15} /> {t('Æfa aftur', 'Practise again')}
                </button>
                <button className="btn" onClick={() => setFocusRequest(null)}>
                  {t('Æfa allar byrjanir', 'Practise all openings')}
                </button>
              </>
            ) : (
              <>
                {dueCount > 0 && (
                  <button className="btn btn-primary" onClick={() => startFreshSession(false)}>
                    <Play size={15} /> {t('Byrja næstu lotu', 'Start next session')}
                  </button>
                )}
                <button className="btn btn-blue" onClick={() => startFreshSession(true)}>
                  <Flame size={15} /> {t('Frjáls æfing (án framvindu)', 'Free practice (doesn’t count towards mastery)')}
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="workspace">
          <div className="board-col">
            {/* Compact session progress bar */}
            {!freePractice && (
              <div style={{ width: '100%', maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                  <span className="muted">
                    {isFocusedDrill
                      ? `${t('Búið í lotu', 'Done this session')} (${positionsSeen} / ${effectiveSessionSize})`
                      : `${t('Búið í lotu', 'Done this session')} (${positionsSeen} / ${t('hámark', 'max')} ${sessionSize})`}
                  </span>
                  <span className="muted">
                    {t(`Markmið á hverja stöðu: ${masteryTarget}×`, `Target per position: ${masteryTarget}×`)}
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${sessionPct}%` }} />
                </div>
              </div>
            )}

            <Board
              fen={fen}
              orientation={orientation}
              turnColor={turnColor}
              dests={dests}
              movableColor={waitingUser ? orientation : undefined}
              lastMove={lastMove}
              shapes={shapes}
              onMove={handleUserMove}
              animationDuration={timing.animMs}
            />

            {currentCard && (
              <div className="move-crumbs">
                <span className="muted" style={{ fontSize: '0.78rem', marginRight: 4 }}>
                  {t('Leikjaröð:', 'Line:')}
                </span>
                <span className="mono" style={{ fontSize: '0.84rem' }}>
                  {currentCard.line.length > 0 ? formatLine(currentCard.line) : t('(Upphafsstaða)', '(Starting position)')}
                </span>
              </div>
            )}
          </div>

          {/* Right drill panel */}
          <div className="drill-side-panel">
            {/* Session stats */}
            <div className="drill-stats-row">
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>{t('Réttar án hjálpar', 'Correct without help')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={18} /> {sessionStats.correct}
                </div>
              </div>
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>{t('Stöður með villu', 'Positions with a mistake')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <XCircle size={18} /> {sessionStats.wrong}
                </div>
              </div>
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>{t('Lærðar með ör', 'Shown with an arrow')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--warn)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <BookOpen size={18} /> {sessionStats.previewed}
                </div>
              </div>
            </div>

            {/* Active feedback banner */}
            <div className={`feedback-banner drill-feedback ${feedback.kind}`}>
              <div style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                {isLearnPreview && <BookOpen size={16} style={{ color: 'var(--blue)' }} />}
                {feedback.title[language]}
              </div>
              {feedback.detail && (
                <div className="muted" style={{ color: 'var(--text)' }}>
                  {feedback.detail[language]}
                </div>
              )}
            </div>

            {/* Action buttons & card details */}
            <div className="card drill-actions-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="drill-action-buttons">
                <button className="btn" onClick={() => showAssistance(false)} disabled={!waitingUser || isLearnPreview}>
                  <Lightbulb size={15} /> {t('Vísbending', 'Hint')}
                </button>
                <button className="btn" onClick={() => showAssistance(true)} disabled={!waitingUser || isLearnPreview}>
                  <Eye size={15} /> {t('Sýna svar', 'Show answer')}
                </button>
                <button className="btn" onClick={() => {
                  setSessionStats((s) => ({ ...s, skipped: s.skipped + 1 }));
                  pickNextCard(freePractice);
                }} disabled={!waitingUser}>
                  <SkipForward size={15} /> {t('Næsta staða', 'Skip position')}
                </button>
              </div>

              {currentCard && (
                <div
                  style={{
                    borderTop: '1px solid var(--border)',
                    paddingTop: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    fontSize: '0.86rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span className="muted">{t('Byrjun', 'Opening')}</span>
                    <strong style={{ textAlign: 'right' }}>{openingLabel(currentCard.openingName, language)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span className="muted">{t('Tíðni andsvars', 'Reply frequency')}</span>
                    <span className="tag tag-blue">{formatOppFrequency(currentCard, t)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <span className="muted">{t('Kunnátta þessarar stöðu', 'Mastery for this position')}</span>
                    <MasteryDots reps={cardProg?.reps ?? 0} target={masteryTarget} />
                  </div>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>
                    {t('Rétt svör í röð án hjálpar. Villa eða hjálp færir þessa stöðu aftur í 0 og hún kemur aftur eftir nokkrar stöður.',
                      'Consecutive correct recalls without help. A mistake or help resets this position to 0 and brings it back in a few positions.')}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <button
                      className="btn btn-sm"
                      onClick={() => onOpenInExplorer(color, currentCard.line)}
                    >
                      <Compass size={14} /> {t('Skoða eða breyta í Kanna', 'View or edit in Explorer')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

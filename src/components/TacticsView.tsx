import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  Eye,
  Flame,
  Lightbulb,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Square as StopIcon,
  Trash2,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  Language,
  Settings,
  StoredGame,
  TacticMotif,
  TacticProgressStore,
  TacticPuzzle,
  TacticsStore,
} from '../../shared/types';
import { api } from '../api';
import {
  formatTimeAgo,
  getLegalDests,
  playTone,
} from '../chessUtils';
import type { ReviewGrade } from '../engine/sm2';
import { createStockfishWorker } from '../engine/stockfishWorker';
import {
  formatEvalPov,
  motifLabel,
  scanGamesForTactics,
  type TacticsScanProgress,
} from '../engine/tactics';
import { openingLabel, useLanguage, useText } from '../i18n';
import { Board } from './Board';

type TacticsMode = 'unsolved' | 'missed' | 'all';
type KindFilter = 'all' | 'missed_win' | 'blunder';

interface TacticsViewProps {
  tacticsStore: TacticsStore;
  tacticProgress: TacticProgressStore;
  settings: Settings | null;
  syncingGames: boolean;
  onTacticsStoreUpdated: (store: TacticsStore) => void;
  onTacticProgressUpdated: (progress: TacticProgressStore) => void;
  onSyncGames: () => void;
  onNotify: (msg: string) => void;
}

interface FeedbackState {
  kind: 'info' | 'ok' | 'warn' | 'err';
  title: Record<Language, string>;
  detail?: Record<Language, string>;
}

function bilingual(is: string, en: string): Record<Language, string> {
  return { is, en };
}

const ALL_MOTIFS: TacticMotif[] = [
  'mate',
  'back_rank',
  'fork',
  'hanging_piece',
  'pin_skewer',
  'discovered_attack',
  'promotion',
  'winning_trade',
  'forcing_check',
  'defensive_move',
  'tactical_strike',
];

const EMPTY_STATS = { solved: 0, wrong: 0, assisted: 0 };

export function TacticsView({
  tacticsStore,
  tacticProgress,
  syncingGames,
  onTacticsStoreUpdated,
  onTacticProgressUpdated,
  onSyncGames,
  onNotify,
}: TacticsViewProps) {
  const t = useText();
  const language = useLanguage();

  const [cachedGames, setCachedGames] = useState<StoredGame[]>([]);
  const [scanDays, setScanDays] = useState<number>(90); // 0 = all games
  const [scanDepth, setScanDepth] = useState<number>(12);
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanProgress, setScanProgress] = useState<TacticsScanProgress | null>(null);

  const [mode, setMode] = useState<TacticsMode>('unsolved');
  const [motifFilter, setMotifFilter] = useState<TacticMotif | 'ALL'>('ALL');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [showMotifHint, setShowMotifHint] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);

  const [currentPuzzle, setCurrentPuzzle] = useState<TacticPuzzle | null>(null);
  const [fen, setFen] = useState<string>(new Chess().fen());
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [shapes, setShapes] = useState<DrawShape[]>([]);
  const [waitingUser, setWaitingUser] = useState<boolean>(false);
  const [solutionStep, setSolutionStep] = useState<number>(0);
  const [puzzleSolved, setPuzzleSolved] = useState<boolean>(false);
  const [motifRevealed, setMotifRevealed] = useState<boolean>(false);
  const [freePractice, setFreePractice] = useState<boolean>(false);
  const [sessionComplete, setSessionComplete] = useState<boolean>(false);
  const [sessionStats, setSessionStats] = useState(EMPTY_STATS);

  const [feedback, setFeedback] = useState<FeedbackState>({
    kind: 'info',
    title: bilingual('Tilbúið fyrir taktíkæfingar', 'Ready for tactics'),
    detail: bilingual('Finndu besta leikinn úr þinni eigin skák.', 'Find the best move from your own game.'),
  });

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);
  const shownIdsRef = useRef<Set<string>>(new Set());
  const seenCountRef = useRef<number>(0);
  const retryQueueRef = useRef<Array<{ puzzle: TacticPuzzle; readyAt: number }>>([]);
  const attemptRef = useRef<'perfect' | 'hint' | 'wrong'>('perfect');
  const progressRef = useRef<TacticProgressStore>(tacticProgress);
  progressRef.current = tacticProgress;
  const storeRef = useRef<TacticsStore>(tacticsStore);
  storeRef.current = tacticsStore;

  useEffect(() => {
    api.getCachedGames().then(setCachedGames).catch(() => setCachedGames([]));
  }, [syncingGames]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const scannedSet = useMemo(
    () => new Set(tacticsStore.scannedGameIds),
    [tacticsStore.scannedGameIds],
  );

  const eligibleGames = useMemo(
    () => cachedGames.filter((g) => g.moves.length >= 12),
    [cachedGames],
  );

  const sinceEndTime = useMemo(() => {
    if (scanDays <= 0) return undefined;
    return Math.floor(Date.now() / 1000) - scanDays * 86400;
  }, [scanDays, cachedGames.length]);

  const unscannedInPeriod = useMemo(() => {
    return eligibleGames.filter((g) => {
      if (scannedSet.has(g.id)) return false;
      if (sinceEndTime !== undefined && g.endTime < sinceEndTime) return false;
      return true;
    }).length;
  }, [eligibleGames, scannedSet, sinceEndTime]);

  const gamesLookTruncated = useMemo(
    () =>
      cachedGames.length >= 5 &&
      cachedGames.every((g) => g.moves.length <= 28),
    [cachedGames],
  );

  const motifCounts = useMemo(() => {
    const counts = new Map<TacticMotif, number>();
    for (const p of tacticsStore.puzzles) {
      for (const m of p.motifs) {
        counts.set(m, (counts.get(m) ?? 0) + 1);
      }
    }
    return counts;
  }, [tacticsStore.puzzles]);

  const filteredPuzzles = useMemo(() => {
    return tacticsStore.puzzles.filter((p) => {
      if (motifFilter !== 'ALL' && !p.motifs.includes(motifFilter)) return false;
      if (kindFilter !== 'all' && p.kind !== kindFilter) return false;
      return true;
    });
  }, [tacticsStore.puzzles, motifFilter, kindFilter]);

  const { unsolvedCount, solvedCount, missedCount } = useMemo(() => {
    let unsolved = 0;
    let solved = 0;
    let missed = 0;
    for (const p of filteredPuzzles) {
      const prog = tacticProgress[p.id];
      if (prog?.lastCorrect) solved += 1;
      else unsolved += 1;
      if (prog && prog.lapses > 0) missed += 1;
    }
    return { unsolvedCount: unsolved, solvedCount: solved, missedCount: missed };
  }, [filteredPuzzles, tacticProgress]);

  const buildQueue = useCallback(
    (progSnapshot: TacticProgressStore, practice: boolean): TacticPuzzle[] => {
      const eligible = filteredPuzzles.filter((p) => {
        if (shownIdsRef.current.has(p.id)) return false;
        if (practice || mode === 'all') return true;
        const prog = progSnapshot[p.id];
        if (mode === 'missed') return Boolean(prog && prog.lapses > 0);
        return !prog || !prog.lastCorrect;
      });

      const scored = eligible.map((p) => {
        const prog = progSnapshot[p.id];
        let priority = p.endTime;
        if (mode === 'unsolved') {
          const missedBoost = prog && !prog.lastCorrect ? 10_000_000_000 : 0;
          priority = missedBoost + p.endTime;
        } else if (mode === 'missed') {
          priority = (prog?.lapses ?? 0) * 10_000_000_000 + p.endTime;
        }
        return { p, priority };
      });

      scored.sort((a, b) => b.priority - a.priority);
      return scored.map((s) => s.p);
    },
    [filteredPuzzles, mode],
  );

  const loadPuzzle = useCallback((puzzle: TacticPuzzle) => {
    clearTimer();
    setCurrentPuzzle(puzzle);
    setSolutionStep(0);
    setPuzzleSolved(false);
    setMotifRevealed(false);
    attemptRef.current = 'perfect';
    shownIdsRef.current.add(puzzle.id);
    seenCountRef.current += 1;

    const sideIs = puzzle.color === 'w' ? 'Hvítt' : 'Svart';
    const sideEn = puzzle.color === 'w' ? 'White' : 'Black';
    const playerMoveCount = Math.ceil(puzzle.solutionUci.length / 2);

    setFeedback({
      kind: 'info',
      title: bilingual(
        `${sideIs} á leik — finndu besta leikinn!`,
        `${sideEn} to move — find the best move!`,
      ),
      detail: bilingual(
        `Leikur ${puzzle.moveNumber} · ${openingLabel(puzzle.openingName, 'is')}${playerMoveCount > 1 ? ` · ${playerMoveCount} leikir` : ''}`,
        `Move ${puzzle.moveNumber} · ${openingLabel(puzzle.openingName, 'en')}${playerMoveCount > 1 ? ` · ${playerMoveCount} moves` : ''}`,
      ),
    });

    if (puzzle.fenBeforeOppMove && puzzle.oppLastMoveUci) {
      setFen(puzzle.fenBeforeOppMove);
      setLastMove(undefined);
      setShapes([]);
      setWaitingUser(false);

      timerRef.current = window.setTimeout(() => {
        setFen(puzzle.fen);
        const orig = puzzle.oppLastMoveUci!.slice(0, 2) as Key;
        const dest = puzzle.oppLastMoveUci!.slice(2, 4) as Key;
        setLastMove([orig, dest]);
        playTone('move', muted);
        setWaitingUser(true);
      }, 170);
    } else {
      setFen(puzzle.fen);
      setLastMove(
        puzzle.oppLastMoveUci
          ? [puzzle.oppLastMoveUci.slice(0, 2) as Key, puzzle.oppLastMoveUci.slice(2, 4) as Key]
          : undefined,
      );
      setShapes([]);
      setWaitingUser(true);
    }
  }, [muted]);

  const pickNextPuzzle = useCallback(
    (practice: boolean) => {
      const readyRetryIdx = retryQueueRef.current.findIndex(
        (item) => item.readyAt <= seenCountRef.current,
      );
      if (readyRetryIdx >= 0) {
        const [retryItem] = retryQueueRef.current.splice(readyRetryIdx, 1);
        loadPuzzle(retryItem.puzzle);
        return;
      }

      const [next] = buildQueue(progressRef.current, practice);
      if (next) {
        loadPuzzle(next);
        return;
      }

      if (retryQueueRef.current.length > 0) {
        const retryItem = retryQueueRef.current.shift()!;
        loadPuzzle(retryItem.puzzle);
        return;
      }

      setSessionComplete(true);
      setCurrentPuzzle(null);
      setWaitingUser(false);
    },
    [buildQueue, loadPuzzle],
  );

  const startFreshSession = useCallback(
    (enableFreePractice = false) => {
      clearTimer();
      shownIdsRef.current.clear();
      seenCountRef.current = 0;
      retryQueueRef.current = [];
      setFreePractice(enableFreePractice);
      setSessionComplete(false);
      setSessionStats(EMPTY_STATS);
      pickNextPuzzle(enableFreePractice);
    },
    [pickNextPuzzle],
  );

  useEffect(() => {
    startFreshSession(false);
    return clearTimer;
  }, [mode, motifFilter, kindFilter]);

  useEffect(() => {
    if (filteredPuzzles.length === 0) {
      if (currentPuzzle !== null) {
        clearTimer();
        setCurrentPuzzle(null);
        setWaitingUser(false);
      }
      shownIdsRef.current.clear();
      retryQueueRef.current = [];
      return;
    }
    if (currentPuzzle === null && shownIdsRef.current.size === 0) {
      startFreshSession(false);
    }
  }, [filteredPuzzles.length, currentPuzzle]);

  const recordTacticReview = (puzzle: TacticPuzzle, grade: ReviewGrade) => {
    const result = api.recordTacticReviewSync(puzzle.id, puzzle.color, grade);
    progressRef.current = result.progress;
    onTacticProgressUpdated(result.progress);
    return result.card;
  };

  const handleStartScan = async () => {
    if (scanning) return;
    setScanning(true);
    const controller = new AbortController();
    abortRef.current = controller;

    let engine = null;
    try {
      engine = await createStockfishWorker();

      let workingStore: TacticsStore = {
        puzzles: [...storeRef.current.puzzles],
        scannedGameIds: [...storeRef.current.scannedGameIds],
        lastScannedAt: storeRef.current.lastScannedAt,
      };
      const existingIds = new Set(workingStore.puzzles.map((p) => p.id));

      const res = await scanGamesForTactics({
        games: eligibleGames,
        alreadyScannedIds: new Set(workingStore.scannedGameIds),
        sinceEndTime,
        depth: scanDepth,
        engine,
        signal: controller.signal,
        onProgress: (p) => setScanProgress(p),
        onPuzzleFound: (puzzle) => {
          if (existingIds.has(puzzle.id)) return;
          existingIds.add(puzzle.id);
          workingStore = {
            ...workingStore,
            puzzles: [puzzle, ...workingStore.puzzles].sort((a, b) => b.endTime - a.endTime),
            lastScannedAt: Date.now(),
          };
          storeRef.current = workingStore;
          onTacticsStoreUpdated(workingStore);
        },
        onGameScanned: (gameId) => {
          if (!workingStore.scannedGameIds.includes(gameId)) {
            workingStore = {
              ...workingStore,
              scannedGameIds: [...workingStore.scannedGameIds, gameId],
              lastScannedAt: Date.now(),
            };
            storeRef.current = workingStore;
            onTacticsStoreUpdated(workingStore);
            void api.saveTacticsStore(workingStore);
          }
        },
      });

      await api.saveTacticsStore(workingStore);
      if (controller.signal.aborted) {
        onNotify(
          t(
            `Skönnun stöðvuð — fann ${res.puzzlesFound.length} nýjar taktíkur.`,
            `Scan stopped — found ${res.puzzlesFound.length} new tactics.`,
          ),
        );
      } else {
        onNotify(
          t(
            `Skannaði ${res.scannedCount} skákir og fann ${res.puzzlesFound.length} nýjar taktíkur!`,
            `Scanned ${res.scannedCount} games and found ${res.puzzlesFound.length} new tactics!`,
          ),
        );
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        onNotify(
          err instanceof Error
            ? err.message
            : t('Villa kom upp við Stockfish-skönnun', 'Error running Stockfish scan'),
        );
      }
    } finally {
      engine?.terminate();
      abortRef.current = null;
      setScanning(false);
      setScanProgress(null);
    }
  };

  const handleStopScan = () => {
    abortRef.current?.abort();
  };

  const handleResetTactics = async () => {
    const ok = window.confirm(
      t(
        'Hreinsa allar fundnar taktíkur og skanna skákir aftur frá grunni?',
        'Clear all found tactics and reset the scan list?',
      ),
    );
    if (!ok) return;
    const empty = await api.clearTacticsStore();
    storeRef.current = empty;
    onTacticsStoreUpdated(empty);
    onNotify(t('Taktíklisti hreinsaður', 'Tactics list cleared'));
  };

  const handleDeleteCurrentPuzzle = async () => {
    if (!currentPuzzle) return;
    const updated = await api.deleteTacticPuzzle(currentPuzzle.id);
    storeRef.current = updated;
    onTacticsStoreUpdated(updated);
    pickNextPuzzle(freePractice);
  };

  const handleUserMove = (from: Key, to: Key) => {
    if (!currentPuzzle || !waitingUser || puzzleSolved) return;

    const expectedUci = currentPuzzle.solutionUci[solutionStep];
    if (!expectedUci) return;

    const chess = new Chess(fen);
    const promo = (expectedUci.length >= 5 ? expectedUci[4] : 'q') as PieceSymbol;
    let played;
    try {
      played = chess.move({ from: from as Square, to: to as Square, promotion: promo });
    } catch {
      return;
    }
    if (!played) return;

    const playedUci = `${played.from}${played.to}${played.promotion ?? ''}`;
    const isExactMatch = playedUci === expectedUci;
    const isImmediateMate = chess.isCheckmate();

    if (isExactMatch || isImmediateMate) {
      setFen(chess.fen());
      setLastMove([from, to]);
      setShapes([{ orig: from, dest: to, brush: 'green' }]);
      setWaitingUser(false);

      const nextOppIdx = solutionStep + 1;
      if (!isImmediateMate && nextOppIdx < currentPuzzle.solutionUci.length) {
        playTone('move', muted);
        setFeedback({
          kind: 'ok',
          title: bilingual(`Rétt! ${played.san} — haltu áfram...`, `Correct! ${played.san} — keep going...`),
        });

        const oppUci = currentPuzzle.solutionUci[nextOppIdx];
        timerRef.current = window.setTimeout(() => {
          try {
            const oppMv = chess.move({
              from: oppUci.slice(0, 2) as Square,
              to: oppUci.slice(2, 4) as Square,
              promotion: (oppUci[4] as PieceSymbol | undefined) ?? undefined,
            });
            setFen(chess.fen());
            if (oppMv) {
              setLastMove([oppMv.from as Key, oppMv.to as Key]);
              playTone('move', muted);
            }
          } catch {
            // Keep board interactive even if opponent reply fails to apply
          }
          setShapes([]);
          setSolutionStep(nextOppIdx + 1);
          setWaitingUser(true);
        }, 280);
        return;
      }

      // Puzzle solved!
      playTone('correct', muted);
      setPuzzleSolved(true);
      setMotifRevealed(true);

      const attempt = attemptRef.current;
      const recalled = attempt === 'perfect';
      if (!freePractice && recalled) {
        recordTacticReview(currentPuzzle, 'perfect');
      }

      if (!freePractice && !recalled) {
        const alreadyQueued = retryQueueRef.current.some(
          (item) => item.puzzle.id === currentPuzzle.id,
        );
        if (!alreadyQueued) {
          retryQueueRef.current.push({
            puzzle: currentPuzzle,
            readyAt: seenCountRef.current + 2,
          });
        }
      }

      setSessionStats((s) => ({
        solved: s.solved + Number(recalled),
        wrong: s.wrong,
        assisted: s.assisted + Number(attempt === 'hint'),
      }));

      const bestEvalText = formatEvalPov(currentPuzzle.evalBestCp, currentPuzzle.evalBestMate);
      const playedEvalText = formatEvalPov(currentPuzzle.evalPlayedCp, currentPuzzle.evalPlayedMate);
      const lineStr = currentPuzzle.solutionSan.join(' ');

      const title = recalled
        ? bilingual(`Leyst! ${lineStr}`, `Solved! ${lineStr}`)
        : bilingual(
            `${lineStr} — kemur aftur eftir 2 þrautir`,
            `${lineStr} — returns in 2 puzzles`,
          );

      setFeedback({
        kind: 'ok',
        title,
        detail: bilingual(
          `Í skákinni lékst þú ${currentPuzzle.playedSan} (${playedEvalText}), en ${currentPuzzle.solutionSan[0]} gefur ${bestEvalText}.`,
          `In the game you played ${currentPuzzle.playedSan} (${playedEvalText}), while ${currentPuzzle.solutionSan[0]} gives ${bestEvalText}.`,
        ),
      });
      return;
    }

    // Wrong move
    playTone('wrong', muted);
    if (attemptRef.current !== 'wrong') {
      attemptRef.current = 'wrong';
      setSessionStats((s) => ({ ...s, wrong: s.wrong + 1 }));
      if (!freePractice) recordTacticReview(currentPuzzle, 'wrong');
    }
    setShapes([{ orig: from, dest: to, brush: 'red' }]);

    const sameAsGame = solutionStep === 0 && playedUci === currentPuzzle.playedUci;
    setFeedback({
      kind: 'err',
      title: sameAsGame
        ? bilingual(
            `Þetta er sami leikur og í skákinni (${played.san})!`,
            `That’s the exact move you played in the game (${played.san})!`,
          )
        : bilingual(`Ekki rétt (${played.san})`, `Not quite (${played.san})`),
      detail: bilingual(
        'Reyndu aftur, eða smelltu á „Vísbending“ / „Sýna svar“.',
        'Try again, or choose “Hint” or “Show answer”.',
      ),
    });
  };

  const showAssistance = (reveal: boolean) => {
    if (!currentPuzzle || !waitingUser || puzzleSolved) return;
    if (attemptRef.current === 'perfect') {
      attemptRef.current = 'hint';
      if (!freePractice) recordTacticReview(currentPuzzle, 'hint');
    }
    setMotifRevealed(true);

    const expectedUci = currentPuzzle.solutionUci[solutionStep];
    const expectedSan = currentPuzzle.solutionSan[solutionStep];
    if (!expectedUci) return;
    const orig = expectedUci.slice(0, 2) as Key;
    const dest = expectedUci.slice(2, 4) as Key;

    setShapes(reveal ? [{ orig, dest, brush: 'green' }] : [{ orig, brush: 'yellow' }]);
    setFeedback({
      kind: 'warn',
      title: reveal
        ? bilingual(`Svar: ${expectedSan}`, `Answer: ${expectedSan}`)
        : bilingual(
            `Vísbending: hreyfðu manninn á ${orig} (${motifLabel(currentPuzzle.primaryMotif, 'is')})`,
            `Hint: move the piece on ${orig} (${motifLabel(currentPuzzle.primaryMotif, 'en')})`,
          ),
      detail: reveal
        ? bilingual('Spilaðu leikinn á borðinu til að festa taktíkina í minni.', 'Play the move on the board to reinforce the tactic.')
        : undefined,
    });
  };

  const chessForBoard = useMemo(() => new Chess(fen), [fen]);
  const dests = useMemo(
    () => (waitingUser && !puzzleSolved ? getLegalDests(chessForBoard) : new Map()),
    [chessForBoard, waitingUser, puzzleSolved],
  );
  const turnColor = chessForBoard.turn() === 'w' ? 'white' : 'black';
  const orientation = currentPuzzle?.color === 'b' ? 'black' : 'white';
  const currentProg = currentPuzzle ? tacticProgress[currentPuzzle.id] : undefined;
  const totalMovesInPuzzle = currentPuzzle ? Math.ceil(currentPuzzle.solutionUci.length / 2) : 1;
  const currentPlayerMoveNum = Math.min(totalMovesInPuzzle, Math.floor(solutionStep / 2) + 1);

  const scanPct =
    scanProgress && scanProgress.gamesTotal > 0
      ? Math.min(
          100,
          Math.round(
            ((scanProgress.gamesDone +
              (scanProgress.currentGamePlies > 0
                ? scanProgress.currentPly / scanProgress.currentGamePlies
                : 0)) /
              scanProgress.gamesTotal) *
              100,
          ),
        )
      : 0;

  const showMobileControls =
    mobileControlsOpen || tacticsStore.puzzles.length === 0 || scanning;
  const mobileTacticsLabel =
    motifFilter === 'ALL'
      ? mode === 'unsolved'
        ? t('Óleystar taktíkur', 'Unsolved tactics')
        : mode === 'missed'
          ? t('Með villu', 'Missed tactics')
          : t('Allar taktíkur', 'All tactics')
      : motifLabel(motifFilter, language);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Scanner & summary card */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {tacticsStore.puzzles.length > 0 && (
          <div className="mobile-filter-bar">
            <div className="mobile-filter-summary">
              <Zap size={16} style={{ color: 'var(--warn)', flexShrink: 0 }} />
              <span className="mobile-filter-summary-text">{mobileTacticsLabel}</span>
              <span className="tag tag-green">{unsolvedCount}</span>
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
                className={`btn btn-sm ${showMobileControls ? 'btn-blue' : ''}`}
                onClick={() => setMobileControlsOpen((v) => !v)}
                aria-expanded={showMobileControls}
              >
                <SlidersHorizontal size={14} />
                {t('Skanna & síur', 'Scan & filter')}
                {showMobileControls ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            </div>
          </div>
        )}

        <div className={`mobile-collapsible-body ${showMobileControls ? 'open' : ''}`}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2 className="card-title" style={{ fontSize: '1.15rem' }}>
              <Zap size={19} style={{ color: 'var(--warn)' }} />
              {t('Taktík úr þínum eigin skákum', 'Tactics from your own games')}
            </h2>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
              {t(
                'Stockfish WASM (í vafranum þínum) og Lichess-greiningar finna misstar taktíkur í skákunum þínum. Þú getur stöðvað hvenær sem er og haldið áfram síðar.',
                'In-browser Stockfish WASM and Lichess evals find missed tactics in your games. You can stop anytime and resume later.',
              )}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="input"
              style={{ padding: '6px 9px', fontSize: '0.83rem' }}
              value={scanDays}
              onChange={(e) => setScanDays(Number(e.target.value))}
              disabled={scanning}
              aria-label={t('Tímabil til að skanna', 'Time period to scan')}
            >
              <option value={7}>{t('Síðustu 7 dagar', 'Last 7 days')}</option>
              <option value={30}>{t('Síðustu 30 dagar', 'Last 30 days')}</option>
              <option value={90}>{t('Síðustu 3 mánuðir', 'Last 3 months')}</option>
              <option value={180}>{t('Síðustu 6 mánuðir', 'Last 6 months')}</option>
              <option value={365}>{t('Síðasta ár', 'Last year')}</option>
              <option value={0}>{t('Allar skákir', 'All games')}</option>
            </select>

            <select
              className="input"
              style={{ padding: '6px 9px', fontSize: '0.83rem' }}
              value={scanDepth}
              onChange={(e) => setScanDepth(Number(e.target.value))}
              disabled={scanning}
              aria-label={t('Leitardýpt Stockfish', 'Stockfish search depth')}
            >
              <option value={10}>{t('Snögg (dýpt 10)', 'Quick (depth 10)')}</option>
              <option value={12}>{t('Venjuleg (dýpt 12)', 'Standard (depth 12)')}</option>
              <option value={14}>{t('Djúp (dýpt 14)', 'Deep (depth 14)')}</option>
            </select>

            {scanning ? (
              <button className="btn btn-danger" onClick={handleStopScan}>
                <StopIcon size={15} /> {t('Stöðva skönnun', 'Stop scan')}
              </button>
            ) : (
              <button
                className="btn btn-primary"
                onClick={handleStartScan}
                disabled={unscannedInPeriod === 0 || syncingGames}
              >
                <Cpu size={15} />
                {unscannedInPeriod > 0
                  ? t(`Skanna skákir (${unscannedInPeriod})`, `Scan games (${unscannedInPeriod})`)
                  : t('Allar skákir á tímabili skannaðar', 'Period fully scanned')}
              </button>
            )}

            {tacticsStore.scannedGameIds.length > 0 && !scanning && (
              <button
                className="btn btn-sm"
                onClick={handleResetTactics}
                title={t('Hreinsa og endurskanna skákir', 'Clear and rescan games')}
              >
                <RotateCcw size={14} /> {t('Endurskanna', 'Reset')}
              </button>
            )}
          </div>
        </div>

        {/* Notice if previously synced games only contain opening plies (<= 28) */}
        {gamesLookTruncated && (
          <div
            className="feedback-banner warn"
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
          >
            <div>
              <strong>{t('Sæktu heilar skákir fyrir miðtafls- og endataflstaktíkur', 'Sync full games for middlegame & endgame tactics')}</strong>
              <div className="muted" style={{ color: 'var(--text)', fontSize: '0.83rem' }}>
                {t(
                  'Skákirnar í geymslunni voru sóttar þegar aðeins fyrstu 14 leikirnir voru vistaðir. Smelltu hér til að sækja heilar skákir.',
                  'Your cached games were synced when only the first 14 moves were stored. Sync once to load complete games.',
                )}
              </div>
            </div>
            <button className="btn btn-blue btn-sm" onClick={onSyncGames} disabled={syncingGames}>
              <RefreshCw size={14} className={syncingGames ? 'spinner' : undefined} />
              {syncingGames ? t('Sæki skákir...', 'Syncing...') : t('Sækja heilar skákir', 'Sync full games')}
            </button>
          </div>
        )}

        {/* Live progress bar during Stockfish scan */}
        {scanning && scanProgress && (
          <div className="opening-progress-strip">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: '0.82rem', flexWrap: 'wrap' }}>
              <span>
                <strong>
                  {t(
                    `Skanna skák ${Math.min(scanProgress.gamesDone + 1, scanProgress.gamesTotal)} / ${scanProgress.gamesTotal}`,
                    `Scanning game ${Math.min(scanProgress.gamesDone + 1, scanProgress.gamesTotal)} / ${scanProgress.gamesTotal}`,
                  )}
                </strong>
                {scanProgress.currentPly > 0 && (
                  <span className="muted" style={{ marginLeft: 8 }}>
                    {t(`leikur ${Math.ceil(scanProgress.currentPly / 2)}`, `move ${Math.ceil(scanProgress.currentPly / 2)}`)}
                    {scanProgress.currentOpening ? ` · ${openingLabel(scanProgress.currentOpening, language)}` : ''}
                  </span>
                )}
              </span>
              <span className="tag tag-green">
                {scanProgress.puzzlesFound} {t('taktíkur fundnar', 'tactics found')}
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${scanPct}%` }} />
            </div>
          </div>
        )}

        {/* Summary metrics */}
        <div className="grid-3 tactics-summary-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <div className="metric-mini">
            <div className="val">{tacticsStore.puzzles.length}</div>
            <div className="lbl">{t('Fundnar taktíkur', 'Found tactics')}</div>
          </div>
          <div className="metric-mini">
            <div className="val" style={{ color: unsolvedCount > 0 ? 'var(--accent)' : 'var(--text)' }}>
              {unsolvedCount}
            </div>
            <div className="lbl">{t('Óleystar', 'Unsolved')}</div>
          </div>
          <div className="metric-mini">
            <div className="val" style={{ color: 'var(--blue)' }}>{solvedCount}</div>
            <div className="lbl">{t('Leystar', 'Solved')}</div>
          </div>
          <div className="metric-mini">
            <div className="val">
              {tacticsStore.scannedGameIds.length} / {eligibleGames.length}
            </div>
            <div className="lbl">{t('Skannaðar skákir', 'Scanned games')}</div>
          </div>
        </div>
        </div>
      </div>

      {/* Filters bar */}
      {tacticsStore.puzzles.length > 0 && (
        <div className={`card mobile-collapsible-body ${showMobileControls ? 'open' : ''}`} style={{ gap: 10 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div className="pill-group">
                <button className={`pill ${mode === 'unsolved' ? 'active' : ''}`} onClick={() => setMode('unsolved')}>
                  {t('Óleystar', 'Unsolved')} · {unsolvedCount}
                </button>
                <button className={`pill ${mode === 'missed' ? 'active' : ''}`} onClick={() => setMode('missed')}>
                  {t('Með villu', 'Missed')} · {missedCount}
                </button>
                <button className={`pill ${mode === 'all' ? 'active' : ''}`} onClick={() => setMode('all')}>
                  {t('Allar', 'All')} · {filteredPuzzles.length}
                </button>
              </div>

              <div className="pill-group">
                <button className={`pill ${kindFilter === 'all' ? 'active' : ''}`} onClick={() => setKindFilter('all')}>
                  {t('Allt', 'All')}
                </button>
                <button className={`pill ${kindFilter === 'missed_win' ? 'active' : ''}`} onClick={() => setKindFilter('missed_win')}>
                  {t('Misst tækifæri', 'Missed wins')}
                </button>
                <button className={`pill ${kindFilter === 'blunder' ? 'active' : ''}`} onClick={() => setKindFilter('blunder')}>
                  {t('Varnartaktík', 'Defensive')}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showMotifHint}
                  onChange={(e) => setShowMotifHint(e.target.checked)}
                />
                {t('Sýna þema fyrirfram', 'Show motif hint')}
              </label>
              <button className="btn btn-sm" onClick={() => setMuted((m) => !m)} title={t('Hljóð', 'Sound')}>
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
            </div>
          </div>

          {/* Motif filter chips */}
          <div className="opening-picker">
            <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
              {t('Þema:', 'Motif:')}
            </span>
            <button
              className={`opening-chip ${motifFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setMotifFilter('ALL')}
            >
              {t('Öll þemu', 'All motifs')} <span className="chip-count">({tacticsStore.puzzles.length})</span>
            </button>
            {ALL_MOTIFS.map((m) => {
              const count = motifCounts.get(m) ?? 0;
              if (count === 0) return null;
              return (
                <button
                  key={m}
                  className={`opening-chip ${motifFilter === m ? 'active' : ''}`}
                  onClick={() => setMotifFilter(m)}
                >
                  {motifLabel(m, language)} <span className="chip-count">({count})</span>
                </button>
              );
            })}
          </div>

          {freePractice && !sessionComplete && (
            <span className="tag tag-blue" style={{ alignSelf: 'flex-start' }}>
              {t('Frjáls æfing · breytir ekki stöðu þrauta', 'Free practice · does not change puzzle status')}
            </span>
          )}
        </div>
      )}

      {/* Main content */}
      {tacticsStore.puzzles.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 44 }}>
          <div style={{ display: 'inline-flex', padding: 14, borderRadius: 999, background: 'var(--warn-dim)', color: 'var(--warn)', marginBottom: 12 }}>
            <Zap size={30} />
          </div>
          <h3 style={{ margin: '0 0 8px' }}>
            {t('Engar taktíkur skannaðar enn', 'No tactics scanned yet')}
          </h3>
          <p className="muted" style={{ maxWidth: 520, margin: '0 auto 16px' }}>
            {eligibleGames.length === 0
              ? t(
                  'Sæktu fyrst skákirnar þínar á Yfirliti. Eftir það getur Stockfish WASM skannað þær í vafranum og búið til persónulegar taktíkþrautir.',
                  'Sync your games on the Dashboard first. Stockfish WASM can then scan them locally in your browser to build personal tactics puzzles.',
                )
              : t(
                  `Þú átt ${unscannedInPeriod} óskannaðar skákir á völdu tímabili (${eligibleGames.length} alls). Smelltu á „Skanna skákir“ til að láta Stockfish finna misstar taktíkur úr þínum eigin skákum.`,
                  `You have ${unscannedInPeriod} unscanned games in the selected period (${eligibleGames.length} total). Click “Scan games” to let Stockfish find missed tactics from your games.`,
                )}
          </p>
          {unscannedInPeriod > 0 && !scanning && (
            <button className="btn btn-primary" onClick={handleStartScan}>
              <Cpu size={16} /> {t(`Skanna skákir (${unscannedInPeriod})`, `Scan games (${unscannedInPeriod})`)}
            </button>
          )}
        </div>
      ) : sessionComplete ? (
        <div className="card" style={{ maxWidth: 620, margin: '10px auto', textAlign: 'center', padding: 36 }}>
          <div style={{ display: 'inline-flex', padding: 14, borderRadius: 999, background: 'var(--accent-dim)', color: 'var(--accent)', marginBottom: 12 }}>
            <Award size={32} />
          </div>
          <h2 style={{ margin: '0 0 6px' }}>
            {unsolvedCount === 0 && mode === 'unsolved'
              ? t('Allar taktíkur leystar!', 'All tactics solved!')
              : t('Lotu lokið!', 'Session complete!')}
          </h2>

          {(sessionStats.solved > 0 || sessionStats.wrong > 0 || sessionStats.assisted > 0) && (
            <div className="muted" style={{ marginBottom: 14 }}>
              <div>{t('Leystar án hjálpar:', 'Solved cleanly:')} <strong>{sessionStats.solved}</strong></div>
              {sessionStats.assisted > 0 && (
                <div>{t('Leystar með hjálp:', 'Solved with help:')} <strong>{sessionStats.assisted}</strong></div>
              )}
              <div>{t('Með villu:', 'With a mistake:')} <strong>{sessionStats.wrong}</strong></div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            {unsolvedCount > 0 && (
              <button className="btn btn-primary" onClick={() => startFreshSession(false)}>
                <Play size={15} /> {t('Halda áfram', 'Keep going')}
              </button>
            )}
            <button className="btn btn-blue" onClick={() => startFreshSession(true)}>
              <Flame size={15} /> {t('Æfa allar aftur', 'Practise all again')}
            </button>
            {unscannedInPeriod > 0 && !scanning && (
              <button className="btn" onClick={handleStartScan}>
                <Cpu size={15} /> {t(`Skanna fleiri skákir (${unscannedInPeriod})`, `Scan more games (${unscannedInPeriod})`)}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="workspace">
          <div className="board-col">
            {currentPuzzle && (
              <div style={{ width: '100%', maxWidth: 520, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span className="tag tag-muted">
                  {currentPuzzle.color === 'w' ? t('♔ Hvítt á leik', '♔ White to move') : t('♚ Svart á leik', '♚ Black to move')}
                </span>
                {totalMovesInPuzzle > 1 && (
                  <span className="tag tag-blue">
                    {t(`Leikur ${currentPlayerMoveNum} af ${totalMovesInPuzzle}`, `Move ${currentPlayerMoveNum} of ${totalMovesInPuzzle}`)}
                  </span>
                )}
              </div>
            )}

            <Board
              fen={fen}
              orientation={orientation}
              turnColor={turnColor}
              dests={dests}
              movableColor={waitingUser && !puzzleSolved ? orientation : undefined}
              lastMove={lastMove}
              shapes={shapes}
              onMove={handleUserMove}
            />

            {currentPuzzle && (
              <div className="move-crumbs" style={{ justifyContent: 'space-between' }}>
                <span className="muted" style={{ fontSize: '0.82rem' }}>
                  {openingLabel(currentPuzzle.openingName, language)} · {t(`leikur ${currentPuzzle.moveNumber}`, `move ${currentPuzzle.moveNumber}`)}
                </span>
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  {currentPuzzle.timeClass} · {formatTimeAgo(currentPuzzle.endTime * 1000, language)}
                </span>
              </div>
            )}
          </div>

          <div className="drill-side-panel">
            {/* Session stats */}
            <div className="drill-stats-row">
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>{t('Leystar án hjálpar', 'Solved cleanly')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={18} /> {sessionStats.solved}
                </div>
              </div>
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>{t('Með villu', 'With a mistake')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <XCircle size={18} /> {sessionStats.wrong}
                </div>
              </div>
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>{t('Óleystar í síu', 'Unsolved in filter')}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--blue)' }}>
                  {unsolvedCount}
                </div>
              </div>
            </div>

            {/* Feedback banner */}
            <div className={`feedback-banner drill-feedback ${feedback.kind}`}>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{feedback.title[language]}</div>
              {feedback.detail && (
                <div className="muted" style={{ color: 'var(--text)' }}>
                  {feedback.detail[language]}
                </div>
              )}
            </div>

            {/* Action buttons & puzzle metadata */}
            <div className="card drill-actions-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className={`drill-action-buttons ${puzzleSolved ? 'single-action' : ''}`}>
                {puzzleSolved ? (
                  <button
                    className="btn btn-primary"
                    onClick={() => pickNextPuzzle(freePractice)}
                  >
                    {t('Næsta taktík', 'Next tactic')} <ArrowRight size={15} />
                  </button>
                ) : (
                  <>
                    <button className="btn" onClick={() => showAssistance(false)} disabled={!waitingUser}>
                      <Lightbulb size={15} /> {t('Vísbending', 'Hint')}
                    </button>
                    <button className="btn" onClick={() => showAssistance(true)} disabled={!waitingUser}>
                      <Eye size={15} /> {t('Sýna svar', 'Show answer')}
                    </button>
                    <button className="btn" onClick={() => pickNextPuzzle(freePractice)} disabled={!waitingUser}>
                      <SkipForward size={15} /> {t('Sleppa', 'Skip')}
                    </button>
                  </>
                )}
              </div>

              {currentPuzzle && (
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <span className="muted">{t('Þema', 'Motif')}</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {puzzleSolved || motifRevealed || showMotifHint || motifFilter !== 'ALL' ? (
                        currentPuzzle.motifs.map((m) => (
                          <span key={m} className="tag tag-warn">
                            {motifLabel(m, language)}
                          </span>
                        ))
                      ) : (
                        <span className="tag tag-muted">{t('Falið þar til leyst', 'Hidden until solved')}</span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span className="muted">{t('Í skákinni lékst þú', 'In the game you played')}</span>
                    <span className="mono">
                      <span className="tag tag-red">{currentPuzzle.playedSan}</span>{' '}
                      <span className="muted">
                        ({formatEvalPov(currentPuzzle.evalPlayedCp, currentPuzzle.evalPlayedMate)})
                      </span>
                    </span>
                  </div>

                  {puzzleSolved && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                      <span className="muted">{t('Besta lausn', 'Best line')}</span>
                      <span className="mono">
                        <span className="tag tag-green">{currentPuzzle.solutionSan.join(' ')}</span>{' '}
                        <span className="muted">
                          ({formatEvalPov(currentPuzzle.evalBestCp, currentPuzzle.evalBestMate)})
                        </span>
                      </span>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <span className="muted">{t('Staða', 'Status')}</span>
                    {currentProg?.lastCorrect ? (
                      <span className="tag tag-green">{t('Leyst', 'Solved')}</span>
                    ) : currentProg && currentProg.lapses > 0 ? (
                      <span className="tag tag-red">
                        {t(`Til endurtekningar (${currentProg.lapses}× villur)`, `Needs retry (${currentProg.lapses}× missed)`)}
                      </span>
                    ) : (
                      <span className="tag tag-muted">{t('Óleyst', 'Unsolved')}</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    {currentPuzzle.gameUrl ? (
                      <a
                        className="btn btn-sm"
                        href={currentPuzzle.gameUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink size={13} /> {t('Opna upprunalega skák', 'Open original game')}
                      </a>
                    ) : (
                      <span />
                    )}
                    <button
                      className="btn btn-sm"
                      onClick={handleDeleteCurrentPuzzle}
                      title={t('Fjarlægja þessa taktík', 'Remove this tactic')}
                    >
                      <Trash2 size={13} /> {t('Fjarlægja', 'Remove')}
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

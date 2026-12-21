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
  Swords,
  Trash2,
  Undo2,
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
import { createStockfishWorker, type ChessEngine } from '../engine/stockfishWorker';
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
type ContinueMode = 'engine' | 'both';

interface ContinueStep {
  fen: string;
  san?: string;
  lastMove?: [Key, Key];
}

function toPlayerPovEval(
  turn: 'w' | 'b',
  playerColor: 'w' | 'b',
  cp?: number,
  mate?: number,
): { cp?: number; mate?: number } | null {
  if (cp === undefined && mate === undefined) return null;
  if (turn === playerColor) return { cp, mate };
  return {
    cp: cp !== undefined ? -cp : undefined,
    mate: mate !== undefined ? -mate : undefined,
  };
}

function pvUciToSan(startFen: string, pvUci: string[], maxPlies = 5): string[] {
  const chess = new Chess(startFen);
  const out: string[] = [];
  for (let i = 0; i < Math.min(pvUci.length, maxPlies); i++) {
    const uci = pvUci[i];
    if (!uci || uci.length < 4) break;
    try {
      const mv = chess.move({
        from: uci.slice(0, 2) as Square,
        to: uci.slice(2, 4) as Square,
        promotion: (uci[4] as PieceSymbol | undefined) ?? undefined,
      });
      if (!mv) break;
      out.push(mv.san);
    } catch {
      break;
    }
  }
  return out;
}

function describeGameOver(chess: Chess, playerColor: 'w' | 'b'): FeedbackState {
  if (chess.isCheckmate()) {
    const winner = chess.turn() === 'w' ? 'b' : 'w';
    if (winner === playerColor) {
      return {
        kind: 'ok',
        title: bilingual('Mát! Þú vannst stöðuna.', 'Checkmate! You won the position.'),
      };
    }
    return {
      kind: 'warn',
      title: bilingual('Mát — andstæðingur mátaði.', 'Checkmate — opponent delivered mate.'),
    };
  }
  return {
    kind: 'info',
    title: bilingual('Jafntefli!', 'Draw!'),
  };
}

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

  // "Spila lengra" (play on after solving) state
  const [continuing, setContinuing] = useState<boolean>(false);
  const [continueMode, setContinueMode] = useState<ContinueMode>('engine');
  const [continueHistory, setContinueHistory] = useState<ContinueStep[]>([]);
  const [solutionBaseIdx, setSolutionBaseIdx] = useState<number>(0);
  const [engineThinking, setEngineThinking] = useState<boolean>(false);
  const [continueEval, setContinueEval] = useState<{ cp?: number; mate?: number } | null>(null);

  const [feedback, setFeedback] = useState<FeedbackState>({
    kind: 'info',
    title: bilingual('Tilbúið fyrir taktíkæfingar', 'Ready for tactics'),
    detail: bilingual('Finndu besta leikinn úr þinni eigin skák.', 'Find the best move from your own game.'),
  });

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);
  const shownIdsRef = useRef<Set<string>>(new Set());
  const attemptRef = useRef<'perfect' | 'hint' | 'wrong'>('perfect');
  const progressRef = useRef<TacticProgressStore>(tacticProgress);
  progressRef.current = tacticProgress;
  const storeRef = useRef<TacticsStore>(tacticsStore);
  storeRef.current = tacticsStore;

  const mountedRef = useRef<boolean>(true);
  const playEngineRef = useRef<ChessEngine | null>(null);
  const playEnginePromiseRef = useRef<Promise<ChessEngine> | null>(null);
  const playAbortRef = useRef<AbortController | null>(null);
  const playReqIdRef = useRef<number>(0);
  const playedSolutionRef = useRef<ContinueStep[]>([]);
  const continueHistoryRef = useRef<ContinueStep[]>([]);

  useEffect(() => {
    api.getCachedGames().then(setCachedGames).catch(() => setCachedGames([]));
  }, [syncingGames]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      playAbortRef.current?.abort();
      playEngineRef.current?.terminate();
      playEngineRef.current = null;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const cancelPlayEngine = useCallback(() => {
    playReqIdRef.current += 1;
    playAbortRef.current?.abort();
    playAbortRef.current = null;
    setEngineThinking(false);
  }, []);

  const getPlayEngine = useCallback(async (): Promise<ChessEngine> => {
    if (playEngineRef.current) return playEngineRef.current;
    if (!playEnginePromiseRef.current) {
      playEnginePromiseRef.current = createStockfishWorker()
        .then((eng) => {
          if (!mountedRef.current) {
            eng.terminate();
            throw new Error('Component unmounted');
          }
          playEngineRef.current = eng;
          return eng;
        })
        .catch((err) => {
          playEnginePromiseRef.current = null;
          throw err;
        });
    }
    return playEnginePromiseRef.current;
  }, []);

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
    let unseen = 0;
    let done = 0;
    let missed = 0;
    for (const p of filteredPuzzles) {
      const prog = tacticProgress[p.id];
      if (prog) done += 1;
      else unseen += 1;
      if (prog && prog.lapses > 0) missed += 1;
    }
    return { unsolvedCount: unseen, solvedCount: done, missedCount: missed };
  }, [filteredPuzzles, tacticProgress]);

  const buildQueue = useCallback(
    (progSnapshot: TacticProgressStore, practice: boolean): TacticPuzzle[] => {
      const eligible = filteredPuzzles.filter((p) => {
        if (shownIdsRef.current.has(p.id)) return false;
        if (practice || mode === 'all') return true;
        const prog = progSnapshot[p.id];
        if (mode === 'missed') return Boolean(prog && prog.lapses > 0);
        return !prog;
      });

      const scored = eligible.map((p) => {
        const prog = progSnapshot[p.id];
        let priority = p.endTime;
        if (mode === 'missed') {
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
    cancelPlayEngine();
    setCurrentPuzzle(puzzle);
    setSolutionStep(0);
    setPuzzleSolved(false);
    setMotifRevealed(false);
    setContinuing(false);
    setContinueHistory([]);
    setSolutionBaseIdx(0);
    setContinueEval(null);
    continueHistoryRef.current = [];
    const oppLastMove: [Key, Key] | undefined = puzzle.oppLastMoveUci
      ? [puzzle.oppLastMoveUci.slice(0, 2) as Key, puzzle.oppLastMoveUci.slice(2, 4) as Key]
      : undefined;
    playedSolutionRef.current = [{ fen: puzzle.fen, lastMove: oppLastMove }];
    attemptRef.current = 'perfect';
    shownIdsRef.current.add(puzzle.id);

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
        setLastMove(oppLastMove);
        playTone('move', muted);
        setWaitingUser(true);
      }, 170);
    } else {
      setFen(puzzle.fen);
      setLastMove(oppLastMove);
      setShapes([]);
      setWaitingUser(true);
    }
  }, [cancelPlayEngine, muted]);

  const pickNextPuzzle = useCallback(
    (practice: boolean) => {
      cancelPlayEngine();
      const [next] = buildQueue(progressRef.current, practice);
      if (next) {
        loadPuzzle(next);
        return;
      }

      setContinuing(false);
      setSessionComplete(true);
      setCurrentPuzzle(null);
      setWaitingUser(false);
    },
    [buildQueue, cancelPlayEngine, loadPuzzle],
  );

  const startFreshSession = useCallback(
    (enableFreePractice = false) => {
      clearTimer();
      cancelPlayEngine();
      shownIdsRef.current.clear();
      setContinuing(false);
      setFreePractice(enableFreePractice);
      setSessionComplete(false);
      setSessionStats(EMPTY_STATS);
      pickNextPuzzle(enableFreePractice);
    },
    [cancelPlayEngine, pickNextPuzzle],
  );

  useEffect(() => {
    startFreshSession(false);
    return clearTimer;
  }, [mode, motifFilter, kindFilter]);

  useEffect(() => {
    if (filteredPuzzles.length === 0) {
      if (currentPuzzle !== null) {
        clearTimer();
        cancelPlayEngine();
        setContinuing(false);
        setCurrentPuzzle(null);
        setWaitingUser(false);
      }
      shownIdsRef.current.clear();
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

  const handleSkipPuzzle = () => {
    if (!currentPuzzle || !waitingUser) return;
    if (!freePractice && !progressRef.current[currentPuzzle.id]) {
      recordTacticReview(currentPuzzle, 'preview');
    }
    pickNextPuzzle(freePractice);
  };

  const runEngineReply = useCallback(
    async (targetFen: string, playerColor: 'w' | 'b') => {
      cancelPlayEngine();
      const reqId = playReqIdRef.current;
      const controller = new AbortController();
      playAbortRef.current = controller;
      setEngineThinking(true);
      setFeedback({
        kind: 'info',
        title: bilingual('Stockfish hugsar...', 'Stockfish is thinking...'),
      });

      try {
        const engine = await getPlayEngine();
        if (reqId !== playReqIdRef.current) return;

        const res = await engine.evaluate(targetFen, {
          depth: 12,
          multiPv: 1,
          signal: controller.signal,
        });
        if (reqId !== playReqIdRef.current) return;

        const pv1 = res.lines[0];
        const bestUci = pv1?.pvUci[0] || res.bestMove;
        const nextChess = new Chess(targetFen);
        const povEval = toPlayerPovEval(nextChess.turn(), playerColor, pv1?.cp, pv1?.mate);
        if (povEval) setContinueEval(povEval);

        if (!bestUci || bestUci.length < 4) {
          setFeedback(describeGameOver(nextChess, playerColor));
          return;
        }

        const mv = nextChess.move({
          from: bestUci.slice(0, 2) as Square,
          to: bestUci.slice(2, 4) as Square,
          promotion: (bestUci[4] as PieceSymbol | undefined) ?? undefined,
        });
        if (!mv) return;

        const step: ContinueStep = {
          fen: nextChess.fen(),
          san: mv.san,
          lastMove: [mv.from as Key, mv.to as Key],
        };
        const updated = [...continueHistoryRef.current, step];
        continueHistoryRef.current = updated;
        setContinueHistory(updated);
        setFen(nextChess.fen());
        setLastMove(step.lastMove);
        setShapes([]);
        playTone('move', muted);

        if (nextChess.isGameOver()) {
          setFeedback(describeGameOver(nextChess, playerColor));
          return;
        }

        setFeedback({
          kind: 'info',
          title: bilingual(
            `Stockfish lék ${mv.san} — þú átt leik`,
            `Stockfish played ${mv.san} — your turn`,
          ),
          detail: bilingual(
            'Spilaðu áfram til að sjá framhaldið, eða smelltu á „Besta leikur“.',
            'Play on to explore the follow-up, or click “Best move”.',
          ),
        });
      } catch (err) {
        if (!(err instanceof Error && err.name === 'AbortError')) {
          onNotify(
            err instanceof Error
              ? err.message
              : t('Villa kom upp við Stockfish', 'Stockfish error'),
          );
        }
      } finally {
        if (reqId === playReqIdRef.current) {
          setEngineThinking(false);
          playAbortRef.current = null;
        }
      }
    },
    [cancelPlayEngine, getPlayEngine, muted, onNotify, t],
  );

  const handleStartContinue = () => {
    if (!currentPuzzle || !puzzleSolved) return;
    const chess = new Chess(fen);
    if (chess.isGameOver()) return;

    const initialHistory =
      playedSolutionRef.current.length > 0
        ? [...playedSolutionRef.current]
        : [{ fen, lastMove }];
    continueHistoryRef.current = initialHistory;
    setContinueHistory(initialHistory);
    setSolutionBaseIdx(initialHistory.length - 1);
    setContinueMode('engine');
    setContinuing(true);
    setShapes([]);

    if (currentPuzzle.evalBestCp !== undefined || currentPuzzle.evalBestMate !== undefined) {
      setContinueEval({
        cp: currentPuzzle.evalBestCp,
        mate: currentPuzzle.evalBestMate,
      });
    } else {
      setContinueEval(null);
    }

    if (chess.turn() !== currentPuzzle.color) {
      void runEngineReply(fen, currentPuzzle.color);
    } else {
      setFeedback({
        kind: 'info',
        title: bilingual('Þú átt leik — spilaðu áfram', 'Your turn — play on'),
        detail: bilingual(
          'Stockfish svarar sjálfkrafa. Smelltu á „Besta leikur“ ef þú vilt sjá framhaldið.',
          'Stockfish replies automatically. Click “Best move” to see the follow-up.',
        ),
      });
    }
  };

  const handleContinueHint = async () => {
    if (!currentPuzzle || !continuing || engineThinking) return;
    const chess = new Chess(fen);
    if (chess.isGameOver()) return;

    cancelPlayEngine();
    const reqId = playReqIdRef.current;
    const controller = new AbortController();
    playAbortRef.current = controller;
    setEngineThinking(true);
    setFeedback({
      kind: 'info',
      title: bilingual('Stockfish reiknar besta leik...', 'Stockfish is calculating...'),
    });

    try {
      const engine = await getPlayEngine();
      if (reqId !== playReqIdRef.current) return;

      const res = await engine.evaluate(fen, {
        depth: 12,
        multiPv: 1,
        signal: controller.signal,
      });
      if (reqId !== playReqIdRef.current) return;

      const pv1 = res.lines[0];
      const bestUci = pv1?.pvUci[0] || res.bestMove;
      const povEval = toPlayerPovEval(chess.turn(), currentPuzzle.color, pv1?.cp, pv1?.mate);
      if (povEval) setContinueEval(povEval);

      if (!bestUci || bestUci.length < 4) return;
      const pvSan = pvUciToSan(fen, pv1?.pvUci ?? [bestUci], 5);
      const orig = bestUci.slice(0, 2) as Key;
      const dest = bestUci.slice(2, 4) as Key;
      const evalText = povEval ? formatEvalPov(povEval.cp, povEval.mate) : '';

      setShapes([{ orig, dest, brush: 'green' }]);
      setFeedback({
        kind: 'warn',
        title: bilingual(
          `Besta leikur: ${pvSan[0] ?? bestUci}`,
          `Best move: ${pvSan[0] ?? bestUci}`,
        ),
        detail:
          pvSan.length > 1
            ? bilingual(
                `Framhald: ${pvSan.join(' ')}${evalText ? ` (${evalText})` : ''}`,
                `Continuation: ${pvSan.join(' ')}${evalText ? ` (${evalText})` : ''}`,
              )
            : evalText
              ? bilingual(`Mat: ${evalText}`, `Eval: ${evalText}`)
              : undefined,
      });
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        onNotify(
          err instanceof Error
            ? err.message
            : t('Villa kom upp við Stockfish', 'Stockfish error'),
        );
      }
    } finally {
      if (reqId === playReqIdRef.current) {
        setEngineThinking(false);
        playAbortRef.current = null;
      }
    }
  };

  const handleContinueUndo = () => {
    if (!currentPuzzle || !continuing || continueHistoryRef.current.length <= 1) return;
    cancelPlayEngine();

    const next = [...continueHistoryRef.current];
    next.pop();
    if (continueMode === 'engine') {
      while (
        next.length > 1 &&
        new Chess(next[next.length - 1].fen).turn() !== currentPuzzle.color
      ) {
        next.pop();
      }
    }

    const top = next[next.length - 1];
    continueHistoryRef.current = next;
    setContinueHistory(next);
    setFen(top.fen);
    setLastMove(top.lastMove);
    setShapes([]);

    const topChess = new Chess(top.fen);
    if (continueMode === 'engine' && !topChess.isGameOver() && topChess.turn() !== currentPuzzle.color) {
      void runEngineReply(top.fen, currentPuzzle.color);
      return;
    }

    const sideIs = topChess.turn() === 'w' ? 'Hvítt' : 'Svart';
    const sideEn = topChess.turn() === 'w' ? 'White' : 'Black';
    setFeedback({
      kind: 'info',
      title:
        continueMode === 'engine'
          ? bilingual('Til baka — þú átt leik', 'Stepped back — your turn')
          : bilingual(`Til baka — ${sideIs} á leik`, `Stepped back — ${sideEn} to move`),
    });
  };

  const handleJumpToContinueStep = (idx: number) => {
    if (!currentPuzzle || !continuing) return;
    if (idx < 0 || idx >= continueHistoryRef.current.length) return;
    cancelPlayEngine();

    const next = continueHistoryRef.current.slice(0, idx + 1);
    const top = next[next.length - 1];
    continueHistoryRef.current = next;
    setContinueHistory(next);
    setFen(top.fen);
    setLastMove(top.lastMove);
    setShapes([]);

    const topChess = new Chess(top.fen);
    if (topChess.isGameOver()) {
      setFeedback(describeGameOver(topChess, currentPuzzle.color));
      return;
    }
    if (continueMode === 'engine' && topChess.turn() !== currentPuzzle.color) {
      void runEngineReply(top.fen, currentPuzzle.color);
      return;
    }

    const sideIs = topChess.turn() === 'w' ? 'Hvítt' : 'Svart';
    const sideEn = topChess.turn() === 'w' ? 'White' : 'Black';
    setFeedback({
      kind: 'info',
      title:
        continueMode === 'engine'
          ? bilingual('Þú átt leik — spilaðu áfram', 'Your turn — play on')
          : bilingual(`${sideIs} á leik`, `${sideEn} to move`),
    });
  };

  const handleSwitchContinueMode = (nextMode: ContinueMode) => {
    if (!currentPuzzle || !continuing || nextMode === continueMode) return;
    cancelPlayEngine();
    setContinueMode(nextMode);
    setShapes([]);

    const chess = new Chess(fen);
    if (chess.isGameOver()) {
      setFeedback(describeGameOver(chess, currentPuzzle.color));
      return;
    }

    if (nextMode === 'engine') {
      if (chess.turn() !== currentPuzzle.color) {
        void runEngineReply(fen, currentPuzzle.color);
      } else {
        setFeedback({
          kind: 'info',
          title: bilingual('Á móti Stockfish — þú átt leik', 'vs Stockfish — your turn'),
        });
      }
    } else {
      const sideIs = chess.turn() === 'w' ? 'Hvítt' : 'Svart';
      const sideEn = chess.turn() === 'w' ? 'White' : 'Black';
      setFeedback({
        kind: 'info',
        title: bilingual(
          `Báðar hliðar — ${sideIs} á leik`,
          `Both sides — ${sideEn} to move`,
        ),
        detail: bilingual(
          'Þú getur leikið bæði fyrir hvítt og svart til að prófa mismunandi svör.',
          'You can move pieces for both sides to test different replies.',
        ),
      });
    }
  };

  const handleUserMove = (from: Key, to: Key) => {
    if (!currentPuzzle) return;

    // Free continuation after puzzle is solved ("Spila lengra")
    if (continuing) {
      if (engineThinking) return;
      const chess = new Chess(fen);
      if (chess.isGameOver()) return;
      if (continueMode === 'engine' && chess.turn() !== currentPuzzle.color) return;

      let played;
      try {
        played = chess.move({ from: from as Square, to: to as Square, promotion: 'q' });
      } catch {
        return;
      }
      if (!played) return;

      const step: ContinueStep = {
        fen: chess.fen(),
        san: played.san,
        lastMove: [from, to],
      };
      const updated = [...continueHistoryRef.current, step];
      continueHistoryRef.current = updated;
      setContinueHistory(updated);
      setFen(chess.fen());
      setLastMove([from, to]);
      setShapes([]);

      if (chess.isGameOver()) {
        const won = chess.isCheckmate() && chess.turn() !== currentPuzzle.color;
        playTone(won ? 'correct' : 'move', muted);
        setFeedback(describeGameOver(chess, currentPuzzle.color));
        return;
      }

      playTone('move', muted);
      if (continueMode === 'engine' && chess.turn() !== currentPuzzle.color) {
        void runEngineReply(chess.fen(), currentPuzzle.color);
      } else {
        const sideIs = chess.turn() === 'w' ? 'Hvítt' : 'Svart';
        const sideEn = chess.turn() === 'w' ? 'White' : 'Black';
        setFeedback({
          kind: 'info',
          title: bilingual(
            `${played.san} — ${sideIs} á leik`,
            `${played.san} — ${sideEn} to move`,
          ),
        });
      }
      return;
    }

    if (!waitingUser || puzzleSolved) return;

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
      playedSolutionRef.current.push({
        fen: chess.fen(),
        san: played.san,
        lastMove: [from, to],
      });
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
              const oppLastMove: [Key, Key] = [oppMv.from as Key, oppMv.to as Key];
              playedSolutionRef.current.push({
                fen: chess.fen(),
                san: oppMv.san,
                lastMove: oppLastMove,
              });
              setLastMove(oppLastMove);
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

      // Puzzle solved! (Shown once — never queued for automatic repeat.)
      playTone('correct', muted);
      setPuzzleSolved(true);
      setMotifRevealed(true);

      const attempt = attemptRef.current;
      const recalled = attempt === 'perfect';
      if (!freePractice && recalled) {
        recordTacticReview(currentPuzzle, 'perfect');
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
        : bilingual(`Lokið! ${lineStr}`, `Done! ${lineStr}`);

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
  const isBoardGameOver = chessForBoard.isGameOver();
  const canContinueMove =
    continuing &&
    !engineThinking &&
    !isBoardGameOver &&
    (continueMode === 'both' || chessForBoard.turn() === currentPuzzle?.color);
  const dests = useMemo(
    () =>
      (waitingUser && !puzzleSolved) || canContinueMove
        ? getLegalDests(chessForBoard)
        : new Map(),
    [chessForBoard, waitingUser, puzzleSolved, canContinueMove],
  );
  const turnColor = chessForBoard.turn() === 'w' ? 'white' : 'black';
  const orientation = currentPuzzle?.color === 'b' ? 'black' : 'white';
  const movableColor: 'white' | 'black' | 'both' | undefined = continuing
    ? canContinueMove
      ? continueMode === 'both'
        ? 'both'
        : orientation
      : undefined
    : waitingUser && !puzzleSolved
      ? orientation
      : undefined;
  const canPlayOn = puzzleSolved && !continuing && !isBoardGameOver;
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
        ? t('Óskoðaðar taktíkur', 'Unseen tactics')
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
            <div className="lbl">{t('Óskoðaðar', 'Unseen')}</div>
          </div>
          <div className="metric-mini">
            <div className="val" style={{ color: 'var(--blue)' }}>{solvedCount}</div>
            <div className="lbl">{t('Skoðaðar', 'Done')}</div>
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
                  {t('Óskoðaðar', 'Unseen')} · {unsolvedCount}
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
              ? t('Allar taktíkur skoðaðar!', 'All tactics completed!')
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
                  {continuing
                    ? chessForBoard.turn() === 'w'
                      ? t('♔ Hvítt á leik', '♔ White to move')
                      : t('♚ Svart á leik', '♚ Black to move')
                    : currentPuzzle.color === 'w'
                      ? t('♔ Hvítt á leik', '♔ White to move')
                      : t('♚ Svart á leik', '♚ Black to move')}
                </span>
                {continuing ? (
                  <span className="tag tag-blue">
                    {t('Spila lengra', 'Play on')}
                    {continueEval ? ` · ${formatEvalPov(continueEval.cp, continueEval.mate)}` : ''}
                  </span>
                ) : totalMovesInPuzzle > 1 ? (
                  <span className="tag tag-blue">
                    {t(`Leikur ${currentPlayerMoveNum} af ${totalMovesInPuzzle}`, `Move ${currentPlayerMoveNum} of ${totalMovesInPuzzle}`)}
                  </span>
                ) : null}
              </div>
            )}

            <Board
              fen={fen}
              orientation={orientation}
              turnColor={turnColor}
              dests={dests}
              movableColor={movableColor}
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
                <div className="muted" style={{ fontSize: '0.76rem' }}>{t('Óskoðaðar í síu', 'Unseen in filter')}</div>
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
              <div
                className={`drill-action-buttons ${
                  continuing
                    ? ''
                    : puzzleSolved
                      ? canPlayOn
                        ? 'two-actions'
                        : 'single-action'
                      : ''
                }`}
              >
                {continuing ? (
                  <>
                    <button
                      className="btn"
                      onClick={handleContinueHint}
                      disabled={engineThinking || isBoardGameOver}
                    >
                      <Lightbulb size={15} /> {t('Besta leikur', 'Best move')}
                    </button>
                    <button
                      className="btn"
                      onClick={handleContinueUndo}
                      disabled={continueHistory.length <= 1}
                    >
                      <Undo2 size={15} /> {t('Til baka', 'Undo')}
                    </button>
                    <button
                      className="btn btn-primary"
                      onClick={() => pickNextPuzzle(freePractice)}
                    >
                      {t('Næsta taktík', 'Next tactic')} <ArrowRight size={15} />
                    </button>
                  </>
                ) : puzzleSolved ? (
                  <>
                    {canPlayOn && (
                      <button
                        className="btn btn-blue"
                        onClick={handleStartContinue}
                      >
                        <Swords size={15} /> {t('Spila lengra', 'Play on')}
                      </button>
                    )}
                    <button
                      className="btn btn-primary"
                      onClick={() => pickNextPuzzle(freePractice)}
                    >
                      {t('Næsta taktík', 'Next tactic')} <ArrowRight size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <button className="btn" onClick={() => showAssistance(false)} disabled={!waitingUser}>
                      <Lightbulb size={15} /> {t('Vísbending', 'Hint')}
                    </button>
                    <button className="btn" onClick={() => showAssistance(true)} disabled={!waitingUser}>
                      <Eye size={15} /> {t('Sýna svar', 'Show answer')}
                    </button>
                    <button className="btn" onClick={handleSkipPuzzle} disabled={!waitingUser}>
                      <SkipForward size={15} /> {t('Sleppa', 'Skip')}
                    </button>
                  </>
                )}
              </div>

              {continuing && (
                <div
                  style={{
                    borderTop: '1px solid var(--border)',
                    paddingTop: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div className="pill-group">
                      <button
                        className={`pill ${continueMode === 'engine' ? 'active' : ''}`}
                        onClick={() => handleSwitchContinueMode('engine')}
                      >
                        <Cpu size={13} /> {t('Á móti Stockfish', 'vs Stockfish')}
                      </button>
                      <button
                        className={`pill ${continueMode === 'both' ? 'active' : ''}`}
                        onClick={() => handleSwitchContinueMode('both')}
                      >
                        {t('Báðar hliðar', 'Both sides')}
                      </button>
                    </div>
                    {continueHistory.length > solutionBaseIdx + 1 && (
                      <button
                        className="btn btn-sm"
                        onClick={() => handleJumpToContinueStep(solutionBaseIdx)}
                      >
                        <RotateCcw size={13} /> {t('Endurstilla', 'Reset')}
                      </button>
                    )}
                  </div>

                  {continueHistory.length > 1 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="opening-chip"
                        style={{ padding: '2px 7px', fontSize: '0.75rem' }}
                        onClick={() => handleJumpToContinueStep(0)}
                        title={t('Upphafsstaða þrautar', 'Start of puzzle')}
                      >
                        {t('Upphaf', 'Start')}
                      </button>
                      {continueHistory.slice(1).map((step, i) => {
                        const stepIdx = i + 1;
                        const isLast = stepIdx === continueHistory.length - 1;
                        const isPuzzleMove = stepIdx <= solutionBaseIdx;
                        return (
                          <button
                            key={stepIdx}
                            type="button"
                            className={`opening-chip mono ${isLast ? 'active' : ''}`}
                            style={{
                              padding: '2px 7px',
                              fontSize: '0.76rem',
                              opacity: isPuzzleMove ? 0.85 : 1,
                            }}
                            onClick={() => handleJumpToContinueStep(stepIdx)}
                          >
                            {step.san}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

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
                        {t(`Með villu (${currentProg.lapses}×)`, `Missed (${currentProg.lapses}×)`)}
                      </span>
                    ) : currentProg ? (
                      <span className="tag tag-blue">{t('Skoðuð', 'Seen')}</span>
                    ) : (
                      <span className="tag tag-muted">{t('Óskoðuð', 'Unseen')}</span>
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

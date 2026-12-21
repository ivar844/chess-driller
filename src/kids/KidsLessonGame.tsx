import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { ArrowLeft, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { Board } from '../components/Board';
import { getLegalDests } from '../chessUtils';
import { useLanguage, useText } from '../i18n';
import { playKidsSound } from './kidsAudio';
import type { KidsBeltId, KidsLessonPuzzle } from './lessonData';

export interface BeltExamConfig {
  belt: KidsBeltId;
  beltEmoji: string;
  beltNameIs: string;
  beltNameEn: string;
  onPassExam: (belt: KidsBeltId) => void;
}

interface KidsLessonGameProps {
  puzzles: KidsLessonPuzzle[];
  packEmoji: string;
  packTitleIs: string;
  packTitleEn: string;
  completedIds: string[];
  playerName?: string;
  muted: boolean;
  examConfig?: BeltExamConfig;
  onSolved: (puzzleId: string, firstTime: boolean, streak: number) => void;
  onBack: () => void;
}

function applyUciMove(chess: Chess, uci: string) {
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;
  const promo = uci[4] as PieceSymbol | undefined;
  return chess.move({ from, to, promotion: promo ?? 'q' });
}

export function KidsLessonGame({
  puzzles,
  packEmoji,
  packTitleIs,
  packTitleEn,
  completedIds,
  playerName,
  muted,
  examConfig,
  onSolved,
  onBack,
}: KidsLessonGameProps) {
  const t = useText();
  const lang = useLanguage();

  const initialIdx = useMemo(() => {
    if (examConfig) return 0;
    const firstUnfinished = puzzles.findIndex((p) => !completedIds.includes(p.id));
    return firstUnfinished >= 0 ? firstUnfinished : 0;
  }, [puzzles, completedIds, examConfig]);

  const [puzzleIdx, setPuzzleIdx] = useState(initialIdx);
  const puzzle = puzzles[puzzleIdx] ?? puzzles[0];
  const playerColor = puzzle.playerColor ?? 'w';
  const playerSide = playerColor === 'b' ? 'black' : 'white';

  const [currentFen, setCurrentFen] = useState(puzzle.fen);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [waitingUser, setWaitingUser] = useState(!puzzle.setupMoveUci);
  const [solutionStep, setSolutionStep] = useState(0);
  const [solved, setSolved] = useState(false);
  const [hintStep, setHintStep] = useState<0 | 1 | 2>(0);
  const [alertShapes, setAlertShapes] = useState<DrawShape[]>([]);
  const [streak, setStreak] = useState(0);
  const [hadMistake, setHadMistake] = useState(false);
  const [packComplete, setPackComplete] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'neutral' | 'good' | 'oops' | 'win';
    text: string;
  }>({
    kind: 'neutral',
    text: lang === 'en' ? puzzle.promptEn : puzzle.promptIs,
  });

  // Belt exam state
  const [examCleanCount, setExamCleanCount] = useState(0);
  const [examFinished, setExamFinished] = useState(false);

  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const loadPuzzle = useCallback(
    (next: KidsLessonPuzzle, idx: number) => {
      clearTimer();
      setPuzzleIdx(idx);
      setSolutionStep(0);
      setSolved(false);
      setHintStep(0);
      setAlertShapes([]);
      setHadMistake(false);
      setPackComplete(false);
      setLastMove(undefined);
      setFeedback({
        kind: 'neutral',
        text: lang === 'en' ? next.promptEn : next.promptIs,
      });

      if (next.setupMoveUci) {
        setCurrentFen(next.fen);
        setWaitingUser(false);
        const setupUci = next.setupMoveUci;
        timerRef.current = window.setTimeout(() => {
          const c = new Chess(next.fen);
          const mv = applyUciMove(c, setupUci);
          if (mv) {
            setCurrentFen(c.fen());
            setLastMove([mv.from as Key, mv.to as Key]);
            playKidsSound('move', muted);
          }
          setWaitingUser(true);
        }, 420);
      } else {
        setCurrentFen(next.fen);
        setWaitingUser(true);
      }
    },
    [lang, muted],
  );

  useEffect(() => {
    loadPuzzle(puzzle, initialIdx);
    return clearTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dests = useMemo(() => {
    if (solved || !waitingUser) return new Map<Key, Key[]>();
    const c = new Chess(currentFen);
    if (c.turn() !== playerColor) return new Map<Key, Key[]>();
    return getLegalDests(c);
  }, [currentFen, solved, waitingUser]);

  const expectedUci = puzzle.solutionUci[solutionStep];

  const shapes = useMemo<DrawShape[]>(() => {
    const out: DrawShape[] = [];
    if (!solved && waitingUser && solutionStep === 0) {
      if (puzzle.threatArrows) {
        for (const [orig, dest] of puzzle.threatArrows) {
          out.push({ orig, dest, brush: 'red' });
        }
      }
      if (hintStep === 0 && alertShapes.length === 0 && puzzle.focusSquares) {
        for (const sq of puzzle.focusSquares) {
          out.push({ orig: sq, brush: 'yellow' });
        }
      }
    }
    out.push(...alertShapes);
    if (!solved && expectedUci && hintStep >= 1) {
      out.push({ orig: expectedUci.slice(0, 2) as Key, brush: 'green' });
    }
    if (!solved && expectedUci && hintStep >= 2) {
      out.push({
        orig: expectedUci.slice(0, 2) as Key,
        dest: expectedUci.slice(2, 4) as Key,
        brush: 'green',
      });
    }
    return out;
  }, [alertShapes, expectedUci, hintStep, puzzle.focusSquares, puzzle.threatArrows, solutionStep, solved, waitingUser]);

  const playLine = (startFen: string, moves: string[], onDone: () => void) => {
    const chess = new Chess(startFen);
    let index = 0;
    const playNext = () => {
      if (index >= moves.length) {
        onDone();
        return;
      }
      const mv = applyUciMove(chess, moves[index]);
      index += 1;
      if (mv) {
        setCurrentFen(chess.fen());
        setLastMove([mv.from as Key, mv.to as Key]);
        playKidsSound('move', muted);
      }
      timerRef.current = window.setTimeout(playNext, 850);
    };
    timerRef.current = window.setTimeout(playNext, 700);
  };

  const finishPuzzle = (finalFen: string, from: Key, to: Key) => {
    setCurrentFen(finalFen);
    setLastMove([from, to]);
    setAlertShapes([]);
    setSolved(true);
    setWaitingUser(false);
    playKidsSound('win', muted);

    if (puzzle.showLineUci) {
      // Show on the board why the move works
      playLine(finalFen, puzzle.showLineUci, () => undefined);
    }

    const wasClean = !hadMistake && hintStep < 2;
    const nextStreak = wasClean ? streak + 1 : 1;
    setStreak(nextStreak);

    if (examConfig) {
      const nextClean = examCleanCount + (wasClean ? 1 : 0);
      setExamCleanCount(nextClean);
      if (puzzleIdx >= puzzles.length - 1) {
        const passed = nextClean >= Math.min(4, puzzles.length);
        if (passed) {
          examConfig.onPassExam(examConfig.belt);
        }
      }
    }

    const firstTime = !completedIds.includes(puzzle.id);
    const completesPack =
      !examConfig && firstTime && puzzles.every((p) => p.id === puzzle.id || completedIds.includes(p.id));
    setPackComplete(completesPack);

    const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';
    setFeedback({
      kind: 'win',
      text: completesPack
        ? `${lang === 'en' ? puzzle.explainEn : puzzle.explainIs} ${t(
            `🏆 Frábært${nameSuffix}! Þú hefur lokið öllum þrautunum í þessum pakka!`,
            `🏆 Awesome${nameSuffix}! You have finished every puzzle in this pack!`,
          )}`
        : lang === 'en'
          ? puzzle.explainEn
          : puzzle.explainIs,
    });

    onSolved(puzzle.id, firstTime, nextStreak);
  };

  const handleMove = (from: Key, to: Key) => {
    if (solved || !waitingUser) return;

    const chess = new Chess(currentFen);
    let move;
    try {
      move = chess.move({ from: from as Square, to: to as Square, promotion: 'q' });
    } catch {
      return;
    }
    if (!move) return;

    const playedUci = `${move.from}${move.to}${move.promotion ?? ''}`;
    const isFinalStep = solutionStep >= puzzle.solutionUci.length - 1;
    const isMainMatch =
      playedUci === expectedUci ||
      (expectedUci !== undefined && playedUci.slice(0, 4) === expectedUci.slice(0, 4));
    const isAltMatch =
      solutionStep === 0 &&
      Boolean(puzzle.acceptedFirstMoves?.some((u) => u === playedUci || u.slice(0, 4) === playedUci.slice(0, 4)));
    const isImmediateMate = Boolean(puzzle.acceptAnyMate && chess.isCheckmate());

    if (isMainMatch || isAltMatch || isImmediateMate) {
      if (isFinalStep || isImmediateMate) {
        finishPuzzle(chess.fen(), from, to);
        return;
      }

      // Multi-move puzzle: play Black's reply automatically!
      setCurrentFen(chess.fen());
      setLastMove([from, to]);
      setAlertShapes([]);
      setHintStep(0);
      setWaitingUser(false);
      playKidsSound('star', muted);
      setFeedback({
        kind: 'good',
        text: t('Frábær fyrsti leikur!! Kláraðu nú með 2. leik! ⭐', 'Great first move!! Now finish it on move 2! ⭐'),
      });

      const replyUci = puzzle.solutionUci[solutionStep + 1];
      timerRef.current = window.setTimeout(() => {
        const nextChess = new Chess(chess.fen());
        const oppMv = replyUci ? applyUciMove(nextChess, replyUci) : null;
        if (oppMv) {
          setCurrentFen(nextChess.fen());
          setLastMove([oppMv.from as Key, oppMv.to as Key]);
          playKidsSound('move', muted);
        }
        setSolutionStep(solutionStep + 2);
        setWaitingUser(true);
      }, 420);
      return;
    }

    // Wrong move
    const mistake = puzzle.mistakeLines?.find(
      (m) => (m.step ?? 0) === solutionStep && m.move.slice(0, 4) === playedUci.slice(0, 4),
    );
    setHadMistake(true);
    setStreak(0);
    setAlertShapes([]);

    if (mistake) {
      // Show on the board what goes wrong, then put the pieces back
      const fenBefore = currentFen;
      const lastMoveBefore = lastMove;
      playKidsSound('oops', muted);
      setWaitingUser(false);
      setCurrentFen(chess.fen());
      setLastMove([from, to]);
      setFeedback({ kind: 'oops', text: t('Sjáðu hvað gerist á borðinu... 👀', 'Watch what happens on the board... 👀') });
      playLine(chess.fen(), mistake.continuation, () => {
        setFeedback({ kind: 'oops', text: lang === 'en' ? mistake.noteEn : mistake.noteIs });
        timerRef.current = window.setTimeout(() => {
          setCurrentFen(fenBefore);
          setLastMove(lastMoveBefore);
          setWaitingUser(true);
          setFeedback({ kind: 'neutral', text: t('Prófaðu aftur! Finndu betri leik. 💪', 'Try again! Find a better move. 💪') });
        }, 2600);
      });
      return;
    }

    playKidsSound('oops', muted);
    setAlertShapes([{ orig: from, dest: to, brush: 'red' }]);
    setFeedback({
      kind: 'oops',
      text: t(
        'Ekki alveg þessi leikur — hugsaðu aftur eða smelltu á Hjálp! 💡',
        'Not quite that move — try again or tap Hint! 💡',
      ),
    });
  };

  const handleHint = () => {
    if (solved || !waitingUser) return;
    setAlertShapes([]);
    const nextStep: 1 | 2 = hintStep === 0 ? 1 : 2;
    setHintStep(nextStep);
    setFeedback({
      kind: 'neutral',
      text:
        nextStep === 1
          ? lang === 'en'
            ? puzzle.hintEn
            : puzzle.hintIs
          : t('Fylgdu grænu örinni á borðinu! 💡', 'Follow the green arrow on the board! 💡'),
    });
  };

  const findNextUnfinishedIdx = (): number => {
    for (let step = 1; step <= puzzles.length; step++) {
      const idx = (puzzleIdx + step) % puzzles.length;
      if (!completedIds.includes(puzzles[idx].id) && idx !== puzzleIdx) return idx;
    }
    return -1;
  };

  const handleNext = () => {
    if (examConfig && puzzleIdx >= puzzles.length - 1) {
      setExamFinished(true);
      return;
    }
    if (examConfig) {
      loadPuzzle(puzzles[puzzleIdx + 1], puzzleIdx + 1);
      return;
    }
    if (packComplete) {
      onBack();
      return;
    }
    if (puzzleIdx < puzzles.length - 1) {
      loadPuzzle(puzzles[puzzleIdx + 1], puzzleIdx + 1);
      return;
    }
    const unfinishedIdx = findNextUnfinishedIdx();
    if (unfinishedIdx >= 0) {
      loadPuzzle(puzzles[unfinishedIdx], unfinishedIdx);
      return;
    }
    onBack();
  };

  const nextButtonLabel = (): string => {
    if (examConfig) {
      return puzzleIdx < puzzles.length - 1
        ? t('Næsta þraut!', 'Next puzzle!')
        : t('Sjá einkunn prófs! 🏅', 'See belt test result! 🏅');
    }
    if (packComplete) return t('Þú hefur lokið! Velja nýjar þrautir', 'All done! Pick new puzzles');
    if (puzzleIdx < puzzles.length - 1 || findNextUnfinishedIdx() >= 0) return t('Næsta þraut!', 'Next puzzle!');
    return t('Velja nýjar þrautir', 'Pick new puzzles');
  };

  const totalSteps = Math.ceil(puzzle.solutionUci.length / 2);
  const currentStepNum = Math.min(totalSteps, Math.floor(solutionStep / 2) + 1);
  const examPassed = examConfig && examFinished && examCleanCount >= Math.min(4, puzzles.length);

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            {examConfig ? examConfig.beltEmoji : packEmoji}{' '}
            {examConfig
              ? t(`Beltispróf · ${puzzleIdx + 1} / ${puzzles.length}`, `Belt Test · ${puzzleIdx + 1} / ${puzzles.length}`)
              : t(`Þraut ${puzzleIdx + 1} / ${puzzles.length}`, `Puzzle ${puzzleIdx + 1} / ${puzzles.length}`)}
            {totalSteps > 1 && ` · ${t(`Leikur ${currentStepNum}/${totalSteps}`, `Move ${currentStepNum}/${totalSteps}`)}`}
          </span>
          <h2>
            {examConfig
              ? lang === 'en'
                ? examConfig.beltNameEn
                : examConfig.beltNameIs
              : lang === 'en'
                ? puzzle.titleEn
                : puzzle.titleIs}
          </h2>
        </div>

        <div className="kids-streak-badge" title={t('Röð rétta svara', 'Correct streak')}>
          {examConfig ? `✅ ${examCleanCount}/${puzzles.length}` : `🔥 ${streak}`}
        </div>
      </div>

      <div className={`kids-feedback-pill ${feedback.kind}`}>
        <span>{feedback.text}</span>
      </div>

      {examConfig && examFinished ? (
        <div className="kids-exam-summary">
          <div className="kids-exam-emoji">{examPassed ? examConfig.beltEmoji : '💪'}</div>
          <h2>
            {examPassed
              ? t(
                  `TIL HAMINGJU!! Þú náðir ${examConfig.beltNameIs}!! 🎉`,
                  `CONGRATULATIONS!! You earned the ${examConfig.beltNameEn}!! 🎉`,
                )
              : t(
                  `Vel barist! Þú náðir ${examCleanCount} af ${puzzles.length} hreint.`,
                  `Good try! You got ${examCleanCount} of ${puzzles.length} cleanly.`,
                )}
          </h2>
          <p>
            {examPassed
              ? t(
                  `Þú leystir ${examCleanCount} af ${puzzles.length} þrautum án hjálpar og fékkst +5 bónusstjörnur!`,
                  `You solved ${examCleanCount} of ${puzzles.length} puzzles cleanly and earned +5 bonus stars!`,
                )
              : t(
                  'Þú þarft 4 af 5 án villu/örvar til að vinna beltið — prófaðu aftur!',
                  'You need 4 of 5 without mistakes or arrow hints to earn the belt — try again!',
                )}
          </p>
          <div className="kids-exam-actions">
            <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={onBack}>
              {t('Aftur á skákskólann', 'Back to Chess School')}
            </button>
            {!examPassed && (
              <button
                type="button"
                className="kids-btn kids-btn-warn kids-btn-lg"
                onClick={() => {
                  setExamCleanCount(0);
                  setExamFinished(false);
                  loadPuzzle(puzzles[0], 0);
                }}
              >
                <RotateCcw size={19} /> {t('Reyna prófið aftur!', 'Retry belt test!')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="kids-play-area">
          <div className="kids-board-wrap">
            <Board
              fen={currentFen}
              orientation={playerSide}
              turnColor={currentFen.split(' ')[1] === 'b' ? 'black' : 'white'}
              dests={dests}
              movableColor={waitingUser && !solved ? playerSide : undefined}
              lastMove={lastMove}
              shapes={shapes}
              onMove={handleMove}
              size={520}
              animationDuration={150}
            />
            {solved && (
              <div className="kids-confetti-burst" aria-hidden="true">
                {['🎉', '⭐', '✨', '🌟', '🎊', '⭐', '✨', '🎉'].map((em, i) => (
                  <span key={i} className={`kids-confetti-piece p${i}`}>
                    {em}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="kids-side-controls">
            <div className="kids-action-stack">
              {solved && (
                <button
                  type="button"
                  className="kids-btn kids-btn-success kids-btn-lg"
                  onClick={handleNext}
                >
                  {nextButtonLabel()} <ChevronRight size={22} />
                </button>
              )}

              {!solved && (
                <button
                  type="button"
                  className="kids-btn kids-btn-warn kids-btn-lg"
                  disabled={!waitingUser}
                  onClick={handleHint}
                >
                  <Lightbulb size={22} /> {t('Hjálp', 'Hint')}
                </button>
              )}

              <button
                type="button"
                className="kids-btn kids-btn-soft"
                onClick={() => loadPuzzle(puzzle, puzzleIdx)}
              >
                <RotateCcw size={18} /> {t('Byrja aftur', 'Restart')}
              </button>
            </div>

            {!examConfig && (
              <div className="kids-level-picker">
                <div className="kids-picker-label">
                  {packEmoji} {lang === 'en' ? packTitleEn : packTitleIs}
                </div>
                <div className="kids-level-dots">
                  {puzzles.map((p, idx) => {
                    const done = completedIds.includes(p.id);
                    const active = idx === puzzleIdx;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`kids-level-dot ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                        onClick={() => loadPuzzle(p, idx)}
                        title={lang === 'en' ? p.titleEn : p.titleIs}
                      >
                        {done ? '⭐' : idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

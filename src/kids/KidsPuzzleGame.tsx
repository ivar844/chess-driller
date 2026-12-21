import { useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { ArrowLeft, ChevronRight, Dices, Lightbulb, RotateCcw } from 'lucide-react';
import { Board } from '../components/Board';
import { getLegalDests } from '../chessUtils';
import { useLanguage, useText } from '../i18n';
import { playKidsSound } from './kidsAudio';
import {
  findBlackAttackersInPosition,
  findBlackCapturersOfSquare,
  findOpponentMateIn1,
  isFreeCaptureMove,
  PIECE_VALUES,
  pieceNameAccusativeDefiniteIs,
  pieceNameCapDefiniteIs,
  pieceNameEn,
  piecePossessiveAccIs,
  piecePossessiveCapNomIs,
  piecePronounDatIs,
} from './kidsChessHelpers';
import {
  generateRandomFreeFoodPuzzle,
  generateRandomSavePiecePuzzle,
  getCuratedPuzzles,
  type KidsPuzzle,
  type KidsPuzzleKind,
} from './puzzleData';

interface KidsPuzzleGameProps {
  kind: KidsPuzzleKind;
  completedIds: string[];
  playerName?: string;
  muted: boolean;
  onSolved: (puzzleId: string, firstTime: boolean, streak: number) => void;
  onBack: () => void;
}

export function KidsPuzzleGame({
  kind,
  completedIds,
  playerName,
  muted,
  onSolved,
  onBack,
}: KidsPuzzleGameProps) {
  const t = useText();
  const lang = useLanguage();
  const curated = useMemo(() => getCuratedPuzzles(kind), [kind]);

  const initialIdx = useMemo(() => {
    const firstUnfinished = curated.findIndex((p) => !completedIds.includes(p.id));
    return firstUnfinished >= 0 ? firstUnfinished : 0;
  }, [curated, completedIds]);

  const [puzzleIdx, setPuzzleIdx] = useState(initialIdx);
  const [randomPuzzle, setRandomPuzzle] = useState<KidsPuzzle | null>(null);
  const [randomSeq, setRandomSeq] = useState(1);
  const [finished, setFinished] = useState(false);

  const puzzle = randomPuzzle ?? curated[puzzleIdx];

  const [currentFen, setCurrentFen] = useState(puzzle.fen);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [solved, setSolved] = useState(false);
  const [hintStep, setHintStep] = useState<0 | 1 | 2>(0);
  const [alertShapes, setAlertShapes] = useState<DrawShape[]>([]);
  const [streak, setStreak] = useState(0);
  const [hadMistake, setHadMistake] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'neutral' | 'oops' | 'win';
    text: string;
  }>({
    kind: 'neutral',
    text: lang === 'en' ? puzzle.promptEn : puzzle.promptIs,
  });

  const startPuzzle = (next: KidsPuzzle, nextIdx?: number, isRandom = false) => {
    if (isRandom) {
      setRandomPuzzle(next);
    } else {
      setRandomPuzzle(null);
      if (nextIdx !== undefined) setPuzzleIdx(nextIdx);
    }
    setCurrentFen(next.fen);
    setLastMove(undefined);
    setSolved(false);
    setHintStep(0);
    setAlertShapes([]);
    setHadMistake(false);
    setFeedback({
      kind: 'neutral',
      text: lang === 'en' ? next.promptEn : next.promptIs,
    });
  };

  const dests = useMemo(() => {
    if (solved) return new Map<Key, Key[]>();
    return getLegalDests(new Chess(currentFen));
  }, [currentFen, solved]);

  const shapes = useMemo<DrawShape[]>(() => {
    const out: DrawShape[] = [...alertShapes];
    if (!solved && hintStep >= 1) {
      out.push({ orig: puzzle.hintFrom, brush: 'green' });
    }
    if (!solved && hintStep >= 2) {
      out.push({ orig: puzzle.hintFrom, dest: puzzle.hintTo, brush: 'green' });
    }
    return out;
  }, [alertShapes, hintStep, puzzle.hintFrom, puzzle.hintTo, solved]);

  const celebrate = (finalFen: string, from: Key, to: Key, message: string) => {
    setCurrentFen(finalFen);
    setLastMove([from, to]);
    setAlertShapes([]);
    setSolved(true);
    playKidsSound('win', muted);
    const nextStreak = hadMistake ? 1 : streak + 1;
    setStreak(nextStreak);
    setFeedback({ kind: 'win', text: message });
    const firstTime = !completedIds.includes(puzzle.id);
    onSolved(puzzle.id, firstTime, nextStreak);
  };

  const failAttempt = (message: string, arrows: DrawShape[]) => {
    playKidsSound('oops', muted);
    setHadMistake(true);
    setStreak(0);
    setAlertShapes(arrows);
    setFeedback({ kind: 'oops', text: message });
  };

  const handleMove = (from: Key, to: Key) => {
    if (solved) return;
    const chess = new Chess(currentFen);
    const move = chess.move({ from: from as Square, to: to as Square, promotion: 'q' });
    if (!move) return;

    const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';
    if (kind === 'mate-in-1') {
      if (chess.isCheckmate()) {
        celebrate(
          chess.fen(),
          from,
          to,
          t(`SKÁKMÁT${nameSuffix}!! 🎉👑 Glæsilega gert!`, `CHECKMATE${nameSuffix}!! 🎉👑 Amazing job!`),
        );
        return;
      }

      if (chess.inCheck()) {
        // Show where the Black King can escape or who can block/capture
        const escapes = chess.moves({ verbose: true });
        const kingEscape = escapes.find((m) => m.piece === 'k');
        const arrows: DrawShape[] = [];
        if (kingEscape) {
          arrows.push({ orig: kingEscape.from as Key, dest: kingEscape.to as Key, brush: 'yellow' });
        } else if (escapes[0]) {
          arrows.push({ orig: escapes[0].from as Key, dest: escapes[0].to as Key, brush: 'red' });
        }
        failAttempt(
          t(
            'Góð skák! En svarti kóngurinn slapp — reyndu mát í einum leik!',
            'Nice check! But the Black King escaped — try checkmate in one!',
          ),
          arrows,
        );
        return;
      }

      failAttempt(
        t('Ekki alveg mát — reyndu aftur! 💡', 'Not quite checkmate — try again! 💡'),
        [{ orig: from, dest: to, brush: 'red' }],
      );
      return;
    }

    if (kind === 'free-food') {
      if (chess.isCheckmate()) {
        celebrate(
          chess.fen(),
          from,
          to,
          t('SKÁKMÁT!! Enn betra en að taka mann! 🎉👑', 'CHECKMATE!! Even better than capturing a piece! 🎉👑'),
        );
        return;
      }

      const check = isFreeCaptureMove(currentFen, from as Square, to as Square);
      if (check.isFree && check.capturedPiece && check.capturedPiece !== 'p') {
        const nameIs = pieceNameAccusativeDefiniteIs(check.capturedPiece);
        const nameEn = pieceNameEn(check.capturedPiece);
        celebrate(
          chess.fen(),
          from,
          to,
          t(
            `Nammi namm${nameSuffix}!! Þú tókst ${nameIs} ókeypis! 🍕⭐`,
            `Yummy${nameSuffix}!! You captured the ${nameEn} for free! 🍕⭐`,
          ),
        );
        return;
      }

      if (check.allowsMate) {
        failAttempt(
          t(
            'Úps! Ef þú leikur þarna getur svartur gefið þér skákmát! Prófaðu annan leik.',
            'Oops! That lets Black give checkmate! Try another move.',
          ),
          [{ orig: check.allowsMate.from, dest: check.allowsMate.to, brush: 'red' }],
        );
        return;
      }

      if (check.isCapture && !check.isFree && check.recapturer) {
        const capNameIs = pieceNameCapDefiniteIs(check.recapturer.piece);
        const capNameEn = pieceNameEn(check.recapturer.piece);
        failAttempt(
          t(
            `Úps! ${capNameIs} varði þennan mann! Finndu annan sem er ókeypis!`,
            `Oops! The ${capNameEn} defends that piece! Find one that’s free!`,
          ),
          [{ orig: check.recapturer.from, dest: to, brush: 'red' }],
        );
        return;
      }

      failAttempt(
        t(
          'Bíddu aðeins — það er ókeypis svartur maður á borðinu! Finndu hann og dreptu hann!',
          'Hold on — there’s a free Black piece on the board! Find and capture it!',
        ),
        [{ orig: from, dest: to, brush: 'yellow' }],
      );
      return;
    }

    // kind === 'save-piece'
    const mateReply = findOpponentMateIn1(chess.fen());
    if (mateReply) {
      failAttempt(
        t(
          'Úps! Þessi leikur skilur kónginn þinn eftir í máthættu! Prófaðu annan öruggan reit.',
          'Oops! That move leaves your King open to checkmate! Try another safe square.',
        ),
        [{ orig: mateReply.from, dest: mateReply.to, brush: 'red' }],
      );
      return;
    }

    const endangeredSq = puzzle.endangeredSquare as Square | undefined;
    const blackReplies = chess.moves({ verbose: true });

    // Check if the piece we just moved landed on an unsafe square
    const directCapturers = findBlackCapturersOfSquare(chess, to as Square);
    if (directCapturers.length > 0) {
      const worst = directCapturers.reduce((a, b) =>
        PIECE_VALUES[a.piece] < PIECE_VALUES[b.piece] ? a : b,
      );
      // Is the capture losing for White?
      const movedVal = PIECE_VALUES[move.piece];
      // Check if White could recapture after Black takes
      const afterBlack = new Chess(chess.fen());
      afterBlack.move({ from: worst.from as Square, to: to as Square, promotion: 'q' });
      const whiteRecaptures = afterBlack
        .moves({ verbose: true })
        .filter((m) => m.to === to && Boolean(m.captured));

      const netLoss =
        whiteRecaptures.length === 0 ? movedVal : movedVal - PIECE_VALUES[worst.piece];

      if (netLoss > 0) {
        const attIs = pieceNameCapDefiniteIs(worst.piece);
        const attEn = pieceNameEn(worst.piece);
        failAttempt(
          t(
            `Úps! Þar getur ${attIs.toLowerCase()} líka étið manninn þinn! Prófaðu öruggari reit.`,
            `Oops! The ${attEn} can eat your piece there too! Try a safer square.`,
          ),
          [{ orig: worst.from, dest: to, brush: 'red' }],
        );
        return;
      }
    }

    // Check if the endangered piece is STILL left hanging!
    if (endangeredSq && from !== endangeredSq) {
      const stillAttacked = blackReplies.filter(
        (m) => m.to === endangeredSq && Boolean(m.captured),
      );
      if (stillAttacked.length > 0) {
        const targetPiece = chess.get(endangeredSq);
        const worst = stillAttacked.reduce((a, b) =>
          PIECE_VALUES[a.piece] < PIECE_VALUES[b.piece] ? a : b,
        );
        const afterBlack = new Chess(chess.fen());
        afterBlack.move({ from: worst.from as Square, to: endangeredSq, promotion: 'q' });
        const whiteRecaps = afterBlack
          .moves({ verbose: true })
          .filter((m) => m.to === endangeredSq && Boolean(m.captured));
        const targetVal = targetPiece ? PIECE_VALUES[targetPiece.type] : 5;
        const stillLosing =
          whiteRecaps.length === 0 || targetVal > PIECE_VALUES[worst.piece];

        if (stillLosing) {
          const pieceNomIs = targetPiece ? piecePossessiveCapNomIs(targetPiece.type) : 'Maðurinn þinn';
          const pronounIs = targetPiece ? piecePronounDatIs(targetPiece.type) : 'honum';
          const pieceEn = targetPiece ? pieceNameEn(targetPiece.type) : 'piece';
          failAttempt(
            t(
              `Passaðu! ${pieceNomIs} er enn í hættu! Bjargaðu ${pronounIs}!`,
              `Watch out! Your ${pieceEn} is still in danger! Save it!`,
            ),
            [{ orig: worst.from as Key, dest: endangeredSq as Key, brush: 'red' }],
          );
          return;
        }
      }
    }

    // Safe! Piece saved!
    celebrate(
      chess.fen(),
      from,
      to,
      t(`Hjúkk${nameSuffix}!! Þú bjargaðir manninum á öruggan reit! 🛡️⭐`, `Phew${nameSuffix}!! You saved your piece to safety! 🛡️⭐`),
    );
  };

  const handleHint = () => {
    if (solved) return;
    setAlertShapes([]);
    if (kind === 'save-piece' && puzzle.endangeredSquare && hintStep === 0) {
      const attackers = findBlackAttackersInPosition(currentFen, puzzle.endangeredSquare as Square);
      if (attackers.length > 0) {
        setAlertShapes([{ orig: attackers[0].from, dest: puzzle.endangeredSquare, brush: 'red' }]);
        const piece = new Chess(currentFen).get(puzzle.endangeredSquare as Square);
        const targetIs = piece ? piecePossessiveAccIs(piece.type) : 'manninn þinn';
        setFeedback({
          kind: 'neutral',
          text: t(
            `Rauða örin sýnir hver ræðst á ${targetIs}! Smelltu aftur á Hjálp fyrir öruggan reit.`,
            'The red arrow shows who attacks your piece! Tap Hint again for a safe square.',
          ),
        });
        setHintStep(1);
        return;
      }
    }
    const nextStep: 1 | 2 = hintStep === 0 ? 1 : 2;
    setHintStep(nextStep);
    setFeedback({
      kind: 'neutral',
      text:
        nextStep === 1
          ? t('Græni hringurinn sýnir hvaða mann á að færa! 💡', 'The green circle shows which piece to move! 💡')
          : t('Fylgdu grænu örinni! 💡', 'Follow the green arrow! 💡'),
    });
  };

  const handleNext = () => {
    if (randomPuzzle) {
      handleRandom();
      return;
    }
    if (puzzleIdx < curated.length - 1) {
      startPuzzle(curated[puzzleIdx + 1], puzzleIdx + 1, false);
    } else {
      setFinished(true);
    }
  };

  const keepPlayingRandom = () => {
    setFinished(false);
    if (kind === 'free-food' || kind === 'save-piece') {
      handleRandom();
    } else {
      startPuzzle(curated[0], 0, false);
    }
  };

  const handleRandom = () => {
    const seq = randomSeq + 1;
    setRandomSeq(seq);
    const gen =
      kind === 'free-food'
        ? generateRandomFreeFoodPuzzle(seq)
        : kind === 'save-piece'
          ? generateRandomSavePiecePuzzle(seq)
          : null;
    if (gen) {
      startPuzzle(gen, undefined, true);
    } else {
      const pick = Math.floor(Math.random() * curated.length);
      startPuzzle(curated[pick], pick, false);
    }
  };

  const headerMeta =
    kind === 'free-food'
      ? { emoji: '🍕', titleIs: 'Ókeypis matur!', titleEn: 'Free Food!' }
      : kind === 'save-piece'
        ? { emoji: '🛡️', titleIs: 'Bjargaðu manninum!', titleEn: 'Save Your Piece!' }
        : { emoji: '👑', titleIs: 'Mát í 1!', titleEn: 'Mate in 1!' };

  if (finished) {
    const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';
    return (
      <div className="kids-game-screen">
        <div className="kids-hero">
          <h1>🎉 {t(`Þú kláraðir allar þrautirnar${nameSuffix}!`, `You finished all the puzzles${nameSuffix}!`)}</h1>
          <p>{lang === 'en' ? headerMeta.titleEn : headerMeta.titleIs}</p>
        </div>
        <div className="kids-modal-actions">
          <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={onBack}>
            {t('Velja næsta verkefni', 'Pick the next activity')}
          </button>
          <button type="button" className="kids-btn kids-btn-soft" onClick={keepPlayingRandom}>
            <Dices size={18} /> {t('Æfa meira (óvæntar þrautir)', 'Practise more (bonus puzzles)')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            {headerMeta.emoji}{' '}
            {randomPuzzle
              ? t('Óendanleg þraut!', 'Endless puzzle!')
              : t(`Þraut ${puzzleIdx + 1} / ${curated.length}`, `Puzzle ${puzzleIdx + 1} / ${curated.length}`)}
          </span>
          <h2>{lang === 'en' ? headerMeta.titleEn : headerMeta.titleIs}</h2>
        </div>

        <div className="kids-streak-badge" title={t('Röð rétta svara', 'Correct streak')}>
          🔥 {streak}
        </div>
      </div>

      <div className={`kids-feedback-pill ${feedback.kind}`}>
        <span>{feedback.text}</span>
      </div>

      <div className="kids-play-area">
        <div className="kids-board-wrap">
          <Board
            fen={currentFen}
            orientation="white"
            turnColor="white"
            dests={dests}
            movableColor={solved ? undefined : 'white'}
            lastMove={lastMove}
            shapes={shapes}
            onMove={handleMove}
            size={520}
            animationDuration={140}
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
                {t('Næsta þraut!', 'Next puzzle!')} <ChevronRight size={22} />
              </button>
            )}

            {!solved && (
              <button
                type="button"
                className="kids-btn kids-btn-warn kids-btn-lg"
                onClick={handleHint}
              >
                <Lightbulb size={22} /> {t('Hjálp', 'Hint')}
              </button>
            )}

            {(kind === 'free-food' || kind === 'save-piece') && (
              <button
                type="button"
                className="kids-btn kids-btn-purple"
                onClick={handleRandom}
              >
                <Dices size={19} /> {t('Ný óvænt þraut!', 'New random puzzle!')}
              </button>
            )}

            <button
              type="button"
              className="kids-btn kids-btn-soft"
              onClick={() => startPuzzle(puzzle, puzzleIdx, Boolean(randomPuzzle))}
            >
              <RotateCcw size={18} /> {t('Reyna aftur', 'Try again')}
            </button>
          </div>

          <div className="kids-level-picker">
            <div className="kids-picker-label">{t('Velja þraut', 'Pick puzzle')}</div>
            <div className="kids-level-dots">
              {curated.map((p, idx) => {
                const done = completedIds.includes(p.id);
                const active = !randomPuzzle && idx === puzzleIdx;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`kids-level-dot ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                    onClick={() => startPuzzle(p, idx, false)}
                  >
                    {done ? '⭐' : idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

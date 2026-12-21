import { useMemo, useState } from 'react';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { ArrowLeft, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { Board } from '../components/Board';
import { useLanguage, useText } from '../i18n';
import { playKidsSound } from './kidsAudio';
import {
  pieceNameCapDefiniteIs,
  pieceNameEn,
} from './kidsChessHelpers';
import {
  buildStarHuntFen,
  findGuardAttackingSquare,
  findNextSafeHintSquare,
  getAllDangerSquares,
  getHeroMoveSquares,
  guardPieceType,
  keyToCoords,
  STAR_HUNT_LEVELS,
} from './starHuntData';

interface StarHuntGameProps {
  completedIds: string[];
  muted: boolean;
  onCompleteLevel: (levelId: string, firstTime: boolean) => void;
  onBack: () => void;
}

export function StarHuntGame({
  completedIds,
  muted,
  onCompleteLevel,
  onBack,
}: StarHuntGameProps) {
  const t = useText();
  const lang = useLanguage();

  const initialIdx = useMemo(() => {
    const firstUnfinished = STAR_HUNT_LEVELS.findIndex((lvl) => !completedIds.includes(lvl.id));
    return firstUnfinished >= 0 ? firstUnfinished : 0;
  }, [completedIds]);

  const [levelIdx, setLevelIdx] = useState(initialIdx);
  const level = STAR_HUNT_LEVELS[levelIdx];

  const [heroSquare, setHeroSquare] = useState<Key>(level.hero.square);
  const [remainingStars, setRemainingStars] = useState<Key[]>(level.stars);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [dangerArrow, setDangerArrow] = useState<DrawShape | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [feedback, setFeedback] = useState<{
    kind: 'neutral' | 'oops' | 'good' | 'win';
    text: string;
  }>({
    kind: 'neutral',
    text: lang === 'en' ? level.promptEn : level.promptIs,
  });
  const [won, setWon] = useState(false);

  const loadLevel = (idx: number) => {
    const next = STAR_HUNT_LEVELS[idx];
    setLevelIdx(idx);
    setHeroSquare(next.hero.square);
    setRemainingStars(next.stars);
    setLastMove(undefined);
    setDangerArrow(null);
    setHintLevel(0);
    setWon(false);
    setFeedback({
      kind: 'neutral',
      text: lang === 'en' ? next.promptEn : next.promptIs,
    });
  };

  const hero = useMemo(
    () => ({ type: level.hero.type, square: heroSquare }),
    [level.hero.type, heroSquare],
  );

  const activeVictims = useMemo(
    () => (level.victims ?? []).filter((v) => remainingStars.includes(v)),
    [level.victims, remainingStars],
  );

  const fen = useMemo(() => buildStarHuntFen(hero, level.guards, activeVictims), [hero, level.guards, activeVictims]);

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>();
    if (won) return map;
    map.set(heroSquare, getHeroMoveSquares(hero, level.guards, remainingStars, activeVictims));
    return map;
  }, [hero, heroSquare, level.guards, remainingStars, activeVictims, won]);

  const shapes = useMemo<DrawShape[]>(() => {
    const list: DrawShape[] = [];
    if (dangerArrow) {
      list.push(dangerArrow);
    }
    if (hintLevel >= 1 && !won) {
      const dangerSquares = getAllDangerSquares(level.guards);
      for (const sq of dangerSquares) {
        list.push({ orig: sq, brush: 'red' });
      }
    }
    if (hintLevel >= 2 && !won) {
      const nextSafe = findNextSafeHintSquare(hero, level.guards, remainingStars, activeVictims);
      if (nextSafe) {
        list.push({ orig: heroSquare, dest: nextSafe, brush: 'green' });
      }
    }
    return list;
  }, [dangerArrow, hintLevel, hero, heroSquare, level.guards, remainingStars, activeVictims, won]);

  const handleMove = (from: Key, to: Key) => {
    if (won || from !== heroSquare) return;

    const attacker = findGuardAttackingSquare(to, level.guards);
    if (attacker) {
      playKidsSound('oops', muted);
      const attackerNameIs = pieceNameCapDefiniteIs(guardPieceType(attacker));
      const attackerNameEn = pieceNameEn(guardPieceType(attacker));
      setDangerArrow({ orig: attacker.square, dest: to, brush: 'red' });
      setFeedback({
        kind: 'oops',
        text: t(
          `Úps! ${attackerNameIs} vaktaði þennan reit! Prófaðu annan reit.`,
          `Oops! The ${attackerNameEn} guards that square! Try another square.`,
        ),
      });
      return;
    }

    // Safe move!
    setDangerArrow(null);
    setHintLevel(0);
    setHeroSquare(to);
    setLastMove([from, to]);

    const nextStars = remainingStars.includes(to)
      ? remainingStars.filter((s) => s !== to)
      : remainingStars;

    if (remainingStars.includes(to)) {
      setRemainingStars(nextStars);
      if (nextStars.length === 0) {
        setWon(true);
        playKidsSound('win', muted);
        const firstTime = !completedIds.includes(level.id);
        setFeedback({
          kind: 'win',
          text: t('Frábært!! Þú náðir öllum stjörnunum! 🎉⭐', 'Awesome!! You collected all the stars! 🎉⭐'),
        });
        onCompleteLevel(level.id, firstTime);
        return;
      }
      playKidsSound('star', muted);
    } else {
      playKidsSound('move', muted);
    }

    // Check if any remaining star became unreachable (e.g., Pawn marched past a star)
    const nextHint = findNextSafeHintSquare(
      { type: level.hero.type, square: to },
      level.guards,
      nextStars,
      (level.victims ?? []).filter((v) => nextStars.includes(v)),
    );
    if (!nextHint) {
      playKidsSound('oops', muted);
      setFeedback({
        kind: 'oops',
        text: t(
          'Úps! Peðið fór framhjá stjörnu og kemst ekki aftur á bak — smelltu á „Byrja upp á nýtt“!',
          'Oops! Your Pawn marched past a star and can’t go backwards — tap Restart!',
        ),
      });
      return;
    }

    if (remainingStars.includes(to)) {
      setFeedback({
        kind: 'good',
        text: t(
          `Flott! ${nextStars.length} ${nextStars.length === 1 ? 'stjarna' : 'stjörnur'} eftir! ⭐`,
          `Nice! ${nextStars.length} ${nextStars.length === 1 ? 'star' : 'stars'} left! ⭐`,
        ),
      });
    } else {
      setFeedback({
        kind: 'neutral',
        text: t('Öruggur reitur! Haltu áfram að stjörnunum!', 'Safe square! Keep going toward the stars!'),
      });
    }
  };

  const handleHint = () => {
    if (won) return;
    setDangerArrow(null);
    const nextSafe = findNextSafeHintSquare(hero, level.guards, remainingStars, activeVictims);
    if (!nextSafe) {
      setFeedback({
        kind: 'oops',
        text: t(
          'Engin leið er eftir að stjörnunni — smelltu á „Byrja upp á nýtt“!',
          'No path left to the remaining star — tap Restart!',
        ),
      });
      return;
    }
    setHintLevel((prev) => (prev === 0 ? (level.guards.length > 0 ? 1 : 2) : 2));
    if (hintLevel === 0 && level.guards.length > 0) {
      setFeedback({
        kind: 'neutral',
        text: t(
          'Rauðu hringirnir sýna hættulegu reitina! Smelltu aftur á Hjálp fyrir græna ör.',
          'Red circles show dangerous squares! Tap Hint again for a green arrow.',
        ),
      });
    } else {
      setFeedback({
        kind: 'neutral',
        text: t('Fylgdu grænu örinni! 💡', 'Follow the green arrow! 💡'),
      });
    }
  };

  const hasNext = levelIdx < STAR_HUNT_LEVELS.length - 1;

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            ⭐ {t(`Borð ${levelIdx + 1} / ${STAR_HUNT_LEVELS.length}`, `Level ${levelIdx + 1} / ${STAR_HUNT_LEVELS.length}`)}
          </span>
          <h2>{lang === 'en' ? level.titleEn : level.titleIs}</h2>
        </div>

        <div className="kids-star-counter">
          {level.stars.map((sq) => {
            const collected = !remainingStars.includes(sq);
            return (
              <span key={sq} className={`kids-mini-star ${collected ? 'collected' : ''}`}>
                ⭐
              </span>
            );
          })}
        </div>
      </div>

      <div className={`kids-feedback-pill ${feedback.kind}`}>
        <span>{feedback.text}</span>
      </div>

      <div className="kids-play-area">
        <div className="kids-board-wrap">
          <Board
            fen={fen}
            orientation="white"
            turnColor="white"
            dests={dests}
            movableColor={won ? undefined : 'white'}
            lastMove={lastMove}
            shapes={shapes}
            onMove={handleMove}
            size={520}
            animationDuration={150}
          />
          {/* Glowing stars overlay aligned 1:1 with the 8x8 board */}
          <div className="kids-star-overlay" aria-hidden="true">
            {remainingStars.map((sq) => {
              const [file, rank] = keyToCoords(sq);
              const leftPct = file * 12.5;
              const topPct = (7 - rank) * 12.5;
              return (
                <div
                  key={sq}
                  className="kids-board-star"
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                >
                  <span>⭐</span>
                </div>
              );
            })}
          </div>
          {won && (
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
            {won && hasNext && (
              <button
                type="button"
                className="kids-btn kids-btn-success kids-btn-lg"
                onClick={() => loadLevel(levelIdx + 1)}
              >
                {t('Næsta borð!', 'Next level!')} <ChevronRight size={22} />
              </button>
            )}
            {won && !hasNext && (
              <button
                type="button"
                className="kids-btn kids-btn-success kids-btn-lg"
                onClick={() => loadLevel(0)}
              >
                🏆 {t('Spila aftur frá byrjun!', 'Play again from start!')}
              </button>
            )}
            {!won && (
              <button
                type="button"
                className="kids-btn kids-btn-warn kids-btn-lg"
                onClick={handleHint}
              >
                <Lightbulb size={22} /> {t('Hjálp', 'Hint')}
              </button>
            )}
            <button
              type="button"
              className="kids-btn kids-btn-soft"
              onClick={() => loadLevel(levelIdx)}
            >
              <RotateCcw size={18} /> {t('Byrja upp á nýtt', 'Restart')}
            </button>
          </div>

          <div className="kids-level-picker">
            <div className="kids-picker-label">{t('Velja borð', 'Pick level')}</div>
            <div className="kids-level-dots">
              {STAR_HUNT_LEVELS.map((lvl, idx) => {
                const done = completedIds.includes(lvl.id);
                const active = idx === levelIdx;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    className={`kids-level-dot ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                    onClick={() => loadLevel(idx)}
                    title={lang === 'en' ? lvl.titleEn : lvl.titleIs}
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

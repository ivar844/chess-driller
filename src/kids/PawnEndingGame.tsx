import { useEffect, useMemo, useRef, useState } from 'react';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { ArrowLeft, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { Board } from '../components/Board';
import { useLanguage, useText } from '../i18n';
import { playKidsSound } from './kidsAudio';
import {
  applyBlackMove,
  applyWhiteMove,
  bestBlackMove,
  bestWhiteMove,
  evaluateBlackMoves,
  evaluateWhiteMoves,
  hasBlackMoves,
  parseKpkFen,
  squareName,
  toKpkFen,
  type KpkPosition,
} from './pawnEndingEngine';
import { PAWN_ENDING_LEVELS, type PawnEndingLevel } from './pawnEndingLevels';

/** The defender wins the draw after this many moves without losing */
const DEFENDER_MOVES_TO_HOLD = 8;

type Outcome = 'playing' | 'done';

interface PawnEndingGameProps {
  completedIds: string[];
  playerName?: string;
  muted: boolean;
  onSolved: (levelId: string, firstTime: boolean) => void;
  onBack: () => void;
}

function startPosition(level: PawnEndingLevel): KpkPosition {
  return parseKpkFen(level.fen) as KpkPosition;
}

export function PawnEndingGame({ completedIds, playerName, muted, onSolved, onBack }: PawnEndingGameProps) {
  const t = useText();
  const lang = useLanguage();
  const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';

  const firstOpen = PAWN_ENDING_LEVELS.findIndex((l) => !completedIds.includes(l.id));
  const [levelIdx, setLevelIdx] = useState(firstOpen >= 0 ? firstOpen : 0);
  const level = PAWN_ENDING_LEVELS[levelIdx];
  const playerIsWhite = level.mode === 'win';

  const [pos, setPos] = useState<KpkPosition>(() => startPosition(level));
  const [queened, setQueened] = useState(false);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [botThinking, setBotThinking] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>('playing');
  const [hint, setHint] = useState<[Key, Key] | null>(null);
  const [rejected, setRejected] = useState<[Key, Key] | null>(null);
  const [kidMoves, setKidMoves] = useState(0);
  const [boardKey, setBoardKey] = useState(0);
  const [feedback, setFeedback] = useState<{ kind: 'neutral' | 'good' | 'oops' | 'win'; text: string }>({
    kind: 'neutral',
    text: lang === 'en' ? level.introEn : level.introIs,
  });

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const loadLevel = (idx: number) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const next = PAWN_ENDING_LEVELS[idx];
    setLevelIdx(idx);
    setPos(startPosition(next));
    setQueened(false);
    setLastMove(undefined);
    setBotThinking(false);
    setOutcome('playing');
    setHint(null);
    setRejected(null);
    setKidMoves(0);
    setBoardKey((k) => k + 1);
    setFeedback({ kind: 'neutral', text: lang === 'en' ? next.introEn : next.introIs });
  };

  const fen = useMemo(() => toKpkFen(pos, queened ? 'Q' : 'P'), [pos, queened]);

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>();
    if (outcome !== 'playing' || botThinking) return map;
    if (playerIsWhite && pos.whiteToMove) {
      for (const e of evaluateWhiteMoves(pos)) {
        const from = squareName(e.move.from) as Key;
        map.set(from, [...(map.get(from) ?? []), squareName(e.move.to) as Key]);
      }
    } else if (!playerIsWhite && !pos.whiteToMove) {
      const to = evaluateBlackMoves(pos).map((e) => squareName(e.to) as Key);
      map.set(squareName(pos.blackKing) as Key, to);
    }
    return map;
  }, [pos, outcome, botThinking, playerIsWhite]);

  const shapes = useMemo<DrawShape[]>(() => {
    const out: DrawShape[] = [];
    if (hint && outcome === 'playing') out.push({ orig: hint[0], dest: hint[1], brush: 'green' });
    if (rejected && outcome === 'playing') out.push({ orig: rejected[0], dest: rejected[1], brush: 'red' });
    return out;
  }, [hint, rejected, outcome]);

  const finish = (finalPos: KpkPosition, didQueen: boolean) => {
    setPos(finalPos);
    setQueened(didQueen);
    setOutcome('done');
    setBotThinking(false);
    setHint(null);
    playKidsSound('win', muted);
    setFeedback({ kind: 'win', text: lang === 'en' ? level.whyEn : level.whyIs });
    onSolved(level.id, !completedIds.includes(level.id));
  };

  const reject = (from: Key, to: Key, textIs: string, textEn: string) => {
    playKidsSound('oops', muted);
    setRejected([from, to]);
    setBoardKey((k) => k + 1);
    setFeedback({ kind: 'oops', text: t(textIs, textEn) });
  };

  const playWhiteMove = (from: Key, to: Key) => {
    const move = evaluateWhiteMoves(pos).find((e) => squareName(e.move.from) === from && squareName(e.move.to) === to);
    if (!move) {
      setBoardKey((k) => k + 1);
      return;
    }
    if (!move.wins) {
      reject(
        from,
        to,
        'Úps! Þessi leikur missir vinninginn. Prófaðu annan leik eða ýttu á Hjálp! 💡',
        'Oops! That move throws away the win. Try another move or tap Hint! 💡',
      );
      return;
    }

    setRejected(null);
    setHint(null);
    setKidMoves((n) => n + 1);
    setLastMove([from, to]);

    if (move.move.kind === 'promote') {
      finish({ ...pos, pawn: move.move.to, whiteToMove: false }, true);
      return;
    }

    const afterWhite = applyWhiteMove(pos, move.move);
    setPos(afterWhite);
    playKidsSound('move', muted);
    setFeedback({
      kind: 'good',
      text:
        move.move.kind === 'king'
          ? t('Gott! Kóngurinn hjálpar peðinu. ⭐', 'Good! The King helps the pawn. ⭐')
          : t('Peðið er komið lengra! ⭐', 'The pawn moves up! ⭐'),
    });
    setBotThinking(true);

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const reply = bestBlackMove(afterWhite);
      if (reply === null) {
        setBotThinking(false);
        return;
      }
      const afterBlack = applyBlackMove(afterWhite, reply);
      setPos(afterBlack);
      setLastMove([squareName(afterWhite.blackKing) as Key, squareName(reply) as Key]);
      setBotThinking(false);
      playKidsSound('move', muted);
      setFeedback({ kind: 'neutral', text: t('Þú átt leik!', 'Your turn!') });
    }, 520);
  };

  const playBlackMove = (from: Key, to: Key) => {
    const move = evaluateBlackMoves(pos).find((e) => squareName(e.to) === to);
    if (!move || squareName(pos.blackKing) !== from) {
      setBoardKey((k) => k + 1);
      return;
    }
    if (!move.holds) {
      reject(
        from,
        to,
        'Úps! Með þessum leik kemst hvíti kóngurinn framhjá og peðið verður drottning. Prófaðu annan leik! 💡',
        'Oops! With that move the White King gets past and the pawn becomes a Queen. Try another move! 💡',
      );
      return;
    }

    setRejected(null);
    setHint(null);
    const played = kidMoves + 1;
    setKidMoves(played);
    setLastMove([from, to]);
    const afterBlack = applyBlackMove(pos, move.to);

    if (move.captures) {
      finish(afterBlack, false);
      return;
    }

    setPos(afterBlack);
    playKidsSound('move', muted);

    if (played >= DEFENDER_MOVES_TO_HOLD) {
      finish(afterBlack, false);
      return;
    }

    setFeedback({ kind: 'good', text: t('Vel varið! Haltu áfram. ⭐', 'Well defended! Keep going. ⭐') });
    setBotThinking(true);

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const whiteMove = bestWhiteMove(afterBlack);
      if (whiteMove === null) {
        finish(afterBlack, false);
        return;
      }
      const afterWhite = applyWhiteMove(afterBlack, whiteMove);
      setPos(afterWhite);
      setLastMove([squareName(whiteMove.from) as Key, squareName(whiteMove.to) as Key]);
      setBotThinking(false);
      playKidsSound('move', muted);

      if (!hasBlackMoves(afterWhite)) {
        finish(afterWhite, false);
        return;
      }
      setFeedback({ kind: 'neutral', text: t('Þú átt leik!', 'Your turn!') });
    }, 520);
  };

  // In defence levels White moves first when it is White's turn at the start
  useEffect(() => {
    if (level.mode !== 'defend' || !pos.whiteToMove || outcome !== 'playing' || botThinking) return;
    setBotThinking(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const whiteMove = bestWhiteMove(pos);
      if (whiteMove) {
        setPos(applyWhiteMove(pos, whiteMove));
        setLastMove([squareName(whiteMove.from) as Key, squareName(whiteMove.to) as Key]);
      }
      setBotThinking(false);
    }, 520);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelIdx]);

  const handleMove = (from: Key, to: Key) => {
    if (outcome !== 'playing' || botThinking) return;
    if (playerIsWhite) playWhiteMove(from, to);
    else playBlackMove(from, to);
  };

  const askHint = () => {
    if (outcome !== 'playing' || botThinking) return;
    setRejected(null);
    if (playerIsWhite) {
      const best = bestWhiteMove(pos);
      if (!best) return;
      setHint([squareName(best.from) as Key, squareName(best.to) as Key]);
    } else {
      const best = bestBlackMove(pos);
      if (best === null) return;
      setHint([squareName(pos.blackKing) as Key, squareName(best) as Key]);
    }
    setFeedback({ kind: 'neutral', text: `💡 ${lang === 'en' ? level.hintEn : level.hintIs}` });
  };

  const hasNext = levelIdx < PAWN_ENDING_LEVELS.length - 1;

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            {level.mode === 'win' ? '♟️' : '🛡️'} {t('Peðsendatafl', 'Pawn endings')} · {levelIdx + 1} / {PAWN_ENDING_LEVELS.length}
            {' · '}
            {level.mode === 'win' ? t('Þú sækir (hvítt)', 'You attack (White)') : t('Þú ver (svart)', 'You defend (Black)')}
          </span>
          <h2>{lang === 'en' ? level.titleEn : level.titleIs}</h2>
        </div>
      </div>

      <div className={`kids-feedback-pill ${feedback.kind}`}>
        <span>{feedback.text}</span>
      </div>

      <div className="kids-play-area">
        <div className="kids-board-wrap">
          <Board
            key={boardKey}
            fen={fen}
            orientation={playerIsWhite ? 'white' : 'black'}
            turnColor={pos.whiteToMove ? 'white' : 'black'}
            dests={dests}
            movableColor={outcome === 'playing' && !botThinking ? (playerIsWhite ? 'white' : 'black') : undefined}
            lastMove={lastMove}
            shapes={shapes}
            onMove={handleMove}
            size={520}
            animationDuration={150}
          />
          {outcome === 'done' && (
            <div className="kids-confetti-burst" aria-hidden="true">
              {['👑', '🎉', '⭐', '🌟', '🎊', '⭐', '✨', '🎉'].map((em, i) => (
                <span key={i} className={`kids-confetti-piece p${i}`}>
                  {em}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="kids-side-controls">
          <div className="kids-action-stack">
            {outcome === 'done' && hasNext && (
              <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={() => loadLevel(levelIdx + 1)}>
                {t('Næsta þraut!', 'Next level!')} <ChevronRight size={22} />
              </button>
            )}
            {outcome === 'done' && !hasNext && (
              <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={onBack}>
                {t(`Þú kláraðir allt${nameSuffix}! 🏆`, `You finished everything${nameSuffix}! 🏆`)}
              </button>
            )}
            {outcome === 'playing' && (
              <button type="button" className="kids-btn kids-btn-warn kids-btn-lg" disabled={botThinking} onClick={askHint}>
                <Lightbulb size={22} /> {t('Hjálp', 'Hint')}
              </button>
            )}
            <button type="button" className="kids-btn kids-btn-soft" onClick={() => loadLevel(levelIdx)}>
              <RotateCcw size={18} /> {t('Byrja aftur', 'Restart')}
            </button>
          </div>

          <div className="kids-level-picker">
            <div className="kids-picker-label">♟️ {t('Peðsendatöfl', 'Pawn endings')}</div>
            <div className="kids-level-dots">
              {PAWN_ENDING_LEVELS.map((l, idx) => {
                const done = completedIds.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    className={`kids-level-dot ${idx === levelIdx ? 'active' : ''} ${done ? 'done' : ''}`}
                    onClick={() => loadLevel(idx)}
                    title={lang === 'en' ? l.titleEn : l.titleIs}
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

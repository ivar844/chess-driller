import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import type { Key } from 'chessground/types';
import { ArrowLeft, RotateCcw, Undo2 } from 'lucide-react';
import { Board } from '../components/Board';
import { getLegalDests } from '../chessUtils';
import { useLanguage, useText } from '../i18n';
import { playKidsSound } from './kidsAudio';
import { PIECE_VALUES } from './kidsChessHelpers';

export type BossModeId = 'queenRook' | 'ladder' | 'queen' | 'pawnWar';

interface BossConfig {
  id: BossModeId;
  emoji: string;
  nameIs: string;
  nameEn: string;
  bossNameIs: string;
  bossNameEn: string;
  fen: string;
  tipIs: string;
  tipEn: string;
}

export const BOSS_CONFIGS: BossConfig[] = [
  {
    id: 'queenRook',
    emoji: '👑',
    nameIs: 'Drottning + Hrókur',
    nameEn: 'Queen + Rook',
    bossNameIs: 'Kóngurinn Kalli',
    bossNameEn: 'King Carl',
    fen: '4k3/8/8/8/8/8/1Q6/R5K1 w - - 0 1',
    tipIs: 'Auðveldasta mátið! Notaðu drottninguna og hrókinn til skiptis til að ýta kónginum upp á efstu röð (passaðu samt patt!).',
    tipEn: 'The easiest checkmate! Take turns pushing the King to the top edge with your Queen and Rook (watch out for stalemate!).',
  },
  {
    id: 'ladder',
    emoji: '🏰',
    nameIs: 'Stigamát (2 hrókar)',
    nameEn: 'Ladder Mate (2 Rooks)',
    bossNameIs: 'Kóngurinn Kalli',
    bossNameEn: 'King Carl',
    fen: '4k3/8/8/8/8/8/1R6/R5K1 w - - 0 1',
    tipIs: 'Notaðu annan hrókinn til að loka röð og hinn til að ýta kónginum upp í brún!',
    tipEn: 'Use one Rook to block a rank and the other to push the King to the edge!',
  },
  {
    id: 'queen',
    emoji: '👸',
    nameIs: 'Mát með 1 drottningu',
    nameEn: 'Single Queen Mate',
    bossNameIs: 'Kóngurinn Kalli',
    bossNameEn: 'King Carl',
    fen: '4k3/8/8/8/8/8/3Q4/4K3 w - - 0 1',
    tipIs: 'Settu drottninguna í „riddarafjarlægð“ frá svarta kónginum til að þrengja kassann, komdu svo með þinn kóng nær til að hjálpa! Passaðu patt!',
    tipEn: 'Put the Queen a knight’s jump from the Black King to shrink the box, then bring your King close to help! Watch out for stalemate!',
  },
  {
    id: 'pawnWar',
    emoji: '⚔️',
    nameIs: 'Peðastríð!',
    nameEn: 'Pawn War!',
    bossNameIs: 'Peðaherra Palli',
    bossNameEn: 'Pawn Boss Paul',
    fen: '4k3/2ppppp1/8/8/8/8/2PPPPP1/4K3 w - - 0 1',
    tipIs: 'Fyrstur til að koma peði alla leið upp á 8. röð vinnur!',
    tipEn: 'First to march a Pawn all the way to the 8th rank wins!',
  },
];

function squareCenterScore(sq: string): number {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const dist = Math.abs(f - 3.5) + Math.abs(r - 3.5);
  return 7 - dist;
}

function pickFriendlyBotMove(chess: Chess, mode: BossModeId): Move | null {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  if (mode === 'queenRook' || mode === 'ladder' || mode === 'queen') {
    // Capture any undefended White rook/queen if left right next to King
    const captures = moves.filter((m) => Boolean(m.captured));
    if (captures.length > 0) {
      return captures[0];
    }
    // Otherwise stay near the center, with slight playful randomness
    const scored = moves.map((m) => ({
      move: m,
      score: squareCenterScore(m.to) + Math.random() * 1.4,
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored[0].move;
  }

  // Pawn war: playful ~280-friendly bot
  // Never miss promoting if directly available
  const promo = moves.find((m) => Boolean(m.promotion));
  if (promo) return promo;

  const scored = moves.map((m) => {
    let score = Math.random() * 2.5;
    if (m.captured) {
      score += PIECE_VALUES[m.captured] * 2.2;
    }
    if (m.piece === 'p') {
      // Encourage pushing pawns downward (lower rank number for Black)
      const toRank = Number(m.to[1]);
      score += (8 - toRank) * 0.7;
    }
    // Avoid moving King into the very front unless helpful
    if (m.piece === 'k') {
      score -= 0.6;
    }
    return { move: m, score };
  });
  scored.sort((a, b) => b.score - a.score);
  // Sometimes pick 2nd best so a 6-year-old gets fun winning chances!
  const idx = scored.length > 1 && Math.random() < 0.3 ? 1 : 0;
  return scored[idx].move;
}

interface BossBattleGameProps {
  bossWins: { queenRook: number; ladder: number; queen: number; pawnWar: number };
  muted: boolean;
  onWinBoss: (mode: BossModeId) => void;
  onBack: () => void;
}

export function BossBattleGame({
  bossWins,
  muted,
  onWinBoss,
  onBack,
}: BossBattleGameProps) {
  const t = useText();
  const lang = useLanguage();

  const [modeId, setModeId] = useState<BossModeId>('queenRook');
  const config = BOSS_CONFIGS.find((c) => c.id === modeId) ?? BOSS_CONFIGS[0];

  const [history, setHistory] = useState<string[]>([config.fen]);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [botThinking, setBotThinking] = useState(false);
  const [outcome, setOutcome] = useState<'playing' | 'win' | 'draw' | 'lose'>('playing');
  const [feedback, setFeedback] = useState<{
    kind: 'neutral' | 'oops' | 'good' | 'win';
    text: string;
  }>({
    kind: 'neutral',
    text: lang === 'en' ? config.tipEn : config.tipIs,
  });

  const timerRef = useRef<number | null>(null);
  const currentFen = history[history.length - 1];

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const startMode = (nextModeId: BossModeId) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const nextCfg = BOSS_CONFIGS.find((c) => c.id === nextModeId) ?? BOSS_CONFIGS[0];
    setModeId(nextModeId);
    setHistory([nextCfg.fen]);
    setLastMove(undefined);
    setBotThinking(false);
    setOutcome('playing');
    setFeedback({
      kind: 'neutral',
      text: lang === 'en' ? nextCfg.tipEn : nextCfg.tipIs,
    });
  };

  const dests = useMemo(() => {
    if (outcome !== 'playing' || botThinking) return new Map<Key, Key[]>();
    const chess = new Chess(currentFen);
    if (chess.turn() !== 'w') return new Map<Key, Key[]>();
    return getLegalDests(chess);
  }, [currentFen, outcome, botThinking]);

  const handleMove = (from: Key, to: Key) => {
    if (outcome !== 'playing' || botThinking) return;
    const chess = new Chess(currentFen);
    const move = chess.move({ from: from as Square, to: to as Square, promotion: 'q' });
    if (!move) return;

    const afterPlayerFen = chess.fen();
    setLastMove([from, to]);

    // Check Pawn War win (reaching 8th rank!)
    if (modeId === 'pawnWar' && move.promotion) {
      setHistory((prev) => [...prev, afterPlayerFen]);
      setOutcome('win');
      playKidsSound('win', muted);
      setFeedback({
        kind: 'win',
        text: t('ÞÚ VANNST PEÐASTRÍÐIÐ!! 🎉👑 (+3 stjörnur!)', 'YOU WON THE PAWN WAR!! 🎉👑 (+3 stars!)'),
      });
      onWinBoss(modeId);
      return;
    }

    if (chess.isCheckmate()) {
      setHistory((prev) => [...prev, afterPlayerFen]);
      setOutcome('win');
      playKidsSound('win', muted);
      setFeedback({
        kind: 'win',
        text: t('SKÁKMÁT!! ÞÚ SIGRAÐIR BOSSINN!! 🎉🏆 (+3 stjörnur!)', 'CHECKMATE!! YOU BEAT THE BOSS!! 🎉🏆 (+3 stars!)'),
      });
      onWinBoss(modeId);
      return;
    }

    if (chess.isStalemate() || chess.isDraw()) {
      setHistory((prev) => [...prev, afterPlayerFen]);
      setOutcome('draw');
      playKidsSound('oops', muted);
      setFeedback({
        kind: 'oops',
        text: t(
          'Úps! Patt! Svarti kóngurinn komst hvergi án þess að vera í skák. Ýttu á „Til baka“ til að prófa annan leik!',
          'Oops! Stalemate! The Black King has no legal moves. Tap Undo to try a different move!',
        ),
      });
      return;
    }

    playKidsSound(move.captured ? 'capture' : 'move', muted);
    if (chess.inCheck()) {
      setFeedback({
        kind: 'good',
        text: t('Skák! Flott — kóngurinn verður að flýja!', 'Check! Nice — the King has to run!'),
      });
    } else {
      setFeedback({
        kind: 'neutral',
        text: t('Bossinn hugsar...', 'Boss is thinking...'),
      });
    }

    setHistory((prev) => [...prev, afterPlayerFen]);
    setBotThinking(true);

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const botChess = new Chess(afterPlayerFen);
      const reply = pickFriendlyBotMove(botChess, modeId);
      if (!reply) {
        setBotThinking(false);
        return;
      }
      botChess.move(reply);
      const afterBotFen = botChess.fen();
      setHistory((prev) => [...prev, afterBotFen]);
      setLastMove([reply.from as Key, reply.to as Key]);
      setBotThinking(false);

      if (modeId === 'pawnWar' && reply.promotion) {
        setOutcome('lose');
        playKidsSound('oops', muted);
        setFeedback({
          kind: 'oops',
          text: t(
            'Bossinn náði fyrst í mark í þetta sinn! Ýttu á „Til baka“ eða „Spila aftur“!',
            'The Boss reached the other side first this time! Tap Undo or Play again!',
          ),
        });
        return;
      }

      if (botChess.isCheckmate()) {
        setOutcome('lose');
        playKidsSound('oops', muted);
        setFeedback({
          kind: 'oops',
          text: t('Bossinn náði máti! Prófaðu aftur — þú tekur hann næst!', 'The Boss got checkmate! Try again — you’ve got this!'),
        });
        return;
      }

      if (botChess.isInsufficientMaterial() || botChess.isDraw()) {
        setOutcome('draw');
        playKidsSound('oops', muted);
        setFeedback({
          kind: 'oops',
          text: t(
            'Jafntefli! Þú getur ýtt á „Til baka“ til að bjarga manninum þínum!',
            'Draw! You can tap Undo to save your piece!',
          ),
        });
        return;
      }

      if (reply.captured && (modeId === 'queenRook' || modeId === 'ladder' || modeId === 'queen')) {
        playKidsSound('oops', muted);
        setFeedback({
          kind: 'oops',
          text: t(
            'Úps! Kóngurinn át manninn þinn! Ýttu á „Til baka“ til að prófa annan leik!',
            'Oops! The King ate your piece! Tap Undo to try another move!',
          ),
        });
      } else {
        playKidsSound(reply.captured ? 'capture' : 'move', muted);
        setFeedback({
          kind: 'neutral',
          text: t('Þú átt leik!', 'Your turn!'),
        });
      }
    }, 480);
  };

  const handleUndo = () => {
    if (botThinking || history.length <= 1) return;
    // Go back to the previous White-to-move position
    setOutcome('playing');
    setLastMove(undefined);
    setHistory((prev) => {
      let nextLen = prev.length - 1;
      while (nextLen > 1 && new Chess(prev[nextLen - 1]).turn() !== 'w') {
        nextLen -= 1;
      }
      return prev.slice(0, Math.max(1, nextLen));
    });
    setFeedback({
      kind: 'neutral',
      text: t('Fór til baka! Prófaðu annan leik!', 'Moved back! Try another move!'),
    });
  };

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            {config.emoji} {t('Boss-bardagi', 'Boss Battle')} · 🏆 {bossWins[modeId]}
          </span>
          <h2>{lang === 'en' ? config.nameEn : config.nameIs}</h2>
        </div>

        <div className="kids-boss-tag">
          🤖 {lang === 'en' ? config.bossNameEn : config.bossNameIs}
        </div>
      </div>

      <div className="kids-boss-tabs">
        {BOSS_CONFIGS.map((cfg) => (
          <button
            key={cfg.id}
            type="button"
            className={`kids-boss-tab ${cfg.id === modeId ? 'active' : ''}`}
            onClick={() => startMode(cfg.id)}
          >
            <span>{cfg.emoji}</span>
            <span>{lang === 'en' ? cfg.nameEn : cfg.nameIs}</span>
            {bossWins[cfg.id] > 0 && <span className="kids-boss-wins">🏆 {bossWins[cfg.id]}</span>}
          </button>
        ))}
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
            movableColor={outcome === 'playing' && !botThinking ? 'white' : undefined}
            lastMove={lastMove}
            onMove={handleMove}
            size={520}
            animationDuration={150}
          />
          {outcome === 'win' && (
            <div className="kids-confetti-burst" aria-hidden="true">
              {['🏆', '🎉', '⭐', '👑', '🎊', '⭐', '✨', '🎉'].map((em, i) => (
                <span key={i} className={`kids-confetti-piece p${i}`}>
                  {em}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="kids-side-controls">
          <div className="kids-action-stack">
            {outcome !== 'playing' && (
              <button
                type="button"
                className="kids-btn kids-btn-success kids-btn-lg"
                onClick={() => startMode(modeId)}
              >
                <RotateCcw size={20} /> {t('Spila aftur!', 'Play again!')}
              </button>
            )}

            <button
              type="button"
              className="kids-btn kids-btn-warn kids-btn-lg"
              disabled={history.length <= 1 || botThinking}
              onClick={handleUndo}
            >
              <Undo2 size={20} /> {t('Til baka um 1 leik', 'Undo 1 move')}
            </button>

            <button
              type="button"
              className="kids-btn kids-btn-soft"
              onClick={() => startMode(modeId)}
            >
              <RotateCcw size={18} /> {t('Byrja upp á nýtt', 'Restart')}
            </button>
          </div>

          <div className="kids-tip-card">
            <div className="kids-tip-title">💡 {t('Ráð', 'Tip')}</div>
            <p>{lang === 'en' ? config.tipEn : config.tipIs}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

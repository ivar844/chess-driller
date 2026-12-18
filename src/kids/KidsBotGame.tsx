import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { ArrowLeft, Lightbulb, Play, RotateCcw, Shield, Undo2 } from 'lucide-react';
import { Board } from '../components/Board';
import { getLegalDests } from '../chessUtils';
import { createStockfishWorker, type ChessEngine } from '../engine/stockfishWorker';
import { useLanguage, useText } from '../i18n';
import { playKidsSound } from './kidsAudio';
import {
  findOpponentMateIn1,
  PIECE_VALUES,
  pieceNameEn,
  piecePossessiveAccIs,
} from './kidsChessHelpers';

export type KidsBotId = 'palli' | 'runa' | 'benni' | 'halla' | 'mani';

export interface KidsBotProfile {
  id: KidsBotId;
  emoji: string;
  elo: number;
  nameIs: string;
  nameEn: string;
  descIs: string;
  descEn: string;
  /** Depth for Stockfish evaluation */
  depth: number;
  /** Chance to pick a random legal move / blunder (higher = easier) */
  randomChance: number;
  /** MultiPV pool size from Stockfish to pick among */
  multiPv: number;
  /** Probability weights for top-N MultiPV lines */
  lineWeights: number[];
}

export const KIDS_BOTS: KidsBotProfile[] = [
  {
    id: 'palli',
    emoji: '🐣',
    elo: 400,
    nameIs: 'Palli peð',
    nameEn: 'Paul Pawn',
    descIs: 'Vingjarnlegur byrjandi — skilur oft menn eftir óvarða!',
    descEn: 'Friendly beginner — often leaves pieces undefended!',
    depth: 3,
    randomChance: 0.45,
    multiPv: 5,
    lineWeights: [0.1, 0.15, 0.2, 0.25, 0.3],
  },
  {
    id: 'runa',
    emoji: '🦊',
    elo: 600,
    nameIs: 'Rúna riddari',
    nameEn: 'Ruby Knight',
    descIs: 'Spilar skemmtilega byrjun en gerir stundum mistök.',
    descEn: 'Plays fun openings but still makes tactical slips.',
    depth: 4,
    randomChance: 0.22,
    multiPv: 5,
    lineWeights: [0.22, 0.25, 0.23, 0.18, 0.12],
  },
  {
    id: 'benni',
    emoji: '🛡️',
    elo: 800,
    nameIs: 'Benni biskup',
    nameEn: 'Ben Bishop',
    descIs: 'Passar mennina sína vel og tekur ókeypis menn!',
    descEn: 'Guards his pieces well and punishes hanging pieces!',
    depth: 6,
    randomChance: 0.08,
    multiPv: 4,
    lineWeights: [0.42, 0.28, 0.18, 0.12],
  },
  {
    id: 'halla',
    emoji: '🏰',
    elo: 1000,
    nameIs: 'Halla hrókur',
    nameEn: 'Hannah Rook',
    descIs: 'Sterkur keppinautur sem sér gaffla og leppanir!',
    descEn: 'Strong challenger who spots forks and pins!',
    depth: 7,
    randomChance: 0.02,
    multiPv: 3,
    lineWeights: [0.65, 0.25, 0.1],
  },
  {
    id: 'mani',
    emoji: '👑',
    elo: 1200,
    nameIs: 'Meistari Máni',
    nameEn: 'Master Max',
    descIs: 'Alvöru skákmeistari — þarft að einbeita þér til að vinna!',
    descEn: 'True boss challenge — bring your very best chess!',
    depth: 9,
    randomChance: 0,
    multiPv: 2,
    lineWeights: [0.85, 0.15],
  },
];

interface KidsBotGameProps {
  botWins: Record<KidsBotId, number>;
  initialBotId?: KidsBotId;
  muted: boolean;
  onWinBot: (botId: KidsBotId) => void;
  onBack: () => void;
}

function pickWeightedIndex(weights: number[]): number {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let r = Math.random() * sum;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return 0;
}

function pickFallbackMove(chess: Chess, bot: KidsBotProfile): Move | null {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  if (Math.random() < bot.randomChance) {
    return moves[Math.floor(Math.random() * moves.length)];
  }
  const scored = moves.map((m) => {
    let score = Math.random() * (bot.elo <= 600 ? 2.5 : 1.0);
    if (m.captured) score += PIECE_VALUES[m.captured] * 2.5 - PIECE_VALUES[m.piece] * 0.4;
    if (m.san.includes('#')) score += 100;
    else if (m.san.includes('+')) score += 0.8;
    if (m.san === 'O-O' || m.san === 'O-O-O') score += 2.0;
    return { move: m, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].move;
}

interface CoachGuardAlert {
  fenAfterMove: string;
  kind: 'mate' | 'piece';
  piece?: PieceSymbol;
  arrow: { from: Key; to: Key };
}

function findCoachGuardAlert(
  fenAfterPlayerMove: string,
  playerColor: 'w' | 'b',
): CoachGuardAlert | null {
  const mateReply = findOpponentMateIn1(fenAfterPlayerMove);
  if (mateReply) {
    return {
      fenAfterMove: fenAfterPlayerMove,
      kind: 'mate',
      arrow: mateReply,
    };
  }

  const chess = new Chess(fenAfterPlayerMove);
  const oppMoves = chess.moves({ verbose: true });
  let bestLoss = 0;
  let bestAlert: CoachGuardAlert | null = null;

  for (const m of oppMoves) {
    if (!m.captured || m.captured === 'p') continue;
    const victimVal = PIECE_VALUES[m.captured];
    const attackerVal = PIECE_VALUES[m.piece];

    const afterCap = new Chess(fenAfterPlayerMove);
    afterCap.move(m);
    const recaptures = afterCap.moves({ verbose: true }).filter((rm) => rm.to === m.to);
    const isUndefended = recaptures.length === 0;

    const netLoss = isUndefended ? victimVal : Math.max(0, victimVal - attackerVal);
    if (netLoss >= 2 && netLoss > bestLoss && m.color !== playerColor) {
      bestLoss = netLoss;
      bestAlert = {
        fenAfterMove: fenAfterPlayerMove,
        kind: 'piece',
        piece: m.captured,
        arrow: { from: m.from as Key, to: m.to as Key },
      };
    }
  }
  return bestAlert;
}

const START_FEN = new Chess().fen();

export function KidsBotGame({
  botWins,
  initialBotId = 'runa',
  muted,
  onWinBot,
  onBack,
}: KidsBotGameProps) {
  const t = useText();
  const lang = useLanguage();

  const [botId, setBotId] = useState<KidsBotId>(initialBotId);
  const bot = KIDS_BOTS.find((b) => b.id === botId) ?? KIDS_BOTS[1];

  const [playerSide, setPlayerSide] = useState<'w' | 'b'>('w');
  const [coachGuard, setCoachGuard] = useState(true);
  const [history, setHistory] = useState<string[]>([START_FEN]);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [shapes, setShapes] = useState<DrawShape[]>([]);
  const [botThinking, setBotThinking] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [pendingBlunder, setPendingBlunder] = useState<CoachGuardAlert | null>(null);
  const [outcome, setOutcome] = useState<'playing' | 'win' | 'draw' | 'lose'>('playing');
  const [feedback, setFeedback] = useState<{
    kind: 'neutral' | 'good' | 'oops' | 'win';
    text: string;
  }>({
    kind: 'neutral',
    text: lang === 'en' ? bot.descEn : bot.descIs,
  });

  const engineRef = useRef<ChessEngine | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);

  const currentFen = history[history.length - 1];
  const chess = useMemo(() => new Chess(currentFen), [currentFen]);

  // Initialize Stockfish worker in the background
  useEffect(() => {
    let active = true;
    createStockfishWorker()
      .then((eng) => {
        if (!active) {
          eng.terminate();
          return;
        }
        engineRef.current = eng;
      })
      .catch(() => {
        // Fallback heuristic bot works cleanly if WASM fails
      });
    return () => {
      active = false;
      abortRef.current?.abort();
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      engineRef.current?.terminate();
      engineRef.current = null;
    };
  }, []);

  const triggerBotTurn = (fenForBot: string, activeBot: KidsBotProfile, side: 'w' | 'b') => {
    setBotThinking(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const run = async () => {
      let chosenUci: string | null = null;
      const botChess = new Chess(fenForBot);

      if (Math.random() < activeBot.randomChance) {
        const mv = pickFallbackMove(botChess, activeBot);
        if (mv) chosenUci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;
      } else if (engineRef.current) {
        try {
          const res = await engineRef.current.evaluate(fenForBot, {
            depth: activeBot.depth,
            multiPv: activeBot.multiPv,
            signal: controller.signal,
          });
          if (res.lines.length > 0) {
            const weights = activeBot.lineWeights.slice(0, res.lines.length);
            const pick = res.lines[pickWeightedIndex(weights)] ?? res.lines[0];
            chosenUci = pick.pvUci[0] ?? res.bestMove;
          } else {
            chosenUci = res.bestMove;
          }
        } catch {
          if (controller.signal.aborted) return;
        }
      }

      if (controller.signal.aborted) return;

      let applied: Move | null = null;
      if (chosenUci && chosenUci.length >= 4) {
        try {
          applied = botChess.move({
            from: chosenUci.slice(0, 2) as Square,
            to: chosenUci.slice(2, 4) as Square,
            promotion: (chosenUci[4] as PieceSymbol | undefined) ?? 'q',
          });
        } catch {
          applied = null;
        }
      }
      if (!applied) {
        const fb = pickFallbackMove(botChess, activeBot);
        if (fb) applied = botChess.move(fb);
      }

      if (!applied) {
        setBotThinking(false);
        return;
      }

      const nextFen = botChess.fen();
      setHistory((prev) => [...prev, nextFen]);
      setLastMove([applied.from as Key, applied.to as Key]);
      setShapes([]);
      setBotThinking(false);

      if (botChess.isCheckmate()) {
        setOutcome('lose');
        playKidsSound('oops', muted);
        setFeedback({
          kind: 'oops',
          text: t(
            `${activeBot.nameIs} mátaði þig í þetta sinn! Ýttu á Til baka eða reyndu aftur!`,
            `${activeBot.nameEn} checkmated you this time! Tap Undo or try again!`,
          ),
        });
        return;
      }
      if (botChess.isDraw()) {
        setOutcome('draw');
        setFeedback({
          kind: 'neutral',
          text: t('Jafntefli! Vel barist!', 'Draw! Great fight!'),
        });
        return;
      }

      playKidsSound(applied.captured ? 'capture' : 'move', muted);
      if (botChess.turn() === side) {
        setFeedback({
          kind: 'neutral',
          text: botChess.inCheck()
            ? t('SKÁK!! Bjargaðu kónginum þínum!', 'CHECK!! Save your King!')
            : t('Þú átt leik!', 'Your turn!'),
        });
      }
    };

    timerRef.current = window.setTimeout(() => {
      void run();
    }, 360);
  };

  const startNewGame = (nextBotId: KidsBotId, nextSide: 'w' | 'b') => {
    abortRef.current?.abort();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const nextBot = KIDS_BOTS.find((b) => b.id === nextBotId) ?? KIDS_BOTS[1];
    setBotId(nextBotId);
    setPlayerSide(nextSide);
    setHistory([START_FEN]);
    setLastMove(undefined);
    setShapes([]);
    setPendingBlunder(null);
    setOutcome('playing');
    setBotThinking(false);
    setFeedback({
      kind: 'neutral',
      text: lang === 'en' ? nextBot.descEn : nextBot.descIs,
    });
    void engineRef.current?.newGame().catch(() => undefined);

    if (nextSide === 'b') {
      triggerBotTurn(START_FEN, nextBot, 'b');
    }
  };

  const dests = useMemo(() => {
    if (outcome !== 'playing' || botThinking || pendingBlunder !== null || chess.turn() !== playerSide) {
      return new Map<Key, Key[]>();
    }
    return getLegalDests(chess);
  }, [chess, outcome, botThinking, pendingBlunder, playerSide]);

  const handlePlayerMove = (from: Key, to: Key) => {
    if (outcome !== 'playing' || botThinking || pendingBlunder !== null || chess.turn() !== playerSide) return;
    const nextChess = new Chess(currentFen);
    const move = nextChess.move({ from: from as Square, to: to as Square, promotion: 'q' });
    if (!move) return;

    const afterFen = nextChess.fen();
    setLastMove([from, to]);
    setShapes([]);

    if (nextChess.isCheckmate()) {
      setHistory((prev) => [...prev, afterFen]);
      setOutcome('win');
      playKidsSound('win', muted);
      setFeedback({
        kind: 'win',
        text: t(
          `ÞÚ VANNST ${bot.nameIs.toUpperCase()}!! 🎉👑 (+3 stjörnur!)`,
          `YOU BEAT ${bot.nameEn.toUpperCase()}!! 🎉👑 (+3 stars!)`,
        ),
      });
      onWinBot(bot.id);
      return;
    }

    if (nextChess.isDraw()) {
      setHistory((prev) => [...prev, afterFen]);
      setOutcome('draw');
      setFeedback({ kind: 'neutral', text: t('Jafntefli! Frábær skák!', 'Draw! Great game!') });
      return;
    }

    setHistory((prev) => [...prev, afterFen]);

    // Coach Guard: STOP the bot completely and let the kid choose Undo vs Continue!
    if (coachGuard) {
      const alert = findCoachGuardAlert(afterFen, playerSide);
      if (alert) {
        playKidsSound('oops', muted);
        setShapes([{ orig: alert.arrow.from, dest: alert.arrow.to, brush: 'red' }]);
        setPendingBlunder(alert);
        if (alert.kind === 'mate') {
          setFeedback({
            kind: 'oops',
            text: t(
              '🛡️ Þjálfaravörn: Passaðu! Rauða örin sýnir skákmát í næsta leik! Viltu taka leikinn til baka?',
              '🛡️ Coach Guard: Careful! The red arrow shows checkmate on the next move! Take it back?',
            ),
          });
        } else {
          const pieceIs = alert.piece ? piecePossessiveAccIs(alert.piece) : 'manninn þinn';
          const pieceEn = alert.piece ? pieceNameEn(alert.piece) : 'piece';
          setFeedback({
            kind: 'oops',
            text: t(
              `🛡️ Þjálfaravörn: Passaðu! Rauða örin sýnir hvernig ${bot.nameIs} getur étið ${pieceIs}!`,
              `🛡️ Coach Guard: Careful! The red arrow shows how ${bot.nameEn} can capture your ${pieceEn}!`,
            ),
          });
        }
        return;
      }
    }

    playKidsSound(move.captured ? 'capture' : 'move', muted);
    setFeedback({
      kind: 'neutral',
      text: t(`${bot.nameIs} hugsar...`, `${bot.nameEn} is thinking...`),
    });
    triggerBotTurn(afterFen, bot, playerSide);
  };

  const handleContinueAfterBlunder = () => {
    if (!pendingBlunder) return;
    const fenToPlay = pendingBlunder.fenAfterMove;
    setPendingBlunder(null);
    setShapes([]);
    setFeedback({
      kind: 'neutral',
      text: t(`${bot.nameIs} hugsar...`, `${bot.nameEn} is thinking...`),
    });
    triggerBotTurn(fenToPlay, bot, playerSide);
  };

  const minHistoryLen = playerSide === 'b' ? 2 : 1;

  const handleUndo = () => {
    abortRef.current?.abort();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingBlunder) {
      setPendingBlunder(null);
      setShapes([]);
      setLastMove(undefined);
      setHistory((prev) => prev.slice(0, Math.max(minHistoryLen, prev.length - 1)));
      setFeedback({
        kind: 'good',
        text: t('Flott ákvörðun! Prófaðu öruggari leik!', 'Smart choice! Try a safer move!'),
      });
      return;
    }
    if (history.length <= minHistoryLen) return;
    setBotThinking(false);
    setOutcome('playing');
    setShapes([]);
    setLastMove(undefined);
    setHistory((prev) => {
      let nextLen = prev.length - 1;
      while (nextLen > minHistoryLen && new Chess(prev[nextLen - 1]).turn() !== playerSide) {
        nextLen -= 1;
      }
      return prev.slice(0, Math.max(minHistoryLen, nextLen));
    });
    setFeedback({
      kind: 'neutral',
      text: t('Fór til baka! Veldu annan leik.', 'Undid move! Try another move.'),
    });
  };

  const handleHint = async () => {
    if (
      outcome !== 'playing' ||
      botThinking ||
      pendingBlunder !== null ||
      hintLoading ||
      chess.turn() !== playerSide
    ) {
      return;
    }
    setHintLoading(true);
    try {
      let uci: string | null = null;
      if (engineRef.current) {
        const res = await engineRef.current.evaluate(currentFen, { depth: 8, multiPv: 1 });
        uci = res.bestMove;
      } else {
        const mv = pickFallbackMove(chess, KIDS_BOTS[4]);
        if (mv) uci = `${mv.from}${mv.to}`;
      }
      if (uci && uci.length >= 4) {
        setShapes([
          { orig: uci.slice(0, 2) as Key, dest: uci.slice(2, 4) as Key, brush: 'green' },
        ]);
        setFeedback({
          kind: 'good',
          text: t('Græna örin sýnir mjög sterkan leik! 💡', 'The green arrow shows a strong move! 💡'),
        });
      }
    } catch {
      // ignore
    } finally {
      setHintLoading(false);
    }
  };

  const orientation = playerSide === 'w' ? 'white' : 'black';

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            {bot.emoji} {lang === 'en' ? bot.nameEn : bot.nameIs} (~{bot.elo})
          </span>
          <h2>{t('Skákbótar á 5 stigum', '5-Level Chess Bots')}</h2>
        </div>

        <div className="kids-boss-tag">🏆 {botWins[bot.id] ?? 0}</div>
      </div>

      {/* Bot picker tabs */}
      <div className="kids-boss-tabs">
        {KIDS_BOTS.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`kids-boss-tab ${b.id === bot.id ? 'active' : ''}`}
            onClick={() => startNewGame(b.id, playerSide)}
          >
            <span>{b.emoji}</span>
            <span>{lang === 'en' ? b.nameEn : b.nameIs}</span>
            <span className="kids-bot-elo">{b.elo}</span>
            {(botWins[b.id] ?? 0) > 0 && (
              <span className="kids-boss-wins">🏆 {botWins[b.id]}</span>
            )}
          </button>
        ))}
      </div>

      <div className={`kids-feedback-pill ${feedback.kind}`}>
        <span>{feedback.text}</span>
      </div>

      {pendingBlunder && (
        <div className="kids-guard-banner" role="alert">
          <button
            type="button"
            className="kids-btn kids-btn-success kids-btn-lg"
            onClick={handleUndo}
          >
            <Undo2 size={20} /> {t('Taka leikinn til baka', 'Take move back')}
          </button>
          <button
            type="button"
            className="kids-btn kids-btn-soft"
            onClick={handleContinueAfterBlunder}
          >
            <Play size={18} /> {t('Halda samt áfram', 'Keep playing anyway')}
          </button>
        </div>
      )}

      <div className="kids-play-area">
        <div className="kids-board-wrap">
          <Board
            fen={currentFen}
            orientation={orientation}
            turnColor={chess.turn() === 'w' ? 'white' : 'black'}
            dests={dests}
            movableColor={
              outcome === 'playing' && !botThinking && pendingBlunder === null
                ? orientation
                : undefined
            }
            lastMove={lastMove}
            shapes={shapes}
            onMove={handlePlayerMove}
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
                onClick={() => startNewGame(bot.id, playerSide)}
              >
                <RotateCcw size={20} /> {t('Spila aftur!', 'Play again!')}
              </button>
            )}

            <button
              type="button"
              className="kids-btn kids-btn-warn kids-btn-lg"
              disabled={outcome !== 'playing' || botThinking || pendingBlunder !== null || hintLoading}
              onClick={() => void handleHint()}
            >
              <Lightbulb size={20} /> {hintLoading ? '...' : t('Hjálp', 'Hint')}
            </button>

            <button
              type="button"
              className="kids-btn kids-btn-soft"
              disabled={!pendingBlunder && history.length <= minHistoryLen}
              onClick={handleUndo}
            >
              <Undo2 size={18} /> {t('Til baka', 'Undo')}
            </button>

            <button
              type="button"
              className="kids-btn kids-btn-soft"
              onClick={() => startNewGame(bot.id, playerSide)}
            >
              <RotateCcw size={18} /> {t('Ný skák', 'New game')}
            </button>
          </div>

          <div className="kids-tip-card">
            <div className="kids-tip-title">⚙️ {t('Stillingar', 'Options')}</div>
            <div className="kids-bot-options">
              <div className="kids-side-toggle">
                <button
                  type="button"
                  className={`kids-mini-pill ${playerSide === 'w' ? 'active' : ''}`}
                  onClick={() => startNewGame(bot.id, 'w')}
                >
                  ♔ {t('Hvítt', 'White')}
                </button>
                <button
                  type="button"
                  className={`kids-mini-pill ${playerSide === 'b' ? 'active' : ''}`}
                  onClick={() => startNewGame(bot.id, 'b')}
                >
                  ♚ {t('Svart', 'Black')}
                </button>
              </div>

              <label className="kids-coach-toggle">
                <input
                  type="checkbox"
                  checked={coachGuard}
                  onChange={(e) => setCoachGuard(e.target.checked)}
                />
                <Shield size={16} />
                <span>
                  {t('Þjálfaravörn (varar við óvörðum mönnum)', 'Coach Guard (warns about hanging pieces)')}
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

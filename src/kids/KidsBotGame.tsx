import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { ArrowLeft, Flag, Lightbulb, Play, RotateCcw, Shield, Undo2, Users } from 'lucide-react';
import { Board } from '../components/Board';
import { getLegalDests } from '../chessUtils';
import { createStockfishWorker, type ChessEngine } from '../engine/stockfishWorker';
import { useLanguage, useText } from '../i18n';
import { chooseBotMove, pickHeuristicMove } from './botBrain';
import { BOT_MOODS, getBigCaptureFeedback, getBotReaction, type BotEvent } from './botTaunts';
import { playKidsSound } from './kidsAudio';
import { getKidsVariant, KIDS_VARIANTS, type KidsVariantId } from './kidsVariants';
import { MiniVariantGame } from './MiniVariantGame';
import {
  EMPTY_BOT_RECORD,
  BOT_REALMS,
  getKidsBot,
  KIDS_BOTS,
  type KidsBotId,
  type KidsBotProfile,
  type KidsBotRecord,
  withStrengthOf,
} from './kidsBots';
import {
  findOpponentMateIn1,
  PIECE_VALUES,
  pieceNameEn,
  piecePossessiveAccIs,
} from './kidsChessHelpers';

export { KIDS_BOTS } from './kidsBots';
export type { KidsBotId, KidsBotProfile } from './kidsBots';

export type KidsBotMode = 'practice' | 'challenge';
export type KidsBotResult = 'win' | 'loss' | 'draw';

/** A challenge game only counts as a loss/draw record once the kid has made this many moves */
const MIN_MOVES_TO_COUNT = 5;

interface KidsBotGameProps {
  mode: KidsBotMode;
  botWins: Record<KidsBotId, number>;
  botRecords: Record<KidsBotId, KidsBotRecord>;
  initialBotId?: KidsBotId;
  playerName?: string;
  muted: boolean;
  onWinBot: (botId: KidsBotId) => void;
  onChallengeResult: (botId: KidsBotId, result: KidsBotResult) => void;
  onBack: () => void;
  /** Adventure boss fight: one fixed opponent, intro card instead of the opponent picker */
  fixedBot?: { kindIs: string; kindEn: string; emoji: string };
  /** Plays with the strength of this bot instead of the chosen bot's own */
  strengthBotId?: KidsBotId;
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
  mode,
  botWins,
  botRecords,
  initialBotId = 'runa',
  playerName,
  muted,
  onWinBot,
  onChallengeResult,
  onBack,
  fixedBot,
  strengthBotId,
}: KidsBotGameProps) {
  const t = useText();
  const lang = useLanguage();
  const isChallenge = mode === 'challenge';

  const [screen, setScreen] = useState<'pick' | 'play'>('pick');
  const [botId, setBotId] = useState<KidsBotId>(initialBotId);
  const bot = withStrengthOf(getKidsBot(botId), strengthBotId);
  const [variantId, setVariantId] = useState<KidsVariantId>('standard');
  const variant = getKidsVariant(variantId);
  const [playerSide, setPlayerSide] = useState<'w' | 'b'>('w');
  const [coachGuard, setCoachGuard] = useState(true);
  const [history, setHistory] = useState<string[]>([START_FEN]);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [shapes, setShapes] = useState<DrawShape[]>([]);
  const [botThinking, setBotThinking] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [pendingBlunder, setPendingBlunder] = useState<CoachGuardAlert | null>(null);
  const [outcome, setOutcome] = useState<'playing' | 'win' | 'draw' | 'lose'>('playing');
  const [speech, setSpeech] = useState<string | null>(null);
  const [mood, setMood] = useState<string | null>(null);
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
  const playerMovesRef = useRef(0);
  const recordedRef = useRef(false);

  const currentFen = history[history.length - 1];
  const chess = useMemo(() => new Chess(currentFen), [currentFen]);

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
        // Heuristic bots work without WASM
      });
    return () => {
      active = false;
      abortRef.current?.abort();
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      engineRef.current?.terminate();
      engineRef.current = null;
    };
  }, []);

  const say = (profile: KidsBotProfile, event: BotEvent) => {
    setSpeech(getBotReaction(event, profile, lang === 'en' ? 'en' : 'is', playerName));
    setMood(BOT_MOODS[event]);
  };

  const bossIntroSpeech = useMemo(
    () => getBotReaction('start', bot, lang === 'en' ? 'en' : 'is', playerName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bot.id, lang, playerName],
  );

  const recordChallenge = (result: KidsBotResult) => {
    if (!isChallenge || recordedRef.current) return;
    recordedRef.current = true;
    onChallengeResult(bot.id, result);
  };

  /** Leaving a running challenge game after enough moves counts as a loss */
  const abandonGame = () => {
    if (isChallenge && outcome === 'playing' && playerMovesRef.current >= MIN_MOVES_TO_COUNT) {
      recordChallenge('loss');
    }
  };

  const triggerBotTurn = (
    fenForBot: string,
    activeBot: KidsBotProfile,
    side: 'w' | 'b',
    keepPlayerReaction = false,
  ) => {
    setBotThinking(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const run = async () => {
      const engine = engineRef.current;
      const evaluate = engine ? (fen: string, o: Parameters<ChessEngine['evaluate']>[1]) => engine.evaluate(fen, o) : null;
      const chosen = await chooseBotMove(fenForBot, activeBot, evaluate, controller.signal);

      if (controller.signal.aborted) return;

      const botChess = new Chess(fenForBot);
      let applied: Move | null = null;
      if (chosen) {
        try {
          applied = botChess.move({
            from: chosen.from,
            to: chosen.to,
            promotion: chosen.promotion ?? 'q',
          });
        } catch {
          applied = null;
        }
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
        say(activeBot, 'botWin');
        recordChallenge('loss');
        setFeedback({
          kind: 'oops',
          text: isChallenge
            ? t(
                `${activeBot.nameIs} mátaði þig í þetta sinn! Reyndu aftur!`,
                `${activeBot.nameEn} checkmated you this time! Try again!`,
              )
            : t(
                `${activeBot.nameIs} mátaði þig í þetta sinn! Ýttu á Til baka eða reyndu aftur!`,
                `${activeBot.nameEn} checkmated you this time! Tap Undo or try again!`,
              ),
        });
        return;
      }
      if (botChess.isDraw()) {
        setOutcome('draw');
        recordChallenge('draw');
        setFeedback({
          kind: 'neutral',
          text: t('Jafntefli! Vel barist!', 'Draw! Great fight!'),
        });
        return;
      }

      if (botChess.inCheck()) {
        say(activeBot, 'botCheck');
      } else if (applied.captured === 'q' || applied.captured === 'r') {
        say(activeBot, 'gotBig');
      } else if (applied.captured && !keepPlayerReaction && Math.random() < 0.75) {
        say(activeBot, 'gotPiece');
      } else if (!keepPlayerReaction && Math.random() < 0.65) {
        say(activeBot, 'idle');
      }

      playKidsSound(applied.captured ? 'capture' : 'move', muted);
      if (botChess.turn() === side) {
        const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';
        setFeedback({
          kind: 'neutral',
          text: botChess.inCheck()
            ? t(`SKÁK${nameSuffix}!! Bjargaðu kónginum þínum!`, `CHECK${nameSuffix}!! Save your King!`)
            : t(`Þú átt leik${nameSuffix}!`, `Your turn${nameSuffix}!`),
        });
      }
    };

    timerRef.current = window.setTimeout(() => {
      void run();
    }, 360);
  };

  const startNewGame = (nextBotId: KidsBotId, requestedSide?: 'w' | 'b') => {
    abortRef.current?.abort();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const nextBot = withStrengthOf(getKidsBot(nextBotId), strengthBotId);
    const startFen = fixedBot ? START_FEN : variant.fen || START_FEN;
    let nextSide = requestedSide ?? playerSide;
    if (isChallenge) {
      nextSide = Math.random() < 0.5 ? 'w' : 'b';
    }
    playerMovesRef.current = 0;
    recordedRef.current = false;

    if (variant.mini && !fixedBot) {
      setBotId(nextBotId);
      setScreen('play');
      return;
    }

    setScreen('play');
    setBotId(nextBotId);
    setPlayerSide(nextSide);
    setHistory([startFen]);
    setLastMove(undefined);
    setShapes([]);
    setPendingBlunder(null);
    setOutcome('playing');
    setBotThinking(false);
    setMood(null);
    setSpeech(getBotReaction('start', nextBot, lang === 'en' ? 'en' : 'is', playerName));
    setFeedback({
      kind: 'neutral',
      text: lang === 'en' ? nextBot.descEn : nextBot.descIs,
    });
    void engineRef.current?.newGame().catch(() => undefined);

    if (nextSide === 'b') {
      triggerBotTurn(startFen, nextBot, 'b');
    }
  };

  const restartWithSameBot = (requestedSide?: 'w' | 'b') => {
    abandonGame();
    startNewGame(bot.id, requestedSide);
  };

  const leaveToPicker = () => {
    abandonGame();
    abortRef.current?.abort();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setBotThinking(false);
    setScreen('pick');
  };

  const handleBack = () => {
    abandonGame();
    onBack();
  };

  const handleResign = () => {
    if (outcome !== 'playing') return;
    abortRef.current?.abort();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (playerMovesRef.current >= MIN_MOVES_TO_COUNT) {
      recordChallenge('loss');
    }
    setBotThinking(false);
    setOutcome('lose');
    say(bot, 'botWin');
    setFeedback({
      kind: 'oops',
      text: t('Þú gafst upp. Prófaðu aftur!', 'You gave up. Try again!'),
    });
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

    playerMovesRef.current += 1;
    const afterFen = nextChess.fen();
    setLastMove([from, to]);
    setShapes([]);
    setSpeech(null);
    setMood(null);

    if (nextChess.isCheckmate()) {
      const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';
      setHistory((prev) => [...prev, afterFen]);
      setOutcome('win');
      say(bot, 'botLose');
      playKidsSound('win', muted);
      setFeedback({
        kind: 'win',
        text: t(
          `ÞÚ VANNST ${bot.nameIs.toUpperCase()}${nameSuffix}!! 🎉👑`,
          `YOU BEAT ${bot.nameEn.toUpperCase()}${nameSuffix}!! 🎉👑`,
        ),
      });
      if (isChallenge) {
        recordChallenge('win');
      } else {
        onWinBot(bot.id);
      }
      return;
    }

    if (nextChess.isDraw()) {
      setHistory((prev) => [...prev, afterFen]);
      setOutcome('draw');
      recordChallenge('draw');
      setFeedback({ kind: 'neutral', text: t('Jafntefli! Frábær skák!', 'Draw! Great game!') });
      return;
    }

    setHistory((prev) => [...prev, afterFen]);

    if (!isChallenge && coachGuard) {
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

    let keepPlayerReaction = false;
    let captureFeedback: { kind: 'neutral' | 'good'; text: string } = {
      kind: 'neutral',
      text: t(`${bot.nameIs} hugsar...`, `${bot.nameEn} is thinking...`),
    };

    if (move.captured) {
      keepPlayerReaction = true;
      if (move.captured === 'q') {
        say(bot, 'lostQueen');
        captureFeedback = {
          kind: 'good',
          text: getBigCaptureFeedback('q', lang === 'en' ? 'en' : 'is', playerName),
        };
      } else if (move.captured === 'r') {
        say(bot, 'lostRook');
        captureFeedback = {
          kind: 'good',
          text: getBigCaptureFeedback('r', lang === 'en' ? 'en' : 'is', playerName),
        };
      } else {
        say(bot, 'lostPiece');
      }
    } else if (nextChess.inCheck()) {
      keepPlayerReaction = true;
      say(bot, 'playerCheck');
    }

    playKidsSound(move.captured ? 'capture' : 'move', muted);
    setFeedback(captureFeedback);
    triggerBotTurn(afterFen, bot, playerSide, keepPlayerReaction);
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
        const mv = pickHeuristicMove(currentFen, KIDS_BOTS[KIDS_BOTS.length - 1]);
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
  const title = fixedBot
    ? t('Stjórabardagi — engin hjálp!', 'Boss Fight — no help!')
    : isChallenge
    ? t('Alvöru leikur — engin hjálp!', 'Real Game — no help!')
    : t('Skáktölvur með hjálp', 'Chess Bots with Help');
  const record = botRecords[bot.id] ?? EMPTY_BOT_RECORD;

  if (screen === 'pick' && fixedBot) {
    return (
      <div className="kids-game-screen">
        <div className="kids-game-header">
          <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
            <ArrowLeft size={20} /> {t('Til baka', 'Back')}
          </button>
          <div className="kids-level-title">
            <span className="kids-level-badge">
              {fixedBot.emoji} {t(fixedBot.kindIs, fixedBot.kindEn)}
            </span>
            <h2>{t('Stjórabardagi — engin hjálp!', 'Boss Fight — no help!')}</h2>
          </div>
        </div>
        <div className="kids-bot-stage">
          <div className="kids-bot-avatar">{bot.emoji}</div>
          <div className="kids-bot-bubble">{bossIntroSpeech}</div>
        </div>
        <div className="kids-feedback-pill neutral">
          <span>
            {lang === 'en' ? bot.nameEn : bot.nameIs} (~{bot.elo}) — {lang === 'en' ? bot.descEn : bot.descIs}
          </span>
        </div>
        <div className="kids-modal-actions">
          <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={() => startNewGame(bot.id)}>
            <Play size={20} /> {t('Berjast!', 'Fight!')}
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'pick') {
    return (
      <div className="kids-game-screen">
        <div className="kids-game-header">
          <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
            <ArrowLeft size={20} /> {t('Til baka', 'Back')}
          </button>
          <div className="kids-level-title">
            <span className="kids-level-badge">🤖 {t('Veldu andstæðing', 'Choose your opponent')}</span>
            <h2>{title}</h2>
          </div>
          {!isChallenge && (
            <div className="kids-boss-tag">🏆 {Object.values(botWins).reduce((a, b) => a + b, 0)}</div>
          )}
        </div>

        <div className="kids-bot-options">
          <div className="kids-side-toggle">
            {KIDS_VARIANTS.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`kids-mini-pill ${v.id === variantId ? 'active' : ''}`}
                onClick={() => setVariantId(v.id)}
              >
                {v.emoji} {lang === 'en' ? v.nameEn : v.nameIs}
              </button>
            ))}
          </div>
          <div className="kids-feedback-pill neutral">
            <span>{lang === 'en' ? variant.descEn : variant.descIs}</span>
          </div>
        </div>

        <div className="kids-bot-picker">
          {BOT_REALMS.map((realm, realmIdx) => (
            <section key={realm.nameEn} className="kids-realm">
              <h3>
                {realm.emoji} {lang === 'en' ? realm.nameEn : realm.nameIs}
              </h3>
              <div className="kids-realm-grid">
                {KIDS_BOTS.filter((b) => b.realm === realmIdx).map((b) => {
                  const rec = botRecords[b.id] ?? EMPTY_BOT_RECORD;
                  const beaten = isChallenge ? rec.wins : (botWins[b.id] ?? 0);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`kids-bot-card ${b.id === botId ? 'active' : ''}`}
                      onClick={() => startNewGame(b.id)}
                    >
                      <span className="kids-bot-card-emoji">{b.emoji}</span>
                      <span className="kids-bot-card-name">{lang === 'en' ? b.nameEn : b.nameIs}</span>
                      <span className="kids-bot-elo">{b.elo}</span>
                      {beaten > 0 && <span className="kids-boss-wins">🏆 {beaten}</span>}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    );
  }

  if (screen === 'play' && variant.mini && !fixedBot) {
    return (
      <MiniVariantGame
        key={`${variant.mini}-${bot.id}`}
        gameId={variant.mini}
        bot={bot}
        playerName={playerName}
        isChallenge={isChallenge}
        record={botRecords[bot.id] ?? EMPTY_BOT_RECORD}
        muted={muted}
        onWin={() => onWinBot(bot.id)}
        onResult={(result) => onChallengeResult(bot.id, result)}
        onChooseOther={() => setScreen('pick')}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={handleBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            {bot.emoji} {lang === 'en' ? bot.nameEn : bot.nameIs} (~{bot.elo})
          </span>
          <h2>{title}</h2>
        </div>

        <div className="kids-boss-tag">🏆 {isChallenge ? record.wins : (botWins[bot.id] ?? 0)}</div>
      </div>

      <div className="kids-bot-stage">
        <div className={`kids-bot-avatar ${mood ? 'moody' : ''}`}>{mood ?? bot.emoji}</div>
        {speech && <div className="kids-bot-bubble">{speech}</div>}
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
                onClick={() => (fixedBot && outcome === 'win' ? handleBack() : restartWithSameBot())}
              >
                {fixedBot && outcome === 'win' ? (
                  <>🗺️ {t('Áfram á kortið!', 'Back to the map!')}</>
                ) : (
                  <>
                    <RotateCcw size={20} /> {fixedBot ? t('Byrja upp á nýtt', 'Start over') : t('Spila aftur!', 'Play again!')}
                  </>
                )}
              </button>
            )}

            {!isChallenge && (
              <>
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
              </>
            )}

            {isChallenge && outcome === 'playing' && (
              <button type="button" className="kids-btn kids-btn-soft" onClick={handleResign}>
                <Flag size={18} /> {t('Gefast upp', 'Give up')}
              </button>
            )}

            <button type="button" className="kids-btn kids-btn-soft" onClick={() => restartWithSameBot()}>
              <RotateCcw size={18} /> {fixedBot ? t('Byrja upp á nýtt', 'Start over') : t('Ný skák', 'New game')}
            </button>

            {!fixedBot && (
              <button type="button" className="kids-btn kids-btn-soft" onClick={leaveToPicker}>
                <Users size={18} /> {t('Velja annan andstæðing', 'Choose another opponent')}
              </button>
            )}
          </div>

          <div className="kids-tip-card">
            <div className="kids-tip-title">⚙️ {isChallenge ? t('Alvöru leikur', 'Real game') : t('Stillingar', 'Options')}</div>
            {isChallenge ? (
              <p>
                {playerSide === 'w'
                  ? t('Þú spilar hvítt. Engin hjálp, engin afturköllun!', 'You play White. No hints, no take-backs!')
                  : t('Þú spilar svart. Engin hjálp, engin afturköllun!', 'You play Black. No hints, no take-backs!')}
              </p>
            ) : (
              <div className="kids-bot-options">
                <div className="kids-side-toggle">
                  <button
                    type="button"
                    className={`kids-mini-pill ${playerSide === 'w' ? 'active' : ''}`}
                    onClick={() => restartWithSameBot('w')}
                  >
                    ♔ {t('Hvítt', 'White')}
                  </button>
                  <button
                    type="button"
                    className={`kids-mini-pill ${playerSide === 'b' ? 'active' : ''}`}
                    onClick={() => restartWithSameBot('b')}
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

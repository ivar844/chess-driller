import { useEffect, useMemo, useRef, useState } from 'react';
import type { Key } from 'chessground/types';
import { ArrowLeft, RotateCcw, Users } from 'lucide-react';
import { Board } from '../components/Board';
import { useLanguage, useText } from '../i18n';
import { BOT_MOODS, getBotReaction, type BotEvent } from './botTaunts';
import { playKidsSound } from './kidsAudio';
import type { KidsBotProfile, KidsBotRecord } from './kidsBots';
import type { KidsBotResult } from './KidsBotGame';
import { MINI_GAMES, miniDests, miniTurn, pickMiniMove, type MiniGameId } from './miniGames';

/** A game with no kings (pawn race, knight hunt) ends in a draw after this many half-moves */
const MAX_PLIES = 120;

interface MiniVariantGameProps {
  gameId: MiniGameId;
  bot: KidsBotProfile;
  playerName?: string;
  isChallenge: boolean;
  record: KidsBotRecord;
  muted: boolean;
  onWin: () => void;
  onResult: (result: KidsBotResult) => void;
  onChooseOther: () => void;
  onBack: () => void;
}

function countPieces(fen: string): number {
  const board = fen.split(' ')[0];
  let n = 0;
  for (const ch of board) {
    if (ch >= 'a' && ch <= 'z') n += 1;
    else if (ch >= 'A' && ch <= 'Z') n += 1;
  }
  return n;
}

export function MiniVariantGame({ gameId, bot, playerName, isChallenge, record, muted, onWin, onResult, onChooseOther, onBack }: MiniVariantGameProps) {
  const t = useText();
  const lang = useLanguage();
  const rules = MINI_GAMES[gameId];
  const langCode = lang === 'en' ? 'en' : 'is';

  const [history, setHistory] = useState<string[]>([rules.startFen]);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [thinking, setThinking] = useState(false);
  const [outcome, setOutcome] = useState<'playing' | 'win' | 'lose' | 'draw'>('playing');
  const [speech, setSpeech] = useState<string | null>(() => getBotReaction('start', bot, langCode, playerName));
  const [mood, setMood] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const say = (event: BotEvent) => {
    setSpeech(getBotReaction(event, bot, langCode, playerName));
    setMood(BOT_MOODS[event]);
  };

  const fen = history[history.length - 1];

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const rulesText =
    gameId === 'pawns'
      ? t(
          'Peðaskák: bara peð! Sá sem kemur peði fyrst alla leið upp vinnur. Peð étur á ská. Ef þú kemst ekki áfram taparðu.',
          'Pawn chess: only pawns! The first to get a pawn all the way to the other side wins. Pawns capture diagonally. If you cannot move, you lose.',
        )
      : t(
          'Riddaraskák: bara riddarar! Taktu alla riddara andstæðingsins til að vinna. Riddarar fara í L.',
          'Knight chess: only knights! Capture all of your opponent’s knights to win. Knights move in an L.',
        );

  const [message, setMessage] = useState(rulesText);

  const dests = useMemo(() => {
    if (outcome !== 'playing' || thinking || miniTurn(fen) !== 'w') return new Map<Key, Key[]>();
    return miniDests(rules, fen);
  }, [fen, outcome, thinking, rules]);

  const finish = (result: KidsBotResult, plies: string[]) => {
    const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';
    setHistory(plies);
    if (result === 'win') {
      setOutcome('win');
      say('botLose');
      playKidsSound('win', muted);
      setMessage(t(`ÞÚ VANNST ${bot.nameIs.toUpperCase()}${nameSuffix}!! 🎉`, `YOU BEAT ${bot.nameEn.toUpperCase()}${nameSuffix}!! 🎉`));
      if (isChallenge) onResult('win');
      else onWin();
    } else if (result === 'loss') {
      setOutcome('lose');
      say('botWin');
      playKidsSound('oops', muted);
      setMessage(t(`${bot.nameIs} vann í þetta sinn! Reyndu aftur${nameSuffix}!`, `${bot.nameEn} won this time! Try again${nameSuffix}!`));
      if (isChallenge) onResult('loss');
    } else {
      setOutcome('draw');
      setMessage(t('Jafntefli! Vel barist!', 'Draw! Well fought!'));
      if (isChallenge) onResult('draw');
    }
  };

  const handleMove = (from: Key, to: Key) => {
    if (outcome !== 'playing' || thinking) return;
    if (!rules.moves(fen).some((m) => m.from === from && m.to === to)) return;
    const after = rules.apply(fen, { from, to });
    const playerCaptured = countPieces(after) < countPieces(fen);
    const plies = [...history, after];
    setLastMove([from, to]);
    playKidsSound(playerCaptured ? 'capture' : 'move', muted);

    const won = rules.winner(after);
    if (won) {
      finish(won === 'w' ? 'win' : 'loss', plies);
      return;
    }
    if (plies.length > MAX_PLIES) {
      finish('draw', plies);
      return;
    }

    if (playerCaptured) {
      say('lostPiece');
    }

    setHistory(plies);
    setThinking(true);
    setMessage(t(`${bot.nameIs} hugsar...`, `${bot.nameEn} is thinking...`));
    timerRef.current = window.setTimeout(() => {
      const reply = pickMiniMove(rules, after, bot.elo);
      if (!reply) {
        finish('win', plies);
        setThinking(false);
        return;
      }
      const next = rules.apply(after, reply);
      const botCaptured = countPieces(next) < countPieces(after);
      const botPlies = [...plies, next];
      setLastMove([reply.from, reply.to]);
      setThinking(false);
      const botWon = rules.winner(next);
      if (botWon) {
        finish(botWon === 'w' ? 'win' : 'loss', botPlies);
        return;
      }
      if (botPlies.length > MAX_PLIES) {
        finish('draw', botPlies);
        return;
      }
      if (botCaptured && !playerCaptured) {
        say('gotPiece');
      } else if (!playerCaptured && Math.random() < 0.65) {
        say('idle');
      }
      setHistory(botPlies);
      const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';
      setMessage(t(`Þú átt leik${nameSuffix}!`, `Your turn${nameSuffix}!`));
    }, 450);
  };

  const restart = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setHistory([rules.startFen]);
    setLastMove(undefined);
    setThinking(false);
    setOutcome('playing');
    setMood(null);
    setSpeech(getBotReaction('start', bot, langCode, playerName));
    setMessage(rulesText);
  };

  const title = gameId === 'pawns' ? t('Peðaskák', 'Pawn chess') : t('Riddaraskák', 'Knight chess');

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
          <h2>{title}</h2>
        </div>
        <div className="kids-boss-tag">🏆 {record.wins}</div>
      </div>

      <div className="kids-bot-stage">
        <div className={`kids-bot-avatar ${mood ? 'moody' : ''}`}>{mood ?? bot.emoji}</div>
        {speech && <div className="kids-bot-bubble">{speech}</div>}
      </div>

      <div className={`kids-feedback-pill ${outcome === 'win' ? 'win' : outcome === 'lose' ? 'oops' : 'neutral'}`}>
        <span>{message}</span>
      </div>

      <div className="kids-play-area">
        <div className="kids-board-wrap">
          <Board
            fen={fen}
            orientation="white"
            turnColor={miniTurn(fen) === 'w' ? 'white' : 'black'}
            dests={dests}
            movableColor={outcome === 'playing' && !thinking ? 'white' : undefined}
            lastMove={lastMove}
            onMove={handleMove}
            size={520}
            animationDuration={150}
          />
        </div>
        <div className="kids-side-controls">
          <div className="kids-action-stack">
            <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={restart}>
              <RotateCcw size={20} /> {outcome === 'playing' ? t('Ný skák', 'New game') : t('Spila aftur!', 'Play again!')}
            </button>
            <button type="button" className="kids-btn kids-btn-soft" onClick={onChooseOther}>
              <Users size={18} /> {t('Velja annan andstæðing', 'Choose another opponent')}
            </button>
          </div>
          <div className="kids-tip-card">
            <div className="kids-tip-title">📜 {title}</div>
            <p>{rulesText}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

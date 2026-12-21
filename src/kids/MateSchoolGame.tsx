import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { ArrowLeft, Lightbulb, Play, RotateCcw, Undo2 } from 'lucide-react';
import { Board } from '../components/Board';
import { getLegalDests } from '../chessUtils';
import { useLanguage, useText } from '../i18n';
import { playKidsSound } from './kidsAudio';
import type { MateSchoolModeId } from './kidsStorage';
import {
  coachMove,
  defenderMove,
  describeMove,
  parseMateFen,
  sqName,
  whiteMoves,
  type MateMove,
  type MoveKind,
} from './mateEngine';

interface LessonStep {
  is: string;
  en: string;
}

interface MateSchoolConfig {
  id: MateSchoolModeId;
  emoji: string;
  nameIs: string;
  nameEn: string;
  introIs: string;
  introEn: string;
  steps: LessonStep[];
  tipIs: string;
  tipEn: string;
  starts: string[];
}

export const MATE_SCHOOL_CONFIGS: MateSchoolConfig[] = [
  {
    id: 'ladder',
    emoji: '🪜',
    nameIs: 'Stigamát — 2 hrókar',
    nameEn: 'Ladder mate — 2 Rooks',
    introIs: 'Tveir hrókar geta mátað kónginn alveg einir. Þeir vinna eins og stigi: annar skákar og hinn lokar röðinni fyrir aftan.',
    introEn: 'Two Rooks can checkmate the King all by themselves. They work like a ladder: one gives check and the other shuts the row behind.',
    steps: [
      {
        is: 'Skákaðu kónginum með öðrum hróknum eftir röð eða línu. Hinn hrókurinn lokar leiðinni til baka.',
        en: 'Check the King with one Rook along a row or file. The other Rook shuts the way back.',
      },
      {
        is: 'Færðu nú hrókinn sem er fyrir aftan fram fyrir kónginn og skákaðu á næstu röð. Kóngurinn fer enn nær brúninni.',
        en: 'Now move the Rook that is behind up past the King and check on the next row. The King is pushed closer to the edge.',
      },
      {
        is: 'Haltu áfram að skiptast á — hrókarnir „klifra“ eins og stigi þar til kóngurinn er kominn á brún borðsins.',
        en: 'Keep taking turns — the Rooks “climb” like a ladder until the King is on the edge of the board.',
      },
      {
        is: 'Síðasta skákin er mát! Kóngurinn kemst hvergi því hinn hrókurinn lokar næstu röð.',
        en: 'The last check is checkmate! The King has nowhere to go because the other Rook shuts the next row.',
      },
    ],
    tipIs: 'Passaðu að hrókarnir séu ekki við hliðina á kónginum svo hann éti þá ekki. Hrókar langt í burtu eru bestir!',
    tipEn: 'Keep your Rooks away from the King so he cannot eat them. Rooks far away are best!',
    starts: ['8/8/8/3k4/8/8/8/RR4K1 w - - 0 1', '8/8/4k3/8/8/8/8/R5KR w - - 0 1', '8/8/8/8/4k3/8/8/1R4KR w - - 0 1'],
  },
  {
    id: 'rook',
    emoji: '🏰',
    nameIs: 'Mát með 1 hrók og kóngi',
    nameEn: 'Mate with 1 Rook and King',
    introIs: 'Hrókurinn getur ekki mátað einn — kóngurinn þinn þarf að hjálpa! Þið vinnið saman í þremur skrefum.',
    introEn: 'The Rook cannot mate alone — your King has to help! You work together in three steps.',
    steps: [
      {
        is: 'Hrókurinn lokar svarta kónginn af á einni hlið. Hann má ekki komast yfir röðina eða línuna sem hrókurinn stjórnar.',
        en: 'The Rook cuts the Black King off on one side. He cannot cross the row or file the Rook controls.',
      },
      {
        is: 'Komdu þínum kóngi nær. Stefndu á að standa á móti svarta kónginum með einn reit á milli — það kallast andstaða.',
        en: 'Bring your King closer. Aim to stand opposite the Black King with one square between — that is called the opposition.',
      },
      {
        is: 'Þegar svarti kóngurinn er á brúninni og þú ert með andstöðu: skákaðu með hróknum eftir brúninni. Það er mát!',
        en: 'When the Black King is on the edge and you have the opposition: check with the Rook along the edge. That is mate!',
      },
      {
        is: 'Ef svarti kóngurinn ræðst á hrókinn þinn: færðu hrókinn langt í burtu eftir sömu línu svo hann haldi áfram að loka.',
        en: 'If the Black King attacks your Rook: move the Rook far away along the same line so it keeps blocking.',
      },
    ],
    tipIs: 'Þetta er erfiðasta mátið af þremur. Notaðu „Hjálp“ ef þú ert föst/fastur — hún sýnir næsta leik og af hverju!',
    tipEn: 'This is the hardest of the three mates. Use “Hint” if you get stuck — it shows the next move and why!',
    starts: ['8/8/8/4k3/8/8/8/R3K3 w - - 0 1', '8/8/3k4/8/8/8/8/4K2R w - - 0 1', '8/8/8/8/3k4/8/8/R6K w - - 0 1'],
  },
  {
    id: 'queen',
    emoji: '👸',
    nameIs: 'Mát með drottningu og kóngi',
    nameEn: 'Mate with Queen and King',
    introIs: 'Drottningin er sterk, en hún þarf líka hjálp frá kónginum. Þrengdu kassann þar til svarti kóngurinn kemst hvergi.',
    introEn: 'The Queen is strong, but she needs help from the King too. Shrink the box until the Black King has nowhere to go.',
    steps: [
      {
        is: 'Settu drottninguna „riddarastökk“ frá svarta kónginum. Þá lokar hún mörgum reitum og kóngurinn getur ekki étið hana.',
        en: 'Put the Queen a “knight’s jump” away from the Black King. She shuts many squares and he cannot eat her.',
      },
      {
        is: 'Þrengdu kassann utan um svarta kónginn með litlum drottningarleikjum. Hann hefur sífellt færri reiti.',
        en: 'Shrink the box around the Black King with small Queen moves. He has fewer and fewer squares.',
      },
      {
        is: 'Komdu þínum kóngi nær svo hann verji drottninguna.',
        en: 'Bring your King closer so he protects the Queen.',
      },
      {
        is: 'Mát: drottningin skákar alveg upp við kónginn á brúninni og þinn kóngur ver hana. Passaðu patt — svarti kóngurinn verður alltaf að eiga leik!',
        en: 'Mate: the Queen checks right next to the King on the edge and your King protects her. Beware of stalemate — the Black King must always have a move!',
      },
    ],
    tipIs: 'Patt er jafntefli! Ef svarti kóngurinn kemst hvergi en er ekki í skák, hefurðu klúðrað. Ýttu þá á „Til baka“.',
    tipEn: 'Stalemate is a draw! If the Black King cannot move but is not in check, you went wrong. Tap “Undo”.',
    starts: ['8/8/8/4k3/8/8/8/3QK3 w - - 0 1', '8/8/3k4/8/8/8/8/Q6K w - - 0 1', '8/8/8/8/3k4/8/8/4K2Q w - - 0 1'],
  },
];

function reasonFor(kind: MoveKind, lang: 'is' | 'en'): string {
  if (lang === 'en') {
    switch (kind) {
      case 'mate':
        return 'Checkmate! This is the final move.';
      case 'check':
        return 'Check! It pushes the Black King closer to the edge.';
      case 'squeeze':
        return 'This shrinks the box the Black King can move in.';
      case 'king':
        return 'Bring your King closer — he has to help.';
      default:
        return 'A quiet move: now the Black King has to move.';
    }
  }
  switch (kind) {
    case 'mate':
      return 'Skákmát! Þetta er lokaleikurinn.';
    case 'check':
      return 'Skák! Hún ýtir svarta kónginum nær brúninni.';
    case 'squeeze':
      return 'Þessi leikur minnkar kassann sem svarti kóngurinn getur hreyft sig í.';
    case 'king':
      return 'Komdu kónginum þínum nær — hann þarf að hjálpa.';
    default:
      return 'Rólegur leikur: nú þarf svarti kóngurinn að hreyfa sig.';
  }
}

type Outcome = 'playing' | 'win' | 'stalemate' | 'lost';

interface MateSchoolGameProps {
  initialMode?: MateSchoolModeId;
  unlockAll?: boolean;
  playerName?: string;
  wins: Record<MateSchoolModeId, number>;
  muted: boolean;
  onWin: (mode: MateSchoolModeId) => void;
  onBack: () => void;
}

function pickStart(config: MateSchoolConfig): string {
  return config.starts[Math.floor(Math.random() * config.starts.length)];
}

// Lessons are taken in this order: each one unlocks after winning the one before it.
const MODE_ORDER: MateSchoolModeId[] = ['ladder', 'queen', 'rook'];

const orderedConfigs = MODE_ORDER.map((id) => MATE_SCHOOL_CONFIGS.find((c) => c.id === id)).filter(
  (c): c is MateSchoolConfig => c !== undefined,
);

function isModeUnlocked(id: MateSchoolModeId, wins: Record<MateSchoolModeId, number>, unlockAll = false): boolean {
  if (unlockAll) return true;
  const index = MODE_ORDER.indexOf(id);
  if (index <= 0) return true;
  return (wins[MODE_ORDER[index - 1]] ?? 0) > 0;
}

export function MateSchoolGame({ initialMode = 'ladder', unlockAll = false, playerName, wins, muted, onWin, onBack }: MateSchoolGameProps) {
  const t = useText();
  const lang = useLanguage();
  const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';

  const [modeId, setModeId] = useState<MateSchoolModeId>(() => (isModeUnlocked(initialMode, wins, unlockAll) ? initialMode : 'ladder'));
  const config = MATE_SCHOOL_CONFIGS.find((c) => c.id === modeId) ?? MATE_SCHOOL_CONFIGS[0];
  const nextMode: MateSchoolModeId | undefined = MODE_ORDER[MODE_ORDER.indexOf(modeId) + 1];

  const [fen, setFen] = useState(() => pickStart(config));
  const [history, setHistory] = useState<string[]>([]);
  const [seenAfterWhite, setSeenAfterWhite] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [botThinking, setBotThinking] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>('playing');
  const [hint, setHint] = useState<{ move: MateMove; kind: MoveKind } | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const [feedback, setFeedback] = useState<{ kind: 'neutral' | 'oops' | 'good' | 'win'; text: string }>({
    kind: 'neutral',
    text: lang === 'en' ? config.introEn : config.introIs,
  });

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startMode = (nextId: MateSchoolModeId) => {
    clearTimer();
    const nextCfg = MATE_SCHOOL_CONFIGS.find((c) => c.id === nextId) ?? MATE_SCHOOL_CONFIGS[0];
    setModeId(nextId);
    setFen(pickStart(nextCfg));
    setHistory([]);
    setSeenAfterWhite([]);
    setLastMove(undefined);
    setBotThinking(false);
    setOutcome('playing');
    setHint(null);
    setMoveCount(0);
    setFeedback({ kind: 'neutral', text: lang === 'en' ? nextCfg.introEn : nextCfg.introIs });
  };

  const dests = useMemo(() => {
    if (outcome !== 'playing' || botThinking) return new Map<Key, Key[]>();
    const chess = new Chess(fen);
    if (chess.turn() !== 'w') return new Map<Key, Key[]>();
    return getLegalDests(chess);
  }, [fen, outcome, botThinking]);

  const shapes = useMemo<DrawShape[]>(() => {
    if (!hint || outcome !== 'playing') return [];
    return [
      {
        orig: sqName(hint.move.from) as Key,
        dest: sqName(hint.move.to) as Key,
        brush: 'green',
      },
    ];
  }, [hint, outcome]);

  const playWhite = (from: Key, to: Key) => {
    if (outcome !== 'playing' || botThinking) return;
    const chess = new Chess(fen);
    let move;
    try {
      move = chess.move({ from, to, promotion: 'q' });
    } catch {
      return;
    }
    if (!move) return;

    const beforePos = parseMateFen(fen);
    const matched = beforePos ? whiteMoves(beforePos).find((m) => m.uci === `${from}${to}`) : undefined;
    const kind: MoveKind = beforePos && matched ? describeMove(beforePos, matched) : 'wait';

    const afterWhiteFen = chess.fen();
    setHistory((prev) => [...prev, fen]);
    setSeenAfterWhite((prev) => [...prev, afterWhiteFen]);
    setMoveCount((n) => n + 1);
    setHint(null);
    setLastMove([from, to]);
    setFen(afterWhiteFen);

    if (chess.isCheckmate()) {
      setOutcome('win');
      playKidsSound('win', muted);
      setFeedback({
        kind: 'win',
        text: t(`SKÁKMÁT${nameSuffix}!! Þú mátaðir kónginn! 🎉🏆`, `CHECKMATE${nameSuffix}!! You mated the King! 🎉🏆`),
      });
      onWin(modeId);
      return;
    }

    if (chess.isStalemate() || chess.isDraw()) {
      setOutcome('stalemate');
      playKidsSound('oops', muted);
      setFeedback({
        kind: 'oops',
        text: t(
          'Úps! Patt! Svarti kóngurinn kemst hvergi en er ekki í skák — það er jafntefli. Ýttu á „Til baka“ og prófaðu annan leik.',
          'Oops! Stalemate! The Black King cannot move but is not in check — a draw. Tap “Undo” and try another move.',
        ),
      });
      return;
    }

    playKidsSound('move', muted);
    setFeedback({
      kind: kind === 'check' || kind === 'squeeze' ? 'good' : 'neutral',
      text: reasonFor(kind, lang === 'en' ? 'en' : 'is'),
    });
    setBotThinking(true);

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const pos = parseMateFen(afterWhiteFen);
      const dest = pos ? defenderMove(pos, 3) : null;
      if (!pos || dest === null) {
        setBotThinking(false);
        return;
      }
      const botChess = new Chess(afterWhiteFen);
      const botMove = botChess.move({ from: sqName(pos.bk), to: sqName(dest) });
      if (!botMove) {
        setBotThinking(false);
        return;
      }
      setFen(botChess.fen());
      setLastMove([botMove.from as Key, botMove.to as Key]);
      setBotThinking(false);

      if (botMove.captured) {
        setOutcome('lost');
        playKidsSound('oops', muted);
        setFeedback({
          kind: 'oops',
          text: t(
            'Úps! Svarti kóngurinn át manninn þinn! Ýttu á „Til baka“ og færðu hann á öruggari stað.',
            'Oops! The Black King ate your piece! Tap “Undo” and put it somewhere safer.',
          ),
        });
        return;
      }

      playKidsSound('move', muted);
      setFeedback({ kind: 'neutral', text: t('Þú átt leik!', 'Your turn!') });
    }, 480);
  };

  const askHint = () => {
    if (outcome !== 'playing' || botThinking) return;
    const pos = parseMateFen(fen);
    if (!pos) return;
    const seen = seenAfterWhite.map((f) => parseMateFen(f)).filter((p): p is NonNullable<typeof p> => p !== null);
    const move = coachMove(pos, seen, 4);
    if (!move) return;
    const kind = describeMove(pos, move);
    setHint({ move, kind });
    setFeedback({ kind: 'neutral', text: `💡 ${reasonFor(kind, lang === 'en' ? 'en' : 'is')}` });
  };

  const showMe = () => {
    if (outcome !== 'playing' || botThinking) return;
    const pos = parseMateFen(fen);
    if (!pos) return;
    const seen = seenAfterWhite.map((f) => parseMateFen(f)).filter((p): p is NonNullable<typeof p> => p !== null);
    const move = coachMove(pos, seen, 4);
    if (!move) return;
    playWhite(sqName(move.from) as Key, sqName(move.to) as Key);
  };

  const handleUndo = () => {
    if (botThinking || history.length === 0) return;
    clearTimer();
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setSeenAfterWhite((prev) => prev.slice(0, -1));
    setFen(previous);
    setOutcome('playing');
    setHint(null);
    setLastMove(undefined);
    setMoveCount((n) => Math.max(0, n - 1));
    setFeedback({ kind: 'neutral', text: t('Fór til baka! Prófaðu annan leik!', 'Moved back! Try another move!') });
  };

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            {config.emoji} {t('Mátskólinn', 'Mate School')} · 🏆 {wins[modeId]}
          </span>
          <h2>{lang === 'en' ? config.nameEn : config.nameIs}</h2>
        </div>

        <div className="kids-boss-tag">
          {t('Leikir', 'Moves')}: {moveCount}
        </div>
      </div>

      <div className="kids-boss-tabs">
        {orderedConfigs.map((cfg) => {
          const unlocked = isModeUnlocked(cfg.id, wins, unlockAll);
          return (
            <button
              key={cfg.id}
              type="button"
              disabled={!unlocked}
              className={`kids-boss-tab ${cfg.id === modeId ? 'active' : ''}`}
              onClick={() => startMode(cfg.id)}
              title={unlocked ? undefined : t('Kláraðu fyrri æfinguna fyrst!', 'Finish the previous lesson first!')}
            >
              <span>{unlocked ? cfg.emoji : '🔒'}</span>
              <span>{lang === 'en' ? cfg.nameEn : cfg.nameIs}</span>
              {wins[cfg.id] > 0 && <span className="kids-boss-wins">🏆 {wins[cfg.id]}</span>}
            </button>
          );
        })}
      </div>

      <div className={`kids-feedback-pill ${feedback.kind}`}>
        <span>{feedback.text}</span>
      </div>

      <div className="kids-play-area">
        <div className="kids-board-wrap">
          <Board
            fen={fen}
            orientation="white"
            turnColor={fen.split(' ')[1] === 'b' ? 'black' : 'white'}
            dests={dests}
            movableColor={outcome === 'playing' && !botThinking ? 'white' : undefined}
            lastMove={lastMove}
            shapes={shapes}
            onMove={playWhite}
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
            {outcome === 'win' && nextMode && (
              <p className="kids-next-lesson-prompt">
                {nextMode === 'queen'
                  ? t('Flott! Viltu prófa núna með drottningu?', 'Great! Do you want to try with a Queen now?')
                  : t('Flott! Viltu núna prófa með 1 hrók og kóng?', 'Great! Do you want to try with 1 Rook and the King now?')}
              </p>
            )}
            {outcome === 'win' && nextMode && (
              <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={() => startMode(nextMode)}>
                {nextMode === 'queen' ? t('Já! Prófa drottningu 👸', 'Yes! Try the Queen 👸') : t('Já! Prófa 1 hrók 🏰', 'Yes! Try 1 Rook 🏰')}
              </button>
            )}
            {outcome === 'win' && (
              <button
                type="button"
                className={`kids-btn ${nextMode ? 'kids-btn-soft' : 'kids-btn-success kids-btn-lg'}`}
                onClick={() => startMode(modeId)}
              >
                <RotateCcw size={20} /> {t('Spila aftur!', 'Play again!')}
              </button>
            )}

            {outcome === 'playing' && (
              <>
                <button
                  type="button"
                  className="kids-btn kids-btn-warn kids-btn-lg"
                  disabled={botThinking}
                  onClick={askHint}
                >
                  <Lightbulb size={22} /> {t('Hjálp', 'Hint')}
                </button>
                <button type="button" className="kids-btn kids-btn-soft" disabled={botThinking} onClick={showMe}>
                  <Play size={18} /> {t('Sýndu mér leikinn', 'Play the move for me')}
                </button>
              </>
            )}

            <button
              type="button"
              className="kids-btn kids-btn-warn kids-btn-lg"
              disabled={history.length === 0 || botThinking}
              onClick={handleUndo}
            >
              <Undo2 size={20} /> {t('Til baka um 1 leik', 'Undo 1 move')}
            </button>

            <button type="button" className="kids-btn kids-btn-soft" onClick={() => startMode(modeId)}>
              <RotateCcw size={18} /> {t('Byrja upp á nýtt', 'Restart')}
            </button>
          </div>

          <div className="kids-tip-card kids-lesson-card">
            <div className="kids-tip-title">📖 {t('Kennsla', 'Lesson')}</div>
            <p>{lang === 'en' ? config.introEn : config.introIs}</p>
            <ol className="kids-lesson-steps">
              {config.steps.map((step, i) => (
                <li key={i}>{lang === 'en' ? step.en : step.is}</li>
              ))}
            </ol>
            <p className="kids-lesson-tip">💡 {lang === 'en' ? config.tipEn : config.tipIs}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

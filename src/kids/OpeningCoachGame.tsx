import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { ArrowLeft, CheckCircle2, Circle, Play, RotateCcw, Undo2 } from 'lucide-react';
import { Board } from '../components/Board';
import { getLegalDests } from '../chessUtils';
import { useText } from '../i18n';
import { playKidsSound } from './kidsAudio';
import {
  findBlackCapturersOfSquare,
  findOpponentMateIn1,
  PIECE_VALUES,
  pieceNameEn,
  piecePossessiveAccIs,
} from './kidsChessHelpers';

interface OpeningCoachGameProps {
  wins: number;
  playerName?: string;
  muted: boolean;
  onCompleteGoal: () => void;
  onBack: () => void;
}

interface GoldenRulesState {
  centerPawn: boolean;
  minorsDeveloped: number; // out of 4
  minorsDone: boolean;
  castled: boolean;
  rooksReady: boolean;
  kingLuft: boolean;
  materialDiff: number;
  withinMoveLimit: boolean;
  materialHealthy: boolean;
  allChecklistDone: boolean;
  passedStrictGoal: boolean;
}

interface HistoryEntry {
  fen: string;
  hadCenterPawn: boolean;
  castled: boolean;
  castledSide: 'k' | 'q' | null;
  whiteMoves: number;
  movedSquares: string[];
}

interface OpeningAlert {
  nextEntry: HistoryEntry;
  nextRules: GoldenRulesState;
  kind: 'mate' | 'piece';
  piece?: PieceSymbol;
  arrow: { from: Key; to: Key };
}

const MAX_OPENING_MOVES = 14;
const STARTING_FEN = new Chess().fen();

function computeMaterialDiff(chess: Chess): number {
  let diff = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.type === 'k') continue;
      const v = PIECE_VALUES[cell.type];
      diff += cell.color === 'w' ? v : -v;
    }
  }
  return diff;
}

function evaluateGoldenRules(
  chess: Chess,
  hadCenterPawn: boolean,
  hasCastled: boolean,
  castledSide: 'k' | 'q' | null,
  whiteMoves: number,
): GoldenRulesState {
  const board = chess.board();
  const materialDiff = computeMaterialDiff(chess);

  // 1. Center pawn played (sticky once achieved cleanly)
  const centerSquares: Square[] = ['e4', 'd4', 'c4', 'e3', 'd3'];
  let centerPawn = hadCenterPawn;
  if (!centerPawn) {
    for (const sq of centerSquares) {
      const p = chess.get(sq);
      if (p && p.color === 'w' && p.type === 'p') {
        centerPawn = true;
        break;
      }
    }
  }

  // 2. Minor pieces ACTUALLY developed on active squares (not sleeping on rank 1, Knights not stuck on rim a/h)
  // Fairly traded minor pieces only count if White has NOT blundered material (materialDiff >= -1)
  let livingWhiteMinors = 0;
  let activeLivingMinors = 0;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (!cell || cell.color !== 'w') continue;
      if (cell.type !== 'n' && cell.type !== 'b') continue;
      livingWhiteMinors += 1;
      const rank = 8 - r;
      const onBackRankStart =
        rank === 1 && (f === 1 || f === 2 || f === 5 || f === 6);
      const knightOnRim = cell.type === 'n' && (f === 0 || f === 7);
      if (!onBackRankStart && !knightOnRim) {
        activeLivingMinors += 1;
      }
    }
  }
  const tradedMinors = Math.max(0, 4 - livingWhiteMinors);
  const creditedTraded = materialDiff >= -1 ? tradedMinors : 0;
  const minorsDeveloped = Math.min(4, activeLivingMinors + creditedTraded);
  const minorsDone = minorsDeveloped >= 4;

  // 3. Castled
  const castled = hasCastled;

  // 4. Rooks genuinely connected on rank 1 (all pieces between them cleared)
  //    OR a rook actively placed on a central file (d-file or e-file, NOT just f1 from O-O!)
  const whiteRooks: Array<{ file: number; rank: number }> = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (cell && cell.color === 'w' && cell.type === 'r') {
        whiteRooks.push({ file: f, rank: 8 - r });
      }
    }
  }

  let rooksConnected = false;
  if (whiteRooks.length === 2 && whiteRooks[0].rank === 1 && whiteRooks[1].rank === 1) {
    const minF = Math.min(whiteRooks[0].file, whiteRooks[1].file);
    const maxF = Math.max(whiteRooks[0].file, whiteRooks[1].file);
    let clear = true;
    for (let f = minF + 1; f < maxF; f++) {
      if (board[7][f] !== null) {
        clear = false;
        break;
      }
    }
    rooksConnected = clear;
  }

  const rookOnCentralFile =
    castled &&
    whiteRooks.some((rk) => (rk.file === 3 || rk.file === 4) && rk.rank <= 4);

  const rooksReady = castled && (rooksConnected || rookOnCentralFile);

  // 5. King luft after castling (edge/knight pawn pushed one step forward safely)
  let kingLuft = false;
  if (castled) {
    if (castledSide === 'q') {
      const a3 = chess.get('a3');
      const b3 = chess.get('b3');
      kingLuft =
        Boolean(a3 && a3.color === 'w' && a3.type === 'p') ||
        Boolean(b3 && b3.color === 'w' && b3.type === 'p');
    } else {
      const h3 = chess.get('h3');
      const g3 = chess.get('g3');
      kingLuft =
        Boolean(h3 && h3.color === 'w' && h3.type === 'p') ||
        Boolean(g3 && g3.color === 'w' && g3.type === 'p');
    }
  }

  const withinMoveLimit = whiteMoves <= MAX_OPENING_MOVES;
  const materialHealthy = materialDiff >= -1;
  const allChecklistDone = centerPawn && minorsDone && castled && rooksReady && kingLuft;
  const passedStrictGoal = allChecklistDone && withinMoveLimit && materialHealthy;

  return {
    centerPawn,
    minorsDeveloped,
    minorsDone,
    castled,
    rooksReady,
    kingLuft,
    materialDiff,
    withinMoveLimit,
    materialHealthy,
    allChecklistDone,
    passedStrictGoal,
  };
}

function findCoachAlertAfterWhiteMove(chessAfterWhiteMove: Chess): {
  kind: 'mate' | 'piece';
  piece?: PieceSymbol;
  arrow: { from: Key; to: Key };
} | null {
  const fen = chessAfterWhiteMove.fen();
  const mateReply = findOpponentMateIn1(fen);
  if (mateReply) {
    return { kind: 'mate', arrow: mateReply };
  }

  const board = chessAfterWhiteMove.board();
  let worst: { square: Key; piece: PieceSymbol; attackerFrom: Key; loss: number } | null = null;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (!cell || cell.color !== 'w') continue;
      if (cell.type === 'p' || cell.type === 'k') continue;
      const sq = `${String.fromCharCode(97 + f)}${8 - r}` as Square;
      const attackers = findBlackCapturersOfSquare(chessAfterWhiteMove, sq);
      if (attackers.length === 0) continue;

      const myVal = PIECE_VALUES[cell.type];
      const cheapestAttacker = attackers.reduce((a, b) =>
        PIECE_VALUES[a.piece] <= PIECE_VALUES[b.piece] ? a : b,
      );

      const test = new Chess(fen);
      const cap = test.move({ from: cheapestAttacker.from as Square, to: sq, promotion: 'q' });
      const whiteRecaptures = cap
        ? test.moves({ verbose: true }).some((m) => m.to === sq)
        : false;

      const netLoss = whiteRecaptures ? myVal - PIECE_VALUES[cheapestAttacker.piece] : myVal;
      if (netLoss >= 2 && (!worst || netLoss > worst.loss)) {
        worst = {
          square: sq as Key,
          piece: cell.type,
          attackerFrom: cheapestAttacker.from,
          loss: netLoss,
        };
      }
    }
  }
  return worst
    ? { kind: 'piece', piece: worst.piece, arrow: { from: worst.attackerFrom, to: worst.square } }
    : null;
}

/** Friendly classical opening bot (~750 Elo): develops cleanly, punishes hanging pieces, never hangs its own */
function pickOpeningBotMove(chess: Chess): Move | null {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  const scored = moves.map((m) => {
    let score = Math.random() * 0.9;
    const sim = new Chess(chess.fen());
    sim.move(m);
    if (sim.isCheckmate()) return { move: m, score: 1000 };

    if (m.captured) {
      score += PIECE_VALUES[m.captured] * 3.2 - PIECE_VALUES[m.piece] * 0.5;
    }
    if (m.san === 'O-O') score += 4.5;
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === '8') {
      // Develop toward center, not rim
      const toFile = m.to.charCodeAt(0) - 97;
      score += m.piece === 'n' && (toFile === 0 || toFile === 7) ? 0.2 : 2.8;
    }
    if (m.piece === 'p' && (m.to === 'e5' || m.to === 'd5' || m.to === 'd6' || m.to === 'e6')) {
      score += 2.3;
    }
    if (m.piece === 'p' && (m.to === 'h6' || m.to === 'c6')) score += 0.7;
    if (m.piece === 'k' && m.san !== 'O-O' && m.san !== 'O-O-O') score -= 3.5;
    if (m.piece === 'q' && !m.captured) score -= 1.4;

    // Avoid blundering a piece onto an undefended or profitably capturable square
    const whiteReplies = sim.moves({ verbose: true });
    if (whiteReplies.some((wr) => {
      const t2 = new Chess(sim.fen());
      t2.move(wr);
      return t2.isCheckmate();
    })) {
      score -= 500;
    }

    const capsOnMoved = whiteReplies.filter((wr) => wr.to === m.to);
    if (capsOnMoved.length > 0) {
      const cheapest = capsOnMoved.reduce((a, b) =>
        PIECE_VALUES[a.piece] <= PIECE_VALUES[b.piece] ? a : b,
      );
      const t2 = new Chess(sim.fen());
      t2.move(cheapest);
      const blackRecaps = t2.moves({ verbose: true }).some((bm) => bm.to === m.to);
      const loss = blackRecaps ? PIECE_VALUES[m.piece] - PIECE_VALUES[cheapest.piece] : PIECE_VALUES[m.piece];
      if (loss > 0) score -= loss * 2.8;
    }

    return { move: m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].move;
}

const INITIAL_ENTRY: HistoryEntry = {
  fen: STARTING_FEN,
  hadCenterPawn: false,
  castled: false,
  castledSide: null,
  whiteMoves: 0,
  movedSquares: [],
};

export function OpeningCoachGame({
  wins,
  playerName,
  muted,
  onCompleteGoal,
  onBack,
}: OpeningCoachGameProps) {
  const t = useText();
  const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';

  const [history, setHistory] = useState<HistoryEntry[]>([INITIAL_ENTRY]);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [warningShapes, setWarningShapes] = useState<DrawShape[]>([]);
  const [pendingAlert, setPendingAlert] = useState<OpeningAlert | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [goalAwarded, setGoalAwarded] = useState(false);
  const [gameOutcome, setGameOutcome] = useState<'playing' | 'win' | 'draw' | 'lose'>('playing');
  const [feedback, setFeedback] = useState<{
    kind: 'neutral' | 'good' | 'oops' | 'win';
    text: string;
  }>({
    kind: 'neutral',
    text: t(
      `Kláraðu allar 5 gullnu reglurnar innan ${MAX_OPENING_MOVES} leikja — án þess að tapa liði!`,
      `Complete all 5 Golden Rules within ${MAX_OPENING_MOVES} moves — without losing material!`,
    ),
  });

  const timerRef = useRef<number | null>(null);
  const current = history[history.length - 1];
  const chess = useMemo(() => new Chess(current.fen), [current.fen]);
  const rules = useMemo(
    () =>
      evaluateGoldenRules(
        chess,
        current.hadCenterPawn,
        current.castled,
        current.castledSide,
        current.whiteMoves,
      ),
    [chess, current],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const restart = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHistory([INITIAL_ENTRY]);
    setLastMove(undefined);
    setWarningShapes([]);
    setPendingAlert(null);
    setBotThinking(false);
    setGoalAwarded(false);
    setGameOutcome('playing');
    setFeedback({
      kind: 'neutral',
      text: t(
        `Ný æfing! Kláraðu allar 5 gullnu reglurnar innan ${MAX_OPENING_MOVES} leikja án þess að gefa menn!`,
        `Fresh start! Complete all 5 Golden Rules within ${MAX_OPENING_MOVES} moves without hanging pieces!`,
      ),
    });
  };

  const runBotReply = (entryAfterWhite: HistoryEntry) => {
    setBotThinking(true);
    timerRef.current = window.setTimeout(() => {
      const botChess = new Chess(entryAfterWhite.fen);
      const reply = pickOpeningBotMove(botChess);
      if (!reply) {
        setBotThinking(false);
        return;
      }
      botChess.move(reply);
      const afterBotFen = botChess.fen();
      setHistory((prev) => [
        ...prev,
        {
          ...entryAfterWhite,
          fen: afterBotFen,
        },
      ]);
      setLastMove([reply.from as Key, reply.to as Key]);
      setWarningShapes([]);
      setBotThinking(false);

      if (botChess.isCheckmate()) {
        setGameOutcome('lose');
        playKidsSound('oops', muted);
        setFeedback({
          kind: 'oops',
          text: t(
            'Svartur mátaði — ýttu á Til baka eða prófaðu aftur!',
            'Black checkmated — tap Undo or try again!',
          ),
        });
        return;
      }

      playKidsSound(reply.captured ? 'capture' : 'move', muted);
    }, 460);
  };

  const handleUndo = () => {
    if (botThinking) return;
    if (pendingAlert) {
      setPendingAlert(null);
      setWarningShapes([]);
      setLastMove(undefined);
      setHistory((prev) => prev.slice(0, Math.max(1, prev.length - 1)));
      setFeedback({
        kind: 'good',
        text: t('Vel gert að taka til baka! Veldu öruggari leik.', 'Good call taking it back! Try a safer move.'),
      });
      return;
    }
    if (history.length <= 1) return;
    setWarningShapes([]);
    setGameOutcome('playing');
    setLastMove(undefined);
    setHistory((prev) => {
      let nextLen = prev.length - 1;
      while (nextLen > 1 && new Chess(prev[nextLen - 1].fen).turn() !== 'w') {
        nextLen -= 1;
      }
      return prev.slice(0, Math.max(1, nextLen));
    });
    setFeedback({
      kind: 'neutral',
      text: t('Fór til baka um 1 leik! Prófaðu annan leik.', 'Undid 1 move! Try another move.'),
    });
  };

  const handleContinueAfterAlert = () => {
    if (!pendingAlert) return;
    const entry = pendingAlert.nextEntry;
    setPendingAlert(null);
    setWarningShapes([]);
    setFeedback({
      kind: 'neutral',
      text: t('Allt í lagi — svartur á leik...', 'Okay — Black is thinking...'),
    });
    runBotReply(entry);
  };

  const dests = useMemo(() => {
    if (botThinking || pendingAlert !== null || gameOutcome !== 'playing') {
      return new Map<Key, Key[]>();
    }
    if (chess.turn() !== 'w') return new Map<Key, Key[]>();
    return getLegalDests(chess);
  }, [chess, botThinking, pendingAlert, gameOutcome]);

  const handleMove = (from: Key, to: Key) => {
    if (botThinking || pendingAlert !== null || gameOutcome !== 'playing') return;
    const nextChess = new Chess(current.fen);
    const move = nextChess.move({ from: from as Square, to: to as Square, promotion: 'q' });
    if (!move) return;

    const didCastleKingside = move.san === 'O-O';
    const didCastleQueenside = move.san === 'O-O-O';
    const nextCastled = current.castled || didCastleKingside || didCastleQueenside;
    const nextCastledSide: 'k' | 'q' | null = didCastleKingside
      ? 'k'
      : didCastleQueenside
        ? 'q'
        : current.castledSide;

    const centerTarget = ['e4', 'd4', 'c4', 'e3', 'd3'].includes(move.to);
    const nextHadCenterPawn = current.hadCenterPawn || (move.piece === 'p' && centerTarget);
    const nextWhiteMoves = current.whiteMoves + 1;
    const nextMovedSquares = [...current.movedSquares.filter((sq) => sq !== from), to];
    const nextFen = nextChess.fen();

    const nextEntry: HistoryEntry = {
      fen: nextFen,
      hadCenterPawn: nextHadCenterPawn,
      castled: nextCastled,
      castledSide: nextCastledSide,
      whiteMoves: nextWhiteMoves,
      movedSquares: nextMovedSquares,
    };

    const nextRules = evaluateGoldenRules(
      nextChess,
      nextHadCenterPawn,
      nextCastled,
      nextCastledSide,
      nextWhiteMoves,
    );

    setLastMove([from, to]);
    setWarningShapes([]);

    if (nextChess.isCheckmate()) {
      setHistory((prev) => [...prev, nextEntry]);
      setGameOutcome('win');
      playKidsSound('win', muted);
      setFeedback({
        kind: 'win',
        text: t('SKÁKMÁT!! Þú vannst alla skákina!! 🎉👑', 'CHECKMATE!! You won the whole game!! 🎉👑'),
      });
      if (!goalAwarded) {
        setGoalAwarded(true);
        onCompleteGoal();
      }
      return;
    }

    if (nextChess.isDraw()) {
      setHistory((prev) => [...prev, nextEntry]);
      setGameOutcome('draw');
      setFeedback({ kind: 'neutral', text: t('Jafntefli!', 'Draw!') });
      return;
    }

    // 1. Check for hanging piece or Mate in 1 FIRST — STOP bot completely!
    const alert = findCoachAlertAfterWhiteMove(nextChess);
    if (alert) {
      setHistory((prev) => [...prev, nextEntry]);
      playKidsSound('oops', muted);
      setWarningShapes([{ orig: alert.arrow.from, dest: alert.arrow.to, brush: 'red' }]);
      setPendingAlert({
        nextEntry,
        nextRules,
        kind: alert.kind,
        piece: alert.piece,
        arrow: alert.arrow,
      });
      if (alert.kind === 'mate') {
        setFeedback({
          kind: 'oops',
          text: t(
            '🛡️ Þjálfaravörn: Passaðu! Rauða örin sýnir skákmát hjá svörtum! Viltu taka leikinn til baka?',
            '🛡️ Coach Guard: Careful! The red arrow shows checkmate for Black! Take the move back?',
          ),
        });
      } else {
        const pieceIs = alert.piece ? piecePossessiveAccIs(alert.piece) : 'manninn þinn';
        const pieceEn = alert.piece ? pieceNameEn(alert.piece) : 'piece';
        setFeedback({
          kind: 'oops',
          text: t(
            `🛡️ Þjálfaravörn: Passaðu! Rauða örin sýnir hvernig svartur getur drepið ${pieceIs}!`,
            `🛡️ Coach Guard: Careful! The red arrow shows how Black can capture your ${pieceEn}!`,
          ),
        });
      }
      return;
    }

    // 2. Opening coaching feedback
    const toFile = move.to.charCodeAt(0) - 97;
    const knightToRim = move.piece === 'n' && (toFile === 0 || toFile === 7) && !move.captured;
    const movedMinorTwice =
      (move.piece === 'n' || move.piece === 'b') &&
      !move.captured &&
      current.movedSquares.includes(from) &&
      nextRules.minorsDeveloped < 4;
    const weakenedKingF =
      move.piece === 'p' && from === 'f2' && !nextCastled && !move.captured;

    let coachMsg: { kind: 'neutral' | 'good' | 'oops' | 'win'; text: string };

    if (nextRules.passedStrictGoal && !goalAwarded) {
      setGoalAwarded(true);
      onCompleteGoal();
      playKidsSound('win', muted);
      coachMsg = {
        kind: 'win',
        text: t(
          `MEISTARABYRJUN${nameSuffix}!! Þú náðir ÖLLUM 5 gullnu reglunum hratt og án þess að tapa liði! (+3 ⭐) Haltu endilega áfram að tefla!`,
          `MASTER OPENING${nameSuffix}!! You nailed ALL 5 Golden Rules cleanly without losing material! (+3 ⭐) Keep playing if you like!`,
        ),
      };
    } else if (nextRules.allChecklistDone && !goalAwarded && !nextRules.materialHealthy) {
      playKidsSound('oops', muted);
      coachMsg = {
        kind: 'oops',
        text: t(
          'Þú hakaðir við öll 5 skrefin — en ert of mikið undir í liði! Prófaðu nýja æfingu án þess að gefa menn!',
          'You checked all 5 steps — but lost too much material! Try a fresh game keeping your pieces safe!',
        ),
      };
    } else if (nextRules.allChecklistDone && !goalAwarded && !nextRules.withinMoveLimit) {
      playKidsSound('oops', muted);
      coachMsg = {
        kind: 'oops',
        text: t(
          `Þú kláraðir öll 5 skrefin, en það tók fleiri en ${MAX_OPENING_MOVES} leiki! Reyndu aftur og kláraðu hraðar!`,
          `You completed all 5 steps, but took more than ${MAX_OPENING_MOVES} moves! Try again a little faster!`,
        ),
      };
    } else if (didCastleKingside || didCastleQueenside) {
      playKidsSound('star', muted);
      coachMsg = {
        kind: 'good',
        text: t(
          'Glæsilegt! Þú hrókeraðir — nú er kóngurinn í öruggu skjóli! 🏰',
          'Awesome! You castled — your King is tucked away safely! 🏰',
        ),
      };
    } else if (!rules.kingLuft && nextRules.kingLuft) {
      playKidsSound('star', muted);
      coachMsg = {
        kind: 'good',
        text: t(
          'Snilld! Nú er kóngurinn með loft og öruggur fyrir afturlínumáti! 🌬️',
          'Smart! Now your King has luft and is safe from back-rank mate! 🌬️',
        ),
      };
    } else if (!rules.rooksReady && nextRules.rooksReady) {
      playKidsSound('star', muted);
      coachMsg = {
        kind: 'good',
        text: t(
          'Flott! Hrókarnir eru tengdir og komnir inn í miðjuna! 🧱',
          'Nice! Your Rooks are connected and active in the center! 🧱',
        ),
      };
    } else if (knightToRim) {
      playKidsSound('oops', muted);
      coachMsg = {
        kind: 'oops',
        text: t(
          'Ráð: Riddari út á kanti sér fáa reiti! Reyndu frekar að hoppa inn á miðjuna.',
          'Tip: A Knight on the rim is dim! Try jumping toward the center instead.',
        ),
      };
    } else if (weakenedKingF) {
      playKidsSound('oops', muted);
      coachMsg = {
        kind: 'oops',
        text: t(
          'Ráð: Passaðu að ýta ekki peðinu skáhalt fyrir framan kónginn of snemma — það opnar vörnina!',
          'Tip: Avoid pushing the pawn diagonally in front of your King too early — it weakens your King!',
        ),
      };
    } else if (move.piece === 'q' && !move.captured && nextRules.minorsDeveloped < 2) {
      playKidsSound('move', muted);
      coachMsg = {
        kind: 'oops',
        text: t(
          'Ráð: Komdu riddurum og biskupum út áður en drottningin fer út á borðið!',
          'Tip: Develop your Knights and Bishops before bringing out your Queen!',
        ),
      };
    } else if (movedMinorTwice) {
      playKidsSound('move', muted);
      coachMsg = {
        kind: 'neutral',
        text: t(
          'Ráð: Þessi maður var þegar kominn út — vaknaðu hina léttu mennina á neðstu röðinni líka!',
          'Tip: That piece was already out — wake up your other sleeping Knights and Bishops too!',
        ),
      };
    } else if (nextRules.minorsDeveloped > rules.minorsDeveloped) {
      playKidsSound('star', muted);
      coachMsg = {
        kind: 'good',
        text: t(
          `Flott liðsskipan! ${nextRules.minorsDeveloped} af 4 léttum mönnum komnir á góða reiti!`,
          `Great development! ${nextRules.minorsDeveloped} of 4 minor pieces on active squares!`,
        ),
      };
    } else {
      playKidsSound(move.captured ? 'capture' : 'move', muted);
      coachMsg = {
        kind: 'neutral',
        text: t('Góður leikur! Svartur hugsar...', 'Nice move! Black is thinking...'),
      };
    }

    setHistory((prev) => [...prev, nextEntry]);
    setFeedback(coachMsg);
    runBotReply(nextEntry);
  };

  const checklist = [
    {
      done: rules.centerPawn,
      label: t('Peð í miðju borðsins', 'Center pawn'),
      why: t(
        'Af hverju? Miðjupeð tekur pláss og opnar leið fyrir biskupa og drottningu.',
        'Why? A center pawn takes space and opens lines for your Bishops and Queen.',
      ),
    },
    {
      done: rules.minorsDone,
      label: t(
        `Riddarar og biskupar út á góða reiti (${rules.minorsDeveloped}/4)`,
        `Knights & Bishops on active squares (${rules.minorsDeveloped}/4)`,
      ),
      why: t(
        'Af hverju? Mennirnir sem sitja heima gera ekkert. Úti í miðjunni ráðast þeir á fleiri reiti.',
        'Why? Pieces at home do nothing. In the center they attack more squares.',
      ),
    },
    {
      done: rules.castled,
      label: t('Hrókera — kóngur í skjól!', 'Castle — King to safety!'),
      why: t(
        'Af hverju? Kóngurinn kemst í skjól bak við peðin og hrókurinn kemur í leikinn í sama leik.',
        'Why? The King hides behind his pawns and the Rook joins the game in the same move.',
      ),
    },
    {
      done: rules.rooksReady,
      label: t('Hrókar tengdir eða inn á miðjulínu', 'Rooks connected or on center file'),
      why: t(
        'Af hverju? Hrókar eru sterkastir á opnum línum og þegar þeir verja hvor annan.',
        'Why? Rooks are strongest on open files and when they protect each other.',
      ),
    },
    {
      done: rules.kingLuft,
      label: t('Gera loft fyrir kónginn', 'Make luft for your King'),
      why: t(
        'Af hverju? Með smá plássi á bak við peðin kemst kóngurinn undan og verður ekki mátaður á neðstu röð.',
        'Why? With a little space behind the pawns the King can escape and cannot be mated on the back row.',
      ),
    },
  ];

  const completedCount = checklist.filter((c) => c.done).length;
  const materialLabel =
    rules.materialDiff > 0
      ? `+${rules.materialDiff}`
      : rules.materialDiff === 0
        ? t('Jafnt', 'Even')
        : `${rules.materialDiff}`;

  return (
    <div className="kids-game-screen">
      <div className="kids-game-header">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={20} /> {t('Til baka', 'Back')}
        </button>

        <div className="kids-level-title">
          <span className="kids-level-badge">
            🌟 {t('Byrjunarþjálfari', 'Opening Coach')} · {completedCount}/5 ·{' '}
            {t(`Leikur ${current.whiteMoves}/${MAX_OPENING_MOVES}`, `Move ${current.whiteMoves}/${MAX_OPENING_MOVES}`)}
          </span>
          <h2>{t('Gullnu reglurnar í skák', 'Golden Rules Practice')}</h2>
        </div>

        <div className="kids-streak-badge">🏆 {wins}</div>
      </div>

      <div className={`kids-feedback-pill ${feedback.kind}`}>
        <span>{feedback.text}</span>
      </div>

      {pendingAlert && (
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
            onClick={handleContinueAfterAlert}
          >
            <Play size={18} /> {t('Halda samt áfram', 'Keep playing anyway')}
          </button>
        </div>
      )}

      <div className="kids-play-area">
        <div className="kids-board-wrap">
          <Board
            fen={current.fen}
            orientation="white"
            turnColor="white"
            dests={dests}
            movableColor={
              gameOutcome === 'playing' && !botThinking && pendingAlert === null
                ? 'white'
                : undefined
            }
            lastMove={lastMove}
            shapes={warningShapes}
            onMove={handleMove}
            size={520}
            animationDuration={150}
          />
          {goalAwarded && (
            <div className="kids-confetti-burst" aria-hidden="true">
              {['🎉', '⭐', '🏰', '🌟', '🎊', '⭐', '✨', '👑'].map((em, i) => (
                <span key={i} className={`kids-confetti-piece p${i}`}>
                  {em}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="kids-side-controls">
          <div className="kids-checklist-card">
            <div className="kids-picker-label">
              ✅ {t('Gullnu reglurnar (5 skref)', 'Golden Rules (5 steps)')}
            </div>
            <ul className="kids-checklist">
              {checklist.map((item, idx) => (
                <li key={idx} className={item.done ? 'done' : ''}>
                  {item.done ? (
                    <CheckCircle2 size={18} className="kids-check-icon done" />
                  ) : (
                    <Circle size={18} className="kids-check-icon" />
                  )}
                  <span>
                    {item.label}
                    <small className="kids-checklist-why">{item.why}</small>
                  </span>
                </li>
              ))}
            </ul>
            <div className="kids-opening-metrics">
              <span className={`kids-metric-chip ${rules.materialHealthy ? 'ok' : 'bad'}`}>
                ⚖️ {t('Liðsstaða', 'Material')}: {materialLabel}
              </span>
              <span className={`kids-metric-chip ${rules.withinMoveLimit ? 'ok' : 'bad'}`}>
                ⏱️ {current.whiteMoves}/{MAX_OPENING_MOVES}
              </span>
            </div>
          </div>

          <div className="kids-action-stack">
            <button
              type="button"
              className="kids-btn kids-btn-warn kids-btn-lg"
              disabled={(history.length <= 1 && !pendingAlert) || botThinking}
              onClick={handleUndo}
            >
              <Undo2 size={20} /> {t('Til baka um 1 leik', 'Undo 1 move')}
            </button>
            <button type="button" className="kids-btn kids-btn-soft" onClick={restart}>
              <RotateCcw size={18} /> {t('Ný æfing', 'Restart')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

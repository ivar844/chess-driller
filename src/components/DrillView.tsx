import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import {
  CheckCircle2,
  Compass,
  Eye,
  Flame,
  Lightbulb,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ProgressStore,
  RepertoireEntry,
  RepertoireStore,
  SideColor,
} from '../../shared/types';
import { api } from '../api';
import {
  formatLine,
  formatRelativeDue,
  getLegalDests,
  getOpeningFamily,
  getOpeningVariation,
  playTone,
} from '../chessUtils';
import { Board } from './Board';

type DrillMode = 'due' | 'weighted' | 'weak';

interface DrillViewProps {
  initialColor: SideColor;
  initialOpening?: string;
  initialPrefixLine?: string[] | null;
  repertoire: RepertoireStore;
  progress: ProgressStore;
  onProgressUpdated: (progress: ProgressStore) => void;
  onOpenInExplorer: (color: SideColor, line: string[]) => void;
}

interface FeedbackState {
  kind: 'info' | 'ok' | 'warn' | 'err';
  title: string;
  detail?: string;
}

export function DrillView({
  initialColor,
  initialOpening = 'ALL',
  initialPrefixLine = null,
  repertoire,
  progress,
  onProgressUpdated,
  onOpenInExplorer,
}: DrillViewProps) {
  const [color, setColor] = useState<SideColor>(initialColor);
  const [mode, setMode] = useState<DrillMode>('due');
  const [fromMoveOne, setFromMoveOne] = useState(false);
  const [openingFilter, setOpeningFilter] = useState<string>(initialOpening);
  const [variationFilter, setVariationFilter] = useState<string>('ALL');
  const [prefixLine, setPrefixLine] = useState<string[] | null>(initialPrefixLine);
  const [muted, setMuted] = useState(false);

  const [currentCard, setCurrentCard] = useState<RepertoireEntry | null>(null);
  const [fen, setFen] = useState<string>(new Chess().fen());
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [shapes, setShapes] = useState<DrawShape[]>([]);
  const [waitingUser, setWaitingUser] = useState(false);
  const [stepIndex, setStepIndex] = useState(0); // used in fromMoveOne mode
  const [usedHint, setUsedHint] = useState(false);
  const [hadWrongAttempt, setHadWrongAttempt] = useState(false);
  const [revealedAnswer, setRevealedAnswer] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>({
    kind: 'info',
    title: 'Tilbúið til æfingar',
    detail: 'Spilaðu réttan leik úr þínu repertoire.',
  });

  const [sessionStats, setSessionStats] = useState({ correct: 0, wrong: 0, streak: 0 });
  const recentKeysRef = useRef<string[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setColor(initialColor);
  }, [initialColor]);

  useEffect(() => {
    setOpeningFilter(initialOpening || 'ALL');
    setVariationFilter('ALL');
  }, [initialOpening]);

  useEffect(() => {
    setPrefixLine(initialPrefixLine && initialPrefixLine.length > 0 ? initialPrefixLine : null);
  }, [initialPrefixLine]);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const entries = useMemo(() => {
    const map = color === 'w' ? repertoire.white : repertoire.black;
    return Object.values(map);
  }, [color, repertoire]);

  // Group repertoire entries cleanly by opening family (e.g. Caro-Kann, Italian, Sicilian...)
  const openingFamilies = useMemo(() => {
    const now = Date.now();
    const map = new Map<string, { count: number; due: number }>();
    for (const e of entries) {
      const family = getOpeningFamily(e.openingName, e.line);
      const curr = map.get(family) ?? { count: 0, due: 0 };
      curr.count += 1;
      const p = progress[`${color}:${e.posKey}`];
      if (!p || p.dueAt <= now) curr.due += 1;
      map.set(family, curr);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .map(([name, info]) => ({ name, count: info.count, due: info.due }));
  }, [entries, progress, color]);

  // Sub-variations inside the selected opening family
  const familyVariations = useMemo(() => {
    if (openingFilter === 'ALL') return [];
    const map = new Map<string, number>();
    for (const e of entries) {
      if (getOpeningFamily(e.openingName, e.line) !== openingFilter) continue;
      const variation = getOpeningVariation(e.openingName);
      map.set(variation, (map.get(variation) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [entries, openingFilter]);

  const filteredEntries = useMemo(() => {
    let list = entries;
    if (prefixLine && prefixLine.length > 0) {
      list = list.filter((e) => {
        const full = [...e.line, e.moveSan];
        return prefixLine.every((m, idx) => full[idx] === m);
      });
    } else if (openingFilter !== 'ALL') {
      list = list.filter((e) => getOpeningFamily(e.openingName, e.line) === openingFilter);
      if (variationFilter !== 'ALL') {
        list = list.filter((e) => getOpeningVariation(e.openingName) === variationFilter);
      }
    }
    return list;
  }, [entries, openingFilter, variationFilter, prefixLine]);

  const buildPriorityQueue = useCallback((): RepertoireEntry[] => {
    const now = Date.now();
    const scored = filteredEntries.map((entry) => {
      const p = progress[`${color}:${entry.posKey}`];
      const isDue = !p || p.dueAt <= now;
      const isRecent = recentKeysRef.current.includes(entry.posKey);

      let priority = entry.weight * 2;
      if (mode === 'due') {
        if (isDue) priority += 1000;
        if (p && p.lapses > 0 && isDue) priority += p.lapses * 200;
        if (!p) priority += 150; // unseen frequent positions first!
      } else if (mode === 'weak') {
        priority = (p ? p.lapses * 400 + (3 - p.ease) * 200 : 50) + entry.weight;
      } else {
        // weighted mode: prioritize most common opponent lines + slight jitter
        priority = entry.weight * 10 + Math.random() * 15;
      }

      if (isRecent) priority -= 800;
      return { entry, priority, isDue };
    });

    const pool =
      mode === 'due' ? scored.filter((s) => s.isDue) : scored;

    const finalPool = pool.length > 0 ? pool : scored;
    finalPool.sort((a, b) => b.priority - a.priority);
    return finalPool.map((s) => s.entry);
  }, [filteredEntries, progress, color, mode]);

  const dueCount = useMemo(() => {
    const now = Date.now();
    return filteredEntries.filter((e) => {
      const p = progress[`${color}:${e.posKey}`];
      return !p || p.dueAt <= now;
    }).length;
  }, [filteredEntries, progress, color]);

  // Setup a card on the board
  const loadCard = useCallback(
    (card: RepertoireEntry | null, skipAnimation = false) => {
      clearTimer();
      setCurrentCard(card);
      setShapes([]);
      setUsedHint(false);
      setHadWrongAttempt(false);
      setRevealedAnswer(false);

      if (!card) {
        setFen(new Chess().fen());
        setLastMove(undefined);
        setWaitingUser(false);
        return;
      }

      // Track recent to avoid repeating the exact same card back-to-back
      recentKeysRef.current = [card.posKey, ...recentKeysRef.current.slice(0, 4)];

      if (fromMoveOne && card.line.length > 0) {
        // Play from move 1!
        const start = new Chess();
        setFen(start.fen());
        setLastMove(undefined);
        setStepIndex(0);

        if (color === 'b') {
          // Auto-play white's first move
          setWaitingUser(false);
          timerRef.current = window.setTimeout(() => {
            const mv = start.move(card.line[0]);
            setFen(start.fen());
            if (mv) {
              setLastMove([mv.from as Key, mv.to as Key]);
              playTone('move', muted);
            }
            setStepIndex(1);
            setWaitingUser(true);
          }, 260);
        } else {
          setWaitingUser(true);
        }

        setFeedback({
          kind: 'info',
          title: `Spilaðu línuna frá byrjun (${card.openingName})`,
          detail: `Markmið: ${card.line.length + 1} hálfleikir · Spilað ${card.weight}x`,
        });
        return;
      }

      // Fast Lotus-Chess card mode: jump to 1 ply before target and animate opponent's move!
      const chess = new Chess();
      if (card.line.length === 0 || skipAnimation) {
        for (const san of card.line) {
          chess.move(san);
        }
        const history = chess.history({ verbose: true });
        const last = history[history.length - 1];
        setFen(chess.fen());
        setLastMove(last ? [last.from as Key, last.to as Key] : undefined);
        setWaitingUser(true);
      } else {
        for (let i = 0; i < card.line.length - 1; i++) {
          chess.move(card.line[i]);
        }
        const beforeLast = chess.history({ verbose: true }).slice(-1)[0];
        setFen(chess.fen());
        setLastMove(beforeLast ? [beforeLast.from as Key, beforeLast.to as Key] : undefined);
        setWaitingUser(false);

        const oppSan = card.line[card.line.length - 1];
        timerRef.current = window.setTimeout(() => {
          const played = chess.move(oppSan);
          setFen(chess.fen());
          if (played) {
            setLastMove([played.from as Key, played.to as Key]);
            playTone('move', muted);
          }
          setWaitingUser(true);
        }, 280);
      }

      const oppMoveText =
        card.line.length > 0
          ? `Andstæðingur lék ${card.line[card.line.length - 1]}`
          : 'Upphafsleikur þinn';

      setFeedback({
        kind: 'info',
        title: `${oppMoveText} — hvert er svarið þitt?`,
        detail: `${card.openingName} · Komið upp ${card.weight}x í þínum skákum`,
      });
    },
    [fromMoveOne, color, muted],
  );

  const pickNextCard = useCallback(() => {
    const queue = buildPriorityQueue();
    loadCard(queue[0] ?? null);
  }, [buildPriorityQueue, loadCard]);

  // Initial load or when color/mode/filter changes
  useEffect(() => {
    recentKeysRef.current = [];
    pickNextCard();
    return clearTimer;
  }, [color, mode, openingFilter, variationFilter, prefixLine, fromMoveOne]);

  // Find a follow-up card in the repertoire if the user just played card.moveSan (Lotus chaining!)
  const findFollowUpCard = useCallback(
    (card: RepertoireEntry): RepertoireEntry | null => {
      const prefix = [...card.line, card.moveSan];
      const children = filteredEntries.filter(
        (candidate) =>
          candidate.line.length === prefix.length + 1 &&
          prefix.every((m, idx) => candidate.line[idx] === m),
      );
      if (children.length === 0) return null;

      // Prefer due children, weighted by frequency
      const now = Date.now();
      const dueChildren = children.filter((c) => {
        const p = progress[`${color}:${c.posKey}`];
        return !p || p.dueAt <= now;
      });
      const pool = dueChildren.length > 0 ? dueChildren : children;
      const totalWeight = pool.reduce((sum, c) => sum + Math.max(1, c.weight), 0);
      let r = Math.random() * totalWeight;
      for (const c of pool) {
        r -= Math.max(1, c.weight);
        if (r <= 0) return c;
      }
      return pool[0];
    },
    [color, filteredEntries, progress],
  );

  const handleUserMove = async (from: Key, to: Key) => {
    if (!currentCard || !waitingUser) return;

    const chess = new Chess(fen);
    let played;
    try {
      played = chess.move({ from, to, promotion: 'q' });
    } catch {
      return;
    }
    if (!played) return;

    // Handle intermediate moves in "fromMoveOne" mode
    if (fromMoveOne && stepIndex < currentCard.line.length) {
      const expectedSan = currentCard.line[stepIndex];
      if (played.san !== expectedSan) {
        playTone('wrong', muted);
        setShapes([{ orig: from, dest: to, brush: 'red' }]);
        setFeedback({
          kind: 'err',
          title: `Ekki réttur leikur í línunni (${played.san})`,
          detail: `Til að komast í æfingastöðuna á að leika ${expectedSan}.`,
        });
        return;
      }

      playTone('move', muted);
      setShapes([]);
      setFen(chess.fen());
      setLastMove([from, to]);
      const nextStep = stepIndex + 1;
      setStepIndex(nextStep);

      if (nextStep < currentCard.line.length) {
        setWaitingUser(false);
        timerRef.current = window.setTimeout(() => {
          const oppMv = chess.move(currentCard.line[nextStep]);
          setFen(chess.fen());
          if (oppMv) {
            setLastMove([oppMv.from as Key, oppMv.to as Key]);
            playTone('move', muted);
          }
          setStepIndex(nextStep + 1);
          setWaitingUser(true);
        }, 280);
      }
      return;
    }

    // Target position check!
    if (played.san === currentCard.moveSan) {
      playTone('correct', muted);
      setFen(chess.fen());
      setLastMove([from, to]);
      setShapes([{ orig: from, dest: to, brush: 'green' }]);
      setWaitingUser(false);

      const grade = hadWrongAttempt || revealedAnswer ? 'wrong' : usedHint ? 'hint' : 'perfect';
      if (grade === 'perfect') {
        setSessionStats((s) => ({ ...s, correct: s.correct + 1, streak: s.streak + 1 }));
      }

      setFeedback({
        kind: 'ok',
        title: `Rétt! ${played.san}`,
        detail: currentCard.note || 'Frábærlega munað!',
      });

      try {
        const res = await api.recordReview(color, currentCard.posKey, grade);
        onProgressUpdated(res.progress);
      } catch {
        // non-blocking
      }

      // Check for chained follow-up move in the same opening line!
      const followUp = !fromMoveOne ? findFollowUpCard(currentCard) : null;
      timerRef.current = window.setTimeout(() => {
        if (followUp) {
          loadCard(followUp);
        } else {
          pickNextCard();
        }
      }, 780);
      return;
    }

    // Check sound alternative moves
    if (currentCard.altMoves?.includes(played.san)) {
      playTone('move', muted);
      setShapes([{ orig: from, dest: to, brush: 'yellow' }]);
      setFeedback({
        kind: 'warn',
        title: `${played.san} er líka góður leikur!`,
        detail: 'En þú hefur annan leik skráðan í þínu repertoire — reyndu að finna hann.',
      });
      return;
    }

    // Wrong move
    playTone('wrong', muted);
    if (!hadWrongAttempt) {
      setHadWrongAttempt(true);
      setSessionStats((s) => ({ ...s, wrong: s.wrong + 1, streak: 0 }));
      api.recordReview(color, currentCard.posKey, 'wrong').then((r) => onProgressUpdated(r.progress)).catch(() => {});
    }
    setShapes([{ orig: from, dest: to, brush: 'red' }]);
    setFeedback({
      kind: 'err',
      title: `Ekki alveg (${played.san})`,
      detail: 'Reyndu aftur, eða smelltu á „Vísbending“ / „Sýna svar“.',
    });
  };

  const showHint = () => {
    if (!currentCard) return;
    setUsedHint(true);
    const fromSq = currentCard.moveUci.slice(0, 2) as Key;
    setShapes([{ orig: fromSq, brush: 'yellow' }]);
    setFeedback({
      kind: 'warn',
      title: `Vísbending: hreyfðu manninn á ${fromSq}`,
      detail: currentCard.note || undefined,
    });
  };

  const revealAnswer = () => {
    if (!currentCard) return;
    setRevealedAnswer(true);
    const fromSq = currentCard.moveUci.slice(0, 2) as Key;
    const toSq = currentCard.moveUci.slice(2, 4) as Key;
    setShapes([{ orig: fromSq, dest: toSq, brush: 'green' }]);
    setFeedback({
      kind: 'warn',
      title: `Svar: ${currentCard.moveSan}`,
      detail: `${currentCard.note || ''} — Spilaðu leikinn á borðinu til að festa hann í minni.`,
    });
  };

  const chessForBoard = useMemo(() => new Chess(fen), [fen]);
  const dests = useMemo(
    () => (waitingUser ? getLegalDests(chessForBoard) : new Map()),
    [chessForBoard, waitingUser],
  );
  const turnColor = chessForBoard.turn() === 'w' ? 'white' : 'black';
  const orientation = color === 'w' ? 'white' : 'black';
  const cardProg = currentCard ? progress[`${color}:${currentCard.posKey}`] : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top controls */}
      <div
        className="card"
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="pill-group">
              <button
                className={`pill ${color === 'w' ? 'active' : ''}`}
                onClick={() => {
                  setColor('w');
                  setOpeningFilter('ALL');
                  setVariationFilter('ALL');
                  setPrefixLine(null);
                }}
              >
                ♔ Hvítt ({Object.keys(repertoire.white).length})
              </button>
              <button
                className={`pill ${color === 'b' ? 'active' : ''}`}
                onClick={() => {
                  setColor('b');
                  setOpeningFilter('ALL');
                  setVariationFilter('ALL');
                  setPrefixLine(null);
                }}
              >
                ♚ Svart ({Object.keys(repertoire.black).length})
              </button>
            </div>

            <div className="pill-group">
              <button className={`pill ${mode === 'due' ? 'active' : ''}`} onClick={() => setMode('due')}>
                Spaced Rep ({dueCount})
              </button>
              <button className={`pill ${mode === 'weighted' ? 'active' : ''}`} onClick={() => setMode('weighted')}>
                Algengustu
              </button>
              <button className={`pill ${mode === 'weak' ? 'active' : ''}`} onClick={() => setMode('weak')}>
                Erfiðustu
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={fromMoveOne}
                onChange={(e) => setFromMoveOne(e.target.checked)}
              />
              Spila frá leik 1
            </label>
            <button className="btn btn-sm" onClick={() => setMuted((m) => !m)} title="Hljóð">
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </div>
        </div>

        {/* Visual opening picker */}
        {entries.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="opening-picker">
              <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 600, marginRight: 2 }}>
                Veldu byrjun:
              </span>

              {prefixLine && prefixLine.length > 0 && (
                <button
                  className="opening-chip active"
                  onClick={() => setPrefixLine(null)}
                  title="Smelltu til að hreinsa greinasíu"
                >
                  Grein: <span className="mono">{formatLine(prefixLine)}</span>
                  <span className="chip-count">({filteredEntries.length})</span>
                  <X size={13} />
                </button>
              )}

              <button
                className={`opening-chip ${!prefixLine && openingFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => {
                  setPrefixLine(null);
                  setOpeningFilter('ALL');
                  setVariationFilter('ALL');
                }}
              >
                Allar byrjanir <span className="chip-count">({entries.length})</span>
              </button>

              {openingFamilies.map((f) => (
                <button
                  key={f.name}
                  className={`opening-chip ${!prefixLine && openingFilter === f.name ? 'active' : ''}`}
                  onClick={() => {
                    setPrefixLine(null);
                    setOpeningFilter(f.name);
                    setVariationFilter('ALL');
                  }}
                >
                  {f.name}
                  <span className="chip-count">
                    ({f.count}{f.due > 0 ? ` · ${f.due} due` : ''})
                  </span>
                </button>
              ))}
            </div>

            {!prefixLine && openingFilter !== 'ALL' && familyVariations.length > 1 && (
              <div className="opening-picker">
                <span className="muted" style={{ fontSize: '0.78rem', marginRight: 2 }}>
                  Afbrigði:
                </span>
                <button
                  className={`opening-chip ${variationFilter === 'ALL' ? 'active' : ''}`}
                  style={{ padding: '4px 9px', fontSize: '0.78rem' }}
                  onClick={() => setVariationFilter('ALL')}
                >
                  Öll afbrigði
                </button>
                {familyVariations.map((v) => (
                  <button
                    key={v.name}
                    className={`opening-chip ${variationFilter === v.name ? 'active' : ''}`}
                    style={{ padding: '4px 9px', fontSize: '0.78rem' }}
                    onClick={() => setVariationFilter(v.name)}
                  >
                    {v.name} <span className="chip-count">({v.count})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48 }}>
          <h3>Ekkert komið í {color === 'w' ? 'hvíta' : 'svarta'} æfingatréð enn</h3>
          <p className="muted">
            Farðu í <strong>Yfirlit</strong> eða <strong>Kanna &amp; Smíða</strong> og smelltu á{' '}
            <strong>„Sjálfvirk smíði“</strong> til að fylla inn algengustu línurnar úr Chess.com skákunum þínum á nokkrum sekúndum!
          </p>
        </div>
      ) : (
        <div className="workspace">
          <div className="board-col">
            <Board
              fen={fen}
              orientation={orientation}
              turnColor={turnColor}
              dests={dests}
              movableColor={waitingUser ? orientation : undefined}
              lastMove={lastMove}
              shapes={shapes}
              onMove={handleUserMove}
            />

            {currentCard && (
              <div className="move-crumbs">
                <span className="muted" style={{ fontSize: '0.78rem', marginRight: 4 }}>
                  Leikjaröð:
                </span>
                <span className="mono" style={{ fontSize: '0.84rem' }}>
                  {currentCard.line.length > 0 ? formatLine(currentCard.line) : '(Upphafsstaða)'}
                </span>
              </div>
            )}
          </div>

          {/* Right drill panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Session stats */}
            <div className="grid-3">
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Rétt í lotu</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={18} /> {sessionStats.correct}
                </div>
              </div>
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Villur</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <XCircle size={18} /> {sessionStats.wrong}
                </div>
              </div>
              <div className="card" style={{ padding: 12 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Í röð</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--warn)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Flame size={18} /> {sessionStats.streak}
                </div>
              </div>
            </div>

            {/* Active feedback banner */}
            <div className={`feedback-banner ${feedback.kind}`}>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{feedback.title}</div>
              {feedback.detail && <div className="muted" style={{ color: 'var(--text)' }}>{feedback.detail}</div>}
            </div>

            {/* Action buttons */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn" onClick={showHint} disabled={!currentCard || !waitingUser}>
                  <Lightbulb size={15} /> Vísbending
                </button>
                <button className="btn" onClick={revealAnswer} disabled={!currentCard || !waitingUser}>
                  <Eye size={15} /> Sýna svar
                </button>
                <button className="btn" onClick={pickNextCard}>
                  <SkipForward size={15} /> Næsta staða
                </button>
              </div>

              {currentCard && (
                <div
                  style={{
                    borderTop: '1px solid var(--border)',
                    paddingTop: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    fontSize: '0.86rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="muted">Byrjun</span>
                    <strong>{currentCard.openingName}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="muted">Tíðni á móti þér</span>
                    <span className="tag tag-blue">{currentCard.weight} skákir</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="muted">Staða í Spaced Rep</span>
                    <span>
                      {cardProg
                        ? `${cardProg.reps} rétt · ${cardProg.lapses} villur · Næst: ${formatRelativeDue(cardProg.dueAt)}`
                        : 'Ný staða'}
                    </span>
                  </div>
                  <div style={{ marginTop: 6 }}>
                    <button
                      className="btn btn-sm"
                      onClick={() => onOpenInExplorer(color, currentCard.line)}
                    >
                      <Compass size={14} /> Breyta eða skoða í Explorer
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

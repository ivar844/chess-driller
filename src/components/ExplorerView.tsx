import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  FlipVertical,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import type {
  PositionAnalysis,
  PositionStats,
  RepertoireStore,
  SideColor,
} from '../../shared/types';
import { api } from '../api';
import { getLegalDests, playTone, toPosKey } from '../chessUtils';
import { Board } from './Board';

interface ExplorerViewProps {
  initialColor: SideColor;
  initialLine: string[];
  repertoire: RepertoireStore;
  onRepertoireUpdated: (rep: RepertoireStore) => void;
  onDrillBranch: (color: SideColor, line: string[]) => void;
  onNotify: (msg: string) => void;
  onGoSettings: () => void;
}

export function ExplorerView({
  initialColor,
  initialLine,
  repertoire,
  onRepertoireUpdated,
  onDrillBranch,
  onNotify,
  onGoSettings,
}: ExplorerViewProps) {
  const [color, setColor] = useState<SideColor>(initialColor);
  const [flipped, setFlipped] = useState(false);
  const [moves, setMoves] = useState<string[]>(initialLine);
  const [ply, setPly] = useState<number>(initialLine.length);

  const [stats, setStats] = useState<PositionStats | null>(null);
  const [analysis, setAnalysis] = useState<PositionAnalysis | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);

  // Auto-build panel state
  const [showAutoBuild, setShowAutoBuild] = useState(false);
  const [buildStyle, setBuildStyle] = useState<'human' | 'engine' | 'played'>('human');
  const [minGames, setMinGames] = useState(3);
  const [maxPly, setMaxPly] = useState(10);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [buildFromHere, setBuildFromHere] = useState(false);
  const [building, setBuilding] = useState(false);

  // PGN panel state
  const [showPgn, setShowPgn] = useState(false);
  const [pgnText, setPgnText] = useState('');

  useEffect(() => {
    setColor(initialColor);
    setMoves(initialLine);
    setPly(initialLine.length);
    setFlipped(false);
  }, [initialColor, initialLine]);

  const { fen, lastMove, turn, activeLine, chess } = useMemo(() => {
    const c = new Chess();
    const sliced = moves.slice(0, ply);
    const applied: string[] = [];
    let last: [Key, Key] | undefined;

    for (const san of sliced) {
      try {
        const mv = c.move(san);
        if (!mv) break;
        applied.push(mv.san);
        last = [mv.from as Key, mv.to as Key];
      } catch {
        break;
      }
    }
    return {
      fen: c.fen(),
      lastMove: last,
      turn: c.turn() as SideColor,
      activeLine: applied,
      chess: c,
    };
  }, [moves, ply]);

  const posKey = useMemo(() => toPosKey(fen), [fen]);
  const repMap = color === 'w' ? repertoire.white : repertoire.black;
  const savedEntry = repMap[posKey];
  const isMyTurn = turn === color;

  const branchCardCount = useMemo(() => {
    if (activeLine.length === 0) return Object.keys(repMap).length;
    return Object.values(repMap).filter((e) => {
      const full = [...e.line, e.moveSan];
      return activeLine.every((m, idx) => full[idx] === m);
    }).length;
  }, [repMap, activeLine]);

  // Fetch Chess.com position stats + Lichess Cloud Eval whenever position changes
  useEffect(() => {
    let cancelled = false;
    setLoadingAnalysis(true);

    api
      .getPositionStats(color, fen)
      .then((r) => {
        if (!cancelled) setStats(r.stats);
      })
      .catch(() => {
        if (!cancelled) setStats(null);
      });

    api
      .analyzePosition(color, fen, activeLine.length)
      .then((r) => {
        if (!cancelled) {
          setAnalysis(r);
          setLoadingAnalysis(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAnalysis(null);
          setLoadingAnalysis(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [color, fen, activeLine.length]);

  const playSan = (san: string) => {
    const c = new Chess(fen);
    try {
      const mv = c.move(san);
      if (!mv) return;
      const nextMoves = [...activeLine, mv.san];
      setMoves(nextMoves);
      setPly(nextMoves.length);
      playTone('move');
    } catch {
      // ignore
    }
  };

  const handleBoardMove = (from: Key, to: Key) => {
    const c = new Chess(fen);
    try {
      const mv = c.move({ from, to, promotion: 'q' });
      if (!mv) return;
      const nextMoves = [...activeLine, mv.san];
      setMoves(nextMoves);
      setPly(nextMoves.length);
      playTone('move');
    } catch {
      // ignore
    }
  };

  const saveMoveToRepertoire = async (
    moveSan: string,
    source: 'human' | 'engine' | 'played' | 'manual',
    note: string,
    evalCp?: number,
  ) => {
    try {
      const altMoves = analysis?.candidates
        .filter((c) => {
          const bestCp = analysis.candidates[0]?.cp ?? 0;
          return c.san !== moveSan && c.cp !== undefined && bestCp - c.cp <= 35;
        })
        .map((c) => c.san);

      const res = await api.saveRepertoireEntry({
        color,
        fen,
        moveSan,
        line: activeLine,
        note,
        source,
        evalCp,
        altMoves,
      });
      onRepertoireUpdated(res.repertoire);
      onNotify(`Vistað í ${color === 'w' ? 'hvítt' : 'svart'} repertoire: ${moveSan}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Villa við vistun');
    }
  };

  const removeFromRepertoire = async () => {
    try {
      const res = await api.deleteRepertoireEntry(color, posKey);
      onRepertoireUpdated(res.repertoire);
      onNotify('Fjarlægt úr repertoire');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Villa');
    }
  };

  const runAutoBuild = async () => {
    setBuilding(true);
    try {
      const res = await api.autoBuildRepertoire({
        color,
        style: buildStyle,
        minGames,
        maxPly: buildFromHere && activeLine.length > 0 ? Math.max(maxPly, activeLine.length + 6) : maxPly,
        overwriteExisting,
        startLine: buildFromHere && activeLine.length > 0 ? activeLine : undefined,
      });
      onRepertoireUpdated(res.repertoire);
      onNotify(
        `Smíði lokið! +${res.result.added} nýjar stöður, ${res.result.updated} uppfærðar (alls ${res.result.totalInRepertoire} í tré).`,
      );
      setShowAutoBuild(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Sjálfvirk smíði mistókst');
    } finally {
      setBuilding(false);
    }
  };

  const handleImportPgn = async () => {
    if (!pgnText.trim()) return;
    try {
      const res = await api.importPgn(color, pgnText);
      onRepertoireUpdated(res.repertoire);
      onNotify(`Flutti inn ${res.result.imported} stöður úr PGN!`);
      setPgnText('');
      setShowPgn(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PGN innflutningur mistókst');
    }
  };

  const handleExportPgn = async () => {
    try {
      const res = await api.exportPgn(color);
      setPgnText(res.pgn || '(Ekkert í repertoire til að flytja út)');
      setShowPgn(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Útflutningur mistókst');
    }
  };

  // Build arrows on board
  const shapes = useMemo<DrawShape[]>(() => {
    const out: DrawShape[] = [];
    if (savedEntry) {
      out.push({
        orig: savedEntry.moveUci.slice(0, 2) as Key,
        dest: savedEntry.moveUci.slice(2, 4) as Key,
        brush: 'green',
      });
    }
    if (isMyTurn && analysis?.candidates.length) {
      const human = analysis.candidates.find((c) => c.isHumanPick);
      const best = analysis.candidates[0];
      if (human && human.san !== savedEntry?.moveSan) {
        out.push({
          orig: human.uci.slice(0, 2) as Key,
          dest: human.uci.slice(2, 4) as Key,
          brush: 'blue',
        });
      }
      if (best && best.san !== savedEntry?.moveSan && best.san !== human?.san) {
        out.push({
          orig: best.uci.slice(0, 2) as Key,
          dest: best.uci.slice(2, 4) as Key,
          brush: 'yellow',
        });
      }
    }
    return out;
  }, [savedEntry, isMyTurn, analysis]);

  const dests = useMemo(() => getLegalDests(chess), [chess]);
  const orientation = (flipped ? color === 'b' : color === 'w') ? 'white' : 'black';
  const turnColor = turn === 'w' ? 'white' : 'black';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top toolbar */}
      <div
        className="card"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="pill-group">
            <button
              className={`pill ${color === 'w' ? 'active' : ''}`}
              onClick={() => {
                setColor('w');
                setFlipped(false);
              }}
            >
              ♔ Hvítt ({Object.keys(repertoire.white).length})
            </button>
            <button
              className={`pill ${color === 'b' ? 'active' : ''}`}
              onClick={() => {
                setColor('b');
                setFlipped(false);
              }}
            >
              ♚ Svart ({Object.keys(repertoire.black).length})
            </button>
          </div>

          <span className="muted" style={{ fontWeight: 600 }}>
            {stats?.openingName ?? (activeLine.length === 0 ? 'Upphafsstaða' : 'Byrjun')}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {branchCardCount > 0 && (
            <button
              className="btn btn-blue btn-sm"
              onClick={() => onDrillBranch(color, activeLine)}
              title="Æfa aðeins stöður sem byrja á núverandi leikjaröð"
            >
              <Play size={14} /> {activeLine.length > 0 ? `Æfa héðan (${branchCardCount})` : `Æfa (${branchCardCount})`}
            </button>
          )}
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setShowAutoBuild((v) => !v);
              setShowPgn(false);
            }}
          >
            <Sparkles size={14} /> Sjálfvirk smíði
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              setShowPgn((v) => !v);
              setShowAutoBuild(false);
            }}
          >
            <Upload size={14} /> PGN inn/út
          </button>
        </div>
      </div>

      {/* Auto-build drawer */}
      {showAutoBuild && (
        <div className="card" style={{ borderColor: 'var(--accent)' }}>
          <div className="card-header">
            <h3 className="card-title">
              <Sparkles size={16} style={{ color: 'var(--accent)' }} />
              Sjálfvirk smíði fyrir {color === 'w' ? 'Hvítt' : 'Svart'}
            </h3>
            <span className="muted">
              Gengur í gegnum algengustu stöðurnar úr Chess.com skákunum þínum og velur svörin
            </span>
          </div>
          <div className="grid-3">
            <div className="form-field">
              <label>Stíll á svörum</label>
              <select
                className="input"
                value={buildStyle}
                onChange={(e) => setBuildStyle(e.target.value as 'human' | 'engine' | 'played')}
              >
                <option value="human">👤 Hagnýtur / Human + Cloud Eval (mælt með)</option>
                <option value="engine">🏆 Hreinn Stockfish (Cloud Eval #1)</option>
                <option value="played">♟️ Það sem ég spila oftast í dag</option>
              </select>
            </div>
            <div className="form-field">
              <label>Lágmarksfjöldi skáka í stöðu</label>
              <select
                className="input"
                value={minGames}
                onChange={(e) => setMinGames(Number(e.target.value))}
              >
                <option value={2}>≥ 2 skákir (ítarlegt)</option>
                <option value={3}>≥ 3 skákir (hæfilegt)</option>
                <option value={5}>≥ 5 skákir (bara aðallínur)</option>
              </select>
            </div>
            <div className="form-field">
              <label>Hámarksdýpt (hálfleikir)</label>
              <select
                className="input"
                value={maxPly}
                onChange={(e) => setMaxPly(Number(e.target.value))}
              >
                <option value={8}>8 hálfleikir (4 leikir)</option>
                <option value={10}>10 hálfleikir (5 leikir)</option>
                <option value={12}>12 hálfleikir (6 leikir)</option>
                <option value={14}>14 hálfleikir (7 leikir)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                />
                Yfirskrifa stöður sem eru þegar í æfingatrénu
              </label>
              {activeLine.length > 0 && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={buildFromHere}
                    onChange={(e) => setBuildFromHere(e.target.checked)}
                  />
                  Smíða bara út frá núverandi stöðu á borðinu
                </label>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sm" onClick={() => setShowAutoBuild(false)}>
                Hætta við
              </button>
              <button className="btn btn-primary" onClick={runAutoBuild} disabled={building}>
                <Sparkles size={15} className={building ? 'spinner' : undefined} />
                {building ? 'Smíða og sæki Cloud Eval...' : 'Smíða repertoire núna'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PGN import/export drawer */}
      {showPgn && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">PGN Innflutningur &amp; Útflutningur ({color === 'w' ? 'Hvítt' : 'Svart'})</h3>
            <button className="btn btn-sm" onClick={handleExportPgn}>
              <Download size={14} /> Sækja PGN úr repertoire
            </button>
          </div>
          <textarea
            className="input mono"
            rows={6}
            style={{ width: '100%', fontSize: '0.82rem', marginBottom: 10 }}
            placeholder="Límdu PGN hér (t.d. úr Lichess Study) til að flytja inn í æfingatréð..."
            value={pgnText}
            onChange={(e) => setPgnText(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn btn-sm" onClick={() => setShowPgn(false)}>
              Loka
            </button>
            <button className="btn btn-primary btn-sm" onClick={handleImportPgn} disabled={!pgnText.trim()}>
              <Upload size={14} /> Flytja inn PGN
            </button>
          </div>
        </div>
      )}

      {/* Main board + analysis workspace */}
      <div className="workspace">
        <div className="board-col">
          <Board
            fen={fen}
            orientation={orientation}
            turnColor={turnColor}
            dests={dests}
            movableColor={turnColor}
            lastMove={lastMove}
            shapes={shapes}
            onMove={handleBoardMove}
          />

          <div className="board-controls">
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-sm" onClick={() => setPly(0)} disabled={ply === 0} title="Byrjun">
                <RotateCcw size={14} />
              </button>
              <button className="btn btn-sm" onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0}>
                <ChevronLeft size={16} /> Til baka
              </button>
              <button
                className="btn btn-sm"
                onClick={() => setPly((p) => Math.min(moves.length, p + 1))}
                disabled={ply >= moves.length}
              >
                Áfram <ChevronRight size={16} />
              </button>
            </div>
            <button className="btn btn-sm" onClick={() => setFlipped((f) => !f)}>
              <FlipVertical size={14} /> Snúa borði
            </button>
          </div>

          <div className="move-crumbs">
            <button
              className={`crumb-btn ${ply === 0 ? 'active' : ''}`}
              onClick={() => setPly(0)}
            >
              Start
            </button>
            {moves.map((san, idx) => (
              <button
                key={`${idx}-${san}`}
                className={`crumb-btn ${ply === idx + 1 ? 'active' : ''}`}
                onClick={() => setPly(idx + 1)}
              >
                {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}.` : ''}
                {san}
              </button>
            ))}
          </div>
        </div>

        {/* Right info column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Current repertoire status */}
          <div className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {isMyTurn ? 'Þú átt leik í þessari stöðu' : 'Andstæðingur á leik í þessari stöðu'}
                </div>
                {savedEntry ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <span className="tag tag-green mono" style={{ fontSize: '0.92rem' }}>
                      <Check size={14} /> {savedEntry.moveSan}
                    </span>
                    <span className="muted">{savedEntry.note}</span>
                  </div>
                ) : (
                  <div style={{ marginTop: 4, fontWeight: 600 }}>
                    {isMyTurn
                      ? 'Ekki í repertoire enn — veldu leik að neðan'
                      : 'Veldu leik andstæðings til að sjá svarið þitt'}
                  </div>
                )}
              </div>
              {savedEntry && (
                <button className="btn btn-danger btn-sm" onClick={removeFromRepertoire}>
                  <Trash2 size={14} /> Eyða
                </button>
              )}
            </div>
          </div>

          {/* Engine + Human candidates */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">
                <Cpu size={16} style={{ color: 'var(--blue)' }} />
                Vél (Stockfish) &amp; Hagnýtar tillögur
              </h3>
              <span className="muted">
                {loadingAnalysis
                  ? 'Greini...'
                  : analysis?.cloudEvalAvailable
                    ? `Cloud Eval dýpt ${analysis.depth ?? '?'}`
                    : 'Ekki í Cloud Eval'}
              </span>
            </div>

            {!loadingAnalysis && (!analysis || analysis.candidates.length === 0) ? (
              <p className="muted" style={{ margin: 0 }}>
                Þessi staða er ekki í Lichess Cloud Eval (oftast þegar komið er út fyrir algengustu byrjanir).
                Þú getur samt bætt leik úr skákunum þínum hér að neðan.
              </p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Leikur</th>
                    <th>Mat</th>
                    <th>Merking / Framhald</th>
                    {isMyTurn && <th />}
                  </tr>
                </thead>
                <tbody>
                  {(analysis?.candidates ?? []).map((cand) => {
                    const isSaved = savedEntry?.moveSan === cand.san;
                    return (
                      <tr key={cand.san} className="clickable" onClick={() => playSan(cand.san)}>
                        <td className="mono" style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                          {cand.san}
                        </td>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {cand.evalText}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 3 }}>
                            {cand.isHumanPick && (
                              <span className="tag tag-blue">
                                <User size={11} /> Hagnýtur
                              </span>
                            )}
                            {cand.isBest && <span className="tag tag-green">🏆 Best</span>}
                            {cand.myGames && (
                              <span className="tag tag-muted">
                                Þú: {cand.myGames}x ({cand.myScorePct}%)
                              </span>
                            )}
                          </div>
                          {cand.humanReason && (
                            <div className="muted" style={{ fontSize: '0.78rem' }}>
                              {cand.humanReason}
                            </div>
                          )}
                          <div className="mono muted" style={{ fontSize: '0.76rem' }}>
                            {cand.pvSan.join(' ')}
                          </div>
                        </td>
                        {isMyTurn && (
                          <td onClick={(e) => e.stopPropagation()}>
                            <button
                              className={`btn btn-sm ${isSaved ? 'btn-primary' : ''}`}
                              onClick={() =>
                                saveMoveToRepertoire(
                                  cand.san,
                                  cand.isHumanPick ? 'human' : 'engine',
                                  cand.isHumanPick
                                    ? `Hagnýtur (${cand.evalText}): ${cand.humanReason ?? ''}`
                                    : `Stockfish (${cand.evalText})`,
                                  cand.cp,
                                )
                              }
                            >
                              {isSaved ? <Check size={13} /> : <Plus size={13} />}
                              {isSaved ? 'Í tré' : 'Æfa'}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Your real games in this position */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">
                ♟️ Þínar skákir ({stats?.total ?? 0})
              </h3>
              {stats && (
                <span className="muted">
                  Árangur hér: <strong>{stats.scorePct}%</strong> ({stats.W}S / {stats.D}J / {stats.L}T)
                </span>
              )}
            </div>

            {!stats || stats.moves.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                Þú hefur ekki lent í þessari stöðu í vistuðum Chess.com skákum.
              </p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Leikur</th>
                    <th>Tíðni</th>
                    <th>Árangur</th>
                    {isMyTurn && <th />}
                  </tr>
                </thead>
                <tbody>
                  {stats.moves.slice(0, 10).map((mv) => {
                    const share = Math.round((mv.games / stats.total) * 100);
                    const isSaved = savedEntry?.moveSan === mv.san;
                    return (
                      <tr key={mv.san} className="clickable" onClick={() => playSan(mv.san)}>
                        <td className="mono" style={{ fontWeight: 700 }}>{mv.san}</td>
                        <td>
                          <strong>{mv.games}</strong>{' '}
                          <span className="muted">({share}%)</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span
                              className={`tag ${
                                mv.scorePct >= 55
                                  ? 'tag-green'
                                  : mv.scorePct <= 45
                                    ? 'tag-red'
                                    : 'tag-muted'
                              }`}
                            >
                              {mv.scorePct}%
                            </span>
                            <div className="wdl-bar" style={{ width: 80 }}>
                              <div className="wdl-w" style={{ width: `${(mv.W / mv.games) * 100}%` }} />
                              <div className="wdl-d" style={{ width: `${(mv.D / mv.games) * 100}%` }} />
                              <div className="wdl-l" style={{ width: `${(mv.L / mv.games) * 100}%` }} />
                            </div>
                          </div>
                        </td>
                        {isMyTurn && (
                          <td onClick={(e) => e.stopPropagation()}>
                            <button
                              className={`btn btn-sm ${isSaved ? 'btn-primary' : ''}`}
                              onClick={() =>
                                saveMoveToRepertoire(
                                  mv.san,
                                  'played',
                                  `Úr skákunum þínum (${mv.games}x · ${mv.scorePct}%)`,
                                )
                              }
                            >
                              {isSaved ? <Check size={13} /> : <Plus size={13} />}
                              {isSaved ? 'Í tré' : 'Æfa'}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Optional Lichess 1200-1600 community stats */}
          <div className="card" style={{ padding: 14 }}>
            <div className="card-header" style={{ marginBottom: analysis?.lichessMoves.length ? 10 : 0 }}>
              <h3 className="card-title" style={{ fontSize: '0.92rem' }}>
                📊 Lichess samfélags-tölfræði (þitt level)
              </h3>
              {analysis?.lichessStatus === 'no-token' && (
                <button className="btn btn-sm" onClick={onGoSettings}>
                  Virkja í stillingum
                </button>
              )}
            </div>
            {analysis?.lichessStatus === 'no-token' ? (
              <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.82rem' }}>
                Valfrjálst: ef þú setur inn ókeypis Lichess API lykil í Stillingum sérðu líka hvaða leikir eru
                algengastir hjá milljónum spilara á rating-bilinu 1200–1600 (eins og Lotus Chess).
              </p>
            ) : analysis?.lichessMoves.length ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Leikur</th>
                    <th>Skákir</th>
                    <th>Hvítt / Jafnt / Svart</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.lichessMoves.slice(0, 6).map((lm) => (
                    <tr key={lm.san} className="clickable" onClick={() => playSan(lm.san)}>
                      <td className="mono" style={{ fontWeight: 700 }}>{lm.san}</td>
                      <td>{lm.games.toLocaleString('is-IS')}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="muted" style={{ fontSize: '0.78rem' }}>
                            {lm.whitePct}% / {lm.drawPct}% / {lm.blackPct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.82rem' }}>
                Engar Lichess tölur fyrir þessa stöðu.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

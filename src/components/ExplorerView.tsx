import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import {
  BookPlus,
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
  OpponentSource,
  PositionAnalysis,
  PositionStats,
  ProgressStore,
  RepertoireStore,
  Settings,
  SideColor,
} from '../../shared/types';
import { api } from '../api';
import { getLegalDests, playTone, toPosKey } from '../chessUtils';
import { openingLabel, useLanguage, useText } from '../i18n';
import { Board } from './Board';
import { OpeningCatalogPanel } from './OpeningCatalogPanel';

interface ExplorerViewProps {
  initialColor: SideColor;
  initialLine: string[];
  repertoire: RepertoireStore;
  progress: ProgressStore;
  settings: Settings | null;
  explorerProxyActive?: boolean;
  onRepertoireUpdated: (rep: RepertoireStore) => void;
  onDrillBranch: (color: SideColor, line: string[]) => void;
  onDrillOpening: (color: SideColor, openingFamily: string) => void;
  onNotify: (msg: string) => void;
  onStatus: (msg: string | null) => void;
  onGoSettings: () => void;
}

export function ExplorerView({
  initialColor,
  initialLine,
  repertoire,
  progress,
  settings,
  explorerProxyActive = false,
  onRepertoireUpdated,
  onDrillBranch,
  onDrillOpening,
  onNotify,
  onStatus,
  onGoSettings,
}: ExplorerViewProps) {
  const t = useText();
  const language = useLanguage();
  const hasLichessToken = Boolean(settings?.lichessToken?.trim()) || explorerProxyActive;

  const [color, setColor] = useState<SideColor>(initialColor);
  const [flipped, setFlipped] = useState(false);
  const [moves, setMoves] = useState<string[]>(initialLine);
  const [ply, setPly] = useState<number>(initialLine.length);

  const [stats, setStats] = useState<PositionStats | null>(null);
  const [analysis, setAnalysis] = useState<PositionAnalysis | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);

  // Auto-build panel state
  const [showAutoBuild, setShowAutoBuild] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [buildStyle, setBuildStyle] = useState<'human' | 'engine' | 'played'>('human');
  const [opponentSource, setOpponentSource] = useState<OpponentSource>(
    hasLichessToken ? 'mixed' : 'games',
  );
  const [minGames, setMinGames] = useState(3);
  const [minReachPct, setMinReachPct] = useState(2);
  const [maxPly, setMaxPly] = useState(14);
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

  useEffect(() => {
    if (hasLichessToken && opponentSource === 'games') {
      setOpponentSource('mixed');
    }
  }, [hasLichessToken]);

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
      onNotify(t(`Vistaður leikur: ${moveSan}`, `Saved move: ${moveSan}`));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Villa við vistun', 'Could not save the move'));
    }
  };

  const removeFromRepertoire = async () => {
    try {
      const res = await api.deleteRepertoireEntry(color, posKey);
      onRepertoireUpdated(res.repertoire);
      onNotify(t('Fjarlægt úr æfingatrénu', 'Removed from repertoire'));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Villa');
    }
  };

  const runAutoBuild = async () => {
    setBuilding(true);
    try {
      const effectiveSource = !hasLichessToken ? 'games' : opponentSource;
      const res = await api.autoBuildRepertoire(
        {
          color,
          style: buildStyle,
          minGames,
          minReachPct,
          opponentSource: effectiveSource,
          maxPly:
            buildFromHere && activeLine.length > 0
              ? Math.max(maxPly, activeLine.length + 8)
              : maxPly,
          overwriteExisting,
          startLine: buildFromHere && activeLine.length > 0 ? activeLine : undefined,
        },
        (msg) => onStatus(msg),
      );
      onRepertoireUpdated(res.repertoire);
      onNotify(
        t(`Smíði lokið! +${res.result.added} nýjar stöður, ${res.result.updated} uppfærðar (alls ${res.result.totalInRepertoire} í tré).`,
          `Build complete! ${res.result.added} new, ${res.result.updated} updated (${res.result.totalInRepertoire} total).`),
      );
      setShowAutoBuild(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Sjálfvirk smíði mistókst', 'Auto-build failed'));
    } finally {
      setBuilding(false);
      onStatus(null);
    }
  };

  const handleImportPgn = async () => {
    if (!pgnText.trim()) return;
    try {
      const res = await api.importPgn(color, pgnText);
      onRepertoireUpdated(res.repertoire);
      onNotify(t(`Flutti inn ${res.result.imported} stöður úr PGN!`, `Imported ${res.result.imported} positions from PGN!`));
      setPgnText('');
      setShowPgn(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('PGN innflutningur mistókst', 'PGN import failed'));
    }
  };

  const handleExportPgn = async () => {
    try {
      const res = await api.exportPgn(color);
      setPgnText(res.pgn || t('(Ekkert í æfingatrénu til að flytja út)', '(Nothing to export)'));
      setShowPgn(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Útflutningur mistókst', 'Export failed'));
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

  const totalLichessGames = useMemo(
    () => (analysis?.lichessMoves ?? []).reduce((sum, m) => sum + m.games, 0),
    [analysis],
  );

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
              ♔ {t('Hvítt', 'White')} ({Object.keys(repertoire.white).length})
            </button>
            <button
              className={`pill ${color === 'b' ? 'active' : ''}`}
              onClick={() => {
                setColor('b');
                setFlipped(false);
              }}
            >
              ♚ {t('Svart', 'Black')} ({Object.keys(repertoire.black).length})
            </button>
          </div>

          <span className="muted" style={{ fontWeight: 600 }}>
            {openingLabel(stats?.openingName ?? (activeLine.length === 0 ? 'Upphafsstaða' : 'Byrjun'), language)}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {branchCardCount > 0 && (
            <button
              className="btn btn-blue btn-sm"
              onClick={() => onDrillBranch(color, activeLine)}
              title={t('Æfa aðeins stöður sem byrja á núverandi leikjaröð', 'Practise positions from the current line')}
            >
              <Play size={14} /> {activeLine.length > 0 ? t('Æfa héðan', 'Practise from here') : t('Æfa', 'Practise')} ({branchCardCount})
            </button>
          )}
          <button
            className="btn btn-sm"
            onClick={() => {
              setShowCatalog((v) => !v);
              setShowAutoBuild(false);
              setShowPgn(false);
            }}
          >
            <BookPlus size={14} /> {t('Byrjanasafn', 'Opening catalogue')}
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setShowAutoBuild((v) => !v);
              setShowCatalog(false);
              setShowPgn(false);
            }}
          >
            <Sparkles size={14} /> {t('Sjálfvirk smíði', 'Auto-build')}
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              setShowPgn((v) => !v);
              setShowAutoBuild(false);
              setShowCatalog(false);
            }}
          >
            <Upload size={14} /> {t('PGN inn/út', 'PGN import/export')}
          </button>
        </div>
      </div>

      {/* Opening Catalog drawer */}
      {showCatalog && (
        <OpeningCatalogPanel
          initialColor={color}
          repertoire={repertoire}
          progress={progress}
          settings={settings}
          explorerProxyActive={explorerProxyActive}
          onRepertoireUpdated={onRepertoireUpdated}
          onDrillOpening={onDrillOpening}
          onOpenInExplorer={(c, line) => {
            setColor(c);
            setMoves(line);
            setPly(line.length);
            setShowCatalog(false);
          }}
          onGoSettings={onGoSettings}
          onNotify={onNotify}
          onStatus={onStatus}
          onClose={() => setShowCatalog(false)}
        />
      )}

      {/* Auto-build drawer */}
      {showAutoBuild && (
        <div className="card" style={{ borderColor: 'var(--accent)' }}>
          <div className="card-header">
            <h3 className="card-title">
              <Sparkles size={16} style={{ color: 'var(--accent)' }} />
              {t('Sjálfvirk smíði fyrir', 'Auto-build for')} {color === 'w' ? t('hvítt', 'White') : t('svart', 'Black')}
            </h3>
            <span className="muted">
              {t('Fer dýpra á algengum aðallínum og stoppar á sjaldgæfum hliðarlínum.', 'Builds deeper common lines and stops early on rare branches.')}
            </span>
          </div>

          <div className="grid-2">
            <div className="form-field">
              <label>{t('Heimild mótsvara andstæðinga', 'Source of opponent replies')}</label>
              <select
                className="input"
                value={hasLichessToken ? opponentSource : 'games'}
                onChange={(e) => setOpponentSource(e.target.value as OpponentSource)}
              >
                <option value="mixed" disabled={!hasLichessToken}>
                  {t('Blandað: mínar skákir + Lichess', 'Mixed: my games + Lichess')} {hasLichessToken ? t('(mælt með)', '(recommended)') : t('(þarf Lichess lykil)', '(requires a Lichess token)')}
                </option>
                <option value="lichess" disabled={!hasLichessToken}>
                  {t('Lichess samfélag', 'Lichess community')} {!hasLichessToken && t('(þarf Lichess lykil)', '(requires a Lichess token)')}
                </option>
                <option value="games">{t('Eingöngu mínar eigin skákir', 'My games only')}</option>
              </select>
              {!hasLichessToken && (
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  {t('Viltu líka algengustu andsvör samfélagsins?', 'Want common replies from the community too?')}{' '}
                  <button
                    className="btn btn-sm"
                    style={{ padding: '1px 7px', fontSize: '0.76rem', marginLeft: 4 }}
                    onClick={onGoSettings}
                  >
                    {t('Setja inn ókeypis Lichess lykil', 'Add a free Lichess token')}
                  </button>
                </span>
              )}
            </div>

            <div className="form-field">
              <label>{t('Stíll á þínum svörum', 'Your reply style')}</label>
              <select
                className="input"
                value={buildStyle}
                onChange={(e) => setBuildStyle(e.target.value as 'human' | 'engine' | 'played')}
              >
                <option value="human">{t('👤 Hagnýtur + Cloud Eval (mælt með)', '👤 Practical + Cloud Eval (recommended)')}</option>
                <option value="engine">{t('🏆 Hreinn Stockfish (Cloud Eval #1)', '🏆 Best Stockfish move (Cloud Eval #1)')}</option>
                <option value="played">{t('♟️ Það sem ég spila oftast', '♟️ My most played move')}</option>
              </select>
            </div>
          </div>

          <div className="grid-3">
            <div className="form-field">
              <label>{t('Líkindamörk', 'Minimum likelihood')}</label>
              <select
                className="input"
                value={minReachPct}
                onChange={(e) => setMinReachPct(Number(e.target.value))}
              >
                <option value={5}>{t('≥ 5% (aðallínur)', '≥ 5% (main lines)')}</option>
                <option value={2}>{t('≥ 2% (mælt með)', '≥ 2% (recommended)')}</option>
                <option value={1}>{t('≥ 1% (ítarlegt)', '≥ 1% (detailed)')}</option>
              </select>
            </div>

            <div className="form-field">
              <label>{t('Lágmark úr þínum skákum', 'Minimum from your games')}</label>
              <select
                className="input"
                value={minGames}
                onChange={(e) => setMinGames(Number(e.target.value))}
              >
                {[2, 3, 5].map((games) => <option key={games} value={games}>≥ {games} {t('skákir', 'games')}</option>)}
              </select>
            </div>

            <div className="form-field">
              <label>{t('Hámarksdýpt', 'Maximum depth')}</label>
              <select
                className="input"
                value={maxPly}
                onChange={(e) => setMaxPly(Number(e.target.value))}
              >
                {[10, 12, 14, 16, 18, 20].map((depth) => <option key={depth} value={depth}>{t(`${depth} hálfleikir`, `${depth} half-moves`)}</option>)}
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
                {t('Yfirskrifa stöður sem eru þegar í æfingatrénu', 'Overwrite existing repertoire positions')}
              </label>
              {activeLine.length > 0 && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={buildFromHere}
                    onChange={(e) => setBuildFromHere(e.target.checked)}
                  />
                  {t('Smíða bara út frá núverandi stöðu á borðinu', 'Build only from the current position')}
                </label>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sm" onClick={() => setShowAutoBuild(false)}>
                {t('Hætta við', 'Cancel')}
              </button>
              <button className="btn btn-primary" onClick={runAutoBuild} disabled={building}>
                <Sparkles size={15} className={building ? 'spinner' : undefined} />
                {building ? t('Smíða og sæki Cloud Eval...', 'Building and fetching Cloud Eval...') : t('Smíða æfingatré núna', 'Build repertoire now')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PGN import/export drawer */}
      {showPgn && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t('PGN inn/út', 'PGN import/export')} ({color === 'w' ? t('Hvítt', 'White') : t('Svart', 'Black')})</h3>
            <button className="btn btn-sm" onClick={handleExportPgn}>
              <Download size={14} /> {t('Sækja PGN úr æfingatrénu', 'Download repertoire PGN')}
            </button>
          </div>
          <textarea
            className="input mono"
            rows={6}
            style={{ width: '100%', fontSize: '0.82rem', marginBottom: 10 }}
            placeholder={t('Límdu PGN hér (t.d. úr Lichess Study)...', 'Paste PGN here (e.g. from a Lichess Study)...')}
            value={pgnText}
            onChange={(e) => setPgnText(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn btn-sm" onClick={() => setShowPgn(false)}>
              {t('Loka', 'Close')}
            </button>
            <button className="btn btn-primary btn-sm" onClick={handleImportPgn} disabled={!pgnText.trim()}>
              <Upload size={14} /> {t('Flytja inn PGN', 'Import PGN')}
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
              <button className="btn btn-sm" onClick={() => setPly(0)} disabled={ply === 0} title={t('Upphafsstaða', 'Starting position')}>
                <RotateCcw size={14} />
              </button>
              <button className="btn btn-sm" onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0}>
                <ChevronLeft size={16} /> {t('Til baka', 'Back')}
              </button>
              <button
                className="btn btn-sm"
                onClick={() => setPly((p) => Math.min(moves.length, p + 1))}
                disabled={ply >= moves.length}
              >
                {t('Áfram', 'Forward')} <ChevronRight size={16} />
              </button>
            </div>
            <button className="btn btn-sm" onClick={() => setFlipped((f) => !f)}>
              <FlipVertical size={14} /> {t('Snúa borði', 'Flip board')}
            </button>
          </div>

          <div className="move-crumbs">
            <button
              className={`crumb-btn ${ply === 0 ? 'active' : ''}`}
              onClick={() => setPly(0)}
            >
               {t('Byrjun', 'Start')}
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
                  {isMyTurn ? t('Þú átt leik í þessari stöðu', 'Your move') : t('Andstæðingur á leik í þessari stöðu', 'Opponent to move')}
                </div>
                {savedEntry ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                    <span className="tag tag-green mono" style={{ fontSize: '0.92rem' }}>
                      <Check size={14} /> {savedEntry.moveSan}
                    </span>
                    <span className="muted">{savedEntry.note}</span>
                  </div>
                ) : (
                  <div style={{ marginTop: 4, fontWeight: 600 }}>
                    {isMyTurn
                      ? t('Ekki í æfingatré enn — veldu leik að neðan', 'Not in your repertoire yet — choose a move below')
                      : t('Veldu leik andstæðings til að sjá svarið þitt', 'Choose an opponent move to see your reply')}
                  </div>
                )}
              </div>
              {savedEntry && (
                <button className="btn btn-danger btn-sm" onClick={removeFromRepertoire}>
                  <Trash2 size={14} /> {t('Eyða', 'Delete')}
                </button>
              )}
            </div>
          </div>

          {/* Engine + Human candidates */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">
                <Cpu size={16} style={{ color: 'var(--blue)' }} />
                {t('Stockfish og hagnýtar tillögur', 'Stockfish and practical suggestions')}
              </h3>
              <span className="muted">
                {loadingAnalysis
                  ? t('Greini...', 'Analysing...')
                  : analysis?.cloudEvalAvailable
                    ? `${t('Cloud Eval dýpt', 'Cloud Eval depth')} ${analysis.depth ?? '?'}`
                    : t('Ekki í Cloud Eval', 'Not in Cloud Eval')}
              </span>
            </div>

            {!loadingAnalysis && (!analysis || analysis.candidates.length === 0) ? (
              <p className="muted" style={{ margin: 0 }}>
                {t('Þessi staða er ekki í Lichess Cloud Eval. Þú getur samt bætt við leik úr skákunum þínum eða Lichess hér að neðan.', 'This position isn’t in Lichess Cloud Eval. You can still add a move from your games or Lichess below.')}
              </p>
            ) : (
              <div className="table-scroll">
                <table className="data-table compact-mobile-table">
                  <thead>
                    <tr>
                      <th>{t('Leikur', 'Move')}</th>
                      <th>{t('Mat', 'Eval')}</th>
                      <th>{t('Merking / Framhald', 'Tags / Continuation')}</th>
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
                                  <User size={11} /> {t('Hagnýtur', 'Practical')}
                                </span>
                              )}
                              {cand.isBest && <span className="tag tag-green">🏆 {t('Besti', 'Best')}</span>}
                              {cand.myGames && (
                                <span className="tag tag-muted">
                                  {t('Þú:', 'You:')} {cand.myGames}x ({cand.myScorePct}%)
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
                                      ? `${t('Hagnýtur', 'Practical')} (${cand.evalText}): ${cand.humanReason ?? ''}`
                                      : `Stockfish (${cand.evalText})`,
                                    cand.cp,
                                  )
                                }
                              >
                                {isSaved ? <Check size={13} /> : <Plus size={13} />}
                                {isSaved ? t('Í tré', 'Saved') : t('Æfa', 'Practise')}
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Your real games in this position */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">
                ♟️ {t('Þínar skákir', 'Your games')} ({stats?.total ?? 0})
              </h3>
              {stats && (
                <span className="muted">
                  {t('Árangur hér:', 'Score here:')} <strong>{stats.scorePct}%</strong> {t(`(${stats.W}S / ${stats.D}J / ${stats.L}T)`, `(${stats.W}W / ${stats.D}D / ${stats.L}L)`)}
                </span>
              )}
            </div>

            {!stats || stats.moves.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                {t('Þú hefur ekki lent í þessari stöðu í vistuðum skákum.', 'You haven’t reached this position in your saved games.')}
              </p>
            ) : (
              <div className="table-scroll">
                <table className="data-table compact-mobile-table">
                  <thead>
                    <tr>
                      <th>{t('Leikur', 'Move')}</th>
                      <th>{t('Tíðni', 'Frequency')}</th>
                      <th>{t('Árangur', 'Score')}</th>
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
                            <strong>{share}%</strong>{' '}
                            <span className="muted">({mv.games})</span>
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
                              <div className="wdl-bar hide-mobile" style={{ width: 80 }}>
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
                                    `${t('Úr skákunum þínum', 'From your games')} (${mv.games}x · ${mv.scorePct}%)`,
                                  )
                                }
                              >
                                {isSaved ? <Check size={13} /> : <Plus size={13} />}
                                {isSaved ? t('Í tré', 'Saved') : t('Æfa', 'Practise')}
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Lichess community stats with % share */}
          <div className="card" style={{ padding: 14 }}>
            <div className="card-header" style={{ marginBottom: analysis?.lichessMoves.length ? 10 : 0 }}>
              <h3 className="card-title" style={{ fontSize: '0.92rem' }}>
                📊 {t('Algengustu leikir í Lichess samfélaginu', 'Most common moves on Lichess')}
              </h3>
              {analysis?.lichessStatus === 'no-token' && (
                <button className="btn btn-sm btn-blue" onClick={onGoSettings}>
                  {t('Virkja í stillingum', 'Enable in Settings')}
                </button>
              )}
            </div>
            {analysis?.lichessStatus === 'no-token' ? (
              <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.82rem' }}>
                {t('Settu inn ókeypis Lichess lykil í Stillingum til að sjá algengustu andsvörin á þínu rating-bili.', 'Add a free Lichess token in Settings to see common replies at your rating.')}
              </p>
            ) : analysis?.lichessMoves.length ? (
              <div className="table-scroll">
                <table className="data-table compact-mobile-table">
                  <thead>
                    <tr>
                      <th>{t('Leikur', 'Move')}</th>
                      <th>{t('Tíðni (%)', 'Frequency (%)')}</th>
                      <th>{t('Hvítt / Jafnt / Svart', 'White / Draw / Black')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.lichessMoves.slice(0, 8).map((lm) => {
                      const pct =
                        totalLichessGames > 0
                          ? Math.max(1, Math.round((lm.games / totalLichessGames) * 100))
                          : 0;
                      return (
                        <tr key={lm.san} className="clickable" onClick={() => playSan(lm.san)}>
                          <td className="mono" style={{ fontWeight: 700 }}>{lm.san}</td>
                          <td>
                            <strong>{pct}%</strong>{' '}
                            <span className="muted" style={{ fontSize: '0.78rem' }}>
                              ({lm.games.toLocaleString(language)})
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div className="wdl-bar hide-mobile" style={{ width: 72 }}>
                                <div className="wdl-w" style={{ width: `${lm.whitePct}%` }} />
                                <div className="wdl-d" style={{ width: `${lm.drawPct}%` }} />
                                <div className="wdl-l" style={{ width: `${lm.blackPct}%` }} />
                              </div>
                              <span className="muted" style={{ fontSize: '0.76rem' }}>
                                {lm.whitePct}% / {lm.drawPct}% / {lm.blackPct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.82rem' }}>
                {t('Engar Lichess tölur fyrir þessa stöðu.', 'No Lichess statistics for this position.')}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

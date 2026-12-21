import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  GitBranch,
  Play,
  Sparkles,
} from 'lucide-react';
import type {
  DeviationReport,
  DrillFocusRequest,
  GameDeviation,
  RepertoireStore,
  SideColor,
} from '../../shared/types';
import { api } from '../api';
import { formatLine, formatTimeAgo } from '../chessUtils';
import { analyzeDeviation } from '../engine/evalLeaks';
import { openingLabel, useLanguage, useText } from '../i18n';

type DeviationFilter = 'deviations' | 'novelties' | 'all';
type SideFilter = 'all' | SideColor;

interface RecentDeviationsPanelProps {
  totalGamesCached: number;
  lastSyncedAt: number | null;
  repertoire: RepertoireStore;
  onDrillFocus: (req: Omit<DrillFocusRequest, 'id'>) => void;
  onOpenInExplorer: (color: SideColor, line: string[]) => void;
}

const INITIAL_VISIBLE_ROWS = 10;

export function RecentDeviationsPanel({
  totalGamesCached,
  lastSyncedAt,
  repertoire,
  onDrillFocus,
  onOpenInExplorer,
}: RecentDeviationsPanelProps) {
  const t = useText();
  const language = useLanguage();

  const [report, setReport] = useState<DeviationReport | null>(null);
  const [filter, setFilter] = useState<DeviationFilter>('deviations');
  const [sideFilter, setSideFilter] = useState<SideFilter>('all');
  const [gameLimit, setGameLimit] = useState<number>(50);
  const [showAllRows, setShowAllRows] = useState<boolean>(false);

  const hasRepertoire =
    Object.keys(repertoire.white).length > 0 || Object.keys(repertoire.black).length > 0;

  useEffect(() => {
    let cancelled = false;
    if (totalGamesCached === 0) {
      setReport(null);
      return;
    }
    api
      .getRecentDeviations(gameLimit)
      .then((res) => {
        if (!cancelled) setReport(res);
      })
      .catch(() => {
        if (!cancelled) setReport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [totalGamesCached, lastSyncedAt, repertoire, gameLimit]);

  useEffect(() => {
    setShowAllRows(false);
  }, [filter, sideFilter, gameLimit]);

  const sideItems = useMemo(() => {
    if (!report) return [];
    if (sideFilter === 'all') return report.items;
    return report.items.filter((item) => item.color === sideFilter);
  }, [report, sideFilter]);

  const counts = useMemo(() => {
    let deviations = 0;
    let novelties = 0;
    let inBook = 0;
    for (const item of sideItems) {
      if (item.kind === 'player_deviation') deviations += 1;
      else if (item.kind === 'opponent_novelty') novelties += 1;
      else if (item.kind === 'in_book') inBook += 1;
    }
    return { deviations, novelties, inBook, total: sideItems.length };
  }, [sideItems]);

  const visibleItems = useMemo(() => {
    if (filter === 'deviations') {
      return sideItems.filter((item) => item.kind === 'player_deviation');
    }
    if (filter === 'novelties') {
      return sideItems.filter((item) => item.kind === 'opponent_novelty');
    }
    return sideItems;
  }, [sideItems, filter]);

  const uniqueDeviationsByColor = useMemo(() => {
    const collect = (color: SideColor) => {
      const posKeys: string[] = [];
      const seen = new Set<string>();
      const playedMoveByPosKey: Record<string, string> = {};
      for (const item of report?.items ?? []) {
        if (item.kind !== 'player_deviation' || item.color !== color || !item.posKey) continue;
        if (seen.has(item.posKey)) continue;
        seen.add(item.posKey);
        posKeys.push(item.posKey);
        if (item.playedSan) playedMoveByPosKey[item.posKey] = item.playedSan;
      }
      return { posKeys, playedMoveByPosKey };
    };
    return { w: collect('w'), b: collect('b') };
  }, [report]);

  const [busyDrill, setBusyDrill] = useState(false);

  const buildFocus = async (
    items: GameDeviation[],
  ): Promise<Pick<DrillFocusRequest, 'playedLossCpByPosKey' | 'continuationByPosKey'>> => {
    const playedLossCpByPosKey: Record<string, number> = {};
    const continuationByPosKey: Record<string, string[]> = {};
    for (const item of items) {
      if (!item.posKey || !item.fen || !item.playedSan || !item.expectedSan) continue;
      const res = await analyzeDeviation(item.fen, item.playedSan, item.expectedSan);
      if (!res) continue;
      playedLossCpByPosKey[item.posKey] = res.lossCp;
      if (res.continuation) continuationByPosKey[item.posKey] = res.continuation;
    }
    return { playedLossCpByPosKey, continuationByPosKey };
  };

  const drillSingleDeviation = async (item: GameDeviation) => {
    if (!item.posKey || busyDrill) return;
    setBusyDrill(true);
    const extra = await buildFocus([item]).finally(() => setBusyDrill(false));
    const moveText = item.moveNumber
      ? `${item.moveNumber}.${item.color === 'b' ? '..' : ''}`
      : '';
    const playedSuffix = item.playedSan ? ` (${item.playedSan})` : '';
    onDrillFocus({
      color: item.color,
      posKeys: [item.posKey],
      label: {
        is: `Úr skák: ${moveText ? `leikur ${item.moveNumber}` : 'staða'}${playedSuffix}`,
        en: `From game: ${moveText ? `move ${item.moveNumber}` : 'position'}${playedSuffix}`,
      },
      playedMoveByPosKey: item.playedSan ? { [item.posKey]: item.playedSan } : undefined,
      ...extra,
    });
  };

  const drillAllDeviationsForColor = async (color: SideColor) => {
    const bundle = uniqueDeviationsByColor[color];
    if (bundle.posKeys.length === 0 || busyDrill) return;
    setBusyDrill(true);
    const seen = new Set<string>();
    const items = (report?.items ?? []).filter((item) => {
      if (item.kind !== 'player_deviation' || item.color !== color || !item.posKey) return false;
      if (seen.has(item.posKey)) return false;
      seen.add(item.posKey);
      return true;
    });
    const extra = await buildFocus(items).finally(() => setBusyDrill(false));
    onDrillFocus({
      color,
      posKeys: bundle.posKeys,
      label: {
        is: `Frávik úr nýlegum skákum (${color === 'w' ? 'Hvítt' : 'Svart'})`,
        en: `Recent game deviations (${color === 'w' ? 'White' : 'Black'})`,
      },
      playedMoveByPosKey: bundle.playedMoveByPosKey,
      ...extra,
    });
  };

  const resultBadge = (result: GameDeviation['result']) => {
    if (result === 'W') return <span className="tag tag-green">{t('Sigur', 'Win')}</span>;
    if (result === 'D') return <span className="tag tag-muted">{t('Jafntefli', 'Draw')}</span>;
    return <span className="tag tag-red">{t('Tap', 'Loss')}</span>;
  };

  const displayedItems = showAllRows
    ? visibleItems
    : visibleItems.slice(0, INITIAL_VISIBLE_ROWS);

  return (
    <div className="card">
      <div className="card-header" style={{ flexWrap: 'wrap' }}>
        <div>
          <h3 className="card-title">
            <GitBranch size={18} style={{ color: 'var(--warn)' }} />
            {t('Hvar fórstu út af laginu?', 'Where did you leave your repertoire?')}
          </h3>
          <div className="muted" style={{ fontSize: '0.83rem', marginTop: 2 }}>
            {t(
              'Ber nýlegar skákir saman við vistaða æfingatréð þitt og býður beina æfingu á stöðunni.',
              'Compares your recent games against your saved repertoire and lets you practise the exact position.',
            )}
          </div>
        </div>

        {totalGamesCached > 0 && hasRepertoire && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="input"
              style={{ padding: '5px 9px', fontSize: '0.82rem' }}
              value={gameLimit}
              onChange={(e) => setGameLimit(Number(e.target.value))}
              aria-label={t('Fjöldi nýlegra skáka', 'Number of recent games')}
            >
              <option value={20}>{t('Síðustu 20 skákir', 'Last 20 games')}</option>
              <option value={50}>{t('Síðustu 50 skákir', 'Last 50 games')}</option>
              <option value={100}>{t('Síðustu 100 skákir', 'Last 100 games')}</option>
            </select>
          </div>
        )}
      </div>

      {totalGamesCached === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          {t(
            'Engar skákir sóttar enn. Smelltu á „Sækja nýjar skákir“ hér að ofan til að sjá hvar þú fórst út af laginu.',
            'No games synced yet. Click “Sync new games” above to see where you left your repertoire.',
          )}
        </p>
      ) : !hasRepertoire ? (
        <p className="muted" style={{ margin: 0 }}>
          {t(
            'Æfingatréð þitt er tómt. Notaðu „Byrjanasafn“ eða „Sjálfvirk smíði“ til að bera nýlegar skákir saman við línurnar þínar.',
            'Your repertoire is empty. Use “Opening catalogue” or “Auto-build” to compare recent games against your lines.',
          )}
        </p>
      ) : !report ? (
        <p className="muted" style={{ margin: 0 }}>
          {t('Greini nýlegar skákir...', 'Analysing recent games...')}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Controls + batch drill actions */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div className="pill-group">
                <button
                  className={`pill ${filter === 'deviations' ? 'active' : ''}`}
                  onClick={() => setFilter('deviations')}
                >
                  {t('Frávik þín', 'Your deviations')} ({counts.deviations})
                </button>
                <button
                  className={`pill ${filter === 'novelties' ? 'active' : ''}`}
                  onClick={() => setFilter('novelties')}
                >
                  {t('Ný andsvör', 'Opponent surprises')} ({counts.novelties})
                </button>
                <button
                  className={`pill ${filter === 'all' ? 'active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  {t('Allar skákir', 'All games')} ({counts.total})
                </button>
              </div>

              <div className="pill-group">
                <button
                  className={`pill ${sideFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setSideFilter('all')}
                >
                  {t('Allt', 'All')}
                </button>
                <button
                  className={`pill ${sideFilter === 'w' ? 'active' : ''}`}
                  onClick={() => setSideFilter('w')}
                >
                  ♔ {t('Hvítt', 'White')}
                </button>
                <button
                  className={`pill ${sideFilter === 'b' ? 'active' : ''}`}
                  onClick={() => setSideFilter('b')}
                >
                  ♚ {t('Svart', 'Black')}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {(sideFilter === 'all' || sideFilter === 'w') &&
                uniqueDeviationsByColor.w.posKeys.length > 0 && (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => drillAllDeviationsForColor('w')}
                  >
                    <Play size={12} />
                    {t(
                      `Æfa hvít frávik (${uniqueDeviationsByColor.w.posKeys.length})`,
                      `Practise White deviations (${uniqueDeviationsByColor.w.posKeys.length})`,
                    )}
                  </button>
                )}
              {(sideFilter === 'all' || sideFilter === 'b') &&
                uniqueDeviationsByColor.b.posKeys.length > 0 && (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => drillAllDeviationsForColor('b')}
                  >
                    <Play size={12} />
                    {t(
                      `Æfa svört frávik (${uniqueDeviationsByColor.b.posKeys.length})`,
                      `Practise Black deviations (${uniqueDeviationsByColor.b.posKeys.length})`,
                    )}
                  </button>
                )}
            </div>
          </div>

          {/* Compact summary badges */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.8rem' }}>
            <span className="muted">
              {t(`Greindar síðustu ${report.gamesScanned} skákir:`, `Scanned last ${report.gamesScanned} games:`)}
            </span>
            <span className={`tag ${counts.deviations > 0 ? 'tag-red' : 'tag-muted'}`}>
              {counts.deviations} {t('frávik þín', 'deviations')}
            </span>
            <span className={`tag ${counts.novelties > 0 ? 'tag-warn' : 'tag-muted'}`}>
              {counts.novelties} {t('ný andsvör', 'opponent surprises')}
            </span>
            <span className={`tag ${counts.inBook > 0 ? 'tag-green' : 'tag-muted'}`}>
              <CheckCircle2 size={12} /> {counts.inBook} {t('í æfingatré', 'in book')}
            </span>
          </div>

          {visibleItems.length === 0 ? (
            <div
              className="feedback-banner info"
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
            >
              <span className="muted">
                {filter === 'deviations'
                  ? counts.inBook > 0
                    ? t(
                        'Vel gert! Engin frávik frá æfingatrénu fundust í þessum skákum.',
                        'Nice work! No deviations from your repertoire were found in these games.',
                      )
                    : t(
                        'Engin frávik fundust í þessari síu. Prófaðu að skoða „Ný andsvör“ eða „Allar skákir“.',
                        'No deviations found in this filter. Try “Opponent surprises” or “All games”.',
                      )
                  : filter === 'novelties'
                    ? t(
                        'Engin óskráð andsvör andstæðinga fundust í þessum skákum.',
                        'No uncovered opponent replies were found in these games.',
                      )
                    : t('Engar skákir í þessari síu.', 'No games in this filter.')}
              </span>
              {filter === 'deviations' && counts.novelties > 0 && (
                <button className="btn btn-sm" onClick={() => setFilter('novelties')}>
                  <Sparkles size={13} /> {t('Skoða ný andsvör', 'View opponent surprises')} ({counts.novelties})
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table mobile-cards-table">
                  <thead>
                    <tr>
                      <th>{t('Skák', 'Game')}</th>
                      <th>{t('Byrjun og staða', 'Opening and position')}</th>
                      <th>{t('Hvað gerðist', 'What happened')}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {displayedItems.map((item) => {
                      const canDrill = item.kind === 'player_deviation' && Boolean(item.posKey);
                      const opening = openingLabel(
                        item.repertoireOpeningName || item.openingName,
                        language,
                      );
                      return (
                        <tr
                          key={item.gameId}
                          className="clickable"
                          onClick={() => {
                            if (canDrill) drillSingleDeviation(item);
                            else onOpenInExplorer(item.color, item.line);
                          }}
                        >
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span className="tag tag-muted">
                                {item.color === 'w' ? t('♔ Hvítt', '♔ White') : t('♚ Svart', '♚ Black')}
                              </span>
                              {resultBadge(item.result)}
                            </div>
                            <div className="muted" style={{ fontSize: '0.76rem', marginTop: 3 }}>
                              {item.timeClass} · {formatTimeAgo(item.endTime * 1000, language)}
                            </div>
                          </td>

                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 600 }}>{opening}</span>
                              {item.moveNumber !== undefined && (
                                <span className="tag tag-muted">
                                  {t(`Leikur ${item.moveNumber}`, `Move ${item.moveNumber}`)}
                                </span>
                              )}
                              {(item.repeatCount ?? 0) > 1 && (
                                <span
                                  className="tag tag-warn"
                                  title={t(
                                    `Kom upp ${item.repeatCount}× í nýlegum skákum`,
                                    `Occurred ${item.repeatCount}× in recent games`,
                                  )}
                                >
                                  {item.repeatCount}×
                                </span>
                              )}
                            </div>
                            <div className="mono muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
                              {item.line.length > 0
                                ? formatLine(item.line)
                                : t('(Upphafsstaða)', '(Starting position)')}
                            </div>
                          </td>

                          <td>
                            {item.kind === 'player_deviation' && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                                    {t('Þú lékst:', 'You played:')}
                                  </span>
                                  <span className={`tag mono ${item.isAltMove ? 'tag-warn' : 'tag-red'}`}>
                                    {item.playedSan}
                                  </span>
                                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                                    → {t('Æfingatré:', 'Repertoire:')}
                                  </span>
                                  <span className="tag tag-green mono">{item.expectedSan}</span>
                                </div>
                                {item.isAltMove && (
                                  <span className="muted" style={{ fontSize: '0.75rem' }}>
                                    {t(
                                      'Góður varaleikur, en ekki vistaði aðalleikurinn',
                                      'Good alternative, but not your saved main move',
                                    )}
                                  </span>
                                )}
                              </div>
                            )}

                            {item.kind === 'opponent_novelty' && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                                    {t('Andstæðingur:', 'Opponent:')}
                                  </span>
                                  <span className="tag tag-warn mono">{item.oppMoveSan ?? '—'}</span>
                                  {item.playedSan && (
                                    <span className="muted" style={{ fontSize: '0.78rem' }}>
                                      ({t('þú lékst', 'you played')} <span className="mono">{item.playedSan}</span>)
                                    </span>
                                  )}
                                </div>
                                <span className="muted" style={{ fontSize: '0.75rem' }}>
                                  {t('Vantar svar í æfingatréð', 'No saved reply in your repertoire yet')}
                                </span>
                              </div>
                            )}

                            {item.kind === 'in_book' && (
                              <span className="tag tag-green">
                                <CheckCircle2 size={12} />
                                {t(
                                  `Í æfingatré (${item.bookMovesMatched} ${item.bookMovesMatched === 1 ? 'leikur' : 'leikir'})`,
                                  `In repertoire (${item.bookMovesMatched} ${item.bookMovesMatched === 1 ? 'move' : 'moves'})`,
                                )}
                              </span>
                            )}

                            {item.kind === 'outside_repertoire' && (
                              <span className="tag tag-muted">
                                {t('Utan æfingatrés', 'Outside repertoire')}
                              </span>
                            )}
                          </td>

                          <td className="mobile-card-actions" onClick={(e) => e.stopPropagation()} style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                              {canDrill ? (
                                <>
                                  <button
                                    className="btn btn-primary btn-sm"
                                    onClick={() => drillSingleDeviation(item)}
                                  >
                                    <Play size={12} /> {t('Æfa stöðu', 'Practise')}
                                  </button>
                                  <button
                                    className="btn btn-sm"
                                    onClick={() => onOpenInExplorer(item.color, item.line)}
                                    title={t('Skoða í Kanna og smíða', 'Open in Explore & build')}
                                  >
                                    <Compass size={12} />
                                  </button>
                                </>
                              ) : item.kind === 'opponent_novelty' ? (
                                <button
                                  className="btn btn-blue btn-sm"
                                  onClick={() => onOpenInExplorer(item.color, item.line)}
                                >
                                  <Compass size={12} /> {t('Bæta í tré', 'Add to repertoire')}
                                </button>
                              ) : (
                                <button
                                  className="btn btn-sm"
                                  onClick={() => onOpenInExplorer(item.color, item.line)}
                                >
                                  <Compass size={12} /> {t('Skoða', 'Explore')}
                                </button>
                              )}

                              {item.url && (
                                <a
                                  className="btn btn-sm"
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={t('Opna skák í upprunalegum vef', 'Open original game')}
                                  aria-label={t('Opna skák', 'Open game')}
                                >
                                  <ExternalLink size={12} />
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {visibleItems.length > INITIAL_VISIBLE_ROWS && (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    className="btn btn-sm"
                    onClick={() => setShowAllRows((prev) => !prev)}
                  >
                    {showAllRows
                      ? t('Sýna færri', 'Show fewer')
                      : t(
                          `Sýna fleiri (${visibleItems.length - INITIAL_VISIBLE_ROWS} til viðbótar)`,
                          `Show more (${visibleItems.length - INITIAL_VISIBLE_ROWS} more)`,
                        )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

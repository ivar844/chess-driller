import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookPlus,
  Compass,
  Play,
  RefreshCw,
  Sparkles,
  TrendingDown,
  Zap,
} from 'lucide-react';
import type {
  DashboardData,
  DrillFocusRequest,
  ProgressStore,
  RepertoireStore,
  Settings,
  SideColor,
} from '../../shared/types';
import { formatLine, formatTimeAgo, getOpeningFamily } from '../chessUtils';
import { computeOpeningMastery } from '../engine/sm2';
import { openingLabel, useLanguage, useText } from '../i18n';
import { OpeningCatalogPanel } from './OpeningCatalogPanel';
import { EvalLeaksPanel } from './EvalLeaksPanel';
import { RecentDeviationsPanel } from './RecentDeviationsPanel';

interface DashboardViewProps {
  dashboard: DashboardData | null;
  activeProfileName?: string;
  repertoire: RepertoireStore;
  progress: ProgressStore;
  tacticsSummary?: { total: number; due: number; solved: number };
  settings: Settings | null;
  explorerProxyActive: boolean;
  syncing: boolean;
  buildingColor: SideColor | null;
  onSync: () => void;
  onStartDrill: (color: SideColor) => void;
  onDrillOpening: (color: SideColor, openingFamily: string) => void;
  onDrillFocus: (req: Omit<DrillFocusRequest, 'id'>) => void;
  onOpenTactics?: () => void;
  onQuickAutoBuild: (color: SideColor) => void;
  onOpenInExplorer: (color: SideColor, line: string[]) => void;
  onRepertoireUpdated: (rep: RepertoireStore) => void;
  onGoSettings: () => void;
  onNotify: (msg: string) => void;
  onStatus: (msg: string | null) => void;
}

function WdlBar({ W, D, L, className }: { W: number; D: number; L: number; className?: string }) {
  const t = useText();
  const total = W + D + L || 1;
  return (
    <div
      className={className ? `wdl-bar ${className}` : 'wdl-bar'}
      title={t(`Sigrar: ${W} · Jafntefli: ${D} · Töp: ${L}`, `Wins: ${W} · Draws: ${D} · Losses: ${L}`)}
    >
      <div className="wdl-w" style={{ width: `${(W / total) * 100}%` }} />
      <div className="wdl-d" style={{ width: `${(D / total) * 100}%` }} />
      <div className="wdl-l" style={{ width: `${(L / total) * 100}%` }} />
    </div>
  );
}

export function DashboardView({
  dashboard,
  activeProfileName,
  repertoire,
  progress,
  tacticsSummary,
  settings,
  explorerProxyActive,
  syncing,
  buildingColor,
  onSync,
  onStartDrill,
  onDrillOpening,
  onDrillFocus,
  onOpenTactics,
  onQuickAutoBuild,
  onOpenInExplorer,
  onRepertoireUpdated,
  onGoSettings,
  onNotify,
  onStatus,
}: DashboardViewProps) {
  const t = useText();
  const language = useLanguage();
  const [catalogColor, setCatalogColor] = useState<SideColor | null>(null);
  const masteryTarget = settings?.masteryTarget ?? 5;

  const whiteMastery = useMemo(
    () =>
      computeOpeningMastery(
        Object.values(repertoire.white),
        progress,
        'w',
        masteryTarget,
      ),
    [repertoire.white, progress, masteryTarget],
  );

  const blackMastery = useMemo(
    () =>
      computeOpeningMastery(
        Object.values(repertoire.black),
        progress,
        'b',
        masteryTarget,
      ),
    [repertoire.black, progress, masteryTarget],
  );

  if (!dashboard) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h2>{t('Velkomin í Skákbyrjanir', 'Welcome to Opening Driller')}</h2>
        <p className="muted">{t('Sæki gögn...', 'Loading...')}</p>
      </div>
    );
  }

  const { profile, counts, repertoireCounts, whiteOpenings, blackOpenings, leaks } = dashboard;
  const hasConnectedAccount = Boolean(settings?.username?.trim() || settings?.lichessUsername?.trim());
  const heroTitle = profile.username || activeProfileName || t('Æfingakerfi', 'Practice dashboard');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Profile & sync header */}
      <div className="card stat-hero" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.35rem' }}>{heroTitle}</h2>
            {(profile.sources ?? ['chesscom']).includes('chesscom') && profile.username && (
              <span className="tag tag-green">Chess.com</span>
            )}
            {(profile.sources ?? []).includes('lichess') && (
              <span className="tag tag-blue">Lichess</span>
            )}
          </div>
          <div className="muted">
            {hasConnectedAccount || profile.totalGamesCached > 0 ? (
              <>
                {profile.totalGamesCached} {t('skákir greindar', 'games analysed')} (
                {[
                  counts.bullet > 0 ? `${counts.bullet} bullet` : null,
                  counts.blitz > 0 ? `${counts.blitz} blitz` : null,
                  counts.rapid > 0 ? `${counts.rapid} rapid` : null,
                  counts.daily > 0 ? `${counts.daily} daily` : null,
                  counts.classical > 0 ? `${counts.classical} classical` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || '0'}
                ) · {t('Síðast samstillt:', 'Last synced:')} {formatTimeAgo(profile.lastSyncedAt, language)}
              </>
            ) : (
              t('Engin skáksíða tengd — veldu byrjanir úr safninu til að byrja að æfa.', 'No chess site connected — pick openings from the catalogue to start practising.')
            )}
          </div>
        </div>

        <div className="stat-badges">
          {profile.bulletRating && counts.bullet > 0 && (
            <div className="stat-chip">
              <span className="stat-chip-label">Bullet</span>
              <span className="stat-chip-val">{profile.bulletRating}</span>
            </div>
          )}
          {profile.blitzRating && (
            <div className="stat-chip">
              <span className="stat-chip-label">Blitz</span>
              <span className="stat-chip-val">{profile.blitzRating}</span>
            </div>
          )}
          {profile.rapidRating && (
            <div className="stat-chip">
              <span className="stat-chip-label">Rapid</span>
              <span className="stat-chip-val">{profile.rapidRating}</span>
            </div>
          )}
          {profile.classicalRating && counts.classical > 0 && (
            <div className="stat-chip">
              <span className="stat-chip-label">Classical</span>
              <span className="stat-chip-val">{profile.classicalRating}</span>
            </div>
          )}
          <button
            className="btn btn-primary"
            onClick={() => setCatalogColor((c) => (c ? null : 'w'))}
          >
            <BookPlus size={16} /> {t('Bæta við byrjun', 'Add an opening')}
          </button>
          {hasConnectedAccount ? (
            <button className="btn btn-blue" onClick={onSync} disabled={syncing}>
              <RefreshCw size={16} className={syncing ? 'spinner' : undefined} />
              {syncing ? t('Sæki skákir...', 'Syncing games...') : t('Sækja nýjar skákir', 'Sync new games')}
            </button>
          ) : (
            <button className="btn btn-blue" onClick={onGoSettings}>
              {t('Tengja Chess.com / Lichess', 'Connect Chess.com / Lichess')}
            </button>
          )}
        </div>
      </div>

      {/* Opening Catalog Drawer */}
      {catalogColor !== null && (
        <OpeningCatalogPanel
          initialColor={catalogColor}
          repertoire={repertoire}
          progress={progress}
          settings={settings}
          explorerProxyActive={explorerProxyActive}
          onRepertoireUpdated={onRepertoireUpdated}
          onDrillOpening={onDrillOpening}
          onOpenInExplorer={onOpenInExplorer}
          onGoSettings={onGoSettings}
          onNotify={onNotify}
          onStatus={onStatus}
          onClose={() => setCatalogColor(null)}
        />
      )}

      {/* White & Black Repertoire quick-start cards */}
      <div className="grid-2">
        {(['w', 'b'] as SideColor[]).map((color) => {
          const isWhite = color === 'w';
          const side = isWhite ? t('Hvítt', 'White') : t('Svart', 'Black');
          const total = isWhite ? repertoireCounts.whiteTotal : repertoireCounts.blackTotal;
          const due = isWhite ? repertoireCounts.whiteDue : repertoireCounts.blackDue;
          const mastered = isWhite ? repertoireCounts.whiteMastered : repertoireCounts.blackMastered;
          const isBuilding = buildingColor === color;

          return (
            <div key={color} className="card rep-box">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">
                  <span style={{ fontSize: '1.25rem' }}>{isWhite ? '♔' : '♚'}</span>
                  {t(`Æfingatré: ${side}`, `${side} repertoire`)}
                </h3>
                {due > 0 && <span className="tag tag-green">{due} {t('tilbúnar núna', 'ready now')}</span>}
              </div>

              <div className="rep-metrics">
                <div className="metric-mini">
                  <div className="val">{total}</div>
                  <div className="lbl">{t('Vistaðar stöður', 'Saved positions')}</div>
                </div>
                <div className="metric-mini">
                  <div className="val" style={{ color: due > 0 ? 'var(--accent)' : 'var(--text)' }}>
                    {due}
                  </div>
                  <div className="lbl">{t('Tilbúnar til upprifjunar', 'Ready to review')}</div>
                </div>
                <div className="metric-mini">
                  <div className="val" style={{ color: 'var(--blue)' }}>{mastered}</div>
                  <div className="lbl">{t('Kunnað', 'Mastered')} ({masteryTarget}×)</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={total === 0}
                  onClick={() => onStartDrill(color)}
                >
                  <Play size={16} />
                  {total > 0 ? `${t('Byrja æfingu', 'Start practice')} (${side})` : t('Ekkert í æfingatré enn', 'No positions yet')}
                </button>
                <button
                  className="btn"
                  onClick={() => setCatalogColor(color)}
                  title={t('Bæta við vinsælli byrjun þó þú hafir ekki spilað hana', 'Add a popular opening even if you have never played it')}
                >
                  <BookPlus size={15} /> {t('Byrjanasafn', 'Opening catalogue')}
                </button>
                <button
                  className="btn"
                  disabled={
                    isBuilding ||
                    (profile.totalGamesCached === 0 && !settings?.lichessToken && !explorerProxyActive)
                  }
                  onClick={() => onQuickAutoBuild(color)}
                  title={t('Smíðar æfingalínur fyrir algengustu stöðurnar', 'Builds practice lines for the most common positions')}
                >
                  <Sparkles size={15} className={isBuilding ? 'spinner' : undefined} />
                  {isBuilding ? t('Smíða...', 'Building...') : t('Sjálfvirk smíði', 'Auto-build')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tactics quick-access card */}
      {onOpenTactics && (
        <div
          className="card"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h3 className="card-title">
                <Zap size={17} style={{ color: 'var(--warn)' }} />
                {t('Taktík úr þínum eigin skákum', 'Tactics from your own games')}
              </h3>
              <div className="muted" style={{ fontSize: '0.84rem', marginTop: 2 }}>
                {tacticsSummary && tacticsSummary.total > 0
                  ? t(
                      `${tacticsSummary.total} taktíkur fundnar · ${tacticsSummary.due} óskoðaðar · ${tacticsSummary.solved} búnar`,
                      `${tacticsSummary.total} tactics found · ${tacticsSummary.due} unseen · ${tacticsSummary.solved} done`,
                    )
                  : t(
                      'Skannaðu heilar skákir með Stockfish WASM í vafranum til að búa til taktíkþrautir úr þínum eigin mistökum.',
                      'Scan your full games with in-browser Stockfish WASM to build tactics puzzles from your real mistakes.',
                    )}
              </div>
            </div>
          </div>
          <button className="btn btn-primary" onClick={onOpenTactics}>
            <Zap size={15} />
            {tacticsSummary && tacticsSummary.total > 0
              ? t('Æfa taktík', 'Practise tactics')
              : t('Opna og skanna skákir', 'Open and scan games')}
          </button>
        </div>
      )}

      {/* Per-Opening Mastery Progress Bars */}
      {(whiteMastery.length > 0 || blackMastery.length > 0) && (
        <div className="grid-2">
          {[
            { title: t('♔ Framvinda í hvítum byrjunum', '♔ White opening progress'), color: 'w' as SideColor, rows: whiteMastery },
            { title: t('♚ Framvinda í svörtum byrjunum', '♚ Black opening progress'), color: 'b' as SideColor, rows: blackMastery },
          ].map((sec) => (
            <div key={sec.color} className="card">
              <div className="card-header">
                <h3 className="card-title">
                  <Award size={16} style={{ color: 'var(--accent)' }} />
                  {sec.title}
                </h3>
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  {t(`Markmið: ${masteryTarget} rétt svör í röð`, `Goal: ${masteryTarget} correct recalls in a row`)}
                </span>
              </div>

              {sec.rows.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <span className="muted">{t('Engar byrjanir í æfingatrénu enn.', 'No openings in the repertoire yet.')}</span>
                  <button className="btn btn-sm" onClick={() => setCatalogColor(sec.color)}>
                    <BookPlus size={13} /> {t('Bæta við byrjun', 'Add an opening')}
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {sec.rows.map((op) => (
                    <div key={op.name} className="opening-mastery-row">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div>
                          <strong>{openingLabel(op.name, language)}</strong>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>
                            {op.mastered}/{op.total} {t('stöður kunnaðar', 'positions mastered')} ({masteryTarget}×)
                            {op.due > 0 ? ` · ${op.due} ${t('tilbúnar', 'ready')}` : ''}
                            {op.accuracyPct !== null ? ` · ${op.accuracyPct}% ${t('hittni', 'accuracy')}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            className={`tag ${
                              op.masteryPct >= 80
                                ? 'tag-green'
                                : op.masteryPct >= 30
                                  ? 'tag-blue'
                                  : 'tag-muted'
                            }`}
                          >
                            {op.masteryPct}%
                          </span>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => onDrillOpening(sec.color, op.name)}
                          >
                            <Play size={12} /> {t('Æfa', 'Practise')}
                          </button>
                        </div>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${op.masteryPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Where did you leave your repertoire? */}
      <RecentDeviationsPanel
        totalGamesCached={profile.totalGamesCached}
        lastSyncedAt={profile.lastSyncedAt}
        repertoire={repertoire}
        onDrillFocus={onDrillFocus}
        onOpenInExplorer={onOpenInExplorer}
      />

      {/* Eval-based opening leaks */}
      <EvalLeaksPanel
        totalGamesCached={profile.totalGamesCached}
        repertoire={repertoire}
        onDrillFocus={onDrillFocus}
        onRepertoireUpdated={onRepertoireUpdated}
        onNotify={onNotify}
        settings={settings}
      />

      {/* Biggest leaks from real games */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <TrendingDown size={18} style={{ color: 'var(--danger)' }} />
            {t('Stærstu „lekarnir“ í skákunum þínum', 'Biggest weaknesses in your games')}
          </h3>
          <span className="muted">{t('Algengar stöður þar sem árangurinn er undir 47%', 'Common positions where you score below 47%')}</span>
        </div>

        {leaks.length === 0 ? (
          <p className="muted">
            {t('Engir augljósir lekar fundust enn (eða skákir hafa ekki verið sóttar).', 'No clear weaknesses found yet, or no games have been synced.')}
          </p>
        ) : (
          <div className="table-scroll">
            <table className="data-table mobile-cards-table">
              <thead>
                <tr>
                  <th>{t('Litur', 'Side')}</th>
                  <th>{t('Byrjun og leikjaröð', 'Opening and line')}</th>
                  <th>{t('Skákir', 'Games')}</th>
                  <th>{t('Árangur', 'Score')}</th>
                  <th>{t('Þú leikur oftast', 'Your usual move')}</th>
                  <th>{t('Í æfingatré', 'In repertoire')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {leaks.map((leak) => (
                  <tr
                    key={`${leak.color}:${leak.posKey}`}
                    className="clickable"
                    onClick={() => onOpenInExplorer(leak.color, leak.line)}
                  >
                    <td>
                      <span className="tag tag-muted">
                        {leak.color === 'w' ? t('♔ Hvítt', '♔ White') : t('♚ Svart', '♚ Black')}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{openingLabel(leak.openingName, language)}</div>
                      <div className="mono muted" style={{ fontSize: '0.78rem' }}>
                        {formatLine(leak.line)}
                      </div>
                    </td>
                    <td data-label={t('Skákir', 'Games')}><strong>{leak.games}</strong></td>
                    <td data-label={t('Árangur', 'Score')}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="tag tag-red">{leak.scorePct}%</span>
                        <WdlBar W={leak.W} D={leak.D} L={leak.L} />
                      </div>
                    </td>
                    <td className="mono" data-label={t('Þú leikur oftast', 'Your usual move')}>{leak.topPlayedMove ?? '—'}</td>
                    <td data-label={t('Í æfingatré', 'In repertoire')}>
                      {leak.inRepertoire ? (
                        <span className="tag tag-green mono">{leak.repertoireMove}</span>
                      ) : (
                        <span className="tag tag-warn">
                          <AlertTriangle size={12} /> {t('Vantar', 'Missing')}
                        </span>
                      )}
                    </td>
                    <td className="mobile-card-actions">
                      <div>
                        <button
                          className="btn btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenInExplorer(leak.color, leak.line);
                          }}
                        >
                          <Compass size={13} /> {t('Skoða og laga', 'Explore and improve')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Top openings tables */}
      <div className="grid-2">
        {[
          { title: t('♔ Algengustu byrjanir þínar með hvítu', '♔ Your most common openings as White'), color: 'w' as SideColor, rows: whiteOpenings },
          { title: t('♚ Algengustu byrjanir þínar með svörtu', '♚ Your most common openings as Black'), color: 'b' as SideColor, rows: blackOpenings },
        ].map((sec) => (
          <div key={sec.color} className="card">
            <div className="card-header">
              <h3 className="card-title">{sec.title}</h3>
              <span className="muted">{t('Smelltu til að skoða', 'Click to explore')}</span>
            </div>
            {sec.rows.length === 0 ? (
              <p className="muted">{t('Engar skákir enn.', 'No games yet.')}</p>
            ) : (
              <div className="table-scroll">
                <table className="data-table compact-mobile-table">
                  <thead>
                    <tr>
                      <th>{t('Byrjun', 'Opening')}</th>
                      <th>{t('Skákir', 'Games')}</th>
                      <th>{t('Árangur', 'Score')}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {sec.rows.slice(0, 8).map((op) => {
                      const family = getOpeningFamily(`${op.eco} ${op.name}`, op.sampleLine);
                      const repEntries = Object.values(sec.color === 'w' ? repertoire.white : repertoire.black);
                      const hasCards = repEntries.some(
                        (e) => getOpeningFamily(e.openingName, e.line) === family,
                      );
                      return (
                        <tr
                          key={`${op.eco}-${op.name}`}
                          className="clickable"
                          onClick={() => onOpenInExplorer(sec.color, op.sampleLine)}
                        >
                          <td>
                            <span className="muted mono" style={{ marginRight: 6, fontSize: '0.78rem' }}>
                              {op.eco}
                            </span>
                            <span style={{ fontWeight: 500 }}>{openingLabel(op.name, language)}</span>
                          </td>
                          <td><strong>{op.games}</strong></td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span
                                className={`tag ${
                                  op.scorePct >= 55
                                    ? 'tag-green'
                                    : op.scorePct <= 45
                                      ? 'tag-red'
                                      : 'tag-muted'
                                }`}
                              >
                                {op.scorePct}%
                              </span>
                              <WdlBar W={op.W} D={op.D} L={op.L} className="hide-mobile" />
                            </div>
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            {hasCards ? (
                              <button
                                className="btn btn-primary btn-sm"
                                onClick={() => onDrillOpening(sec.color, family)}
                                title={`${t('Æfa', 'Practise')} ${family}`}
                              >
                                <Play size={12} /> {t('Æfa', 'Practise')}
                              </button>
                            ) : (
                              <button
                                className="btn btn-sm"
                                onClick={() => onOpenInExplorer(sec.color, op.sampleLine)}
                                title={t('Skoða og bæta í æfingar', 'Explore and add to practice')}
                              >
                                <Compass size={12} /> {t('Skoða', 'Explore')}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

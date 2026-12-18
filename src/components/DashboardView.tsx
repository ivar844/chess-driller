import {
  AlertTriangle,
  Play,
  RefreshCw,
  Sparkles,
  TrendingDown,
  Compass,
} from 'lucide-react';
import type { DashboardData, RepertoireStore, SideColor } from '../../shared/types';
import { formatLine, formatTimeAgo, getOpeningFamily } from '../chessUtils';

interface DashboardViewProps {
  dashboard: DashboardData | null;
  repertoire: RepertoireStore;
  syncing: boolean;
  buildingColor: SideColor | null;
  onSync: () => void;
  onStartDrill: (color: SideColor) => void;
  onDrillOpening: (color: SideColor, openingFamily: string) => void;
  onQuickAutoBuild: (color: SideColor) => void;
  onOpenInExplorer: (color: SideColor, line: string[]) => void;
}

function WdlBar({ W, D, L }: { W: number; D: number; L: number }) {
  const total = W + D + L || 1;
  return (
    <div className="wdl-bar" title={`Sigrar: ${W} · Jafntefli: ${D} · Töp: ${L}`}>
      <div className="wdl-w" style={{ width: `${(W / total) * 100}%` }} />
      <div className="wdl-d" style={{ width: `${(D / total) * 100}%` }} />
      <div className="wdl-l" style={{ width: `${(L / total) * 100}%` }} />
    </div>
  );
}

export function DashboardView({
  dashboard,
  repertoire,
  syncing,
  buildingColor,
  onSync,
  onStartDrill,
  onDrillOpening,
  onQuickAutoBuild,
  onOpenInExplorer,
}: DashboardViewProps) {
  if (!dashboard) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h2>Velkomin(n) í Skákbyrjana-æfingatólið</h2>
        <p className="muted">Sæki gögn...</p>
      </div>
    );
  }

  const { profile, counts, repertoireCounts, whiteOpenings, blackOpenings, leaks } = dashboard;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Profile & sync header */}
      <div className="card stat-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.35rem' }}>{profile.username}</h2>
            {(profile.sources ?? ['chesscom']).includes('chesscom') && (
              <span className="tag tag-green">Chess.com</span>
            )}
            {(profile.sources ?? []).includes('lichess') && (
              <span className="tag tag-blue">Lichess</span>
            )}
          </div>
          <div className="muted">
            {profile.totalGamesCached} skákir greindar (
            {[
              counts.bullet > 0 ? `${counts.bullet} bullet` : null,
              counts.blitz > 0 ? `${counts.blitz} blitz` : null,
              counts.rapid > 0 ? `${counts.rapid} rapid` : null,
              counts.daily > 0 ? `${counts.daily} daily` : null,
              counts.classical > 0 ? `${counts.classical} classical` : null,
            ]
              .filter(Boolean)
              .join(' · ') || '0'}
            ) · Síðast samstillt: {formatTimeAgo(profile.lastSyncedAt)}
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
          <button className="btn btn-blue" onClick={onSync} disabled={syncing}>
            <RefreshCw size={16} className={syncing ? 'spinner' : undefined} />
            {syncing ? 'Sæki skákir...' : 'Sækja nýjar skákir'}
          </button>
        </div>
      </div>

      {/* White & Black Repertoire quick-start cards */}
      <div className="grid-2">
        {(['w', 'b'] as SideColor[]).map((color) => {
          const isWhite = color === 'w';
          const total = isWhite ? repertoireCounts.whiteTotal : repertoireCounts.blackTotal;
          const due = isWhite ? repertoireCounts.whiteDue : repertoireCounts.blackDue;
          const mastered = isWhite ? repertoireCounts.whiteMastered : repertoireCounts.blackMastered;
          const isBuilding = buildingColor === color;

          return (
            <div key={color} className="card rep-box">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h3 className="card-title">
                  <span style={{ fontSize: '1.25rem' }}>{isWhite ? '♔' : '♚'}</span>
                  {isWhite ? 'Hvítt Repertoire' : 'Svart Repertoire'}
                </h3>
                {due > 0 && <span className="tag tag-green">{due} tilbúin núna</span>}
              </div>

              <div className="rep-metrics">
                <div className="metric-mini">
                  <div className="val">{total}</div>
                  <div className="lbl">Stöður í tré</div>
                </div>
                <div className="metric-mini">
                  <div className="val" style={{ color: due > 0 ? 'var(--accent)' : 'var(--text)' }}>
                    {due}
                  </div>
                  <div className="lbl">Due í dag</div>
                </div>
                <div className="metric-mini">
                  <div className="val" style={{ color: 'var(--blue)' }}>{mastered}</div>
                  <div className="lbl">Kunnað vel</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={total === 0}
                  onClick={() => onStartDrill(color)}
                >
                  <Play size={16} />
                  {total > 0 ? `Byrja æfingu (${isWhite ? 'Hvítt' : 'Svart'})` : 'Ekkert í æfingatré enn'}
                </button>
                <button
                  className="btn"
                  disabled={isBuilding || profile.totalGamesCached === 0}
                  onClick={() => onQuickAutoBuild(color)}
                  title="Býr sjálfkrafa til æfingalínur fyrir algengustu stöðurnar úr þínum skákum með hagnýtum (Human) + Stockfish tillögum"
                >
                  <Sparkles size={15} className={isBuilding ? 'spinner' : undefined} />
                  {isBuilding ? 'Smíða...' : 'Sjálfvirk smíði'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Biggest leaks from real Chess.com games */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <TrendingDown size={18} style={{ color: 'var(--danger)' }} />
            Stærstu „lekarnir“ í skákunum þínum
          </h3>
          <span className="muted">Stöður sem koma oft upp en árangurinn er undir 47%</span>
        </div>

        {leaks.length === 0 ? (
          <p className="muted">
            Engir augljósir lekar fundust enn (eða skákir hafa ekki verið sóttar).
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Litur</th>
                  <th>Byrjun &amp; leikjaröð</th>
                  <th>Skákir</th>
                  <th>Árangur</th>
                  <th>Þú leikur oftast</th>
                  <th>Í repertoire</th>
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
                        {leak.color === 'w' ? '♔ Hvítt' : '♚ Svart'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{leak.openingName}</div>
                      <div className="mono muted" style={{ fontSize: '0.78rem' }}>
                        {formatLine(leak.line)}
                      </div>
                    </td>
                    <td><strong>{leak.games}</strong></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="tag tag-red">{leak.scorePct}%</span>
                        <WdlBar W={leak.W} D={leak.D} L={leak.L} />
                      </div>
                    </td>
                    <td className="mono">{leak.topPlayedMove ?? '—'}</td>
                    <td>
                      {leak.inRepertoire ? (
                        <span className="tag tag-green mono">{leak.repertoireMove}</span>
                      ) : (
                        <span className="tag tag-warn">
                          <AlertTriangle size={12} /> Vantar
                        </span>
                      )}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenInExplorer(leak.color, leak.line);
                        }}
                      >
                        <Compass size={13} /> Skoða &amp; laga
                      </button>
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
          { title: '♔ Algengustu byrjanir sem Hvítt', color: 'w' as SideColor, rows: whiteOpenings },
          { title: '♚ Algengustu byrjanir sem Svart', color: 'b' as SideColor, rows: blackOpenings },
        ].map((sec) => (
          <div key={sec.color} className="card">
            <div className="card-header">
              <h3 className="card-title">{sec.title}</h3>
              <span className="muted">Smelltu til að skoða</span>
            </div>
            {sec.rows.length === 0 ? (
              <p className="muted">Engar skákir enn.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Byrjun</th>
                    <th>Skákir</th>
                    <th>Árangur</th>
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
                          <span style={{ fontWeight: 500 }}>{op.name}</span>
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
                            <WdlBar W={op.W} D={op.D} L={op.L} />
                          </div>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          {hasCards ? (
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => onDrillOpening(sec.color, family)}
                              title={`Æfa ${family}`}
                            >
                              <Play size={12} /> Æfa
                            </button>
                          ) : (
                            <button
                              className="btn btn-sm"
                              onClick={() => onOpenInExplorer(sec.color, op.sampleLine)}
                              title="Skoða og bæta í æfingar"
                            >
                              <Compass size={12} /> Skoða
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

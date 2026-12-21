import { useMemo, useState } from 'react';
import { Droplets, Loader2, Play, Search } from 'lucide-react';
import type { DrillFocusRequest, EvalLeak, RepertoireStore, Settings, SideColor } from '../../shared/types';
import { api } from '../api';
import { formatLine } from '../chessUtils';
import { findEvalLeaks } from '../engine/evalLeaks';
import { loadEvalLeaks, saveEvalLeaks } from '../engine/storage';
import { useText } from '../i18n';

interface EvalLeaksPanelProps {
  totalGamesCached: number;
  repertoire: RepertoireStore;
  onDrillFocus: (req: Omit<DrillFocusRequest, 'id'>) => void;
  onRepertoireUpdated: (rep: RepertoireStore) => void;
  onNotify: (msg: string) => void;
  settings: Settings | null;
}

const INITIAL_VISIBLE_ROWS = 10;

function formatLoss(lossCp: number): string {
  return `-${(lossCp / 100).toFixed(2)}`;
}

export function EvalLeaksPanel({
  totalGamesCached,
  repertoire,
  onDrillFocus,
  onRepertoireUpdated,
  onNotify,
  settings,
}: EvalLeaksPanelProps) {
  const t = useText();

  const saved = useMemo(() => loadEvalLeaks(), []);
  const [leaks, setLeaks] = useState<EvalLeak[] | null>(saved ? saved.leaks : null);
  const [analysedAt, setAnalysedAt] = useState<number | null>(saved ? saved.analysedAt : null);
  const [gamesAnalysed, setGamesAnalysed] = useState(saved ? saved.gamesAnalysed : 0);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [unavailable, setUnavailable] = useState(saved ? saved.unavailable : 0);
  const [includeBullet, setIncludeBullet] = useState(settings?.timeClasses.includes('bullet') ?? false);
  const [candidates, setCandidates] = useState(saved?.candidates ?? 0);
  const [showAll, setShowAll] = useState(false);

  const runAnalysis = async () => {
    setRunning(true);
    setProgress({ done: 0, total: 0 });
    try {
      const games = await api.getCachedGames();
      const result = await findEvalLeaks(games, (done, total) => setProgress({ done, total }), {
        includeBullet,
        minGames: 2,
      });
      const analysable = games.filter((g) => includeBullet || g.timeClass !== 'bullet').length;
      const now = Date.now();
      saveEvalLeaks({
        analysedAt: now,
        gamesAnalysed: analysable,
        candidates: result.candidatesChecked,
        unavailable: result.unavailable,
        leaks: result.leaks,
      });
      setCandidates(result.candidatesChecked);
      setLeaks(result.leaks);
      setAnalysedAt(now);
      setGamesAnalysed(analysable);
      setUnavailable(result.unavailable);
      setShowAll(false);
    } catch {
      onNotify(t('Tókst ekki að greina leka.', 'Could not analyse leaks.'));
    } finally {
      setRunning(false);
    }
  };

  const repertoireMoveFor = (leak: EvalLeak): string | undefined => {
    const map = leak.color === 'w' ? repertoire.white : repertoire.black;
    return map[leak.posKey]?.moveSan;
  };

  // Make sure every leak position has a repertoire card with a sound move to drill.
  const ensureCards = async (list: EvalLeak[]): Promise<RepertoireStore | null> => {
    let latest: RepertoireStore | null = null;
    for (const leak of list) {
      const existingMove = repertoireMoveFor(leak);
      if (existingMove && existingMove !== leak.playedSan) continue;

      const turnCp = leak.bestEvalCp;
      const saved = await api.saveRepertoireEntry({
        color: leak.color,
        fen: leak.fen,
        moveSan: leak.bestSan,
        line: leak.line,
        note: t(
          `Leki úr þínum skákum: þú leikur ${leak.playedSan} (${formatLoss(leak.lossCp)}), betra er ${leak.bestSan}`,
          `Leak from your games: you play ${leak.playedSan} (${formatLoss(leak.lossCp)}), ${leak.bestSan} is better`,
        ),
        source: 'engine',
        evalCp: turnCp,
      });
      latest = saved.repertoire;
    }
    return latest;
  };

  const drillLeaks = async (list: EvalLeak[], color: SideColor, label: { is: string; en: string }) => {
    if (list.length === 0) return;
    try {
      const updated = await ensureCards(list);
      if (updated) onRepertoireUpdated(updated);
      const playedMoveByPosKey: Record<string, string> = {};
      const playedLossCpByPosKey: Record<string, number> = {};
      const continuationByPosKey: Record<string, string[]> = {};
      for (const leak of list) {
        playedMoveByPosKey[leak.posKey] = leak.playedSan;
        playedLossCpByPosKey[leak.posKey] = leak.lossCp;
        continuationByPosKey[leak.posKey] = leak.bestLineSan;
      }
      onDrillFocus({
        color,
        posKeys: list.map((l) => l.posKey),
        label,
        playedMoveByPosKey,
        playedLossCpByPosKey,
        continuationByPosKey,
      });
    } catch {
      onNotify(t('Tókst ekki að búa til æfingu.', 'Could not create the drill.'));
    }
  };

  const leaksByColor = useMemo(
    () => ({
      w: (leaks ?? []).filter((l) => l.color === 'w'),
      b: (leaks ?? []).filter((l) => l.color === 'b'),
    }),
    [leaks],
  );

  const visible = leaks ? (showAll ? leaks : leaks.slice(0, INITIAL_VISIBLE_ROWS)) : [];

  return (
    <div className="card">
      <div className="card-header" style={{ flexWrap: 'wrap' }}>
        <div>
          <h3 className="card-title">
            <Droplets size={18} style={{ color: 'var(--danger)' }} />
            {t('Hvar tapar þú mestu í byrjunum?', 'Where do you lose the most in the opening?')}
          </h3>
          <div className="muted" style={{ fontSize: '0.83rem', marginTop: 2 }}>
            {t(
              'Leikir sem þú spilar tvisvar eða oftar í sömu stöðu og Stockfish telur mun verri en besti leikur (0.4+). Raðað eftir tapi × fjölda skáka.',
              'Moves you play twice or more in the same position that Stockfish rates clearly worse than the best move (0.4+). Sorted by loss × number of games.',
            )}
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', marginTop: 4 }}>
            <input
              type="checkbox"
              checked={includeBullet}
              disabled={running}
              onChange={(e) => setIncludeBullet(e.target.checked)}
            />
            {t('Taka bullet-skákir með', 'Include bullet games')}
          </label>
          {analysedAt !== null && (
            <div className="muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
              {t(
                `Síðast greint ${new Date(analysedAt).toLocaleString('is-IS')} · ${gamesAnalysed} skákir · ${candidates} endurteknir leikir skoðaðir`,
                `Last analysed ${new Date(analysedAt).toLocaleString('en-GB')} · ${gamesAnalysed} games · ${candidates} repeated moves checked`,
              )}
            </div>
          )}
        </div>
        <button
          className="btn btn-sm"
          onClick={runAnalysis}
          disabled={running || totalGamesCached === 0}
        >
          {running ? <Loader2 size={13} /> : <Search size={13} />}{' '}
          {leaks ? t('Greina aftur', 'Analyse again') : t('Greina skákirnar mínar', 'Analyse my games')}
        </button>
      </div>

      {running && (
        <p className="muted" style={{ margin: 0 }}>
          {t('Sæki stöðumat', 'Fetching evaluations')} {progress.done}/{progress.total}…
        </p>
      )}

      {!running && leaks === null && (
        <p className="muted" style={{ margin: 0 }}>
          {t(
            'Smelltu á „Greina skákirnar mínar“. Fyrsta greining tekur nokkrar mínútur, næstu eru fljótar.',
            'Click “Analyse my games”. The first run takes a few minutes, later runs are fast.',
          )}
        </p>
      )}

      {!running && leaks !== null && leaks.length === 0 && (
        <p className="muted" style={{ margin: 0 }}>
          {t('Engir endurteknir lekar fundust.', 'No repeated leaks found.')}
        </p>
      )}

      {!running && leaks !== null && leaks.length > 0 && (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            {(['w', 'b'] as SideColor[]).map((color) => (
              <button
                key={color}
                className="btn btn-sm btn-primary"
                disabled={leaksByColor[color].length === 0}
                onClick={() =>
                  drillLeaks(leaksByColor[color], color, {
                    is: `Lekar í byrjunum (${color === 'w' ? 'Hvítt' : 'Svart'})`,
                    en: `Opening leaks (${color === 'w' ? 'White' : 'Black'})`,
                  })
                }
              >
                <Play size={13} />{' '}
                {color === 'w'
                  ? t(`Æfa alla með hvítu (${leaksByColor.w.length})`, `Drill all as White (${leaksByColor.w.length})`)
                  : t(`Æfa alla með svörtu (${leaksByColor.b.length})`, `Drill all as Black (${leaksByColor.b.length})`)}
              </button>
            ))}
          </div>

          <div className="table-scroll">
            <table className="data-table mobile-cards-table">
              <thead>
                <tr>
                  <th>{t('Litur', 'Side')}</th>
                  <th>{t('Staða', 'Position')}</th>
                  <th>{t('Þú leikur', 'You play')}</th>
                  <th>{t('Betra', 'Better')}</th>
                  <th>{t('Tap', 'Loss')}</th>
                  <th>{t('Skákir', 'Games')}</th>
                  <th>{t('Árangur', 'Score')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((leak) => (
                  <tr key={leak.id}>
                    <td>
                      <span className="tag tag-muted">
                        {leak.color === 'w' ? t('♔ Hvítt', '♔ White') : t('♚ Svart', '♚ Black')}
                      </span>
                    </td>
                    <td className="mono muted" style={{ fontSize: '0.78rem' }}>
                      {formatLine(leak.line) || t('Upphafsstaða', 'Start position')}
                    </td>
                    <td className="mono" data-label={t('Þú leikur', 'You play')}>
                      <span className="tag tag-red">{leak.playedSan}</span>
                    </td>
                    <td className="mono" data-label={t('Betra', 'Better')}>
                      <span className="tag tag-green">{leak.bestSan}</span>
                    </td>
                    <td data-label={t('Tap', 'Loss')}>{formatLoss(leak.lossCp)}</td>
                    <td data-label={t('Skákir', 'Games')}>
                      <strong>{leak.games}</strong>
                    </td>
                    <td data-label={t('Árangur', 'Score')}>{leak.scorePct}%</td>
                    <td className="mobile-card-actions">
                      <div>
                        <button
                          className="btn btn-sm"
                          onClick={() =>
                            drillLeaks([leak], leak.color, {
                              is: `Leki: ${leak.playedSan} → ${leak.bestSan}`,
                              en: `Leak: ${leak.playedSan} → ${leak.bestSan}`,
                            })
                          }
                        >
                          <Play size={13} /> {t('Æfa', 'Drill')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {leaks.length > INITIAL_VISIBLE_ROWS && (
            <button
              className="btn btn-sm"
              style={{ marginTop: 10 }}
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? t('Sýna færri', 'Show fewer') : t(`Sýna alla (${leaks.length})`, `Show all (${leaks.length})`)}
            </button>
          )}

          {unavailable > 0 && (
            <p className="muted" style={{ fontSize: '0.78rem', margin: '8px 0 0' }}>
              {t(
                `${unavailable} stöður vantaði stöðumat (Lichess cloud) og eru ekki með.`,
                `${unavailable} positions had no cloud evaluation and are not included.`,
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}

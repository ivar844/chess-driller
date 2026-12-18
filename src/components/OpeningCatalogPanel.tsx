import { useMemo, useState } from 'react';
import { BookPlus, Check, Compass, Play, Sparkles, X } from 'lucide-react';
import type { ProgressStore, RepertoireStore, Settings, SideColor } from '../../shared/types';
import { api } from '../api';
import { formatLine, getOpeningFamily } from '../chessUtils';
import { OPENINGS_CATALOG, type OpeningCatalogItem } from '../engine/openingsCatalog';
import { computeOpeningMastery } from '../engine/sm2';
import { openingLabel, useLanguage, useText } from '../i18n';

interface OpeningCatalogPanelProps {
  initialColor?: SideColor;
  repertoire: RepertoireStore;
  progress: ProgressStore;
  settings: Settings | null;
  explorerProxyActive?: boolean;
  onRepertoireUpdated: (rep: RepertoireStore) => void;
  onDrillOpening: (color: SideColor, family: string) => void;
  onOpenInExplorer: (color: SideColor, line: string[]) => void;
  onGoSettings: () => void;
  onNotify: (msg: string) => void;
  onStatus?: (msg: string | null) => void;
  onClose?: () => void;
}

export function OpeningCatalogPanel({
  initialColor = 'w',
  repertoire,
  progress,
  settings,
  explorerProxyActive = false,
  onRepertoireUpdated,
  onDrillOpening,
  onOpenInExplorer,
  onGoSettings,
  onNotify,
  onStatus,
  onClose,
}: OpeningCatalogPanelProps) {
  const t = useText();
  const language = useLanguage();
  const difficultyLabels = {
    Byrjandi: t('Byrjandi', 'Beginner'),
    Miðstig: t('Miðstig', 'Intermediate'),
    Framhald: t('Framhald', 'Advanced'),
  };
  const [color, setColor] = useState<SideColor>(initialColor);
  const [minReachPct, setMinReachPct] = useState<number>(2);
  const [maxPly, setMaxPly] = useState<number>(14);
  const [addingId, setAddingId] = useState<string | null>(null);

  const hasCommunityAccess = Boolean(settings?.lichessToken?.trim()) || explorerProxyActive;
  const masteryTarget = settings?.masteryTarget ?? 5;

  const items = useMemo(
    () => OPENINGS_CATALOG.filter((o) => o.color === color),
    [color],
  );

  const masteryByFamily = useMemo(() => {
    const entries = Object.values(color === 'w' ? repertoire.white : repertoire.black);
    const list = computeOpeningMastery(entries, progress, color, masteryTarget);
    return new Map(list.map((m) => [m.name, m]));
  }, [color, repertoire, progress, masteryTarget]);

  const handleAdd = async (item: OpeningCatalogItem) => {
    setAddingId(item.id);
    try {
      const res = await api.addCatalogOpening(
        item.id,
        {
          useLichessCommunity: hasCommunityAccess,
          minReachPct,
          maxPly,
        },
        (msg) => onStatus?.(msg),
      );
      onRepertoireUpdated(res.repertoire);
      const sourceNote = res.usedLichess
        ? t('með algengustu Lichess andsvörum', 'with common Lichess replies')
        : t('með grunnlínum', 'with starter lines');
      onNotify(
        t(`Bætti við ${item.name} (${sourceNote}): +${res.added} nýjar stöður!`, `Added ${openingLabel(item.name, language)} (${sourceNote}): +${res.added} new positions!`),
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Gat ekki bætt við byrjun', 'Could not add the opening'));
    } finally {
      setAddingId(null);
      onStatus?.(null);
    }
  };

  return (
    <div className="card" style={{ borderColor: 'var(--blue)', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card-header" style={{ marginBottom: 0, flexWrap: 'wrap' }}>
        <div>
          <h3 className="card-title">
            <BookPlus size={18} style={{ color: 'var(--blue)' }} />
            {t('Byrjanasafn', 'Opening catalogue')}
          </h3>
          <div className="muted" style={{ fontSize: '0.84rem', marginTop: 2 }}>
            {t('Veldu byrjun til að bæta henni í æfingatréð með algengustu andsvörunum.', 'Choose an opening to add it to your repertoire with common replies.')}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div className="pill-group">
            <button
              className={`pill ${color === 'w' ? 'active' : ''}`}
              onClick={() => setColor('w')}
            >
               ♔ {t('Hvítt', 'White')} ({OPENINGS_CATALOG.filter((o) => o.color === 'w').length})
            </button>
            <button
              className={`pill ${color === 'b' ? 'active' : ''}`}
              onClick={() => setColor('b')}
            >
               ♚ {t('Svart', 'Black')} ({OPENINGS_CATALOG.filter((o) => o.color === 'b').length})
            </button>
          </div>
          {onClose && (
            <button className="btn btn-sm" onClick={onClose} title={t('Loka', 'Close')}>
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Depth / coverage options or Lichess token notice */}
      {hasCommunityAccess ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            background: 'var(--bg-card)',
            padding: '10px 12px',
            borderRadius: 9,
            border: '1px solid var(--border)',
            fontSize: '0.84rem',
          }}
        >
          <span className="tag tag-green">{t('Lichess samfélag virkt', 'Lichess community enabled')}</span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span className="muted">{t('Líkindamörk:', 'Minimum likelihood:')}</span>
            <select
              className="input"
              style={{ padding: '4px 8px', fontSize: '0.82rem' }}
              value={minReachPct}
              onChange={(e) => setMinReachPct(Number(e.target.value))}
            >
              <option value={5}>{t('≥ 5% (aðallínur)', '≥ 5% (main lines)')}</option>
              <option value={2}>{t('≥ 2% (mælt með)', '≥ 2% (recommended)')}</option>
              <option value={1}>{t('≥ 1% (ítarlegt)', '≥ 1% (detailed)')}</option>
            </select>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span className="muted">{t('Hámarksdýpt:', 'Maximum depth:')}</span>
            <select
              className="input"
              style={{ padding: '4px 8px', fontSize: '0.82rem' }}
              value={maxPly}
              onChange={(e) => setMaxPly(Number(e.target.value))}
            >
              {[12, 14, 16, 18].map((depth) => <option key={depth} value={depth}>{t(`${depth} hálfleikir`, `${depth} half-moves`)}</option>)}
            </select>
          </label>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            background: 'var(--bg-card)',
            padding: '10px 12px',
            borderRadius: 9,
            border: '1px solid var(--border)',
            fontSize: '0.83rem',
          }}
        >
          <span className="muted">
            {t('Aðallínurnar eru innbyggðar. Með ókeypis Lichess lykli geturðu sótt dýpri andsvör á þínu rating-bili.', 'Starter lines are built in. A free Lichess token adds deeper replies at your rating.')}
          </span>
          <button className="btn btn-sm btn-blue" onClick={onGoSettings}>
            {t('Setja inn Lichess lykil', 'Add a Lichess token')}
          </button>
        </div>
      )}

      {/* Opening cards grid */}
      <div className="catalog-grid">
        {items.map((item) => {
          const family = getOpeningFamily(`${item.eco} ${item.name}`, item.startLine);
          const existing = masteryByFamily.get(family);
          const isAdding = addingId === item.id;

          return (
            <div key={item.id} className="catalog-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="mono muted" style={{ fontSize: '0.76rem' }}>{item.eco}</span>
                    <strong style={{ fontSize: '0.96rem' }}>{openingLabel(item.name, language)}</strong>
                  </div>
                  <div className="mono muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
                    {formatLine(item.startLine)}
                  </div>
                </div>
                <span
                  className={`tag ${
                    item.difficulty === 'Byrjandi'
                      ? 'tag-green'
                      : item.difficulty === 'Miðstig'
                        ? 'tag-blue'
                        : 'tag-warn'
                  }`}
                >
                  {difficultyLabels[item.difficulty]}
                </span>
              </div>

              <p className="muted" style={{ margin: 0, fontSize: '0.82rem', flex: 1 }}>
                {t(item.summary, item.summaryEn)}
              </p>

              {existing && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                    <span className="muted">
                      {t('Í æfingatré', 'In repertoire')} ({existing.mastered}/{existing.total} {t('kunnaðar', 'mastered')} · {masteryTarget}×)
                    </span>
                    <strong style={{ color: 'var(--accent)' }}>{existing.masteryPct}%</strong>
                  </div>
                  <div className="progress-track" style={{ height: 5 }}>
                    <div className="progress-fill" style={{ width: `${existing.masteryPct}%` }} />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                <button
                  className={`btn btn-sm ${existing ? '' : 'btn-primary'}`}
                  style={{ flex: 1 }}
                  disabled={addingId !== null}
                  onClick={() => handleAdd(item)}
                >
                  {isAdding ? (
                    <>
                      <Sparkles size={13} className="spinner" /> {t('Smíða...', 'Building...')}
                    </>
                  ) : existing ? (
                    <>
                      <Check size={13} /> {t('Uppfæra / dýpka', 'Update / extend')}
                    </>
                  ) : (
                    <>
                      <BookPlus size={13} /> {t('Bæta í æfingatré', 'Add to repertoire')}
                    </>
                  )}
                </button>
                {existing ? (
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => onDrillOpening(item.color, family)}
                  >
                    <Play size={13} /> {t('Æfa', 'Practise')}
                  </button>
                ) : (
                  <button
                    className="btn btn-sm"
                    onClick={() => onOpenInExplorer(item.color, item.startLine)}
                    title={t('Skoða á borði', 'Explore on the board')}
                  >
                    <Compass size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

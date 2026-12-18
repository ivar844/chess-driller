import { useRef, useState } from 'react';
import { RefreshCw, Sparkles, Upload } from 'lucide-react';
import type { TimeClass } from '../../shared/types';
import type { BackupPayload } from '../engine/storage';

type PlatformChoice = 'chesscom' | 'lichess' | 'both';

interface WelcomeScreenProps {
  onSetupComplete: (opts: {
    username: string;
    lichessUsername: string;
    timeClasses: TimeClass[];
    monthsToFetch: number;
    autoBuild: boolean;
  }) => Promise<void>;
  onImportBackup: (payload: BackupPayload) => Promise<void>;
  statusText: string | null;
}

const TIME_CLASS_OPTIONS: Array<{
  id: TimeClass;
  label: string;
  hint: string;
  lichessOnly?: boolean;
}> = [
  { id: 'bullet', label: 'Bullet', hint: '1 min, 1|1, 2|1' },
  { id: 'blitz', label: 'Blitz', hint: '3 min, 3|2, 5 min' },
  { id: 'rapid', label: 'Rapid', hint: '10 min, 15|10, 30 min' },
  { id: 'daily', label: 'Daily / Correspondence', hint: '1–14 dagar' },
  { id: 'classical', label: 'Classical', hint: 'Lichess 30+0+', lichessOnly: true },
];

export function WelcomeScreen({
  onSetupComplete,
  onImportBackup,
  statusText,
}: WelcomeScreenProps) {
  const [platform, setPlatform] = useState<PlatformChoice>('chesscom');
  const [username, setUsername] = useState('');
  const [lichessUsername, setLichessUsername] = useState('');
  const [selectedClasses, setSelectedClasses] = useState<TimeClass[]>(['blitz', 'rapid']);
  const [monthsToFetch, setMonthsToFetch] = useState(18);
  const [autoBuild, setAutoBuild] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const toggleClass = (tc: TimeClass) => {
    setSelectedClasses((prev) =>
      prev.includes(tc) ? prev.filter((x) => x !== tc) : [...prev, tc],
    );
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const cc = platform === 'lichess' ? '' : username.trim();
    const li = platform === 'chesscom' ? '' : lichessUsername.trim();

    if (platform === 'chesscom' && !cc) {
      setError('Sláðu inn Chess.com notandanafn');
      return;
    }
    if (platform === 'lichess' && !li) {
      setError('Sláðu inn Lichess notandanafn');
      return;
    }
    if (platform === 'both' && !cc && !li) {
      setError('Sláðu inn að minnsta kosti eitt notandanafn');
      return;
    }

    const activeClasses = selectedClasses.filter(
      (tc) => platform !== 'chesscom' || tc !== 'classical',
    );
    if (activeClasses.length === 0) {
      setError('Veldu að minnsta kosti einn tímaflokk');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      await onSetupComplete({
        username: cc,
        lichessUsername: li,
        timeClasses: activeClasses,
        monthsToFetch,
        autoBuild,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Villa kom upp við að sækja skákir');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      await onImportBackup(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gat ekki lesið afritsskrá');
    } finally {
      e.target.value = '';
    }
  };

  const visibleTimeClasses = TIME_CLASS_OPTIONS.filter(
    (opt) => !opt.lichessOnly || platform !== 'chesscom',
  );

  return (
    <div style={{ maxWidth: 600, margin: '32px auto' }}>
      <div className="card" style={{ padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <div className="brand-icon" style={{ width: 42, height: 42, fontSize: '1.5rem' }}>
            ♞
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Skákbyrjanir — Opening Driller</h1>
            <div className="muted">Æfðu þig gegn þeim leikjum sem þú mætir raunverulega í skák</div>
          </div>
        </div>

        <p className="muted" style={{ marginTop: 14, marginBottom: 18 }}>
          Veldu skáksíðu og sláðu inn opinbera notandanafnið þitt (þarf ekkert lykilorð).
          Öll gögn og æfingaframvinda vistast eingöngu í þínum eigin vafra.
        </p>

        <form onSubmit={handleStart}>
          <div className="form-field">
            <label>Skáksíða</label>
            <div className="pill-group" style={{ width: 'fit-content' }}>
              <button
                type="button"
                className={`pill ${platform === 'chesscom' ? 'active' : ''}`}
                onClick={() => setPlatform('chesscom')}
                disabled={busy}
              >
                Chess.com
              </button>
              <button
                type="button"
                className={`pill ${platform === 'lichess' ? 'active' : ''}`}
                onClick={() => setPlatform('lichess')}
                disabled={busy}
              >
                Lichess
              </button>
              <button
                type="button"
                className={`pill ${platform === 'both' ? 'active' : ''}`}
                onClick={() => setPlatform('both')}
                disabled={busy}
              >
                Bæði
              </button>
            </div>
          </div>

          {platform !== 'lichess' && (
            <div className="form-field">
              <label>Chess.com notandanafn</label>
              <input
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={busy}
                autoFocus={platform === 'chesscom'}
              />
            </div>
          )}

          {platform !== 'chesscom' && (
            <div className="form-field">
              <label>Lichess notandanafn</label>
              <input
                className="input"
                value={lichessUsername}
                onChange={(e) => setLichessUsername(e.target.value)}
                disabled={busy}
                autoFocus={platform === 'lichess'}
              />
            </div>
          )}

          <div className="form-field">
            <label>Tímaflokkar</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {visibleTimeClasses.map((tc) => (
                <label
                  key={tc.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    color: 'var(--text)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedClasses.includes(tc.id)}
                    onChange={() => toggleClass(tc.id)}
                    disabled={busy}
                  />
                  <span>
                    <strong>{tc.label}</strong>{' '}
                    <span className="muted" style={{ fontSize: '0.82rem' }}>
                      ({tc.hint})
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label>Hversu langt aftur á að sækja skákir</label>
            <select
              className="input"
              value={monthsToFetch}
              onChange={(e) => setMonthsToFetch(Number(e.target.value))}
              disabled={busy}
            >
              <option value={1}>Síðasti mánuður</option>
              <option value={3}>Síðustu 3 mánuðir</option>
              <option value={6}>Síðustu 6 mánuðir</option>
              <option value={12}>Síðustu 12 mánuðir</option>
              <option value={18}>Síðustu 18 mánuðir</option>
              <option value={24}>Síðustu 24 mánuðir</option>
              <option value={36}>Síðustu 36 mánuðir</option>
              <option value={0}>Allar tiltækar skákir</option>
            </select>
          </div>

          <div className="form-field">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: 'var(--text)' }}>
              <input
                type="checkbox"
                checked={autoBuild}
                onChange={(e) => setAutoBuild(e.target.checked)}
                disabled={busy}
              />
              Smíða sjálfkrafa byrjunarrepertoire (Hagnýtur / Human + Stockfish Cloud Eval)
            </label>
          </div>

          {error && (
            <div className="feedback-banner err" style={{ marginBottom: 14 }}>
              <strong>{error}</strong>
            </div>
          )}

          {busy && statusText && (
            <div className="feedback-banner info" style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <RefreshCw size={15} className="spinner" />
                <span>{statusText}</span>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '11px 16px', fontSize: '0.96rem' }}
            disabled={busy}
          >
            <Sparkles size={17} className={busy ? 'spinner' : undefined} />
            {busy ? 'Sæki skákir og greini...' : 'Sækja skákir og byrja'}
          </button>
        </form>

        <div
          style={{
            marginTop: 18,
            paddingTop: 16,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span className="muted" style={{ fontSize: '0.82rem' }}>
            Ertu með afrit frá annarri tölvu?
          </span>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFile}
          />
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} /> Hlaða inn afriti (JSON)
          </button>
        </div>
      </div>
    </div>
  );
}

import { useRef, useState } from 'react';
import { ArrowRight, BookOpen, BookPlus, Lock, RefreshCw, Sparkles, Upload } from 'lucide-react';
import type { TimeClass, UserProfile } from '../../shared/types';
import type { BackupPayload } from '../engine/storage';
import { useText } from '../i18n';

type PlatformChoice = 'chesscom' | 'lichess' | 'both';

interface WelcomeScreenProps {
  activeProfile?: UserProfile;
  showProfileBadge?: boolean;
  onSetupComplete: (opts: {
    username: string;
    lichessUsername: string;
    timeClasses: TimeClass[];
    monthsToFetch: number;
    autoBuild: boolean;
  }) => Promise<void>;
  onSkipSetup?: () => Promise<void>;
  onImportBackup: (payload: BackupPayload) => Promise<void>;
  onOpenGuide: () => void;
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
  activeProfile,
  showProfileBadge = false,
  onSetupComplete,
  onSkipSetup,
  onImportBackup,
  onOpenGuide,
  statusText,
}: WelcomeScreenProps) {
  const t = useText();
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
      setError(t('Sláðu inn Chess.com notandanafn', 'Enter a Chess.com username'));
      return;
    }
    if (platform === 'lichess' && !li) {
      setError(t('Sláðu inn Lichess notandanafn', 'Enter a Lichess username'));
      return;
    }
    if (platform === 'both' && !cc && !li) {
      setError(t('Sláðu inn að minnsta kosti eitt notandanafn', 'Enter at least one username'));
      return;
    }

    const activeClasses = selectedClasses.filter(
      (tc) => platform !== 'chesscom' || tc !== 'classical',
    );
    if (activeClasses.length === 0) {
      setError(t('Veldu að minnsta kosti einn tímaflokk', 'Select at least one time control'));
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
      setError(err instanceof Error ? err.message : t('Villa kom upp við að sækja skákir', 'Could not fetch games'));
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
      setError(err instanceof Error ? err.message : t('Gat ekki lesið afritsskrá', 'Could not read the backup file'));
    } finally {
      e.target.value = '';
    }
  };

  const visibleTimeClasses = TIME_CLASS_OPTIONS.filter(
    (opt) => !opt.lichessOnly || platform !== 'chesscom',
  );

  return (
    <div className="welcome-grid">
      <div className="card" style={{ padding: 28 }}>
        {showProfileBadge && activeProfile && (
          <div className="welcome-profile-banner">
            <span
              className="profile-avatar"
              style={{
                background: `${activeProfile.color}24`,
                borderColor: `${activeProfile.color}88`,
                color: activeProfile.color,
              }}
              aria-hidden="true"
            >
              {activeProfile.icon}
            </span>
            <span>
              {t('Uppsetning fyrir', 'Setting up profile for')}{' '}
              <strong>{activeProfile.name}</strong>
            </span>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <div className="brand-icon" style={{ width: 42, height: 42, fontSize: '1.5rem' }}>
            ♞
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.45rem' }}>{t('Skákbyrjanir', 'Opening Driller')}</h1>
            <div className="muted">{t('Æfðu þig gegn þeim leikjum sem þú mætir raunverulega í skák', 'Practise against the moves you actually face')}</div>
          </div>
        </div>

        <p className="muted" style={{ marginTop: 14, marginBottom: 18 }}>
          {t('Veldu skáksíðu og sláðu inn opinbert notandanafn. Gögn og æfingaframvinda vistast í vafranum þínum.', 'Choose a chess site and enter your public username. Your data and progress are stored in this browser.')}
        </p>

        <form onSubmit={handleStart}>
          <div className="form-field">
            <label>{t('Skáksíða', 'Chess site')}</label>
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
                {t('Bæði', 'Both')}
              </button>
            </div>
          </div>

          {platform !== 'lichess' && (
            <div className="form-field">
              <label>{t('Chess.com notandanafn', 'Chess.com username')}</label>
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
              <label>{t('Lichess notandanafn', 'Lichess username')}</label>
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
            <label>{t('Tímaflokkar', 'Time controls')}</label>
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
                      ({tc.id === 'daily' ? t(tc.hint, '1–14 days') : tc.hint})
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label>{t('Hversu langt aftur á að sækja skákir', 'How far back to fetch games')}</label>
            <select
              className="input"
              value={monthsToFetch}
              onChange={(e) => setMonthsToFetch(Number(e.target.value))}
              disabled={busy}
            >
              <option value={1}>{t('Síðasti mánuður', 'Last month')}</option>
              {[3, 6, 12, 18, 24, 36].map((months) => <option key={months} value={months}>{t(`Síðustu ${months} mánuðir`, `Last ${months} months`)}</option>)}
              <option value={0}>{t('Allar tiltækar skákir', 'All available games')}</option>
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
              {t('Smíða sjálfkrafa æfingatré (Hagnýtur + Stockfish Cloud Eval)', 'Automatically build an opening repertoire (Practical + Stockfish Cloud Eval)')}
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
            {busy ? t('Sæki skákir og greini...', 'Fetching and analysing games...') : t('Sækja skákir og byrja', 'Fetch games and start')}
          </button>

          {onSkipSetup && (
            <button
              type="button"
              className="btn"
              style={{ width: '100%', marginTop: 10 }}
              disabled={busy}
              onClick={() => void onSkipSetup()}
            >
              <BookPlus size={15} />
              {t('Byrja án skáksíðu — velja byrjanir úr safni', 'Start without a chess site — pick from opening catalogue')}
            </button>
          )}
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
            {t('Ertu með afrit frá annarri tölvu?', 'Have a backup from another device?')}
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
            <Upload size={14} /> {t('Hlaða inn afriti (JSON)', 'Import backup (JSON)')}
          </button>
        </div>
      </div>

      {/* How it works panel */}
      <div className="card" style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <span className="tag tag-green" style={{ marginBottom: 8 }}>
            <BookOpen size={12} /> {t('Hvernig virkar síðan?', 'How does it work?')}
          </span>
          <h2 style={{ margin: '6px 0 6px', fontSize: '1.22rem' }}>
            {t('Byggt á þínum eigin skákum', 'Built around your own games')}
          </h2>
          <p className="muted" style={{ margin: 0 }}>
            {t('Forritið finnur hvað andstæðingar leika gegn þér og hjálpar þér að æfa svörin.', 'The app finds what opponents play against you and helps you practise your replies.')}
          </p>
        </div>

        <div className="step-list">
          <div className="step-item">
            <div className="step-num">1</div>
            <div>
              <strong>{t('Sækir skákirnar þínar sjálfkrafa', 'Fetches your games automatically')}</strong>
              <div className="muted">
                {t('Sækir opinberar skákir frá Chess.com eða Lichess og sýnir algengustu byrjanirnar þínar.', 'Uses your public Chess.com or Lichess games to show your most common openings.')}
              </div>
            </div>
          </div>

          <div className="step-item">
            <div className="step-num">2</div>
            <div>
              <strong>{t('Finnur stærstu „lekana“', 'Finds your biggest weaknesses')}</strong>
              <div className="muted">
                {t('Bendir á algengar stöður þar sem árangurinn þinn er undir 47%.', 'Highlights common positions where you score below 47%.')}
              </div>
            </div>
          </div>

          <div className="step-item">
            <div className="step-num">3</div>
            <div>
              <strong>{t('Smíðar hagnýtt æfingatré (Hagnýtur + Stockfish)', 'Builds a practical repertoire (Practical + Stockfish)')}</strong>
              <div className="muted">
                {t('Velur sterka leiki sem auðvelt er að muna og sýnir líka helstu tillögur Stockfish.', 'Picks strong, natural moves that are easy to remember and shows top Stockfish suggestions.')}
              </div>
            </div>
          </div>

          <div className="step-item">
            <div className="step-num">4</div>
            <div>
              <strong>{t('Æfir byrjanir og taktík á borðinu (án tímabiða)', 'Practise openings and tactics on the board (no timers)')}</strong>
              <div className="muted">
                {t('Stöður og taktíkþrautir úr skákunum þínum sem þú klikkar á koma fljótt aftur eftir nokkrar stöður þar til þú kannt þær.', 'Missed opening positions and tactics puzzles from your games return after a few positions until you master them.')}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: '0.84rem',
          }}
        >
          <Lock size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span className="muted">
            {t('Gögn og framvinda vistast í vafranum. Ekkert lykilorð þarf og þú getur flutt afrit á milli tækja.', 'Your data and progress are stored in your browser. No password is required, and you can transfer backups between devices.')}
          </span>
        </div>

        <div style={{ marginTop: 'auto' }}>
          <button
            type="button"
            className="btn btn-blue"
            style={{ width: '100%' }}
            onClick={onOpenGuide}
          >
            <BookOpen size={15} /> {t('Lesa ítarlegar leiðbeiningar', 'Read the full guide')} <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

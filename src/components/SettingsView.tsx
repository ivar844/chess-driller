import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type { DrillSpeed, Settings, TimeClass } from '../../shared/types';
import { api } from '../api';
import { DEFAULT_SETTINGS, type BackupPayload } from '../engine/storage';
import { getTranslator, useText } from '../i18n';

interface SettingsViewProps {
  settings: Settings | null;
  explorerProxyActive?: boolean;
  onSettingsSaved: (s: Settings) => void;
  onSync: () => void;
  onBackupImported: () => Promise<void>;
  onResetProgress: () => void;
  onClearRepertoire: () => void;
  onNotify: (msg: string) => void;
}

const ALL_RATINGS = [1000, 1200, 1400, 1600, 1800, 2000];
const REVIEW_START_OPTIONS = [1, 2, 3, 5, 8, 10, 15, 20, 30, 45, 60];
const REVIEW_MAX_OPTIONS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180];
const SHORT_WAIT_OPTIONS = [1, 2, 3, 5, 8, 10, 15, 20, 30, 45, 60];
const ALL_TIME_CLASSES: Array<{ id: TimeClass; label: string; hint: string }> = [
  { id: 'bullet', label: 'Bullet', hint: '1 min, 1|1, 2|1' },
  { id: 'blitz', label: 'Blitz', hint: '3 min, 3|2, 5 min' },
  { id: 'rapid', label: 'Rapid', hint: '10 min, 15|10, 30 min' },
  { id: 'daily', label: 'Daily / Correspondence', hint: '1–14 dagar' },
  { id: 'classical', label: 'Classical', hint: 'Lichess 30+0+' },
];

export function SettingsView({
  settings,
  explorerProxyActive = false,
  onSettingsSaved,
  onSync,
  onBackupImported,
  onResetProgress,
  onClearRepertoire,
  onNotify,
}: SettingsViewProps) {
  const t = useText();
  const [form, setForm] = useState<Settings | null>(settings);
  const [saving, setSaving] = useState(false);
  const [testingToken, setTestingToken] = useState(false);
  const [tokenResult, setTokenResult] = useState<{ ok: boolean; message: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadBackup = () => {
    const payload = api.exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skakbyrjanir-${form?.username || 'afrit'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(t('Afrit sótt!', 'Backup downloaded!'));
  };

  const handleUploadBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      api.importBackup(parsed);
      await onBackupImported();
      onNotify(t('Afrit hlaðið inn!', 'Backup imported!'));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Gat ekki lesið afritsskrá', 'Could not read the backup file'));
    } finally {
      e.target.value = '';
    }
  };

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  if (!form) return null;

  const toggleTimeClass = (tc: TimeClass) => {
    const exists = form.timeClasses.includes(tc);
    const next = exists
      ? form.timeClasses.filter((t) => t !== tc)
      : [...form.timeClasses, tc];
    if (next.length === 0) return;
    setForm({ ...form, timeClasses: next });
  };

  const toggleRating = (r: number) => {
    const exists = form.lichessRatings.includes(r);
    const next = exists
      ? form.lichessRatings.filter((x) => x !== r)
      : [...form.lichessRatings, r].sort((a, b) => a - b);
    if (next.length === 0) return;
    setForm({ ...form, lichessRatings: next });
  };

  const handleTestToken = async () => {
    setTestingToken(true);
    setTokenResult(null);
    try {
      const res = await api.testLichessToken(form.lichessToken);
      setTokenResult(res);
      if (res.ok) {
        const updated = await api.saveSettings({ lichessToken: form.lichessToken.trim() });
        onSettingsSaved(updated);
      }
    } finally {
      setTestingToken(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { language: _language, ...patch } = form;
      const updated = await api.saveSettings(patch);
      onSettingsSaved(updated);
      onNotify(getTranslator(updated.language)('Stillingar vistaðar!', 'Settings saved!'));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Villa við vistun', 'Could not save settings'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 820 }}>
      {/* Drill & Spaced Repetition Settings */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">{t('Æfingastillingar', 'Practice settings')}</h3>
        </div>

        <div className="grid-2">
          <div className="form-field">
            <label>{t('Hversu margar réttar rifjanir með hléum til að teljast „kunnað“?', 'How many correct spaced reviews to master a position?')}</label>
            <select
              className="input"
              value={form.masteryTarget ?? 5}
              onChange={(e) => setForm({ ...form, masteryTarget: Number(e.target.value) })}
            >
              {[2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30].map((target) => (
                <option key={target} value={target}>{target}×{target === 5 && t(' (sjálfgefið)', ' (default)')}</option>
              ))}
            </select>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              {t('Aðeins rétt svar í fyrstu tilraun án hjálpar telur. Villa eða hjálp núllstillir röðina fyrir þá stöðu.', 'Only a correct first try without help counts. A mistake or help resets the streak for that position.')}
            </span>
          </div>

          <div className="form-field">
            <label>{t('Hraði á svörum andstæðings í æfingu', 'Opponent reply speed in practice')}</label>
            <select
              className="input"
              value={form.drillSpeed ?? 'fast'}
              onChange={(e) => setForm({ ...form, drillSpeed: e.target.value as DrillSpeed })}
            >
              <option value="instant">{t('Strax', 'Instant')}</option>
              <option value="quick">{t('Mjög hratt', 'Very fast')}</option>
              <option value="fast">{t('Hratt (sjálfgefið)', 'Fast (default)')}</option>
              <option value="normal">{t('Venjulegt', 'Normal')}</option>
              <option value="relaxed">{t('Rólegt', 'Relaxed')}</option>
              <option value="slow">{t('Hægt', 'Slow')}</option>
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div className="form-field">
            <label>{t('Hámarksfjöldi staða í hverri lotu', 'Maximum positions per session')}</label>
            <select
              className="input"
              value={form.sessionSize ?? DEFAULT_SETTINGS.sessionSize}
              onChange={(e) => setForm({ ...form, sessionSize: Number(e.target.value) })}
            >
              {[4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 75, 100].map((size) => (
                <option key={size} value={size}>{size}{size === DEFAULT_SETTINGS.sessionSize && t(' (sjálfgefið)', ' (default)')}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label>{t('Hámark nýrra staða í hverri lotu', 'Maximum new positions per session')}</label>
            <select
              className="input"
              value={form.maxNewPerSession ?? DEFAULT_SETTINGS.maxNewPerSession}
              onChange={(e) => setForm({ ...form, maxNewPerSession: Number(e.target.value) })}
            >
              {[1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 75, 100].map((size) => (
                <option key={size} value={size}>{size}{size === DEFAULT_SETTINGS.maxNewPerSession && t(' (sjálfgefið)', ' (default)')}</option>
              ))}
            </select>
          </div>
        </div>

        <h4>{t('Bil milli upprifjana', 'Review intervals')}</h4>
        <p className="muted">
          {t('Grunnbilið lengist eftir rétt svör á sömu stöðu. Stöður sem þú klikkar oftar á fá styttra bil. Hámarkið hér gildir meðan staðan er enn í lærdómi.',
            'The starting gap grows after correct recalls. Positions you miss more often return sooner. The maximum below applies while a position is still being learned.')}
        </p>
        <div className="grid-2">
          <div className="form-field">
            <label htmlFor="review-start">{t('Grunnbil eftir fyrsta rétta svar', 'Starting gap after the first correct recall')}</label>
            <select id="review-start" className="input" value={form.reviewStartMinutes} onChange={(e) => {
              const reviewStartMinutes = Number(e.target.value);
              const reviewMaxMinutes = REVIEW_MAX_OPTIONS.find((minutes) => minutes >= Math.max(reviewStartMinutes, form.reviewMaxMinutes)) ?? form.reviewMaxMinutes;
              setForm({ ...form, reviewStartMinutes, reviewMaxMinutes });
            }}>
              {REVIEW_START_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes} {t('mín.', 'min')}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="review-max">{t('Lengsta bil meðan staðan er í lærdómi', 'Longest gap while learning')}</label>
            <select id="review-max" className="input" value={form.reviewMaxMinutes} onChange={(e) => setForm({ ...form, reviewMaxMinutes: Number(e.target.value) })}>
              {REVIEW_MAX_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes} disabled={minutes < form.reviewStartMinutes}>{minutes} {t('mín.', 'min')}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="review-retry">{t('Bið eftir villu eða hjálp', 'Wait after a mistake or help')}</label>
            <select id="review-retry" className="input" value={form.retryMinutes} onChange={(e) => setForm({ ...form, retryMinutes: Number(e.target.value) })}>
              {SHORT_WAIT_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes} {t('mín.', 'min')}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="review-preview">{t('Bið eftir að læra nýja stöðu með ör', 'Wait after learning a new position with an arrow')}</label>
            <select id="review-preview" className="input" value={form.previewMinutes} onChange={(e) => setForm({ ...form, previewMinutes: Number(e.target.value) })}>
              {SHORT_WAIT_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes} {t('mín.', 'min')}</option>)}
            </select>
          </div>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem' }}>
          <input
            type="checkbox"
            checked={form.learnNewFirst ?? true}
            onChange={(e) => setForm({ ...form, learnNewFirst: e.target.checked })}
          />
          <span>
            {t('Læra nýjar stöður fyrst: sýnir rétta leikinn áður en staðan er prófuð úr minni.', 'Learn new positions first: show the right move before testing it from memory.')}
          </span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem', marginTop: 8 }}>
          <input
            type="checkbox"
            checked={form.revealOnMistake ?? false}
            onChange={(e) => setForm({ ...form, revealOnMistake: e.target.checked })}
          />
          {t('Sýna réttan leik strax eftir villu', 'Show the right move immediately after a mistake')}
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.88rem', marginTop: 8 }}>
          <input type="checkbox" checked={form.drillStartFromMoveOne} onChange={(e) => setForm({ ...form, drillStartFromMoveOne: e.target.checked })} />
          {t('Byrja sjálfgefið á fyrsta leik línunnar', 'Start from the first move of the line by default')}
        </label>
        <div style={{ marginTop: 16 }}>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            <Save size={16} /> {saving ? t('Vista...', 'Saving...') : t('Vista æfingastillingar', 'Save practice settings')}
          </button>
        </div>
      </div>

      {/* Community stats rating band (hides API token completely when server proxy is active!) */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <h3 className="card-title">{t('Samfélagstölfræði', 'Community statistics')}</h3>
          {explorerProxyActive ? (
            <span className="tag tag-green">{t('Virkt', 'Enabled')}</span>
          ) : (
            <a
              className="btn btn-blue btn-sm"
              href="https://lichess.org/account/oauth/token/create?description=Skakbyrjanir"
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> {t('Búa til ókeypis lykil á Lichess', 'Create a free Lichess token')}
            </a>
          )}
        </div>

        {explorerProxyActive ? (
          <p className="muted" style={{ marginTop: 0 }}>
            {t('Veldu rating-bil til að reikna algengustu andsvörin og smíða byrjanir.', 'Choose the rating bands used for reply frequencies and opening builds.')}
          </p>
        ) : (
          <>
            <p className="muted" style={{ marginTop: 0 }}>
              {t('Stockfish Cloud Eval virkar án lykils. Ef þú keyrir appið staðbundið án þjóns geturðu virkjað samfélagstölfræði með ókeypis Lichess lykli:', 'Stockfish Cloud Eval works without a token. If you run the app locally without a server, a free Lichess token enables community statistics:')}
            </p>
            <ol className="muted" style={{ paddingLeft: 20, marginTop: 6 }}>
              <li>{t('Smelltu á „Búa til ókeypis lykil á Lichess“ hér að ofan og skráðu þig inn.', 'Choose “Create a free Lichess token” above and sign in.')}</li>
              <li>{t('Skrunaðu neðst og smelltu á Submit (þarf engin sérstök réttindi).', 'Scroll down and click Submit (no special permissions needed).')}</li>
              <li>{t('Límdu lykilinn hér að neðan og smelltu á „Prófa og vista lykil“.', 'Paste the token below and choose “Test and save token”.')}</li>
            </ol>

            <div className="form-field">
              <label>{t('Lichess API lykill (bara fyrir staðbundna keyrslu)', 'Lichess API token (local use only)')}</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="input mono"
                  style={{ flex: 1, minWidth: 220 }}
                  type="password"
                  placeholder="lip_..."
                  value={form.lichessToken}
                  onChange={(e) => {
                    setForm({ ...form, lichessToken: e.target.value });
                    setTokenResult(null);
                  }}
                />
                <button
                  className="btn btn-blue"
                  onClick={handleTestToken}
                  disabled={testingToken || !form.lichessToken.trim()}
                >
                  {testingToken ? t('Prófa...', 'Testing...') : t('Prófa og vista lykil', 'Test and save token')}
                </button>
              </div>
              {tokenResult && (
                <div
                  className={`feedback-banner ${tokenResult.ok ? 'ok' : 'err'}`}
                  style={{ marginTop: 8, padding: '8px 12px', flexDirection: 'row', alignItems: 'center', gap: 8 }}
                >
                  {tokenResult.ok ? (
                    <CheckCircle2 size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  ) : (
                    <XCircle size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
                  )}
                  <span style={{ fontSize: '0.84rem' }}>{tokenResult.message}</span>
                </div>
              )}
            </div>
          </>
        )}

        <div className="form-field" style={{ marginBottom: 0 }}>
          <label>{t('Rating-bil fyrir samfélagstölfræði', 'Rating bands for community statistics')}</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {ALL_RATINGS.map((r) => (
              <label key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: 'var(--text)' }}>
                <input
                  type="checkbox"
                  checked={form.lichessRatings.includes(r)}
                  onChange={() => toggleRating(r)}
                />
                {r}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Chess.com & Lichess account */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">{t('Chess.com og Lichess tenging', 'Chess.com and Lichess accounts')}</h3>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          {t('Þú getur tengt Chess.com, Lichess eða bæði. Skildu reitinn auðan ef þú notar ekki síðuna.', 'Connect Chess.com, Lichess or both. Leave the field blank for any site you don’t use.')}
        </p>

        <div className="grid-2">
          <div className="form-field">
            <label>{t('Chess.com notandanafn', 'Chess.com username')}</label>
            <input
              className="input"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label>{t('Lichess notandanafn', 'Lichess username')}</label>
            <input
              className="input"
              value={form.lichessUsername}
              onChange={(e) => setForm({ ...form, lichessUsername: e.target.value })}
            />
          </div>
        </div>

        <div className="form-field">
          <label>{t('Tímaflokkar til að greina', 'Time controls to analyse')}</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {ALL_TIME_CLASSES.map((tc) => (
              <label key={tc.id} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: 'var(--text)' }}>
                <input
                  type="checkbox"
                  checked={form.timeClasses.includes(tc.id)}
                  onChange={() => toggleTimeClass(tc.id)}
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

        <div className="form-field" style={{ marginBottom: 0 }}>
          <label>{t('Hversu langt aftur á að sækja skákir', 'How far back to fetch games')}</label>
          <select
            className="input"
            value={form.monthsToFetch}
            onChange={(e) => setForm({ ...form, monthsToFetch: Number(e.target.value) })}
          >
            <option value={1}>{t('Síðasti mánuður', 'Last month')}</option>
            {[3, 6, 12, 18, 24, 36].map((months) => <option key={months} value={months}>{t(`Síðustu ${months} mánuðir`, `Last ${months} months`)}</option>)}
            <option value={0}>{t('Allar tiltækar skákir', 'All available games')}</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          <Save size={16} /> {saving ? t('Vista...', 'Saving...') : t('Vista stillingar', 'Save settings')}
        </button>
        <button className="btn btn-blue" onClick={async () => { await handleSave(); onSync(); }}>
          <RefreshCw size={16} /> {t('Vista og samstilla skákir', 'Save and sync games')}
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">{t('Afritun og flutningur milli tækja', 'Backups and device transfers')}</h3>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          {t('Gögn vistast í þessum vafra. Þú getur afritað æfingatré og framvindu í JSON-skrá og flutt á annað tæki.', 'Data is stored in this browser. Download your repertoire and practice progress as a JSON backup to transfer them to another device.')}
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-sm" onClick={handleDownloadBackup}>
            <Download size={14} /> {t('Sækja afrit (JSON)', 'Download backup (JSON)')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleUploadBackup}
          />
          <button className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> {t('Hlaða inn afriti (JSON)', 'Import backup (JSON)')}
          </button>
        </div>
      </div>

      <div className="card" style={{ borderColor: 'rgba(240, 101, 101, 0.35)' }}>
        <div className="card-header">
          <h3 className="card-title" style={{ color: 'var(--danger)' }}>{t('Endurstilling', 'Reset')}</h3>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm(t('Endurstilla alla æfingaframvindu? Æfingatréð helst óbreytt.', 'Reset all practice progress? Your repertoire will stay intact.'))) {
                onResetProgress();
              }
            }}
          >
            <Trash2 size={14} /> {t('Endurstilla æfingaframvindu', 'Reset practice progress')}
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm(t('Hreinsa allt æfingatréð (hvítt og svart)?', 'Clear the entire repertoire (White and Black)?'))) {
                onClearRepertoire();
              }
            }}
          >
            <Trash2 size={14} /> {t('Hreinsa æfingatréð', 'Clear repertoire')}
          </button>
        </div>
      </div>
    </div>
  );
}

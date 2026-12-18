import { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import type { Settings, TimeClass } from '../../shared/types';
import { api } from '../api';
import type { BackupPayload } from '../engine/storage';

interface SettingsViewProps {
  settings: Settings | null;
  onSettingsSaved: (s: Settings) => void;
  onSync: () => void;
  onBackupImported: () => Promise<void>;
  onResetProgress: () => void;
  onClearRepertoire: () => void;
  onNotify: (msg: string) => void;
}

const ALL_RATINGS = [1000, 1200, 1400, 1600, 1800, 2000];
const ALL_TIME_CLASSES: Array<{ id: TimeClass; label: string; hint: string }> = [
  { id: 'bullet', label: 'Bullet', hint: '1 min, 1|1, 2|1' },
  { id: 'blitz', label: 'Blitz', hint: '3 min, 3|2, 5 min' },
  { id: 'rapid', label: 'Rapid', hint: '10 min, 15|10, 30 min' },
  { id: 'daily', label: 'Daily / Correspondence', hint: '1–14 dagar' },
  { id: 'classical', label: 'Classical', hint: 'Lichess 30+0+' },
];

export function SettingsView({
  settings,
  onSettingsSaved,
  onSync,
  onBackupImported,
  onResetProgress,
  onClearRepertoire,
  onNotify,
}: SettingsViewProps) {
  const [form, setForm] = useState<Settings | null>(settings);
  const [saving, setSaving] = useState(false);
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
    onNotify('Afrit sótt!');
  };

  const handleUploadBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      api.importBackup(parsed);
      await onBackupImported();
      onNotify('Afrit hlaðið inn!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gat ekki lesið afritsskrá');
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

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.saveSettings(form);
      onSettingsSaved(updated);
      onNotify('Stillingar vistaðar!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Villa við vistun');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 820 }}>
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Chess.com &amp; Lichess tenging</h3>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          Þú getur tengt Chess.com, Lichess eða bæði í einu (skildu bara reitinn auðan ef þú notar ekki síðuna).
        </p>

        <div className="grid-2">
          <div className="form-field">
            <label>Chess.com notandanafn</label>
            <input
              className="input"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label>Lichess notandanafn</label>
            <input
              className="input"
              value={form.lichessUsername}
              onChange={(e) => setForm({ ...form, lichessUsername: e.target.value })}
            />
          </div>
        </div>

        <div className="form-field">
          <label>Tímaflokkar til að greina</label>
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
            value={form.monthsToFetch}
            onChange={(e) => setForm({ ...form, monthsToFetch: Number(e.target.value) })}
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
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Lichess Opening Explorer (valfrjálst — 1200–1600 samfélagstölfræði)</h3>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          Stockfish Cloud Eval virkar sjálfkrafa án lykils. Ef þú vilt líka sjá hvaða leikir eru algengastir hjá
          milljónum spilara á þínu rating-bili (eins og í Lotus Chess):
        </p>
        <ol className="muted" style={{ paddingLeft: 20, marginTop: 6 }}>
          <li>Skráðu þig inn á <strong>lichess.org</strong> (ókeypis reikningur).</li>
          <li>Farðu á <strong>lichess.org/account/oauth/token</strong> og búðu til nýjan Personal Access Token (þarf engin sérstök réttindi).</li>
          <li>Límdu lykilinn hér að neðan og vistaðu.</li>
        </ol>

        <div className="form-field">
          <label>Lichess API Token (valfrjálst)</label>
          <input
            className="input mono"
            type="password"
            placeholder="lip_..."
            value={form.lichessToken}
            onChange={(e) => setForm({ ...form, lichessToken: e.target.value })}
          />
        </div>

        <div className="form-field">
          <label>Rating-bil í Lichess Explorer</label>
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

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          <Save size={16} /> {saving ? 'Vista...' : 'Vista stillingar'}
        </button>
        <button className="btn btn-blue" onClick={async () => { await handleSave(); onSync(); }}>
          <RefreshCw size={16} /> Vista og samstilla skákir
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Afritun &amp; flutningur milli tækja</h3>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          Öll gögn vistast í þessum vafra. Þú getur tekið afrit af repertoire og æfingaframvindu í JSON skrá og
          hlaðið inn í síma eða aðra tölvu.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-sm" onClick={handleDownloadBackup}>
            <Download size={14} /> Sækja afrit (JSON)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleUploadBackup}
          />
          <button className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> Hlaða inn afriti (JSON)
          </button>
        </div>
      </div>

      <div className="card" style={{ borderColor: 'rgba(240, 101, 101, 0.35)' }}>
        <div className="card-header">
          <h3 className="card-title" style={{ color: 'var(--danger)' }}>Endurstilling</h3>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm('Endurstilla alla Spaced Repetition framvindu? (Repertoire helst óbreytt)')) {
                onResetProgress();
              }
            }}
          >
            <Trash2 size={14} /> Endurstilla æfingaframvindu
          </button>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm('Hreinsa allt repertoire (hvítt og svart)?')) {
                onClearRepertoire();
              }
            }}
          >
            <Trash2 size={14} /> Hreinsa allt repertoire
          </button>
        </div>
      </div>
    </div>
  );
}
